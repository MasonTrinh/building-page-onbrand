// Local web app: which store matches which style, and store management.
// node tools/server.mjs   -> http://localhost:4100   (PORT=... to change)
import {spawn} from 'node:child_process';
import {createReadStream, existsSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {CHOICES_FILE, getAppData, getDataVersion, PROJECTS_FILE, readJson} from './app-data.mjs';

const PORT = Number(process.env.PORT) || 4100;
const ALLOWED_HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
const MAX_BODY = 10000;
const PAGE_FILES = {
  '/': ['tools/app/index.html', 'text/html; charset=utf-8'],
  '/app.css': ['tools/app/app.css', 'text/css; charset=utf-8'],
  '/app.js': ['tools/app/app.js', 'text/javascript; charset=utf-8']
};
const captureStates = new Map(); // store id -> {state: 'capturing' | 'failed', error}

function main() {
  process.chdir(new URL('..', import.meta.url).pathname);
  const server = createServer((request, response) => handle(request, response).catch(error => {
    if (!error.status) console.error(request.method, request.url, error);
    sendJson(response, error.status || 500, {error: error.status ? error.message : 'Máy chủ gặp lỗi, xem data/server.log.'});
  }));
  server.listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));
}

async function handle(request, response) {
  // Only this machine's own page may call: blocks other websites open in the same browser.
  const {host, origin} = request.headers;
  if (!ALLOWED_HOSTS.includes(host) || (origin && !ALLOWED_HOSTS.includes(origin.replace('http://', '')))) throw httpError(403, 'Không được phép.');
  const {pathname} = new URL(request.url, `http://${host}`);
  const route = `${request.method} ${pathname}`;
  const [, storeId, action] = pathname.match(/^\/api\/stores\/([a-z0-9-]+)(?:\/(capture))?$/) || [];
  const [, styleId] = pathname.match(/^\/api\/choices\/([a-z]+)$/) || [];

  if (request.method === 'GET' && PAGE_FILES[pathname]) return sendFile(response, ...PAGE_FILES[pathname]);
  if (request.method === 'GET' && pathname.startsWith('/img/')) return sendShot(response, pathname);
  if (route === 'GET /api/data') return sendJson(response, 200, getAppData(captureStates));
  if (route === 'GET /api/version') return sendJson(response, 200, {version: getDataVersion(captureStates)});
  if (route === 'POST /api/stores') return sendJson(response, 201, addStore(await readBody(request)));
  if (request.method === 'DELETE' && storeId && !action) return sendJson(response, 200, removeStore(storeId));
  if (request.method === 'POST' && action === 'capture') return sendJson(response, 202, captureStore(storeId));
  if (request.method === 'PUT' && styleId) return sendJson(response, 200, saveChoice(styleId, await readBody(request)));
  throw httpError(404, 'Không có địa chỉ này.');
}

function addStore({url, project}) {
  const projects = readJson(PROJECTS_FILE);
  const store = project ? checkRestoredStore(project) : createStore(url);
  if (projects.some(({id}) => id === store.id)) throw httpError(409, 'Store này đã có trong bảng.');
  writeJson(PROJECTS_FILE, [...projects, store]);
  return store;
}

function createStore(input) {
  const address = parseStoreUrl(input);
  const host = address.hostname.replace(/^www\./, '');
  const shortId = host.split('.')[0];
  const isKnownShot = existsSync(`data/shots/${shortId}/measure.json`)
    && new URL(readJson(`data/shots/${shortId}/measure.json`).finalUrl).hostname.replace(/^www\./, '') === host;
  return {id: isKnownShot ? shortId : host.replace(/[^a-z0-9]+/g, '-'), kind: 'new', name: host, url: address.href};
}

function parseStoreUrl(input) {
  const text = String(input || '').trim();
  const address = URL.parse(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  const isPublicHost = address && /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(address.hostname) && !/\.(local|internal|localhost)$/.test(address.hostname);
  if (!isPublicHost || address.port || address.username) throw httpError(400, 'Link chưa đúng. Ví dụ: https://www.glossier.com');
  address.protocol = 'https:';
  return address;
}

function checkRestoredStore({id, kind, name, url, expected}) {
  if (!/^[a-z0-9-]+$/.test(id || '') || !['new', 'known'].includes(kind)) throw httpError(400, 'Store không hợp lệ.');
  return JSON.parse(JSON.stringify({id, kind, name, url: url ? parseStoreUrl(url).href : undefined, expected}));
}

// Only takes the store off the table. Screenshots and answers stay on disk, so adding it back brings the numbers back.
function removeStore(id) {
  const projects = readJson(PROJECTS_FILE);
  const project = findStore(projects, id);
  if (captureStates.get(id)?.state === 'capturing') throw httpError(409, 'Store đang được chụp, đợi xong rồi gỡ.');
  writeJson(PROJECTS_FILE, projects.filter(item => item.id !== id));
  captureStates.delete(id);
  return project;
}

function captureStore(id) {
  const store = findStore(readJson(PROJECTS_FILE), id);
  if (!store.url) throw httpError(400, 'Store này chưa có link.');
  if ([...captureStates.values()].some(({state}) => state === 'capturing')) throw httpError(409, 'Đang chụp một store khác, đợi xong rồi bấm lại.');
  captureStates.set(id, {state: 'capturing'});
  const sitesFile = 'data/capture-now.json';
  writeJson(sitesFile, [{id, url: store.url}]);
  const job = spawn(process.execPath, ['tools/capture.mjs', sitesFile, 'data/shots', id]);
  let output = '';
  job.stdout.on('data', chunk => { output += chunk; });
  job.stderr.on('data', chunk => { output += chunk; });
  job.on('error', error => captureStates.set(id, {state: 'failed', error: error.message}));
  job.on('close', () => {
    if (output.includes('\tOK\t')) return captureStates.delete(id);
    console.error('capture failed', id, output);
    captureStates.set(id, {state: 'failed', error: getCaptureError(output)});
  });
  return {id, state: 'capturing'};
}

function getCaptureError(output) {
  if (/HTTP 4\d\d/.test(output)) return 'Web này chặn công cụ chụp.';
  if (/ERR_NAME_NOT_RESOLVED|ERR_INTERNET|ERR_ADDRESS/.test(output)) return 'Không vào được web. Kiểm tra link hoặc mạng.';
  return 'Chụp không thành công. Chi tiết ở data/server.log.';
}

function saveChoice(styleId, {choice, why}) {
  if (!['', 'Giữ', 'Bỏ', 'Chưa chắc'].includes(choice)) throw httpError(400, 'Lựa chọn không hợp lệ.');
  const choices = existsSync(CHOICES_FILE) ? readJson(CHOICES_FILE) : {};
  choices[styleId] = {choice, why: String(why || '').slice(0, 500)};
  writeJson(CHOICES_FILE, choices);
  return choices[styleId];
}

function sendShot(response, pathname) {
  const [, id, kind] = pathname.match(/^\/img\/([a-z0-9-]+)\/(desktop-top|desktop-full|mobile-top)\.jpg$/) || [];
  const file = `data/shots/${id}/${kind}.jpg`;
  if (!id || !existsSync(file)) throw httpError(404, 'Không có ảnh.');
  sendFile(response, file, 'image/jpeg');
}

function sendFile(response, file, type) {
  response.writeHead(200, {'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff'});
  createReadStream(file).pipe(response);
}

async function readBody(request) {
  let text = '';
  for await (const chunk of request) {
    text += chunk;
    if (text.length > MAX_BODY) throw httpError(413, 'Dữ liệu quá dài.');
  }
  try {
    return JSON.parse(text) || {};
  } catch {
    throw httpError(400, 'Dữ liệu không đọc được.');
  }
}

function findStore(projects, id) {
  const project = projects.find(item => item.id === id);
  if (!project) throw httpError(404, 'Không có store này trong bảng.');
  return project;
}

function sendJson(response, status, value) {
  response.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
  response.end(JSON.stringify(value));
}

function writeJson(path, value) {
  writeFileSync(path, JSON.stringify(value, null, 1));
}

function httpError(status, message) {
  return Object.assign(new Error(message), {status});
}

main();
