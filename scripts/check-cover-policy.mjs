import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const catalogue = vm.createContext({ window: {} });
for (const filename of ['data.js', 'covers.js']) {
  vm.runInContext(await readFile(new URL(filename, root), 'utf8'), catalogue, { filename });
}
const { SHELF_DATA: data, SHELF_COVERS: manifest } = catalogue.window;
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
const phone = device(selections.map(selection => [selection.id, `blob:old-phone-${selection.id}`]));
const tablet = device(selections.map(selection => [selection.id, `blob:old-tablet-${selection.id}`]));
for (const selection of selections) {
  const item = data.items.find(candidate => candidate.id === selection.id);
  assert.equal(phone.currentCover(item).url, selection.url, 'Old phone photo replaced the shared selection');
  assert.equal(tablet.currentCover(item).url, selection.url, 'Old tablet photo replaced the shared selection');
  phone.failedCoverUrls.add(selection.url);
  assert.equal(phone.currentCover(item), null, 'A failed shared image must not silently revert to an old private photo');
}
const ordinary = data.items.find(item => !manifest[item.title]?.shared);
const privateDevice = device([[ordinary.id, 'blob:private-image']]);
assert.equal(privateDevice.currentCover(ordinary).url, 'blob:private-image', 'Other works must retain private image choices');
console.log('Cover policy verified: shared choices match across devices, stale private photos cannot override them, and other private choices remain supported.');

// Load the real manifest with a simulated edit to its filename-only section.
const coverScript = await readFile(new URL('covers.js', root), 'utf8');
const slots = catalogue.window.SHELF_COVER_FILES;
const pending = JSON.parse(await readFile(new URL('covers/pending.json', root), 'utf8'));
for (const item of pending) assert(Object.hasOwn(slots, item.title), `Missing editable filename slot: ${item.title}`);
const slotTitle = Object.keys(slots)[0];
const slotItem = data.items.find(item => item.title === slotTitle);
function configured(files) {
  let settings;
  const window = {};
  Object.defineProperty(window, 'SHELF_COVER_FILES', {
    get: () => settings,
    set: defaults => { settings = { ...defaults, ...files }; },
  });
  vm.runInNewContext(coverScript, { window }, { filename: 'covers.js' });
  return window.SHELF_COVERS;
}
for (const filename of ['', '   ', '../cover.jpg', 'folder/cover.jpg', 'folder\\cover.jpg', 'https://example.com/cover.jpg', 'cover.svg', 'cover.jpg?x=1']) {
  assert.equal(configured({ [slotTitle]: filename })[slotTitle], undefined, `Invalid or empty filename must stay unregistered: ${filename}`);
}
const filename = '내 표지 #1.JPG';
const manualManifest = configured({ [slotTitle]: `  ${filename}  ` });
const manual = manualManifest[slotTitle];
assert.equal(manual.url, './covers/' + encodeURIComponent(filename), 'Filename should be trimmed and URL encoded');
assert.equal(manual.filenameOnly, true);
assert.equal(manual.shared, true);
assert.equal(manual.width, undefined, 'Filename-only covers should use the natural image dimensions');
const manualDevice = device([[slotItem.id, 'blob:old-private-cover']], manualManifest);
assert.equal(manualDevice.currentCover(slotItem).url, manual.url, 'Configured cover should be shared across devices');
manualDevice.failedCoverUrls.add(manual.url);
assert.equal(manualDevice.currentCover(slotItem), null, 'A missing configured file should fall back to the title card');
const protectedTitle = selections[0].title;
assert.equal(JSON.stringify(configured({ [protectedTitle]: 'another.jpg' })[protectedTitle]), JSON.stringify(manifest[protectedTitle]), 'Filename edits must not overwrite existing registered covers');
console.log(`Filename slots verified: ${pending.length} pending works; blanks, local filename encoding, invalid paths, shared priority, and protected covers.`);
