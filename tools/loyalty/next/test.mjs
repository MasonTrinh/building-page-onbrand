// Checks the second version of loyalty pages in four states and four widths: node tools/loyalty/next/test.mjs <id...>
import {launchBrowser} from '../../browser.mjs';
const ids = process.argv.slice(2);
const browser = await launchBrowser();
const bad = [];
const jobs = ids.flatMap(id => [1440, 1024, 768, 390].map(width => [id, width]));
let checks = 0;
await Promise.all([1, 2, 3, 4].map(async () => { for (let job; (job = jobs.shift());) await check(...job).catch(error => bad.push(`${job.join(' ')} ${error.message.slice(0, 200)}`)); }));
await browser.close();
console.log(`${checks} checks, ${bad.length} faults\n${bad.join('\n')}`);

async function check(id, width) {
  const page = await browser.newPage({viewport: {width, height: width < 500 ? 844 : 900}, reducedMotion: 'reduce'});
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => bad.push(`${id} ${width} ${error.message}`));
  const ok = (name, value) => { checks += 1; if (!value) bad.push(`${id} ${width} ${name}`); };
  await page.goto(`http://localhost:4100/product/${id}/loyalty-page-next`);
  await page.evaluate(() => document.fonts.ready);
  for (const state of ['guest', 'member', 'new', 'empty']) {
    await page.locator(`.preview [data-state=${state}]`).click();
    await page.evaluate(() => scrollTo(0, 0));
    const seen = await page.evaluate(look);
    ok(`${state} scrolls sideways by ${seen.over}`, seen.over <= 0);
    ok(`${state} headlines: ${seen.titles}`, seen.titles === 1);
    ok(`${state} main button ends at ${seen.button}`, seen.button > 0 && seen.button <= innerHeightOf(width));
    ok(`${state} order ${seen.order}`, seen.isOrdered);
    ok(`${state} has no way to a product`, seen.products >= 3);
    ok(`${state} empty or broken words: ${seen.words}`, !seen.words);
    ok(`${state} weak text: ${seen.weak.join(' / ')}`, !seen.weak.length);
    ok(`${state} cut text: ${seen.cut.join(' / ')}`, !seen.cut.length);
    if (width === 390) ok(`${state} small targets: ${seen.small.join(' / ')}`, !seen.small.length);
  }
  // From the points to the shop: use the reward on the first screen, get a code, find the way to the products.
  await page.locator('.preview [data-state=member]').click();
  const before = await page.locator('.nx-title').textContent();
  await page.locator('[data-nx-reward]').click();
  await page.locator('#reward .take').click();
  await page.waitForSelector('#reward .code');
  ok('no way to the shop after redeeming', await page.locator('#reward a[href^="https"]').count() === 1);
  await page.keyboard.press('Escape');
  ok('the first screen did not change after redeeming', await page.locator('.nx-title').textContent() !== before);
  await page.locator('.preview [data-state=new]').click();
  await page.locator('[data-nx-way=newsletter]').click();
  ok('the newsletter button opens nothing', await page.locator('dialog[open]').count() === 1);
  await page.keyboard.press('Escape');
  for (const block of ['earn', 'rewards']) {
    const items = page.locator(block === 'earn' ? '#earn ul>li:visible' : '#rewards .cards>li:visible');
    const few = await items.count();
    await page.locator(`[data-nx-open=${block}]`).click();
    ok(`${block} does not open`, await items.count() > few);
  }
  await page.close();
}

function innerHeightOf(width) { return width < 500 ? 844 : 900; }

function look() {
  const visible = part => part.getClientRects().length > 0;
  const main = document.querySelector('main');
  const wanted = document.body.dataset.state === 'guest' ? NEXT.order.guest : NEXT.order.member;
  const order = [...main.children].filter(part => part.id && part.id !== 'top' && visible(part)).map(part => part.id);
  const button = [...document.querySelectorAll('#top button, #top a')].find(visible);
  const texts = [...document.querySelectorAll('#top *, main *')].filter(part => visible(part) && !part.closest('svg') && [...part.childNodes].some(node => node.nodeType === 3 && node.textContent.trim()));
  const parse = colour => { const box = Object.assign(document.createElement('canvas'), {width: 1, height: 1}).getContext('2d'); box.fillStyle = colour; box.fillRect(0, 0, 1, 1); return [...box.getImageData(0, 0, 1, 1).data]; };
  const light = ([red, green, blue]) => [red, green, blue].map(value => { value /= 255; return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4; }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const weak = [];
  for (const part of texts) {
    let ground = part;
    let hasPicture = false;
    while (ground && parse(getComputedStyle(ground).backgroundColor)[3] < 255) { if (getComputedStyle(ground).backgroundImage !== 'none' || ground.matches('.pic, .plate, .banner, .hero, .streak, [aria-hidden]')) hasPicture = true; ground = ground.parentElement; }
    if (hasPicture) continue;
    const style = getComputedStyle(part);
    const [one, two] = [light(parse(style.color)), ground ? light(parse(getComputedStyle(ground).backgroundColor)) : 1].sort((a, b) => b - a);
    const size = parseFloat(style.fontSize);
    if ((one + 0.05) / (two + 0.05) < (size >= 24 || (size >= 18.66 && style.fontWeight >= 700) ? 3 : 4.5)) weak.push(part.textContent.trim().slice(0, 24));
  }
  return {
    over: document.documentElement.scrollWidth - innerWidth,
    titles: [...document.querySelectorAll('h1')].filter(visible).length,
    button: button ? Math.round(button.getBoundingClientRect().bottom) : 0,
    order: order.join(), isOrdered: order.join() === wanted.filter(id => id !== 'top').join(),
    products: [...document.querySelectorAll('#shop a[href^="https"]')].filter(visible).length,
    words: document.body.innerText.match(/undefined|NaN|null/)?.[0] || '',
    weak: [...new Set(weak)].slice(0, 5),
    cut: texts.filter(part => { const box = part.getBoundingClientRect(); return part.closest('#top, #shop, .nx-pair') && (box.right > innerWidth + 1 || box.left < -1 || part.scrollWidth > part.clientWidth + 1 && getComputedStyle(part).display !== 'inline' && getComputedStyle(part).writingMode === 'horizontal-tb'); }).map(part => part.textContent.trim().slice(0, 24)).slice(0, 4),
    small: [...document.querySelectorAll('#top a, #top button, #shop a, .nx-all button')].filter(part => visible(part) && part.getBoundingClientRect().height < 43).map(part => `${part.textContent.trim().slice(0, 20)} ${Math.round(part.getBoundingClientRect().height)}`).slice(0, 4)
  };
}
