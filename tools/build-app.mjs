// Builds the local report app: style library, projects, evidence. Output holds screenshots, so it is not committed.
// node tools/build-app.mjs
import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {scoreSite} from './score.mjs';

const OUT_DIR = 'output/app';
const library = readJson('knowledge/style-list.vi.json');
const signs = readJson('knowledge/signs.json');

function main() {
  mkdirSync(`${OUT_DIR}/img`, {recursive: true});
  const projects = readJson('data/projects.json').map(buildProject);
  const siteIds = new Set([...library.keep, ...library.waiting].flatMap(style => style.pages).concat(projects.map(p => p.id)));
  const sites = Object.fromEntries([...siteIds].map(id => [id, readSite(id)]));
  const data = {styles: library.keep, waiting: library.waiting, signs, sites, projects};
  writeFileSync(`${OUT_DIR}/index.html`, renderPage(data));
  projects.forEach(({id, expected, results, verdict}) => {
    const top = results.slice(0, 3).map(r => `${r.style} ${r.percent}%`).join(', ');
    console.log(id.padEnd(13), (verdict ? `${verdict.level} ${verdict.style}` : 'no distinct style').padEnd(24), top, expected ? `| expected ${expected}` : '');
  });
}

function buildProject(project) {
  copyFileSync(`data/shots/${project.id}/mobile-top.jpg`, `${OUT_DIR}/img/${project.id}-mobile.jpg`);
  const {dom, pixels} = readJson(`data/shots/${project.id}/measure.json`).viewports.desktop;
  const facts = {
    fonts: dom.fonts.slice(0, 3),
    colors: getDistinctColors(pixels.topColors),
    wordsPerScreen: Math.round(dom.wordsPerScreen),
    saturated: pixels.saturated,
    brokenImages: dom.brokenImages?.count ?? dom.brokenImages ?? null
  };
  return {...project, facts, ...scoreSite(project.id, library.keep, signs)};
}

function readSite(id) {
  copyFileSync(`data/shots/${id}/desktop-top.jpg`, `${OUT_DIR}/img/${id}.jpg`);
  copyFileSync(`data/shots/${id}/desktop-full.jpg`, `${OUT_DIR}/img/${id}-full.jpg`);
  const {finalUrl, viewedAt} = readJson(`data/shots/${id}/measure.json`);
  return {name: library.names[id], url: finalUrl, day: viewedAt.slice(0, 10).split('-').reverse().join('/')};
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

function renderPage(data) {
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  return readFileSync('tools/app/index.html', 'utf8')
    .replace('/*STYLE*/', () => readFileSync('tools/app/app.css', 'utf8'))
    .replace('/*DATA*/', () => `const DATA=${json};`)
    .replace('/*SCRIPT*/', () => readFileSync('tools/app/app.js', 'utf8'));
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

main();
