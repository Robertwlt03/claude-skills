// Start: node serve.mjs [port]
// Serves this folder on this computer only. Like a web portal, and unlike Windows and macOS, it
// tells upper and lower case apart, so a wrong file name shows up here and not after the upload.
import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
};
const PACKED = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.wasm', '.glb']);

/** The file behind an address, or null. Hidden files and everything outside stay out of reach. */
function find(folder, path) {
  let place = folder;
  for (const part of decodeURIComponent(path).split('/')) {
    if (part === '' || part.startsWith('.') || /[\\:]/.test(part)) return null;
    const name = readdirSync(place).find((n) => n.normalize() === part.normalize());
    if (!name) return null;
    place = join(place, name);
  }
  return place;
}

/** Starts the server under `prefix` and resolves to it once it listens. Port 0 picks a free one. */
export function serve(folder, { port = 0, prefix = '/' } = {}) {
  const server = createServer((request, response) => {
    try {
      const { pathname } = new URL(request.url, 'http://localhost');
      const inside = pathname.startsWith(prefix) ? pathname.slice(prefix.length) : null;
      const file = inside === null ? null : find(folder, inside || 'index.html');
      if (file === null) throw new Error('not here');
      const type = extname(file).toLowerCase();
      const content = readFileSync(file);
      const packed = PACKED.has(type) && /gzip/.test(request.headers['accept-encoding'] ?? '');
      response.writeHead(200, {
        'content-type': TYPES[type] ?? 'application/octet-stream',
        'cache-control': 'no-cache',
        ...(packed && { 'content-encoding': 'gzip' }),
      });
      response.end(packed ? gzipSync(content) : content);
    } catch {
      response.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
    }
  });
  return new Promise((done, fail) => {
    server.once('error', fail).listen(port, '127.0.0.1', () => done(server));
  });
}

const called = process.argv[1] && realpathSync(process.argv[1]);
if (called === realpathSync(fileURLToPath(import.meta.url))) {
  const server = await serve(dirname(called), { port: Number(process.argv[2] ?? 8080) });
  console.log(`http://localhost:${server.address().port}  Ctrl+C stops it`);
}
