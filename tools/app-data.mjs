// Everything the report app shows, read fresh from disk on each request.
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {parse} from 'node:path';
import {scoreSite} from './score.mjs';
import {getReview} from './review-data.mjs';

const PROJECTS_FILE = 'data/projects.json';
const PRODUCTS_FILE = 'products/products.json';
const KNOWLEDGE_DIR = 'knowledge/styles';
const MAX_SHOT_HEIGHT = 7000;
const LIBRARY_FILE = 'knowledge/style-list.json';
const SIGNS_FILE = 'knowledge/signs.json';

export function getAppData() {
  const library = readJson(LIBRARY_FILE);
  const signs = readJson(SIGNS_FILE);
  const projects = readJson(PROJECTS_FILE).map(project => getProject(project, library.keep, signs));
  const siteIds = new Set(library.keep.flatMap(style => [...style.pages, ...style.checkedOn]).concat(projects.map(({id}) => id)));
  const sites = Object.fromEntries([...siteIds].map(id => [id, getSite(id, library.names, projects)]));
  const styles = library.keep.map(style => ({...style, knowledge: getKnowledge(style.id)}));
  styles.flatMap(({knowledge}) => knowledge?.rules || []).forEach(({example}) => {
    if (example) sites[example.site] ??= getSite(example.site, library.names, projects);
  });
  const products = getProducts(library.keep, signs);
  products.forEach(({id, name, url}) => { sites[id] ??= getSite(id, library.names, [{id, name, url}]); });
  products.flatMap(({name, review}) => (review?.rounds || []).map(({madeId}) => ({id: madeId, name}))).forEach(({id, name}) => { sites[id] ??= getSite(id, library.names, [{id, name, url: ''}]); });
  return {version: getDataVersion(), products, reviewerTest: readIfThere('data/review/reviewer-test.json'), families: library.families, styles, dropped: library.dropped, signs, sites, projects};
}

// Changes when any store, capture, answer or style changes.
export function getDataVersion() {
  const answerFiles = readdirSync('data/answers', {recursive: true}).filter(name => name.endsWith('.json')).map(name => `data/answers/${name}`);
  const shotFiles = readJson(PROJECTS_FILE).map(({id}) => `data/shots/${id}/measure.json`).filter(file => existsSync(file));
  const reviewFiles = existsSync('data/review') ? readdirSync('data/review', {recursive: true}).filter(name => name.endsWith('.json')).map(name => `data/review/${name}`) : [];
  const productFiles = readProducts().flatMap(({id, type}) => [`products/${id}/${type}/page-desktop.jpg`, `products/${id}/${type}/report.json`, `data/shots/${id}/measure.json`]).filter(file => existsSync(file));
  const files = [PROJECTS_FILE, LIBRARY_FILE, SIGNS_FILE, ...answerFiles, ...reviewFiles, ...shotFiles, ...productFiles, ...[PRODUCTS_FILE].filter(file => existsSync(file)), ...readdirSync(KNOWLEDGE_DIR).map(name => `${KNOWLEDGE_DIR}/${name}`)];
  return `${files.map(file => statSync(file).mtimeMs).reduce((sum, time) => sum + time, 0)}-${files.length}`;
}

// Changes when the page itself changes, so the open tab can reload once.
export function getAppVersion() {
  return ['index.html', 'app.css', 'app.js', 'product.js', 'review.js'].map(name => statSync(`tools/app/${name}`).mtimeMs).join('-');
}

// What the workshop has made or is making. `number` never changes, so a product can be called by it. These brands are kept apart from the stores being scored.
function getProducts(styles, signs) {
  return readProducts().map(({id, number, name, type, url}) => ({
    ...getProject({id, name, type, url}, styles, signs),
    number,
    isMade: isMade(id, type),
    hasMoreBlocks: existsSync(`products/${id}/more-blocks/index.html`),
    report: readIfThere(`products/${id}/${type}/report.json`),
    design: readIfThere(`data/answers/${id}/design.json`),
    pictures: getPictures(id),
    review: getReview(id, styles, signs)
  }));
}

// Pictures taken from the brand's site, with the page each one was found on.
function getPictures(id) {
  const folder = `data/sources/${id}`;
  if (!existsSync(`${folder}/thumbs`)) return [];
  const listed = readIfThere(`${folder}/brand.json`)?.images.map(({file, page}) => [parse(file).name, page])
    || readIfThere(`${folder}/img.json`)?.map(({k, page}) => [String(k).padStart(2, '0'), page]) || [];
  const pages = Object.fromEntries(listed);
  return readdirSync(`${folder}/thumbs`).map(name => parse(name).name).sort().map(name => ({name, page: pages[name] || 'home'}));
}

function readProducts() {
  return existsSync(PRODUCTS_FILE) ? readJson(PRODUCTS_FILE).map(product => ({type: 'loyalty-page', ...product})) : [];
}

// A page counts as made once it has been checked, because the check takes its picture.
function isMade(id, type) {
  return ['index.html', 'page-desktop.jpg'].every(file => existsSync(`products/${id}/${type}/${file}`));
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function readIfThere(path) {
  return existsSync(path) ? readJson(path) : null;
}

function getProject(project, styles, signs) {
  if (!existsSync(`data/shots/${project.id}/measure.json`)) return {...project, state: 'waiting'};
  const readers = ['a', 'b'].filter(scorer => existsSync(`data/answers/${project.id}/${scorer}.json`)).length;
  if (readers < 2) return {...project, state: 'reading', readers};
  return {...project, state: 'ready', facts: getFacts(project.id), ...scoreSite(project.id, styles, signs)};
}

function getKnowledge(styleId) {
  const file = `${KNOWLEDGE_DIR}/${styleId}.json`;
  return existsSync(file) ? readJson(file) : null;
}

function getFacts(id) {
  const {dom, pixels} = readJson(`data/shots/${id}/measure.json`).viewports.desktop;
  return {
    fonts: dom.fonts.slice(0, 3),
    colors: getDistinctColors(pixels.topColors),
    wordsPerScreen: Math.round(dom.wordsPerScreen),
    saturated: pixels.saturated
  };
}

function getSite(id, names, projects) {
  const project = projects.find(item => item.id === id);
  const file = `data/shots/${id}/measure.json`;
  const {finalUrl, viewedAt, viewports} = existsSync(file) ? readJson(file) : {finalUrl: project.url, viewedAt: ''};
  const shotHeight = !viewports ? null : viewports.desktop.shotCut ? MAX_SHOT_HEIGHT : viewports.desktop.pageHeight;
  return {name: names[id] || project?.name || id, url: finalUrl, shotHeight, day: viewedAt.slice(0, 10).split('-').reverse().join('/')};
}

function getDistinctColors(topColors) {
  return topColors.reduce((kept, {rgb, share}) => {
    const color = rgb.split(',').map(Number);
    const same = kept.find(item => Math.hypot(...item.color.map((part, i) => part - color[i])) < 40);
    if (same) same.share += share;
    else kept.push({color, share});
    return kept;
  }, []).slice(0, 6);
}
