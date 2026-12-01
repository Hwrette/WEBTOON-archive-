import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const context = vm.createContext({ window: {} });
for (const file of ['data.js', 'profiles.js', 'classification.js', 'filters.js']) {
  vm.runInContext(await readFile(new URL(file, root), 'utf8'), context, { filename: file });
}
const data = context.window.SHELF_DATA;
const profiles = context.window.SHELF_PROFILES;
assert(profiles && typeof profiles === 'object', 'Story profiles must load');
assert.deepEqual(Object.keys(profiles).sort(), Array.from(data.items, item => item.id).sort(), 'Every work needs exactly one story profile');

const plainText = (value, label) => {
  assert.equal(typeof value, 'string', `${label} must be text`);
  assert(value.trim().length > 0, `${label} must not be empty`);
  assert(!/<\/?[a-z][^>]*>/i.test(value), `${label} must contain plain text`);
};
let sourceCount = 0;
for (const item of data.items) {
  const profile = profiles[item.id];
  assert.equal(profile.title, item.title, `Wrong profile linked to ${item.title}`);
  assert.equal(profile.id, item.id, `Wrong profile ID: ${item.title}`);
  for (const key of ['setting', 'synopsis', 'plot']) plainText(profile[key], `${item.title}: ${key}`);
  assert(Array.isArray(profile.characters) && profile.characters.length > 0, `Missing protagonists: ${item.title}`);
  for (const person of profile.characters) {
    plainText(person.name, `${item.title}: character name`);
    plainText(person.role, `${item.title}: character role`);
  }
  assert(Array.isArray(profile.tags) && profile.tags.length > 0, `Missing story tags: ${item.title}`);
  profile.tags.forEach(tag => plainText(tag, `${item.title}: tag`));
  assert(Array.isArray(profile.sources) && profile.sources.length > 0, `Missing research attribution: ${item.title}`);
  for (const source of profile.sources) {
    plainText(source.label, `${item.title}: source label`);
    plainText(source.site, `${item.title}: source site`);
    assert(/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(source.domain), `Missing source domain: ${item.title}`);
    assert(!source.url, `Public profiles must not include reader links: ${item.title}`);
    sourceCount += 1;
  }
  assert(/^\d{4}-\d{2}-\d{2}$/.test(profile.checkedAt), `Missing research date: ${item.title}`);
  assert(['verified', 'limited'].includes(profile.confidence), `Missing confidence: ${item.title}`);
  if (profile.confidence === 'limited') plainText(profile.researchNote, `${item.title}: verification limit`);
}

// Exercise the real modal renderer across all works and a missing-data transition.
// This catches stale character/plot text when moving between covers.
class Element {
  constructor(tagName) { this.tagName = tagName; this.children = []; this.textContent = ''; this.hidden = false; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { (this.attributes ||= {})[name] = value; }
  addEventListener(name, handler) { (this.events ||= {})[name] = handler; }
}
const container = new Element('section');
let scrolledToCollection = 0;
const collection = { scrollIntoView: () => { scrolledToCollection += 1; } };
const document = {
  createElement: tag => new Element(tag),
  querySelector: selector => selector === '#detail-profile' ? container : selector === '#collection' ? collection : null,
};
const app = await readFile(new URL('app.js', root), 'utf8');
const make = app.slice(app.indexOf('  const make = '), app.indexOf('\n\n  function loadPreferences'));
const renderer = app.slice(app.indexOf('  function renderProfile(item)'), app.indexOf('\n  function selectDetail('));
assert(renderer.startsWith('  function renderProfile'), 'Profile renderer not found');
const classification = context.window.SHELF_CLASSIFICATION;
const facetModel = context.window.ShelfFacets.create(classification);
const ui = vm.createContext({ document, profiles, classification, facetModel });
vm.runInContext(`${make}\n${renderer}\nthis.renderProfile = renderProfile;`, ui);
const textOf = node => node.textContent + node.children.map(textOf).join(' ');
for (const item of data.items) {
  ui.renderProfile(item);
  assert.equal(container.hidden, false, `Profile hidden: ${item.title}`);
  const text = textOf(container);
  assert(text.includes(profiles[item.id].synopsis), `Synopsis not rendered: ${item.title}`);
  assert(text.includes(profiles[item.id].plot), `Plot not rendered: ${item.title}`);
  for (const person of profiles[item.id].characters) assert(text.includes(person.name), `Character not rendered: ${item.title}`);
  for (const creator of classification.items[item.id].creators) assert(text.includes(creator.name), `Creator not rendered: ${item.title}`);
  assert(text.includes(classification.items[item.id].serialization.state), `Publication state not rendered: ${item.title}`);
  assert.equal(container.children.filter(node => node.tagName === 'details').length, 2, `Disclosure controls must reset: ${item.title}`);
}
const example = data.items.find(item => classification.items[item.id].tags.length > 0);
const metadata = classification.items[example.id];
const status = facetModel.keyOf(metadata.serialization.state);
let saved = 0;
let rendered = 0;
let closed = 0;
ui.state = { facets: { status: [status] }, tagBrowser: { category: 'popular', sort: 'popular', open: true } };
ui.facetSearch = { value: 'old tag query' };
ui.savePreferences = () => { saved += 1; };
ui.render = () => { rendered += 1; };
ui.dialog = { close: () => { closed += 1; } };
ui.requestAnimationFrame = callback => callback();
ui.focusReturnItemId = example.id;
ui.renderProfile(example);
const tagButton = container.children.find(node => node.className === 'profile-tags').children[0];
tagButton.events.click();
const firstTag = metadata.tags[0];
assert(ui.state.facets[firstTag.category].includes(facetModel.keyOf(firstTag.label)), 'Detail tag must select its catalogue condition');
assert.equal(ui.state.facets.status[0], status, 'Detail tag must preserve other selected categories');
assert.equal(ui.state.tagBrowser.category, firstTag.category, 'Detail tag must reveal its browse category');
assert.equal(ui.facetSearch.value, '', 'Detail tag must clear a stale tag-list search');
assert.equal(saved, 1);
assert.equal(rendered, 1);
assert.equal(closed, 1);
assert.equal(scrolledToCollection, 1);
assert.equal(ui.focusReturnItemId, null, 'New catalogue context should return focus to search, not an offscreen origin card');
ui.renderProfile({ id: 'missing-profile' });
assert.equal(container.hidden, true, 'Absent data should hide the section');
assert.equal(container.children.length, 0, 'Absent data must not leave a previous story visible');
console.log(`Story profiles verified: ${data.items.length} works, ${sourceCount} source records; modal switching and missing-data fallback passed.`);
