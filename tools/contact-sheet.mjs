// Puts captured pages side by side in one image, to compare them by eye.
// node tools/contact-sheet.mjs <shotsDir> <out.jpg> <desktop-top|desktop-full|mobile-top> <id,id,...>
import {existsSync, mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {launchBrowser} from './browser.mjs';

const [shotsDir, outFile, shotName, ids] = process.argv.slice(2);
const TILE_WIDTH = 470;
const TILE_HEIGHT = {'desktop-top': 294, 'desktop-full': 1500, 'mobile-top': 1016}[shotName];

async function main() {
  const tiles = ids.split(',')
    .map(id => ({id, path: resolve(shotsDir, id, `${shotName}.jpg`)}))
    .filter(tile => existsSync(tile.path));
  const htmlFile = join(mkdtempSync(join(tmpdir(), 'sheet-')), 'sheet.html');
  writeFileSync(htmlFile, `<body style="margin:8px;display:grid;grid-template-columns:repeat(3,${TILE_WIDTH}px);gap:8px;font:14px sans-serif;background:#ddd">
    ${tiles.map(tile => `<div><b>${tile.id}</b><div style="height:${TILE_HEIGHT}px;overflow:hidden"><img src="file://${tile.path}" style="width:100%"></div></div>`).join('')}</body>`);
  const browser = await launchBrowser();
  const page = await browser.newPage({viewport: {width: TILE_WIDTH * 3 + 32, height: 600}});
  await page.goto(`file://${htmlFile}`);
  await page.screenshot({path: outFile, type: 'jpeg', quality: 80, fullPage: true});
  await browser.close();
  console.log(`${tiles.length} pages -> ${outFile}`);
}

main();
