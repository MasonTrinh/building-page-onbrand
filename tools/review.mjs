// Prepares the material that the reviewers of a built page work from. The maker never writes the verdicts.
// node tools/review.mjs <brand-id> <round> [folder=loyalty-page]     needs `node tools/server.mjs` running
// Writes data/review/<id>/<round>/: real/, page/, blind/, page-text.txt, program.txt, measured.json. Which blind picture is which goes to data/review/<id>/keys/<round>.json.
import {execFileSync} from 'node:child_process';
import {copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {launchBrowser} from './browser.mjs';

const BLIND_PER_SIDE = 6;
const BLIND_WINDOW = {width: 1000, height: 700}; // cut from 1440 px wide shots
const WHOLE_PAGE = {...process.env, MAX_SHOT_HEIGHT: '30000'}; // reviewers must see the end of the page too
const [id, round, folder = 'loyalty-page'] = process.argv.slice(2);
const madeId = `made-${id}-${round}`; // captured and scored like a store, never listed as one
const roundDir = `data/review/${id}/${round}`;
const url = `http://localhost:4100/product/${id}/${folder}`;

async function main() {
  if (!id || !round) throw new Error('usage: node tools/review.mjs <brand-id> <round> [folder]');
  ['real', 'page', 'blind'].forEach(name => { rmSync(`${roundDir}/${name}`, {recursive: true, force: true}); mkdirSync(`${roundDir}/${name}`, {recursive: true}); });
  mkdirSync(`data/review/${id}/keys`, {recursive: true});
  // Step 1: capture the built page with the same machine as the real site
  capturePage();
  // Step 2: the same tiles for both, plus the phone view
  copyTiles(id, 'real');
  copyTiles(madeId, 'page');
  copyFileSync(`products/${id}/loyalty-page/program.txt`, `${roundDir}/program.txt`);
  // Step 3: what the page says and uses
  const used = await readPage();
  writeFileSync(`${roundDir}/page-text.txt`, used.text);
  writeFileSync(`${roundDir}/measured.json`, JSON.stringify(compare(used), null, 1));
  // Step 4: mixed crops without names
  cutBlindPictures();
  console.log(`${id} round ${round} ready`);
  process.exit(0);
}

function capturePage() {
  const listFile = `${roundDir}/capture-list.json`;
  writeFileSync(listFile, JSON.stringify([{id: madeId, url}]));
  const result = execFileSync('node', ['tools/capture.mjs', listFile, 'data/shots', madeId], {encoding: 'utf8', env: WHOLE_PAGE});
  if (!result.includes('\tOK\t')) throw new Error(result);
  rmSync(listFile);
  execFileSync('node', ['tools/cut-tiles.mjs', madeId], {env: WHOLE_PAGE});
}

function copyTiles(siteId, name) {
  cpSync(`data/tiles/${siteId}`, `${roundDir}/${name}`, {recursive: true});
  copyFileSync(`data/shots/${siteId}/mobile-full.jpg`, `${roundDir}/${name}/mobile.jpg`);
}

// Compares computed styles, so a wrong font, colour or corner does not depend on anyone's eyes.
function compare({fonts, backgrounds, radii, sizes}) {
  const brand = readJson(`data/sources/${id}/brand.json`);
  const pages = Object.values(brand.pages);
  const real = readJson(`data/shots/${id}/measure.json`).viewports.desktop.dom;
  const made = readJson(`data/shots/${madeId}/measure.json`).viewports.desktop.dom;
  const realColors = new Set(pages.flatMap(page => page.backgrounds.map(([color]) => color)));
  const realRadii = new Set(Object.keys({...real.buttons.radius, ...real.panels.radius, ...real.media.radius}));
  return {
    fonts: {real: real.fonts, page: made.fonts, all: fonts},
    largestText: {real: real.largestText, page: made.largestText},
    bodySize: {real: real.bodySize, page: made.bodySize},
    wordsPerScreen: {real: real.wordsPerScreen, page: made.wordsPerScreen},
    uppercaseShare: {real: real.uppercaseShare, page: made.uppercaseShare},
    centeredTextShare: {real: real.centeredTextShare, page: made.centeredTextShare},
    buttons: {real: real.buttons, page: made.buttons},
    panels: {real: real.panels, page: made.panels},
    gradients: {real: real.gradients, page: made.gradients},
    sizesOnPage: sizes,
    backgroundsNotOnRealSite: backgrounds.filter(([color]) => !realColors.has(color)),
    radiiOnPage: radii,
    radiiNotOnRealHome: radii.filter(([radius]) => !realRadii.has(radius))
  };
}

async function readPage() {
  const browser = await launchBrowser();
  const page = await (await browser.newContext({viewport: {width: 1440, height: 900}})).newPage();
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  const used = await page.evaluate(() => {
    const count = values => Object.entries(values.reduce((counts, value) => ({...counts, [value]: (counts[value] || 0) + 1}), {})).sort((one, other) => other[1] - one[1]);
    const elements = [...document.body.querySelectorAll('*')].filter(element => element.checkVisibility() && element.getBoundingClientRect().width > 1);
    const style = (list, name) => count(list.map(element => getComputedStyle(element)[name]));
    const withText = elements.filter(element => [...element.childNodes].some(node => node.nodeType === 3 && node.textContent.trim()));
    // What a click would reveal counts as said on the page
    document.querySelectorAll('details').forEach(details => { details.open = true; });
    document.querySelectorAll('main [hidden]').forEach(element => { element.hidden = false; });
    return {
      fonts: style(withText, 'fontFamily'),
      sizes: style(withText, 'fontSize'),
      backgrounds: style(elements, 'backgroundColor').filter(([color]) => color !== 'rgba(0, 0, 0, 0)'),
      radii: style(elements, 'borderTopLeftRadius'),
      text: document.body.innerText
    };
  });
  await browser.close();
  return used;
}

function cutBlindPictures() {
  const pictures = [...pickWindows(id, 'real'), ...pickWindows(madeId, 'page')].map(picture => ({...picture, order: Math.random()})).sort((one, other) => one.order - other.order);
  const key = {};
  pictures.forEach(({siteId, side, x, y}, index) => {
    const name = String(index + 1).padStart(2, '0');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `data/shots/${siteId}/desktop-full.jpg`, '-vf', `crop=${BLIND_WINDOW.width}:${BLIND_WINDOW.height}:${x}:${y}`, '-map_metadata', '-1', '-q:v', '4', `${roundDir}/blind/${name}.jpg`]);
    key[name] = {side, x, y};
  });
  writeFileSync(`data/review/${id}/keys/${round}.json`, JSON.stringify(key, null, 1));
}

// Even steps down the page, left and right in turn. The footer is left out because it names the page as a concept.
function pickWindows(siteId, side) {
  const {pageHeight, shotCut} = readJson(`data/shots/${siteId}/measure.json`).viewports.desktop;
  const footer = shotCut ? 0 : 500;
  const last = Math.max(0, (shotCut ? 7000 : pageHeight) - footer - BLIND_WINDOW.height);
  return Array.from({length: BLIND_PER_SIDE}, (_, index) => ({siteId, side, x: index % 2 ? 440 : 0, y: Math.round(last * index / (BLIND_PER_SIDE - 1))}));
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

main();
