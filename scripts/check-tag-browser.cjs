#!/usr/bin/env node
'use strict';

// Optional browser integration check. Use an already running local dev server.
// Browser profiles and screenshots stay outside the repository.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

const testUrl = process.env.WEBTOON_TEST_URL || 'http://127.0.0.1:3000';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined;
const screenshotDirectory = process.env.WEBTOON_SCREENSHOT_DIR || path.join(require('node:os').tmpdir(), 'webtoon-tag-browser');
const preferenceKey = 'webtoon-shelf.preferences.v1';
const visibleOptions = '#facet-options .facet-option:visible';
const results = [];
const runtimeErrors = [];
let browser;

const tagSelector = (category, value) => `.facet-option[data-category=${JSON.stringify(category)}][data-value=${JSON.stringify(value)}]`;
const nav = (page, category) => page.locator(`#facet-category-nav button[data-category=${JSON.stringify(category)}]`);
const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), preferenceKey);
const ids = page => page.locator('#shelf .card-button').evaluateAll(buttons => buttons.map(button => button.dataset.itemId));
const selectedCount = page => page.locator('#selected-facets button').count();
const isOpen = page => page.locator('#facet-panel').evaluate(panel => panel.open);

async function settle(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function freshPage(width = 1440) {
  const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
  // These checks exercise only the selected local server and local assets.
  const origin = new URL(testUrl).origin;
  await context.route('**/*', route => {
    const url = route.request().url();
    return /^(data:|blob:)/.test(url) || new URL(url).origin === origin ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => runtimeErrors.push(error.message));
  await page.goto(testUrl, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelectorAll('#shelf .card-button').length > 0 && window.ShelfFacets);
  await settle(page);
  return { context, page };
}

async function check(name, callback) {
  try {
    await callback();
    results.push({ name, passed: true });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, passed: false, error: error.message });
    console.error(`FAIL ${name}: ${error.message}`);
  }
}

// This oracle reads published records directly. It deliberately does not use
// ShelfFacets.matches/counts, so an incorrect matcher cannot validate itself.
async function oracle(page) {
  return page.evaluate(key => {
    const preferences = JSON.parse(localStorage.getItem(key)) || {};
    const records = window.SHELF_CLASSIFICATION.items;
    const works = window.SHELF_DATA.items;
    const normalize = text => text.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g, '');
    const values = (record, category) => category === 'status' ? [record.serialization.state]
      : category === 'author' ? record.creators.map(author => author.name)
      : category === 'brand' ? (record.brands || []).map(brand => brand.name)
      : record.tags.filter(tag => tag.category === category).map(tag => tag.label);
    const basic = works.filter(work => {
      const record = records[work.id];
      const terms = [work.title, ...(work.aliases || []), ...record.creators.map(author => author.name),
        ...record.tags.map(tag => tag.label), ...(record.brands || []).map(brand => brand.name)];
      return (!preferences.group || preferences.group === 'all' || work.groups.includes(preferences.group)) &&
        (!preferences.onlyCovers || Boolean(window.SHELF_COVERS[work.title]?.url)) &&
        (!preferences.query || terms.some(term => normalize(term).includes(normalize(preferences.query))) ||
          (work.exactAliases || []).some(term => normalize(term) === normalize(preferences.query)));
    });
    const matches = (work, omitted) => Object.entries(preferences.facets || {}).every(([category, chosen]) =>
      category === omitted || chosen.some(value => values(records[work.id], category).some(label => normalize(label) === value)));
    const matching = basic.filter(work => matches(work));
    const counts = {};
    for (const button of document.querySelectorAll('#facet-options .facet-option')) {
      counts[button.dataset.category + '/' + button.dataset.value] = basic.filter(work => matches(work, button.dataset.category) &&
        values(records[work.id], button.dataset.category).some(label => normalize(label) === button.dataset.value)).length;
    }
    return { ids: matching.map(work => work.id), counts };
  }, preferenceKey);
}

async function assertResults(page) {
  const expected = await oracle(page);
  assert.deepEqual((await ids(page)).sort(), expected.ids.sort(), 'Visible books must match selected conditions');
  const counts = await page.locator('#facet-options .facet-option').evaluateAll(buttons => buttons.map(button => ({
    key: button.dataset.category + '/' + button.dataset.value,
    count: Number(button.querySelector('.facet-option-count').textContent)
  })));
  for (const option of counts) assert.equal(option.count, expected.counts[option.key], `Disjunctive count for ${option.key}`);
}

async function screenshot(page, filename) {
  await page.locator('#facet-panel').screenshot({ path: path.join(screenshotDirectory, filename), animations: 'disabled' });
}

async function defaultsAndNavigation() {
  const { context, page } = await freshPage();
  try {
    await check('Default open panel exposes 12 popular tags without typing', async () => {
      assert.equal(await isOpen(page), true);
      assert.equal(await page.locator('#facet-search').inputValue(), '');
      assert.equal(await page.locator(visibleOptions).count(), 12);
      assert.equal(await nav(page, 'popular').getAttribute('aria-pressed'), 'true');
      assert.match(await page.locator('#facet-browse-count').innerText(), /12개/);
    });
    const originalIds = await ids(page);
    await check('Category navigation browses tags without filtering books', async () => {
      for (const category of ['genre', 'setting', 'relationship', 'mood', 'personality', 'all', 'popular']) {
        await nav(page, category).click();
        assert.deepEqual(await ids(page), originalIds, `${category} navigation must preserve book results`);
        assert.equal(await selectedCount(page), 0);
        assert.equal(await nav(page, category).getAttribute('aria-pressed'), 'true');
        if (!['popular', 'all'].includes(category)) {
          const categories = await page.locator(visibleOptions).evaluateAll(buttons => buttons.map(button => button.dataset.category));
          assert(categories.length > 0 && categories.every(value => value === category));
        }
      }
    });
    await check('Every published tag is discoverable and alphabetic sorting is correct', async () => {
      await nav(page, 'all').click();
      const expected = await page.evaluate(() => {
        const key = text => text.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g, '');
        return new Set(Object.values(window.SHELF_CLASSIFICATION.items).flatMap(record => record.tags.map(tag => tag.category + '/' + key(tag.label)))).size;
      });
      assert.equal(await page.locator(visibleOptions).count(), expected, 'All published category/tag options must be visible');
      await page.locator('#facet-sort').selectOption('alpha');
      const labels = await page.locator(visibleOptions).evaluateAll(buttons => buttons.map(button => ({
        label: [...button.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join('').trim(), category: button.dataset.category
      })));
      assert.deepEqual(labels, [...labels].sort((a, b) => a.label.localeCompare(b.label, 'ko-KR') || a.category.localeCompare(b.category)));
      assert.equal((await saved(page)).tagBrowser.sort, 'alpha');
    });
    await check('Selecting a tag keeps focus, order and chip positions stable', async () => {
      await nav(page, 'popular').click();
      await page.locator('#facet-sort').selectOption('popular');
      const target = page.locator(visibleOptions).nth(3);
      await target.scrollIntoViewIfNeeded();
      const key = await target.getAttribute('data-value');
      const category = await target.getAttribute('data-category');
      const positions = () => page.locator(visibleOptions).evaluateAll(buttons => buttons.map(button => {
        const rect = button.getBoundingClientRect();
        return { key: button.dataset.category + '/' + button.dataset.value, x: rect.x, y: rect.y };
      }));
      const before = await positions();
      await target.click();
      await settle(page);
      assert.equal(await target.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.value), key);
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.category), category);
      const after = await positions();
      assert.deepEqual(after.map(row => row.key), before.map(row => row.key));
      const moved = after.flatMap((row, index) => Math.abs(row.x - before[index].x) > 1 || Math.abs(row.y - before[index].y) > 1
        ? [{ key: row.key, deltaX: row.x - before[index].x, deltaY: row.y - before[index].y }] : []);
      assert.equal(moved.length, 0, `Tag counts changed chip positions: ${JSON.stringify(moved)}`);
      await assertResults(page);
      await target.click();
    });
    await check('Keyboard category activation and tag toggling work', async () => {
      await nav(page, 'genre').focus();
      await page.keyboard.press('Enter');
      assert.equal(await nav(page, 'genre').getAttribute('aria-pressed'), 'true');
      const target = page.locator(visibleOptions).first();
      await target.focus();
      await page.keyboard.press('Space');
      assert.equal(await target.getAttribute('aria-pressed'), 'true');
      await page.keyboard.press('Enter');
      assert.equal(await target.getAttribute('aria-pressed'), 'false');
    });
  } finally { await context.close(); }
}

async function combinationsAndPreferences() {
  const { context, page } = await freshPage();
  try {
    await check('OR/AND combinations and every displayed facet count are correct', async () => {
      await nav(page, 'all').click();
      const choices = await page.evaluate(() => {
        const options = [...document.querySelectorAll('#facet-options .facet-option')];
        const label = button => [...button.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join('').trim();
        const genres = options.filter(button => button.dataset.category === 'genre' && label(button) !== 'BL').slice(0, 2);
        const relationship = options.find(button => button.dataset.category === 'relationship');
        return [...genres, relationship].map(button => ({ category: button.dataset.category, value: button.dataset.value }));
      });
      assert.equal(choices.length, 3);
      for (const choice of choices) {
        await page.locator(tagSelector(choice.category, choice.value)).click();
        await assertResults(page);
      }
      assert.equal(await selectedCount(page), 3);
      const stored = await saved(page);
      assert.equal(stored.facets.genre.length, 2);
      assert.equal(stored.facets.relationship.length, 1);
    });
    await check('Selected chips remove one condition and preserve keyboard focus', async () => {
      const before = await selectedCount(page);
      await page.locator('#selected-facets button').first().click();
      assert.equal(await selectedCount(page), before - 1);
      assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('selected-facet')), true);
      await assertResults(page);
      while (await selectedCount(page)) await page.locator('#selected-facets button').first().click();
      assert.equal(await page.locator('#selected-facets').isVisible(), false);
      assert.equal(await page.evaluate(() => document.activeElement === document.querySelector('#facet-panel > summary')), true);
    });
    await check('Creator/status/brand controls and tag preferences survive reload', async () => {
      await page.locator('#facet-more-controls > summary').click();
      const choice = await page.evaluate(() => {
        const record = Object.values(window.SHELF_CLASSIFICATION.items).find(item => item.brands?.length && item.creators.length && item.tags.length);
        const key = text => text.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g, '');
        return { author: key(record.creators[0].name), status: key(record.serialization.state), brand: key(record.brands[0].name), tag: { category: record.tags[0].category, value: key(record.tags[0].label) } };
      });
      for (const [category, label] of [['author', '작가'], ['status', '연재 현황'], ['brand', '출판 브랜드']]) {
        await page.getByRole('combobox', { name: label, exact: true }).selectOption(choice[category]);
        await assertResults(page);
      }
      await nav(page, choice.tag.category).click();
      await page.locator(tagSelector(choice.tag.category, choice.tag.value)).click();
      await page.locator('#facet-sort').selectOption('alpha');
      await page.locator('[data-density="compact"]').click();
      await page.locator('#only-covers').check();
      const before = await saved(page);
      assert.equal(await selectedCount(page), 4);
      await page.reload({ waitUntil: 'networkidle' });
      await settle(page);
      const after = await saved(page);
      for (const key of ['facets', 'tagBrowser', 'density', 'onlyCovers', 'sort', 'group', 'query']) assert.deepEqual(after[key], before[key], `Reload preference ${key}`);
      assert.equal(await isOpen(page), true);
      assert.equal(await page.locator('#facet-sort').inputValue(), 'alpha');
      assert.equal(await nav(page, choice.tag.category).getAttribute('aria-pressed'), 'true');
      assert.equal(await selectedCount(page), 4);
      assert.equal(await page.locator('#only-covers').isChecked(), true);
      assert.equal(await page.locator('html').getAttribute('data-density'), 'compact');
      await assertResults(page);
    });
  } finally { await context.close(); }
}

async function searchResetAndResults() {
  const { context, page } = await freshPage();
  try {
    await check('Optional tag search switches to all; category choice clears keyword', async () => {
      await page.locator('#facet-search').locator('xpath=ancestor::details[1]').locator(':scope > summary').click();
      await page.locator('#facet-search').fill('다정');
      assert.equal(await nav(page, 'all').getAttribute('aria-pressed'), 'true');
      const labels = await page.locator(visibleOptions).evaluateAll(buttons => buttons.map(button => [...button.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join('').trim()));
      assert(labels.length > 0 && labels.every(label => label.includes('다정')));
      await nav(page, 'relationship').click();
      assert.equal(await page.locator('#facet-search').inputValue(), '');
      assert.equal(await nav(page, 'relationship').getAttribute('aria-pressed'), 'true');
    });
    await check('Zero results reset clears stale tag keyword and selected conditions', async () => {
      await page.locator(visibleOptions).first().click();
      await page.locator('#facet-search').fill('없는태그_qa_938267');
      assert.equal(await page.locator('#facet-no-tags').isVisible(), true);
      await page.locator('#search').fill('없는작품_qa_938267');
      assert.equal(await page.locator('#empty-state').isVisible(), true);
      assert.equal((await ids(page)).length, 0);
      await page.locator('#reset-search').click();
      assert.equal(await page.locator('#facet-search').inputValue(), '');
      assert.equal(await page.locator('#search').inputValue(), '');
      assert.equal(await selectedCount(page), 0);
      assert.equal(await nav(page, 'popular').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator(visibleOptions).count(), 12);
      assert.equal(await page.locator('#empty-state').isVisible(), false);
      await assertResults(page);
    });
    await check('Results action collapses panel, focuses count and persists closed state', async () => {
      await page.locator('#facet-show-results').click();
      assert.equal(await isOpen(page), false);
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'result-count');
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(await isOpen(page), false);
      await page.locator('#facet-panel > summary').focus();
      await page.keyboard.press('Enter');
      assert.equal(await isOpen(page), true);
      await page.keyboard.press('Space');
      assert.equal(await isOpen(page), false);
    });
  } finally { await context.close(); }
}

async function galleryAndProfiles() {
  const { context, page } = await freshPage();
  try {
    const dataBefore = await page.evaluate(() => JSON.stringify(window.SHELF_DATA));
    await check('Gallery controls, decoded cover, modal navigation and zoom still work', async () => {
      const total = await page.evaluate(() => window.SHELF_DATA.items.length);
      assert.equal((await ids(page)).length, total);
      await page.locator('[data-density="compact"]').click();
      assert.equal(await page.locator('html').getAttribute('data-density'), 'compact');
      await page.locator('#sort-order').selectOption('title');
      const titles = await page.locator('#shelf .card-title').allTextContents();
      assert(titles.length > 0);
      assert.deepEqual(titles, [...titles].sort((a, b) => a.localeCompare(b, 'ko-KR', { numeric: true })));
      const first = page.locator('#shelf .card-button').first();
      const firstId = await first.getAttribute('data-item-id');
      await first.click();
      assert.equal(await page.locator('#detail-dialog').evaluate(dialog => dialog.open), true);
      await page.locator('#detail-art img').waitFor({ state: 'visible' });
      await page.waitForFunction(() => { const image = document.querySelector('#detail-art img'); return image?.complete && image.naturalWidth > 0; });
      assert.equal(await page.locator('#detail-art img').getAttribute('loading'), 'eager');
      assert.equal(await page.locator('#cover-upload').count(), 1);
      const title = await page.locator('#detail-title').innerText();
      await page.locator('#zoom-cover').click();
      assert.equal(await page.locator('#zoom-cover').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#detail-dialog').evaluate(dialog => dialog.classList.contains('is-zoomed')), true);
      await page.locator('#next-work').click();
      assert.notEqual(await page.locator('#detail-title').innerText(), title);
      await page.keyboard.press('ArrowLeft');
      assert.equal(await page.locator('#detail-title').innerText(), title);
      await page.keyboard.press('Escape');
      await settle(page);
      assert.equal(await page.locator('#detail-dialog').evaluate(dialog => dialog.open), false);
      assert.equal(await page.evaluate(() => document.activeElement?.dataset.itemId), firstId);
    });
    await check('Reading filter, title search, and profile-tag action preserve catalogue data', async () => {
      const reading = page.locator('#filters button[data-group]').nth(1);
      await reading.click();
      const group = await reading.getAttribute('data-group');
      const expected = await page.evaluate(groupId => window.SHELF_DATA.items.filter(item => item.groups.includes(groupId)).length, group);
      assert.equal((await ids(page)).length, expected);
      await page.locator('#filters button[data-group="all"]').click();
      const work = await page.evaluate(() => window.SHELF_DATA.items.find(item => window.SHELF_CLASSIFICATION.items[item.id].tags.length));
      await page.locator('#search').fill(work.title);
      assert((await ids(page)).includes(work.id));
      await page.locator('#clear-search').click();
      await page.locator(`#shelf .card-button[data-item-id=${JSON.stringify(work.id)}]`).click();
      const tag = await page.locator('#detail-profile button.profile-tag').first().innerText();
      await page.locator('#detail-profile button.profile-tag').first().click();
      assert.equal(await page.locator('#detail-dialog').evaluate(dialog => dialog.open), false);
      assert.match(await page.locator('#selected-facets').innerText(), new RegExp(tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      assert((await ids(page)).includes(work.id));
      assert.equal(await page.locator('#facet-search').inputValue(), '');
      await assertResults(page);
      assert.equal(await page.evaluate(() => JSON.stringify(window.SHELF_DATA)), dataBefore);
    });
  } finally { await context.close(); }
}

async function responsiveScreenshots() {
  for (const width of [320, 375, 768, 1440]) {
    const { context, page } = await freshPage(width);
    try {
      await check(`${width}px layout has no page overflow; cropped filter screenshot`, async () => {
        if (width === 375) {
          await page.locator('#facet-panel').scrollIntoViewIfNeeded();
          await settle(page);
          assert.equal(await page.locator('.browse-controls').evaluate(element => getComputedStyle(element).position), 'static', 'Phone controls should not cover the open tag browser');
          assert.equal(await page.locator('#back-to-top').isVisible(), false, 'Back-to-top must not cover open tag buttons');
          await page.locator('#facet-show-results').click();
          await settle(page);
          assert.equal(await page.locator('.browse-controls').evaluate(element => getComputedStyle(element).position), 'sticky', 'Phone controls should stick again after closing tags');
          assert.equal(await page.evaluate(() => scrollY > 650), true);
          assert.equal(await page.locator('#back-to-top').isVisible(), true);
          await page.locator('#facet-panel > summary').click();
          await settle(page);
          assert.equal(await page.locator('.browse-controls').evaluate(element => getComputedStyle(element).position), 'static');
          assert.equal(await page.locator('#back-to-top').isVisible(), false);
        }
        const overflow = await page.evaluate(() => ({ width: innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth }));
        assert(overflow.document <= overflow.width + 1 && overflow.body <= overflow.width + 1, JSON.stringify(overflow));
        await screenshot(page, `filters-${width}.png`);
        await nav(page, 'all').click();
        const allOverflow = await page.evaluate(() => ({ width: innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth }));
        assert(allOverflow.document <= allOverflow.width + 1 && allOverflow.body <= allOverflow.width + 1, JSON.stringify(allOverflow));
        if (width === 1440) await screenshot(page, 'filters-all-1440.png');
      });
      await check(`${width}px results action leaves the focused count unobscured`, async () => {
        await page.locator('#facet-show-results').click();
        await settle(page);
        assert.equal(await page.evaluate(() => document.activeElement?.id), 'result-count');
        const geometry = await page.evaluate(() => {
          const count = document.querySelector('#result-count').getBoundingClientRect();
          const controls = document.querySelector('.browse-controls').getBoundingClientRect();
          return { resultTop: count.top, toolbarBottom: controls.bottom };
        });
        assert(geometry.resultTop >= geometry.toolbarBottom - 1, `Focused results are under the sticky controls: ${JSON.stringify(geometry)}`);
      });
    } finally { await context.close(); }
  }
}

(async () => {
  await fs.mkdir(screenshotDirectory, { recursive: true });
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  try {
    await defaultsAndNavigation();
    await combinationsAndPreferences();
    await searchResetAndResults();
    await galleryAndProfiles();
    await responsiveScreenshots();
    await check('No uncaught browser JavaScript errors', async () => assert.deepEqual(runtimeErrors, []));
  } finally { await browser.close(); }
  const failed = results.filter(result => !result.passed);
  console.log(`\nTag browser: ${results.length - failed.length}/${results.length} checks passed. Screenshots: ${screenshotDirectory}`);
  if (failed.length) process.exitCode = 1;
})().catch(error => {
  console.error(`Unable to run optional browser checks: ${error.stack || error}`);
  process.exitCode = 1;
});
