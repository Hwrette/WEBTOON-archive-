import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    host: { type: 'string', default: '0.0.0.0' },
    port: { type: 'string', default: '3000' },
    strictPort: { type: 'boolean', default: true },
  },
});
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port');
const root = new URL('../', import.meta.url);
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/experience.css', ['experience.css', 'text/css; charset=utf-8']],
  ['/motion.js', ['motion.js', 'text/javascript; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/data.js', ['data.js', 'text/javascript; charset=utf-8']],
  ['/profiles.js', ['profiles.js', 'text/javascript; charset=utf-8']],
  ['/profiles.css', ['profiles.css', 'text/css; charset=utf-8']],
  ['/classification.js', ['classification.js', 'text/javascript; charset=utf-8']],
  ['/filters.js', ['filters.js', 'text/javascript; charset=utf-8']],
  ['/filters.css', ['filters.css', 'text/css; charset=utf-8']],
  ['/covers.js', ['covers.js', 'text/javascript; charset=utf-8']],
  ['/cover-metadata.js', ['cover-metadata.js', 'text/javascript; charset=utf-8']],
  ['/favicon.svg', ['favicon.svg', 'image/svg+xml']],
]);

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch (_) { response.writeHead(400).end('Invalid URL'); return; }
  const assetMatch = /^\/covers\/([^/\\\u0000-\u001f\u007f]+\.(jpg|jpeg|png|webp|avif|gif))$/i.exec(pathname);
  const imageTypes = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif' };
  const file = files.get(pathname) || (assetMatch ? [`covers/${encodeURIComponent(assetMatch[1])}`, imageTypes[assetMatch[2].toLowerCase()]] : null);
  if (!file) { response.writeHead(404).end('Not found'); return; }
  try {
    const body = await readFile(fileURLToPath(new URL(file[0], root)));
    response.writeHead(200, { 'Content-Type': file[1], 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end('Could not read file');
  }
});
server.on('error', error => { console.error(error.message); process.exitCode = 1; });
server.listen(port, values.host, () => console.log(`Bookshelf ready at http://${values.host}:${port}`));
