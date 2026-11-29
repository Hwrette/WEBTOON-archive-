import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const catalogue = vm.createContext({ window: {} });
for (const filename of ['data.js', 'cover-metadata.js', 'covers.js']) {
  vm.runInContext(await readFile(new URL(filename, root), 'utf8'), catalogue, { filename });
}
const { SHELF_DATA: data, SHELF_COVERS: manifest, SHELF_COVER_METADATA: metadata, SHELF_COVER_FILES: slots } = catalogue.window;
const selections = JSON.parse(await readFile(new URL('covers/user-selections.json', root), 'utf8')).items;
const app = await readFile(new URL('app.js', root), 'utf8');
const start = app.indexOf('  function currentCover(item) {');
const end = app.indexOf('  function updateCoverInfo()', start);
assert(start >= 0 && end > start, 'Could not find the production cover-selection function');

// Execute the actual selection function with independent device storage maps.
function device(saved, covers = manifest) {
  const context = vm.createContext({
    coverManifest: covers,
    customCoverUrls: new Map(saved),
    failedCoverUrls: new Set(),
  });
  vm.runInContext(app.slice(start, end), context, { filename: 'app.js:currentCover' });
  return context;
}
const sharedItems = data.items.filter(item => manifest[item.title]?.shared);
const phone = device(sharedItems.map(item => [item.id, `blob:old-phone-${item.id}`]));
const tablet = device(sharedItems.map(item => [item.id, `blob:old-tablet-${item.id}`]));
for (const item of sharedItems) {
  const url = manifest[item.title].url;
  assert.equal(phone.currentCover(item).url, url, 'Old phone photo replaced the configured shared cover');
  assert.equal(tablet.currentCover(item).url, url, 'Old tablet photo replaced the configured shared cover');
  phone.failedCoverUrls.add(url);
  assert.equal(phone.currentCover(item), null, 'A failed shared image must not silently revert to an old private photo');
}
const ordinary = data.items.find(item => !manifest[item.title]?.shared) || data.items[0];
const privateManifest = { ...manifest };
delete privateManifest[ordinary.title];
const privateDevice = device([[ordinary.id, 'blob:private-image']], privateManifest);
assert.equal(privateDevice.currentCover(ordinary).url, 'blob:private-image', 'Works without a shared cover must retain private image choices');
console.log('Cover policy verified: active shared choices match across devices, stale private photos cannot override them, and private choices remain supported.');

// Load the real compiler with simulated edits to the single filename list.
const coverScript = await readFile(new URL('covers.js', root), 'utf8');
const metadataSnapshot = JSON.stringify(metadata);
for (const item of data.items) assert(Object.hasOwn(slots, item.title), `Missing editable filename slot: ${item.title}`);
assert.equal(Object.keys(slots).length, data.items.length, 'The filename list must contain every work exactly once');
const pending = JSON.parse(await readFile(new URL('covers/pending.json', root), 'utf8'));
const slotItem = data.items.find(item => !metadata[item.title] && pending.some(candidate => candidate.title === item.title));
assert(slotItem, 'A previously unregistered work is needed to verify filename additions');
const slotTitle = slotItem.title;
function configured(files) {
  let settings;
  const window = { SHELF_COVER_METADATA: metadata };
  Object.defineProperty(window, 'SHELF_COVER_FILES', {
    get: () => settings,
    set: defaults => { settings = { ...defaults, ...files }; },
  });
  vm.runInNewContext(coverScript, { window }, { filename: 'covers.js' });
  return window.SHELF_COVERS;
}
for (const filename of ['', '   ', './covers/', './covers/   ', 'cover.jpg', '../cover.jpg', './covers/../cover.jpg', './covers/folder/cover.jpg', './covers/folder\\cover.jpg', 'https://example.com/cover.jpg', './covers/cover.svg', './covers/cover.jpg?x=1']) {
  assert.equal(configured({ [slotTitle]: filename })[slotTitle], undefined, `Invalid or empty filename must stay unregistered: ${filename}`);
}
const filename = '내 표지 #1%원본.JPG';
const manualManifest = configured({ [slotTitle]: `./covers/  ${filename}  ` });
const manual = manualManifest[slotTitle];
assert.equal(manual.url, './covers/' + encodeURIComponent(filename), 'Filename should be trimmed and URL encoded');
assert.equal(manual.filenameOnly, true);
assert.equal(manual.shared, true);
assert.equal(manual.width, undefined, 'Filename-only covers should use the natural image dimensions');
const manualDevice = device([[slotItem.id, 'blob:old-private-cover']], manualManifest);
assert.equal(manualDevice.currentCover(slotItem).url, manual.url, 'Configured cover should be shared across devices');
manualDevice.failedCoverUrls.add(manual.url);
assert.equal(manualDevice.currentCover(slotItem), null, 'A missing configured file should fall back to the title card');

// A user can replace or clear an existing selection without modifying its preserved original.
const selectedItem = data.items.find(item => item.title === selections[0].title);
const original = metadata[selectedItem.title];
const replacementManifest = configured({ [selectedItem.title]: './covers/replacement.JPG' });
const replacement = replacementManifest[selectedItem.title];
assert.equal(replacement.url, './covers/replacement.JPG');
assert.equal(replacement.filenameOnly, true);
assert.equal(replacement.shared, true);
const replacementDevice = device([[selectedItem.id, 'blob:old-private-cover']], replacementManifest);
assert.equal(replacementDevice.currentCover(selectedItem).url, replacement.url, 'An explicit filename edit must replace the old shared selection');
const clearedManifest = configured({ [selectedItem.title]: './covers/' });
assert.equal(clearedManifest[selectedItem.title], undefined, 'An empty filename must clear an existing cover');
assert.equal(device([], clearedManifest).currentCover(selectedItem), null, 'A cleared cover should show its title card');
assert.equal(device([[selectedItem.id, 'blob:private-image']], clearedManifest).currentCover(selectedItem).url, 'blob:private-image', 'Clearing a shared cover must preserve independent private images');
const originalPath = './covers/' + decodeURIComponent(original.url.slice('./covers/'.length));
assert.equal(JSON.stringify(configured({ [selectedItem.title]: originalPath })[selectedItem.title]), JSON.stringify(original), 'Restoring the original filename must restore its recorded dimensions, revision, and shared policy');
assert.equal(JSON.stringify(metadata), metadataSnapshot, 'Filename edits must never mutate stored original metadata');
console.log(`Filename settings verified: ${data.items.length} works; additions, replacements, clearing, filename encoding, shared priority, and preserved metadata.`);
