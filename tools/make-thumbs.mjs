// Makes small copies of the pictures taken from a site, for the report app. Needs ffmpeg and sips.
// node tools/make-thumbs.mjs <productId> [productId ...]
import {execFile} from 'node:child_process';
import {existsSync, mkdirSync, readdirSync} from 'node:fs';
import {parse} from 'node:path';
import {promisify} from 'node:util';

const WIDTH = 900;
const AT_ONCE = 4;
const run = promisify(execFile);

async function main() {
  const jobs = process.argv.slice(2).flatMap(id => {
    const folder = `data/sources/${id}`;
    mkdirSync(`${folder}/thumbs`, {recursive: true});
    return readdirSync(`${folder}/img`).filter(name => /\.(jpe?g|png|webp|avif)$/i.test(name))
      .map(name => ({from: `${folder}/img/${name}`, to: `${folder}/thumbs/${parse(name).name}.jpg`}))
      .filter(({to}) => !existsSync(to));
  });
  await Promise.all(Array.from({length: AT_ONCE}, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await makeThumb(job);
  }));
}

// See-through pictures get a white ground, because jpeg would turn it black.
async function makeThumb({from, to}) {
  const filter = `[0]scale=w='min(${WIDTH},iw)':h=-2,format=rgba,split[a][b];[a]drawbox=c=white:t=fill:replace=1[w];[w][b]overlay=format=auto,format=yuvj420p`;
  await run('ffmpeg', ['-v', 'error', '-y', '-i', from, '-filter_complex', filter, '-frames:v', '1', '-q:v', '4', to])
    .catch(() => run('sips', ['-Z', String(WIDTH), '-s', 'format', 'jpeg', from, '--out', to])) // ffmpeg refuses some very large png files
    .catch(error => console.log(from, error.message));
}

main();
