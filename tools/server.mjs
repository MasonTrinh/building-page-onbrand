// Live, read-only report: which store matches which style. The open tab follows the files on disk.
// node tools/server.mjs   -> http://localhost:4100   (PORT=... to change)
import {createReadStream, existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {getAppData, getAppVersion, getDataVersion} from './app-data.mjs';

const PORT = Number(process.env.PORT) || 4100;
const ALLOWED_HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
const PAGE_FILES = {
  '/': ['tools/app/index.html', 'text/html; charset=utf-8'],
  '/app.css': ['tools/app/app.css', 'text/css; charset=utf-8'],
  '/product.js': ['tools/app/product.js', 'text/javascript; charset=utf-8'],
  '/review.js': ['tools/app/review.js', 'text/javascript; charset=utf-8'],
  '/app.js': ['tools/app/app.js', 'text/javascript; charset=utf-8']
};

function main() {
  process.chdir(new URL('..', import.meta.url).pathname);
  createServer(handle).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));
}

function handle(request, response) {
  const {host} = request.headers;
  if (!ALLOWED_HOSTS.includes(host) || request.method !== 'GET') return sendJson(response, 403, {error: 'Not allowed.'});
  const {pathname} = new URL(request.url, `http://${host}`);
  try {
    if (PAGE_FILES[pathname]) return sendFile(response, ...PAGE_FILES[pathname]);
    if (pathname.startsWith('/img/')) return sendShot(response, pathname);
    if (pathname.startsWith('/source/')) return sendSource(response, pathname);
    if (pathname.startsWith('/review/')) return sendBlindPicture(response, pathname);
    if (pathname.startsWith('/product/')) return sendProduct(response, pathname);
    if (pathname === '/api/data') return sendJson(response, 200, getAppData());
    if (pathname === '/api/version') return sendJson(response, 200, {version: getDataVersion(), appVersion: getAppVersion()});
    return sendJson(response, 404, {error: 'No such address.'});
  } catch (error) {
    // A file caught half written lands here too; the page asks again a few seconds later.
    console.error(new Date().toISOString(), pathname, error);
    return sendJson(response, 500, {error: 'Could not read the data, see data/server.log.'});
  }
}

function sendShot(response, pathname) {
  const [, id, kind] = pathname.match(/^\/img\/([a-z0-9-]+)\/(desktop-top|desktop-full|mobile-top|mobile-full)\.jpg$/) || [];
  const file = `data/shots/${id}/${kind}.jpg`;
  if (!id || !existsSync(file)) return sendJson(response, 404, {error: 'No image.'});
  return sendFile(response, file, 'image/jpeg');
}

// Small copies of the pictures found on a brand's site.
function sendSource(response, pathname) {
  const [, id, name] = pathname.match(/^\/source\/([a-z0-9-]+)\/([\w-]+)\.jpg$/) || [];
  const file = `data/sources/${id}/thumbs/${name}.jpg`;
  if (!id || !existsSync(file)) return sendJson(response, 404, {error: 'No image.'});
  return sendFile(response, file, 'image/jpeg');
}

// The unnamed crops a reviewer had to sort into real and imitation.
function sendBlindPicture(response, pathname) {
  const [, id, round, name] = pathname.match(/^\/review\/([a-z0-9-]+)\/(\d+)\/(\d+)\.jpg$/) || [];
  const file = `data/review/${id}/${round}/blind/${name}.jpg`;
  if (!id || !existsSync(file)) return sendJson(response, 404, {error: 'No image.'});
  return sendFile(response, file, 'image/jpeg');
}

// Things made for a brand, kept in the gitignored products/ folder.
function sendProduct(response, pathname) {
  const [, id, type, picture] = pathname.match(/^\/product\/([a-z0-9-]+)\/([a-z-]+?)(\/picture|\/picture-mobile)?$/) || [];
  const file = `products/${id}/${type}/${{'/picture': 'page-desktop.jpg', '/picture-mobile': 'page-mobile.jpg'}[picture] || 'index.html'}`;
  if (!id || !existsSync(file)) return sendJson(response, 404, {error: 'Not made yet.'});
  return sendFile(response, file, picture ? 'image/jpeg' : 'text/html; charset=utf-8');
}

function sendFile(response, file, type) {
  response.writeHead(200, {'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff'});
  createReadStream(file).pipe(response);
}

function sendJson(response, status, value) {
  response.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
  response.end(JSON.stringify(value));
}

main();
