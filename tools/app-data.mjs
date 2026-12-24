// Everything the report app shows, read fresh from disk on each request.
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {scoreSite} from './score.mjs';

export const PROJECTS_FILE = 'data/projects.json';
export const CHOICES_FILE = 'data/style-choices.json';
const LIBRARY_FILE = 'knowledge/style-list.vi.json';
const SIGNS_FILE = 'knowledge/signs.json';

export function getAppData(captureStates) {
  const library = readJson(LIBRARY_FILE);
  const signs = readJson(SIGNS_FILE);
  const projects = readJson(PROJECTS_FILE).map(project => getProject(project, library.keep, signs, captureStates));
  const siteIds = new Set([...library.keep, ...library.waiting].flatMap(style => style.pages).concat(projects.map(({id}) => id)));
  const sites = Object.fromEntries([...siteIds].map(id => [id, getSite(id, library.names, projects)]));
  const choices = existsSync(CHOICES_FILE) ? readJson(CHOICES_FILE) : {};
  return {version: getDataVersion(captureStates), styles: library.keep, waiting: library.waiting, signs, sites, projects, choices};
}

// Changes when any store, answer or style changes. Style choices are left out: the page that saves them already shows them.
export function getDataVersion(captureStates) {
  const answerFiles = readdirSync('data/answers', {recursive: true}).filter(name => name.endsWith('.json')).map(name => `data/answers/${name}`);
  const files = [PROJECTS_FILE, LIBRARY_FILE, SIGNS_FILE, ...answerFiles, 'data/shots'];
  return `${files.map(file => statSync(file).mtimeMs).reduce((sum, time) => sum + time, 0)}-${files.length}-${JSON.stringify([...captureStates])}`;
}

export function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function getProject(project, styles, signs, captureStates) {
  const capture = captureStates.get(project.id);
  if (capture) return {...project, state: capture.state, error: capture.error};
  if (!existsSync(`data/shots/${project.id}/measure.json`)) return {...project, state: 'new'};
  const isRead = ['a', 'b'].every(scorer => existsSync(`data/answers/${project.id}/${scorer}.json`));
  if (!isRead) return {...project, state: 'captured'};
  return {...project, state: 'ready', facts: getFacts(project.id), ...scoreSite(project.id, styles, signs)};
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
  const {finalUrl, viewedAt} = existsSync(file) ? readJson(file) : {finalUrl: project.url, viewedAt: ''};
  return {name: names[id] || project?.name || id, url: finalUrl, day: viewedAt.slice(0, 10).split('-').reverse().join('/')};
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
