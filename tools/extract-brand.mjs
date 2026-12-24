// Collects what a page builder needs from a brand's own site: measured styles, fonts, logo, photos and page text.
// node tools/extract-brand.mjs <id> [id...]   ids come from products/products.json
// Writes data/sources/<id>/: brand.json, text.txt, logo.svg, fonts/, img/, contact.jpg (all gitignored)
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launchBrowser, openPage, runPool, waitForNetwork} from './browser.mjs';
import {download} from './download.mjs';

const MAX_IMAGES = 48;
const MIN_IMAGE_WIDTH = 300;
const FULL_IMAGE_WIDTH = 1600;
const EXTRA_PAGES = {
  loyalty: /reward|loyalty|member|club|perks|refer/i,
  story: /about|story|mission|our-|journal|lookbook/i,
  collection: /collections\/|\/shop/i
};

async function main() {
  const products = JSON.parse(readFileSync('products/products.json', 'utf8'));
  const brands = process.argv.slice(2).map(id => products.find(product => product.id === id));
  const browser = await launchBrowser();
  await waitForNetwork();
  await runPool(brands, async brand => {
    try {
      console.log(await extractBrand(browser, brand));
    } catch (error) {
      console.log(`${brand.id}\tFAILED\t${error.message.split('\n')[0]}`);
    }
  }, 3);
  process.exit(0);
}

async function extractBrand(browser, {id, url}) {
  const dir = join('data/sources', id);
  for (const folder of ['fonts', 'img']) mkdirSync(join(dir, folder), {recursive: true});
  const fontFiles = new Map();
  const pages = {};
  const {context, page, httpStatus} = await openPage(browser, url);
  if (httpStatus >= 400) throw new Error(`HTTP ${httpStatus}`);
  collectFonts(context, fontFiles);
  await page.reload({waitUntil: 'domcontentloaded'});
  pages.home = await readPage(page);
  for (const [name, href] of Object.entries(pickExtraPages(pages.home.links))) {
    try {
      await page.goto(href, {waitUntil: 'domcontentloaded', timeout: 20000});
      pages[name] = await readPage(page);
    } catch (error) {
      pages[name] = {url: href, error: error.message.split('\n')[0]};
    }
  }
  const images = await saveImages(Object.entries(pages), dir);
  const fonts = saveFonts(fontFiles, pages, dir);
  await saveContactSheet(context, images, dir);
  await saveLogo(pages.home, dir);
  writeFileSync(join(dir, 'text.txt'), Object.entries(pages).map(([name, {url: pageUrl, text}]) => `##### ${name} ${pageUrl}\n${text || ''}`).join('\n\n'));
  for (const readResult of Object.values(pages)) {
    delete readResult.text;
    delete readResult.links;
    delete readResult.images;
    delete readResult.logo;
  }
  writeFileSync(join(dir, 'brand.json'), JSON.stringify({id, viewedAt: new Date().toISOString(), pages, fonts, images}, null, 1));
  await context.close();
  return `${id}\tOK\tpages ${Object.keys(pages).join('+')}\tfonts ${fonts.length}\timages ${images.length}\tlogo ${['svg', 'png', 'webp', 'jpeg'].find(type => existsSync(join(dir, `logo.${type}`))) || 'none'}`;
}

function collectFonts(context, fontFiles) {
  context.on('response', async response => {
    if (response.request().resourceType() !== 'font' || !response.ok()) return;
    const body = await response.body().catch(() => null);
    if (body) fontFiles.set(response.url(), body);
  });
}

function pickExtraPages(links) {
  const extraPages = {};
  for (const [name, pattern] of Object.entries(EXTRA_PAGES)) {
    const found = links.find(link => pattern.test(link.href) && !Object.values(extraPages).includes(link.href));
    if (found) extraPages[name] = found.href;
  }
  return extraPages;
}

async function readPage(page) {
  await page.waitForLoadState('networkidle', {timeout: 5000}).catch(() => {});
  for (let y = 0; y < 8000; y += 900) {
    await page.evaluate(top => scrollTo(0, top), y);
    await page.waitForTimeout(250);
  }
  await page.evaluate(() => scrollTo(0, 0));
  return page.evaluate(measureBrand);
}

// Runs in the page.
function measureBrand() {
  const style = element => getComputedStyle(element);
  const box = element => element.getBoundingClientRect();
  const isHidden = element => /visually-hidden|sr-only|skip/i.test(String(element.className)) || /^skip to/i.test(element.textContent.trim());
  const isVisible = element => box(element).width > 4 && box(element).height > 4 && style(element).visibility !== 'hidden' && !isHidden(element);
  const rank = (values, size = 10) => Object.entries(values.reduce((counts, value) => ({...counts, [value]: (counts[value] || 0) + 1}), {}))
    .sort((a, b) => b[1] - a[1]).slice(0, size);
  const describe = element => {
    const {fontFamily, fontSize, fontWeight, letterSpacing, lineHeight, textTransform, textAlign, color, backgroundColor, borderRadius, padding, border} = style(element);
    const {x, y, width, height} = box(element);
    return {text: element.innerText.trim().slice(0, 60), font: fontFamily.slice(0, 80), size: fontSize, weight: fontWeight, spacing: letterSpacing, line: lineHeight,
      transform: textTransform, align: textAlign, color, background: backgroundColor, radius: borderRadius, padding, border, box: [x, y + scrollY, width, height].map(Math.round)};
  };
  const visible = [...document.querySelectorAll('body *')].filter(isVisible);
  const withText = visible.filter(element => [...element.childNodes].some(node => node.nodeType === 3 && node.textContent.trim()));
  const faces = [];
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules) {
        if (rule.type === 5) faces.push({family: rule.style.getPropertyValue('font-family'), weight: rule.style.getPropertyValue('font-weight'), style: rule.style.getPropertyValue('font-style'), src: rule.style.getPropertyValue('src').slice(0, 400), base: sheet.href || location.href});
      }
    } catch { /* A stylesheet from another host cannot be read; its fonts are still saved from the network. */ }
  }
  const backgroundUrls = visible.map(element => [element, (style(element).backgroundImage || '').match(/url\("(https?:[^"]+)"/)]).filter(([, match]) => match)
    .map(([element, match]) => ({src: match[1], alt: '', width: Math.round(box(element).width), height: Math.round(box(element).height)}));
  const homeLinks = [...document.querySelectorAll('a')].filter(link => link.origin === location.origin && /^\/(en-\w+\/?)?$/.test(link.pathname) && box(link).y < 300);
  const logoSvg = [...homeLinks, ...document.querySelectorAll('header, [class*="header" i], [class*="logo" i]')].flatMap(element => [...element.querySelectorAll('svg')])
    .find(svg => box(svg).width > 50 && box(svg).y < 300);
  const logo = logoSvg?.cloneNode(true);
  logo?.querySelectorAll('use').forEach(use => {
    const target = document.getElementById((use.getAttribute('href') || use.getAttribute('xlink:href') || '').split('#')[1] || '');
    if (target) use.outerHTML = target.innerHTML;
  });
  if (logo && !logo.getAttribute('viewBox')) logo.setAttribute('viewBox', `0 0 ${Math.round(box(logoSvg).width)} ${Math.round(box(logoSvg).height)}`);
  logo?.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const logoImage = [...homeLinks.flatMap(link => [...link.querySelectorAll('img')]), ...document.querySelectorAll('header img, [class*="logo" i] img')]
    .find(image => box(image).width > 30 && box(image).y < 300);
  return {
    url: location.href, title: document.title,
    backgrounds: rank(visible.filter(element => box(element).width * box(element).height > 20000).map(element => style(element).backgroundColor)),
    textColors: rank(withText.map(element => style(element).color)),
    type: rank(withText.map(element => [style(element).fontFamily.split(',')[0], style(element).fontSize, style(element).fontWeight, style(element).lineHeight, style(element).letterSpacing, style(element).textTransform].join(' | ')), 14),
    headings: visible.filter(element => /^H[1-4]$/.test(element.tagName) && element.innerText.trim()).slice(0, 24).map(describe),
    buttons: visible.filter(element => /^(A|BUTTON|INPUT)$/.test(element.tagName) && element.innerText.trim() && box(element).width > 70 && box(element).height > 28
      && (style(element).backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(style(element).borderTopWidth) > 0)).slice(0, 14).map(describe),
    radii: rank(visible.filter(element => box(element).width > 150 && box(element).height > 100).map(element => style(element).borderRadius), 6),
    header: document.querySelector('header')?.innerText.slice(0, 700), footer: document.querySelector('footer')?.innerText.slice(0, 2000),
    logo: logo?.outerHTML, logoImage: logoImage?.currentSrc || logoImage?.src, faces: faces.slice(0, 40),
    links: [...document.querySelectorAll('a[href]')].map(link => ({href: link.href, text: link.innerText.trim().slice(0, 40)}))
      .filter(link => link.href.startsWith(location.origin) && !/\/products\/|#|account|login|policy/.test(link.href)),
    images: [...document.images].filter(isVisible).map(image => ({src: image.currentSrc || image.src, alt: image.alt, width: Math.round(box(image).width), height: Math.round(box(image).height)}))
      .concat(backgroundUrls).filter(image => /^https?:/.test(image.src)),
    text: document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 9000)
  };
}

async function saveImages(pageEntries, dir) {
  const wanted = new Map();
  for (const [pageName, {images = []}] of pageEntries) {
    for (const image of images.sort((a, b) => b.width * b.height - a.width * a.height)) {
      const key = image.src.split('?')[0].replace(/_\d+x\d*(?=\.)/, '');
      if (image.width >= 130 && !/\.svg/.test(key) && !wanted.has(key)) wanted.set(key, {...image, page: pageName});
    }
  }
  // Take turns between pages so one long page does not use up the whole allowance.
  const byPage = pageEntries.map(([pageName]) => [...wanted.values()].filter(image => image.page === pageName));
  const queue = [];
  for (let i = 0; queue.length < MAX_IMAGES && byPage.some(list => list[i]); i++) queue.push(...byPage.map(list => list[i]).filter(Boolean));
  const saved = [];
  await runPool(queue.slice(0, MAX_IMAGES), async image => {
    const body = await download(getLargeUrl(image.src));
    const extension = body && getImageType(body);
    if (!extension) return;
    const file = `img/${String(saved.length).padStart(2, '0')}.${extension}`;
    saved.push({file, alt: image.alt, page: image.page, shownAt: [image.width, image.height], src: image.src});
    writeFileSync(join(dir, file), body);
  }, 6);
  return saved;
}

function getImageType(body) {
  const start = body.subarray(0, 12).toString('latin1');
  if (start.startsWith('\xff\xd8')) return 'jpeg';
  if (start.startsWith('\x89PNG')) return 'png';
  if (start.startsWith('GIF8')) return 'gif';
  if (start.endsWith('WEBP')) return 'webp';
  return /ftypavi/.test(start) ? 'avif' : null;
}

function getLargeUrl(src) {
  if (!/cdn\/shop|cdn\.shopify\.com/.test(src)) return src;
  const url = new URL(src);
  url.searchParams.set('width', FULL_IMAGE_WIDTH);
  url.searchParams.delete('height');
  url.searchParams.delete('crop');
  url.pathname = url.pathname.replace(/_\d+x\d*(?=\.)/, '');
  return url.href;
}

async function saveLogo({logo, logoImage}, dir) {
  if (logo) return writeFileSync(join(dir, 'logo.svg'), logo);
  const body = logoImage && await download(logoImage);
  if (body) writeFileSync(join(dir, `logo.${getImageType(body) || 'svg'}`), body);
}

function saveFonts(fontFiles, pages, dir) {
  const faces = Object.values(pages).flatMap(({faces: pageFaces = []}) => pageFaces);
  return [...fontFiles].map(([url, body], index) => {
    const magic = body.subarray(0, 4).toString('latin1');
    const format = {wOF2: 'woff2', wOFF: 'woff', OTTO: 'opentype'}[magic] || 'truetype';
    const file = `fonts/${index}-${url.split('/').pop().split('?')[0].slice(0, 60)}`;
    writeFileSync(join(dir, file), body);
    const face = faces.find(({src}) => src.includes(url.split('/').pop().split('?')[0]));
    return {file, format, family: face?.family, weight: face?.weight, style: face?.style};
  });
}

async function saveContactSheet(context, images, dir) {
  const page = await context.newPage();
  await page.setViewportSize({width: 1600, height: 900});
  const cells = images.map(({file}) => `<figure><img src="data:image/${file.split('.').pop()};base64,${readFileSync(join(dir, file)).toString('base64')}"><b>${file.slice(4)}</b></figure>`).join('');
  await page.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(8,1fr);gap:6px;font:14px sans-serif}figure{margin:0}img{width:100%;height:200px;object-fit:contain;background:#ccc}</style>${cells}`);
  const sizes = await page.evaluate(async () => {
    await Promise.all([...document.images].map(image => image.decode().catch(() => {})));
    return [...document.images].map(image => [image.naturalWidth, image.naturalHeight]);
  });
  images.forEach((image, index) => { image.size = sizes[index]; });
  images.splice(0, images.length, ...images.filter(({size}) => size[0] >= MIN_IMAGE_WIDTH));
  await page.screenshot({path: join(dir, 'contact.jpg'), type: 'jpeg', quality: 78, fullPage: true});
  await page.close();
}

main();
