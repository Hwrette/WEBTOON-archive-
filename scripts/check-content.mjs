import { readFile, readdir, realpath } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const context = vm.createContext({ window: {} });
for (const filename of ['data.js', 'covers.js']) {
  vm.runInContext(await readFile(new URL(filename, root), 'utf8'), context, { filename });
}
const { SHELF_DATA: data, SHELF_COVERS: covers } = context.window;
assert(data && covers, 'Catalogue and cover manifest must load');
assert.equal(new Set(data.items.map(item => item.id)).size, data.items.length, 'Duplicate item IDs');
assert.equal(new Set(data.items.map(item => item.title)).size, data.items.length, 'Duplicate titles');
assert.equal(data.uniqueTitleCount, data.items.length, 'Catalogue count is stale');
assert.equal(data.sourceEntryCount - data.duplicateEntryCount + (data.splitEntryCount || 0) + (data.addedEntryCount || 0), data.items.length, 'Raw records, duplicates, split records, and added works must reconcile');
const groups = new Set(data.groups.map(group => group.id));
for (const item of data.items) {
  assert(item.title.trim(), `Missing title for ${item.id}`);
  assert(item.groups.length && item.groups.every(group => groups.has(group)), `Invalid group for ${item.id}`);
  if (item.aliases) assert(item.aliases.every(alias => typeof alias === 'string' && alias.trim()), `Invalid title alias for ${item.id}`);
  if (item.exactAliases) assert(item.exactAliases.every(alias => typeof alias === 'string' && alias.trim()), `Invalid combined-title alias for ${item.id}`);
}
for (const group of data.groups) assert.equal(data.groupCounts[group.id], data.items.filter(item => item.groups.includes(group.id)).length, `Stale group count: ${group.id}`);
const files = new Set();
const coverRoot = await realpath(new URL('covers/', root));
const filenameSlots = context.window.SHELF_COVER_FILES || {};
for (const [title, filename] of Object.entries(filenameSlots)) {
  assert(data.items.some(item => item.title === title), `Unknown filename slot: ${title}`);
  assert.equal(typeof filename, 'string', `Filename must be text: ${title}`);
  if (!filename.trim()) continue;
  assert(/^[^/\\\u0000-\u001f\u007f]+\.(?:jpe?g|png|webp|gif|avif)$/i.test(filename.trim()), `Use only an image filename from covers/: ${title}`);
}
for (const [title, cover] of Object.entries(covers)) {
  const item = data.items.find(candidate => candidate.title === title);
  assert(item, `Cover title is absent from catalogue: ${title}`);
  assert.equal(cover.type, 'webtoon', `Cover must be a verified webtoon: ${title}`);
  assert(cover.source?.trim(), `Cover source is missing: ${title}`);
  if (cover.filenameOnly === true) {
    assert(filenameSlots[title]?.trim(), `Missing configured filename: ${title}`);
    assert.equal(cover.url, './covers/' + encodeURIComponent(filenameSlots[title].trim()), `Unexpected filename path: ${title}`);
    assert.equal(cover.shared, true, `Configured cover must be shared: ${title}`);
  } else {
    assert(new RegExp(`^\\./covers/${item.id}\\.(jpg|jpeg|png|webp|avif|gif)$`).test(cover.url), `Cover must use its local item filename: ${title}`);
  }
  const path = await realpath(new URL(cover.url, root));
  assert(path.startsWith(coverRoot + sep), `Cover path escapes directory: ${title}`);
  assert(!files.has(path), `Duplicate cover path: ${title}`);
  files.add(path);
  const bytes = await readFile(path);
  if (cover.filenameOnly !== true) {
    assert(Number.isInteger(cover.width) && cover.width > 0 && Number.isInteger(cover.height) && cover.height > 0, `Missing image dimensions: ${title}`);
    assert.equal(cover.revision, createHash('sha256').update(bytes).digest('hex').slice(0, 12), `Stale image revision: ${title}`);
  }
  assert(bytes.length >= 100 && bytes.length < 12 * 1024 * 1024, `Invalid image size: ${title}`);
  const extension = cover.url.split('.').at(-1).toLowerCase();
  const signatures = {
    jpg: bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
    jpeg: bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
    png: bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    webp: bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP',
    gif: ['GIF87a', 'GIF89a'].includes(bytes.toString('ascii', 0, 6)),
    avif: bytes.toString('ascii', 4, 8) === 'ftyp' && bytes.toString('ascii', 8, 32).includes('avif'),
  };
  assert(signatures[extension], `Image format does not match extension: ${title}`);
}
for (const name of await readdir(coverRoot)) {
  if (/^book-\d{3}\./.test(name)) assert(files.has(resolve(coverRoot, name)), `Unreferenced image: ${name}`);
}
const selections = JSON.parse(await readFile(new URL('covers/user-selections.json', root), 'utf8'));
assert.equal(selections.version, 1, 'Unknown shared selection format');
assert(Array.isArray(selections.items) && selections.items.length > 0, 'Shared selections are missing');
assert.equal(new Set(selections.items.map(selection => selection.id)).size, selections.items.length, 'Duplicate shared selections');
for (const selection of selections.items) {
  const item = data.items.find(candidate => candidate.id === selection.id);
  assert(item, `Shared selection item is missing: ${selection.id}`);
  const cover = covers[item.title];
  assert.equal(cover?.shared, true, `User-selected cover must have shared priority: ${item.title}`);
  assert.equal(cover.url, selection.url, `User-selected cover path changed: ${item.title}`);
  assert.equal(cover.width, selection.width, `User-selected cover width changed: ${item.title}`);
  assert.equal(cover.height, selection.height, `User-selected cover height changed: ${item.title}`);
  const bytes = await readFile(new URL(selection.url, root));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), selection.sha256, `User-selected original image was replaced: ${item.title}`);
}
console.log(`Content verified: ${data.items.length} titles; ${files.size} local webtoon images; no external image URLs.`);
console.log(`User selections verified: ${selections.items.length} unchanged original files with shared priority.`);
