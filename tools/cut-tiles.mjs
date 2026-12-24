// Cuts full-page shots into readable tiles for the two scorers. Needs ffmpeg.
// node tools/cut-tiles.mjs <storeId> [storeId ...]
import {execFileSync} from 'node:child_process';
import {copyFileSync, mkdirSync, readFileSync} from 'node:fs';

const TILE_HEIGHT = 1400; // score.mjs turns tile + position back into a place on the page with the same number
const MAX_SHOT_HEIGHT = Number(process.env.MAX_SHOT_HEIGHT || 7000);
const MIN_TILE_HEIGHT = 80;

for (const id of process.argv.slice(2)) {
  const {pageHeight} = JSON.parse(readFileSync(`data/shots/${id}/measure.json`, 'utf8')).viewports.desktop;
  const height = Math.min(pageHeight, MAX_SHOT_HEIGHT);
  mkdirSync(`data/tiles/${id}`, {recursive: true});
  copyFileSync(`data/shots/${id}/desktop-top.jpg`, `data/tiles/${id}/first-screen.jpg`);
  for (let top = 0, tile = 1; top < height; top += TILE_HEIGHT, tile++) {
    const tileHeight = Math.min(TILE_HEIGHT, height - top);
    if (tileHeight <= MIN_TILE_HEIGHT) break;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `data/shots/${id}/desktop-full.jpg`, '-vf', `crop=iw:${tileHeight}:0:${top},scale=1000:-1`, '-q:v', '5', `data/tiles/${id}/${tile}.jpg`]);
  }
  console.log(id, 'ok');
}
