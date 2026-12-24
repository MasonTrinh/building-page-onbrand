// Downloads the font files named in a brand's own @font-face rules, for the families its pages really use.
// node tools/save-fonts.mjs <id> [id...]     run after tools/extract-brand.mjs
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {download} from './download.mjs';

const FORMATS = {wOF2: 'woff2', wOFF: 'woff', OTTO: 'opentype', '\0\x01\0\0': 'truetype'};

async function main() {
  await Promise.all(process.argv.slice(2).map(saveBrandFonts));
}

async function saveBrandFonts(id) {
  const dir = join('data/sources', id);
  const brand = JSON.parse(readFileSync(join(dir, 'brand.json'), 'utf8'));
  const pages = Object.values(brand.pages);
  const usedFamilies = new Set(pages.flatMap(({type = [], headings = []}) => [...type.map(([line]) => line.split(' | ')[0]), ...headings.map(({font}) => font.split(',')[0])]).map(cleanName));
  const faces = new Map();
  for (const face of pages.flatMap(({faces: pageFaces = []}) => pageFaces)) {
    const url = pickUrl(face);
    const key = [cleanName(face.family), face.weight || '400', face.style || 'normal'].join('|');
    if (url && usedFamilies.has(cleanName(face.family)) && !faces.has(key)) faces.set(key, {...face, url});
  }
  const saved = [];
  for (const {family, weight, style, url} of faces.values()) {
    const body = await download(url);
    if (!body) continue;
    const format = FORMATS[body.subarray(0, 4).toString('latin1')];
    if (!format) continue;
    const file = `fonts/${cleanName(family).replace(/\W+/g, '-')}-${(weight || '400').replace(/\W+/g, '-')}-${style || 'normal'}.${format}`;
    writeFileSync(join(dir, file), body);
    saved.push({file, format, family: cleanName(family), weight: weight || '400', style: style || 'normal'});
  }
  const fromNetwork = brand.fonts.filter(({file, family}) => /^fonts\/\d+-/.test(file) && !saved.some(font => font.family === cleanName(family || '')));
  brand.fonts = [...saved, ...fromNetwork];
  brand.fontsMissing = [...usedFamilies].filter(family => !brand.fonts.some(font => cleanName(font.family || '') === family));
  writeFileSync(join(dir, 'brand.json'), JSON.stringify(brand, null, 1));
  console.log(id, '| saved:', brand.fonts.map(({family, weight, style}) => `${family} ${weight}${style === 'italic' ? 'i' : ''}`).join(', '), '| missing:', brand.fontsMissing.join(', '));
}

function pickUrl({src, base}) {
  const urls = [...src.matchAll(/url\("?([^")]+)"?\)/g)].map(match => match[1]).filter(url => !/^data:|\.(eot|svg)/.test(url));
  const best = urls.find(url => /woff2/.test(url)) || urls[0];
  return best ? new URL(best, base).href : null;
}

function cleanName(family) {
  return family.replace(/["']/g, '').trim();
}

main();
