// Checks a built loyalty page in a real browser and takes the screenshots used to review it.
// node tools/check-page.mjs <brand-id>[/type] [id...] (type is loyalty-page when left out)     needs `node tools/server.mjs` running
// Writes products/<id>/loyalty-page/: page-desktop.jpg, page-mobile.jpg, desktop-1..n.jpg and mobile-1..n.jpg (slices for reading)
import {existsSync, readFileSync, readdirSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {launchBrowser, runPool} from './browser.mjs';

const WIDTHS = [1920, 1440, 768, 390, 360];
const SLICE_HEIGHT = {1440: 1800, 390: 1700};
const PICTURE_NAME = {1440: 'desktop', 390: 'mobile'};
const MIN_CONTRAST = 4.5;
const MIN_CONTRAST_LARGE = 3; // WCAG AA for text from 24px, or 18.66px bold

async function main() {
  const browser = await launchBrowser();
  const jobs = process.argv.slice(2).flatMap(id => WIDTHS.map(width => ({id, width})));
  let problemCount = 0;
  await runPool(jobs, async ({id, width}) => {
    const problems = await checkPage(browser, id, width);
    problemCount += problems.length;
    console.log(`${id} ${width}: ${problems.length ? '\n  - ' + problems.join('\n  - ') : 'ok'}`);
  }, 4);
  console.log(problemCount ? `${problemCount} problems` : 'ALL OK');
  process.exit(problemCount ? 1 : 0);
}

async function checkPage(browser, id, width) {
  const context = await browser.newContext({viewport: {width, height: width < 500 ? 844 : 900}, reducedMotion: 'reduce'});
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', error => problems.push(`script error: ${error.message}`));
  page.on('request', request => {
    if (!/^(data:|blob:|http:\/\/localhost:4100\/)/.test(request.url())) problems.push(`loads from outside: ${request.url().slice(0, 100)}`);
  });
  await page.goto(`http://localhost:4100/product/${getProductPath(id)}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  problems.push(...await page.evaluate(findLayoutProblems));
  problems.push(...await findUnreadableText(page, readBrandPairs(id)));
  if (PICTURE_NAME[width]) await savePictures(page, id, width);
  await context.close();
  return problems;
}

// Runs in the page.
function findLayoutProblems() {
  const problems = [];
  const pageWidth = document.documentElement.clientWidth;
  const isInScroller = element => {
    for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      if (/auto|scroll|hidden|clip/.test(getComputedStyle(parent).overflowX)) return true;
    }
    return false;
  };
  const name = element => `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 40)} "${(element.textContent || '').trim().slice(0, 30)}"`;
  const visible = [...document.querySelectorAll('body *')].filter(element => element.getBoundingClientRect().width > 1 && element.checkVisibility({visibilityProperty: true}));
  if (document.documentElement.scrollWidth > pageWidth) problems.push(`page is ${document.documentElement.scrollWidth - pageWidth}px too wide`);
  visible.filter(element => element.getBoundingClientRect().right > pageWidth + 1 && !isInScroller(element)).slice(0, 4).forEach(element => problems.push(`sticks out on the right: ${name(element)}`));
  visible.filter(element => element instanceof HTMLElement && element.children.length === 0 && element.textContent.trim() && !/inline$/.test(getComputedStyle(element).display) && element.scrollWidth > element.clientWidth + 2)
    .slice(0, 4).forEach(element => problems.push(`text wider than its box: ${name(element)}`));
  [...document.images].filter(image => !image.naturalWidth).forEach(image => problems.push(`broken picture: ${image.alt}`));
  [...document.images].filter(image => !image.hasAttribute('alt')).forEach(image => problems.push('picture without alt'));
  [...document.fonts].filter(font => font.status === 'error').forEach(font => problems.push(`font failed: ${font.family}`));
  const text = document.body.innerText;
  if (/[☀-➿←-⇿■-◿⬀-⯿\u{1F300}-\u{1FAFF}]/u.test(text)) problems.push('a text symbol is used as an icon');
  if (/\b(bronze|silver|gold|platinum) (tier|level|member)/i.test(text)) problems.push('metal tier names');
  if (!/Unofficial concept/i.test(text)) problems.push('the "Unofficial concept" footer line is missing');
  if (document.querySelectorAll('h1').length !== 1) problems.push('needs exactly one h1');
  if (innerWidth < 500) {
    visible.filter(element => /^(BUTTON|SUMMARY)$/.test(element.tagName) && element.getBoundingClientRect().height < 36).slice(0, 3).forEach(element => problems.push(`hard to tap: ${name(element)}`));
  }
  return problems;
}

function readBrandPairs(id) {
  const file = new URL(`../products/${getProductPath(id)}/brand-pairs.json`, import.meta.url);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
}

// Hides the text, photographs what is behind it and compares the two, so text on photos is checked too.
async function findUnreadableText(page, brandPairs) {
  const items = await page.evaluate(() => {
    const texts = [...document.querySelectorAll('body *')].filter(element => [...element.childNodes].some(node => node.nodeType === 3 && node.textContent.trim()) && !element.closest('script,style,svg,select,option'));
    return texts.map((element, index) => {
      element.dataset.checkId = index;
      const range = document.createRange();
      range.selectNodeContents(element);
      const {x, y, width, height} = range.getBoundingClientRect();
      const {color, fontSize, fontWeight, opacity, visibility} = getComputedStyle(element);
      const hitTarget = element.closest('details:not([open])') && !element.closest('summary');
      return {text: element.textContent.trim().slice(0, 40), x: x + scrollX, y: y + scrollY, width, height, color, opacity: +opacity, isLarge: parseFloat(fontSize) >= 24 || (parseFloat(fontSize) >= 18.66 && +fontWeight >= 700), hidden: visibility === 'hidden' || hitTarget || width < 2 || height < 2};
    }).filter(item => !item.hidden);
  });
  const hideText = await page.addStyleTag({content: '*{color:transparent!important;-webkit-text-stroke-color:transparent!important;text-shadow:none!important;caret-color:transparent!important}'});
  const picture = (await page.screenshot({fullPage: true, type: 'jpeg', quality: 90})).toString('base64');
  await hideText.evaluate(element => element.remove()); // not "the last style": a logo can carry its own
  return page.evaluate(async ([base64, list, minimum, minimumLarge, brandPairs]) => {
    const image = new Image();
    image.src = `data:image/jpeg;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const pen = canvas.getContext('2d', {willReadFrequently: true});
    pen.drawImage(image, 0, 0);
    const linear = value => value / 255 <= 0.03928 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
    const luminance = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    // Pairs the real site uses itself, listed in the product's brand-pairs.json as [text colour, background or "*"]. The report must name them.
    const isBrandPair = (color, pixels) => {
      const middle = Math.floor(pixels.length / 8) * 4;
      return brandPairs.some(([front, back]) => front === color && (back === '*' || back.match(/\d+/g).every((value, channel) => Math.abs(value - pixels[middle + channel]) < 24)));
    };
    const found = [];
    for (const {text, x, y, width, height, color, isLarge} of list) {
      const left = Math.max(0, Math.round(x));
      const areaWidth = Math.min(Math.round(width), canvas.width - left);
      if (areaWidth < 2 || y + height > canvas.height || x < 0) continue;
      const pixels = pen.getImageData(left, Math.round(y), areaWidth, Math.max(1, Math.round(height))).data;
      const [r, g, b, alpha = 1] = color.match(/[\d.]+/g).map(Number);
      const ratios = [];
      for (let i = 0; i < pixels.length; i += 4 * 7) {
        const behind = [pixels[i], pixels[i + 1], pixels[i + 2]];
        const front = [r, g, b].map((value, channel) => value * alpha + behind[channel] * (1 - alpha));
        const [light, dark] = [luminance(front), luminance(behind)].sort((one, two) => two - one);
        ratios.push((light + 0.05) / (dark + 0.05));
      }
      ratios.sort((one, two) => one - two);
      const weak = ratios[Math.floor(ratios.length * 0.15)];
      if (weak < (isLarge ? minimumLarge : minimum) && !isBrandPair(color, pixels)) found.push(`hard to read (${weak.toFixed(1)}): "${text}"`);
    }
    return found.slice(0, 8);
  }, [picture, items, MIN_CONTRAST, MIN_CONTRAST_LARGE, brandPairs]);
}

async function savePictures(page, id, width) {
  const dir = `products/${getProductPath(id)}`;
  const name = PICTURE_NAME[width];
  await page.screenshot({path: join(dir, `page-${name}.jpg`), type: 'jpeg', quality: 80, fullPage: true});
  const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  const sliceHeight = SLICE_HEIGHT[width];
  readdirSync(dir).filter(file => new RegExp(`^${name}-\\d+\\.jpg$`).test(file)).forEach(file => rmSync(join(dir, file))); // a shorter page must not keep old slices
  for (let index = 0; index * sliceHeight < pageHeight; index++) {
    await page.screenshot({path: join(dir, `${name}-${index + 1}.jpg`), type: 'jpeg', quality: 78, fullPage: true,
      clip: {x: 0, y: index * sliceHeight, width, height: Math.min(sliceHeight, pageHeight - index * sliceHeight)}});
  }
}

function getProductPath(id) {
  return id.includes('/') ? id : `${id}/loyalty-page`;
}

main();
