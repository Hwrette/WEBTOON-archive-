import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const root = new URL('../', import.meta.url);
const context = vm.createContext({ window: {} });
for (const filename of ['data.js', 'classification.js', 'filters.js']) {
  vm.runInContext(await readFile(new URL(filename, root), 'utf8'), context, { filename });
}
const data = context.window.SHELF_DATA;
const classification = context.window.SHELF_CLASSIFICATION;
const create = context.window.ShelfFacets.create;
assert(classification?.items, 'Classification data must load');
assert.deepEqual(Object.keys(classification.items).sort(), Array.from(data.items, item => item.id).sort(), 'Each work needs one classification record');
const states = new Set(['연재중', '휴재중', '완결', '본편완결', '확인필요']);
const categories = new Set(['genre', 'setting', 'relationship', 'mood', 'personality']);
const roles = new Set(['글', '그림', '원작', '각색', '글·그림', '작가', '제작']);
const plain = (value, description) => {
  assert.equal(typeof value, 'string', `${description}: expected text`);
  assert(value.trim() && !/<\/?[a-z][^>]*>/i.test(value), `${description}: expected nonempty plain text`);
};
let tagCount = 0;
let creditCount = 0;
for (const item of data.items) {
  const record = classification.items[item.id];
  assert.equal(record.id, item.id);
  assert.equal(record.title, item.title, `Wrong work identity: ${item.id}`);
  assert(Array.isArray(record.sources) && record.sources.length > 0, `Missing classification evidence: ${item.title}`);
  const sourceIds = new Set(record.sources.map(source => source.id));
  assert.equal(sourceIds.size, record.sources.length, `Duplicate source IDs: ${item.title}`);
  const references = (claim, label) => {
    assert(Array.isArray(claim.sourceIds) && claim.sourceIds.length > 0, `Missing sources for ${label}: ${item.title}`);
    assert(claim.sourceIds.every(id => sourceIds.has(id)), `Broken source pointer for ${label}: ${item.title}`);
  };
  for (const source of record.sources) {
    plain(source.label, 'Source label');
    plain(source.site, 'Source site');
    assert(/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(source.domain), `Missing source domain: ${item.title}`);
    assert(!source.url, `Reader links must not be distributed: ${item.title}`);
    assert(['official', 'reference'].includes(source.kind), `Unspecified source kind: ${item.title}`);
    assert(/^\d{4}-\d{2}-\d{2}$/.test(source.checkedAt), `Missing source verification date: ${item.title}`);
  }
  assert(Array.isArray(record.creators) && record.creators.length, `Missing creator credits: ${item.title}`);
  for (const creator of record.creators) {
    plain(creator.name, 'Creator name');
    assert(roles.has(creator.role), `Unrecognised creator role: ${creator.role}`);
    references(creator, 'creator');
    creditCount += 1;
  }
  assert(states.has(record.serialization.state), `Invalid serialization state: ${item.title}`);
  plain(record.serialization.detail, 'Serialization detail');
  plain(record.serialization.scope, 'Serialization scope');
  assert(/^\d{4}-\d{2}-\d{2}$/.test(record.serialization.checkedAt), `Missing status verification date: ${item.title}`);
  assert(['official', 'reference', 'unknown'].includes(record.serialization.confidence), `Missing status confidence: ${item.title}`);
  if (record.serialization.state === '확인필요') assert.equal(record.serialization.confidence, 'unknown', `Uncertain status must be marked: ${item.title}`);
  references(record.serialization, 'serialization');
  const tagKeys = new Set();
  assert(Array.isArray(record.tags), `Tags must be an array: ${item.title}`);
  if (!record.tags.length) plain(record.researchNote, `${item.title}: unverified tag scope`);
  for (const tag of record.tags) {
    assert(categories.has(tag.category), `Unknown tag category: ${item.title} ${tag.category}`);
    plain(tag.label, 'Tag label');
    assert(['published', 'normalized'].includes(tag.basis), `Unattributed tag basis: ${item.title}`);
    references(tag, 'tag');
    const key = tag.category + '/' + tag.label;
    assert(!tagKeys.has(key), `Duplicate tag: ${item.title} ${tag.label}`);
    tagKeys.add(key);
    assert(!/(절륜|능욕|하드BL|원나잇|리버스|리버시블|다공일수|임신수|성행위|성관계|페티시)/i.test(tag.label), `Unsupported explicit classification: ${item.title}`);
    assert(!(tag.category === 'personality' && /[공수]$/.test(tag.label)), `Use neutral personality labels: ${item.title} ${tag.label}`);
    tagCount += 1;
  }
  for (const brand of record.brands || []) { plain(brand.name, 'Brand name'); references(brand, 'brand'); }
}

const actual = create(classification);
for (const item of data.items) {
  assert(actual.matches(item.id, {}), `Default browsing lost ${item.title}`);
  for (const tag of classification.items[item.id].tags) {
    assert(actual.matches(item.id, { [tag.category]: [actual.keyOf(tag.label)] }), `A work must match its own tag: ${item.title}`);
  }
}

// Independent fixture exercises OR within a category and AND across categories,
// plus disjunctive option counts and old/malformed saved preferences.
const makeRecord = (author, state, tags) => ({ creators: [{ name: author }], serialization: { state }, brands: [], tags: tags.map(([category, label]) => ({ category, label })) });
const fixture = create({ items: {
  a: makeRecord('작가 A', '연재중', [['genre', '현대극'], ['relationship', '재회']]),
  b: makeRecord('작가 B', '완결', [['genre', '판타지/SF'], ['relationship', '재회']]),
  c: makeRecord('작가A', '완결', [['genre', '현대극'], ['relationship', '첫사랑']]),
} });
const key = fixture.keyOf;
const ids = selection => ['a', 'b', 'c'].filter(id => fixture.matches(id, selection));
assert.deepEqual(ids({}), ['a', 'b', 'c']);
assert.deepEqual(ids({ genre: [key('현대극'), key('판타지/SF')] }), ['a', 'b', 'c']);
assert.deepEqual(ids({ genre: [key('현대극')], status: [key('완결')] }), ['c']);
assert.deepEqual(ids({ status: [key('완결')], relationship: [key('재회')] }), ['b']);
assert.deepEqual(ids({ author: [key('작가 A')] }), ['a', 'c']);
assert.equal(fixture.optionsFor('author').length, 2, 'Whitespace aliases must not duplicate authors');
assert.deepEqual(JSON.parse(JSON.stringify(fixture.clean({ genre: ['invalid'], status: 'broken', obsolete: ['x'] }))), {});
let selection = fixture.toggle({}, 'genre', key('현대극'));
selection = fixture.toggle(selection, 'genre', key('판타지/SF'));
assert.equal(fixture.count(selection), 2);
selection = fixture.toggle(selection, 'genre', key('현대극'));
assert.deepEqual(ids(selection), ['b']);
selection = fixture.select(selection, 'status', key('완결'));
selection = fixture.select(selection, 'status', '');
assert(!selection.status, 'Selecting all must remove only that category');
const counts = fixture.counts({ genre: [key('현대극')], status: [key('완결')] });
assert.equal(counts.status.get(key('연재중')), 1, 'Status count should omit its own selection');
assert.equal(counts.status.get(key('완결')), 1);
assert.equal(counts.genre.get(key('현대극')), 1);
assert.equal(counts.genre.get(key('판타지/SF')), 1, 'Genre count should omit its own selection');
assert.equal(fixture.counts({}, ['a']).status.get(key('연재중')), 1, 'Counts must respect reading/search candidates');
const allTags = actual.browse({ category: 'all' });
assert.equal(allTags.length, actual.categories.filter(category => category.kind === 'tags').reduce((total, category) => total + actual.optionsFor(category.id).length, 0), 'Browse all must expose every sourced tag without typing');
assert(allTags.every(tag => categories.has(tag.category)), 'Creators and publication selects are not tag-browser categories');
const popular = actual.browse();
assert.equal(popular.length, Math.min(12, allTags.length));
assert(popular.every((tag, index) => index === 0 || popular[index - 1].count >= tag.count), 'Popular view ranks catalogue frequency');
const alphabetic = actual.browse({ category: 'all', sort: 'alpha' });
assert(alphabetic.every((tag, index) => index === 0 || alphabetic[index - 1].label.localeCompare(tag.label, 'ko-KR') <= 0), 'Alphabetical browsing must be ordered');
const tagIds = tags => Array.from(tags, tag => `${tag.category}/${tag.value}`).sort();
assert.deepEqual(tagIds(actual.browse({ sort: 'alpha' })), tagIds(popular), 'Reordering popular tags must preserve its fixed membership');
assert.deepEqual(tagIds(actual.browse({ category: 'obsolete-category' })), tagIds(popular), 'Old browse preferences should fall back safely');
for (const category of actual.categories.filter(category => category.kind === 'tags')) {
  const options = actual.browse({ category: category.id });
  assert.equal(options.length, actual.optionsFor(category.id).length, `Browse category must be complete: ${category.id}`);
  assert(options.every(option => option.category === category.id));
}
const query = '재 회';
const searchResult = actual.browse({ category: 'all', query });
assert(searchResult.length > 0 && searchResult.every(option => actual.keyOf(option.label).includes(actual.keyOf(query))), 'Optional tag search must respect text normalization');
console.log(`Classification verified: ${data.items.length} works; ${tagCount} sourced tags; ${creditCount} creator credits. Combined filters, counts, author aliases and saved-preference handling passed.`);
console.log(`Tag browsing verified: ${allTags.length} sourced options; popular/category/all views, optional search and alphabetical order passed.`);
