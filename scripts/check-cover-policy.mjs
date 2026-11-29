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
function device(saved) {
  const context = vm.createContext({
    coverManifest: manifest,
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
