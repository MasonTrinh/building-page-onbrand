// Shared plumbing for built pages: everything a page needs is embedded, so each page is one file.
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;

// const kit = openKit('fishwife')  -> reads data/sources/fishwife, writes products/fishwife/loyalty-page
export function openKit(brandId, productType = 'loyalty-page') {
  const sourceDir = join(ROOT, 'data/sources', brandId);
  const outputDir = join(ROOT, 'products', brandId, productType);
  mkdirSync(join(outputDir, 'img'), {recursive: true});
  return {
    outputDir,
    brand: JSON.parse(readFileSync(join(sourceDir, 'brand.json'), 'utf8')),
    // The logo as markup: the real SVG, or an <img> when the site only has a picture.
    logo: alt => existsSync(join(sourceDir, 'logo.svg')) ? readFileSync(join(sourceDir, 'logo.svg'), 'utf8')
      : `<img src="data:image/png;base64,${readFileSync(join(sourceDir, 'logo.png')).toString('base64')}" alt="${alt}">`,
    image: (file, options) => embedImage(join(sourceDir, file), join(outputDir, 'img'), options),
    fontFace: (family, file, options) => embedFont(family, join(sourceDir, file), options),
    write: page => writePage(join(outputDir, 'index.html'), page)
  };
}

// Returns a data: URL. `width` is the largest width to keep. `crop` is an ffmpeg crop such as "600:600:100:50" (w:h:x:y).
// Pictures with transparency stay transparent: pass {alpha: true}.
function embedImage(source, cacheDir, {width = 1100, crop = '', alpha = false, quality = 80} = {}) {
  const name = `${source.split('/').pop().replace(/\W/g, '-')}-${width}${crop && '-' + crop.replace(/\W/g, '-')}${alpha ? '-a' : ''}.webp`;
  const cached = join(cacheDir, name);
  if (!existsSync(cached)) {
    const filters = [crop && `crop=${crop}`, `scale='min(${width},iw)':-2`].filter(Boolean).join(',');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', source, '-frames:v', '1', '-vf', filters, '-pix_fmt', alpha ? 'yuva420p' : 'yuv420p', '-c:v', 'libwebp', '-quality', String(quality), cached]);
  }
  return `data:image/webp;base64,${readFileSync(cached).toString('base64')}`;
}

function embedFont(family, file, {weight = 400, style = 'normal'} = {}) {
  const body = readFileSync(file);
  const format = {wOF2: 'woff2', wOFF: 'woff', OTTO: 'opentype'}[body.subarray(0, 4).toString('latin1')] || 'truetype';
  return `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};font-display:block;src:url(data:font/${format};base64,${body.toString('base64')}) format("${format}")}`;
}

function writePage(file, {title, css, body, script = '', lang = 'en'}) {
  writeFileSync(file, `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${title}</title><style>${css}</style></head>
<body>${body}<script>${script}</script></body></html>`);
  console.log(`${file} ${(statSync(file).size / 1e6).toFixed(1)} MB`);
}
