// Checks the member blocks of every store: node tools/loyalty/member/test.mjs [store ...]. Every layout of a block is tried in every store, not only the one it uses.
import {existsSync, readdirSync} from 'node:fs';
import {launchBrowser} from '../../browser.mjs';

const LAYOUTS = {myRewards: ['list', 'shelf', 'first'], activity: ['ledger', 'months'], accountDashboard: ['columns', 'tabs']};
const VIEWS = ['', 'count=1', 'count=12', 'count=states&open=r0', 'pictures=off&count=12', 'lang=de&count=12&open=r0', 'lang=de&count=states', 'state=empty', 'state=loading', 'state=guest', 'parts=rewards', 'parts=history', 'parts=none', 'parts=flat', 'open=row-2'];
const ids = process.argv.length > 2 ? process.argv.slice(2) : readdirSync('products').filter(id => existsSync(`products/${id}/member-blocks/index.html`));
const faults = new Map();
const queue = ids.flatMap(id => [1440, 768, 360].map(width => [id, width]));
let looks = 0;
const browser = await launchBrowser();
await Promise.all([1, 2, 3, 4].map(async () => {
  for (let job; (job = queue.shift());) {
    const [id, width] = job;
    const page = await browser.newPage({viewport: {width, height: 900}});
    page.on('pageerror', error => note(id, width, 'script', error.message));
    await page.goto(`http://localhost:4100/product/${id}/member-blocks`, {waitUntil: 'load'});
    await page.evaluate(() => document.fonts.ready.then(() => 1));
    for (const [index, view] of VIEWS.entries()) {
      // The layouts take turns, so that each meets every view.
      for (let turn = 0; turn < (index < 7 ? 3 : 2); turn++) {
        const layouts = Object.entries(LAYOUTS).map(([block, names]) => `${block}=${names[turn % names.length]}`).join('&');
        await page.evaluate(wanted => { Object.assign(view, START, wanted); reset(); }, Object.fromEntries(new URLSearchParams(`${layouts}&${view}`)));
        looks++;
        (await page.evaluate(look)).forEach(fault => note(id, width, `${layouts.replace(/\w+=/g, '')} ${view}`, fault));
      }
    }
    if (width === 360) await useIt(page, id).catch(error => note(id, width, 'use', error.message.split('\n')[0]));
    await page.close();
  }
}));
await browser.close();
const lines = [...faults].map(([fault, places]) => `${fault}  [${places.size}x, ${[...places][0]}]`);
console.log([...lines.slice(0, 80), `${ids.length} pages, ${looks} views, ${faults.size} faults`].join('\n'));

function note(id, width, view, fault) {
  const key = `${id}: ${fault}`;
  faults.set(key, (faults.get(key) || new Set()).add(`${width} ${view}`));
}

function look() {
  const found = [];
  const seen = element => element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden';
  if (document.documentElement.scrollWidth > innerWidth) found.push(`scrolls sideways by ${document.documentElement.scrollWidth - innerWidth}`);
  if (document.body.dataset.state === 'guest' && /maya|#1042/i.test(document.querySelector('main').innerText)) found.push('a guest sees the member');
  if (/undefined|NaN|null/.test(document.querySelector('main').innerText)) found.push('a value is missing');
  if (location.pathname.includes('/shopifyhardware/') && /shopify/i.test(document.body.innerText)) found.push('the word Shopify');
  const words = [...document.querySelectorAll('main :is(h2,h3,h4,p,b,time,label,a,.button,.quiet,.tabs button,.lines span,.pages span)')].filter(element => seen(element) && element.innerText.trim());
  const boxes = words.map(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const {left, right, top, bottom} = range.getBoundingClientRect();
    const text = element.innerText.slice(0, 26);
    if (right > innerWidth + 1 || left < -1) found.push(`cut by the screen: ${text}`);
    const tile = element.closest('.tile');
    if (tile && (right > tile.getBoundingClientRect().right + 1 || bottom > tile.getBoundingClientRect().bottom + 4)) found.push(`wider than its tile: ${text}`);
    const {fontSize, fontWeight, opacity} = getComputedStyle(element);
    const size = parseFloat(fontSize);
    const contrast = measure(element);
    if (contrast && contrast < (size >= 24 || size >= 18.6 && fontWeight >= 700 ? 3 : 4.5)) found.push(`contrast ${contrast.toFixed(2)}: ${element.className || element.tagName} ${text}`);
    if (opacity < 1) found.push(`faded: ${text}`);
    return {element, left, right, top: top + (bottom - top) * .22, bottom: bottom - (bottom - top) * .22};
  });
  boxes.forEach((a, index) => boxes.slice(index + 1).forEach(b => {
    if (a.element.contains(b.element) || b.element.contains(a.element)) return;
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) found.push(`words on words: ${a.element.innerText.slice(0, 18)} / ${b.element.innerText.slice(0, 18)}`);
  }));
  document.querySelectorAll('.tile.bare').forEach(tile => { if (ground(tile.parentElement) === getComputedStyle(tile).backgroundColor) found.push('a tile has the colour of its ground'); });
  document.querySelectorAll('.reward, .row').forEach(item => {
    const main = item.querySelector('.value, .amount');
    if (!main) return;
    const most = parseFloat(getComputedStyle(main).fontSize);
    item.querySelectorAll('h3, h4, p, time').forEach(other => { if (seen(other) && parseFloat(getComputedStyle(other).fontSize) >= most) found.push(`as large as the value: ${other.innerText.slice(0, 24)}`); });
  });
  if (innerWidth < 500) document.querySelectorAll('main :is(button,a.button)').forEach(target => { if (seen(target) && target.getBoundingClientRect().height < 43.500) found.push(`small target: ${target.innerText}`); });
  return [...new Set(found)];

  function ground(element) { while (element) { const color = getComputedStyle(element).backgroundColor; if (!/^rgba\(.*, 0\)$/.test(color)) return color; element = element.parentElement; } return 'rgb(255, 255, 255)'; }
  function measure(element) {
    const [x, y] = [light(getComputedStyle(element).color), light(ground(element))].sort((p, q) => q - p);
    return (x + .05) / (y + .05);
  }
  function light(color) { const [r, g, b] = color.match(/[\d.]+/g).slice(0, 3).map(part => { const share = part / 255; return share <= .03928 ? share / 12.92 : ((share + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }
}

// Uses a reward the way a member does.
async function useIt(page, id) {
  await page.goto(`http://localhost:4100/product/${id}/member-blocks?count=3`);
  const box = page.locator('#myRewards');
  if (!await box.count()) return;
  const text = () => box.locator('.reward').first().innerText();
  await box.locator('[data-do=open]').first().click();
  await box.locator('[data-do=copy]').click();
  if (!/copied/i.test(await text())) throw new Error('the code is not copied');
  await box.locator('[data-do=send]').click();
  await box.locator('.panel input').fill('jo@example.com');
  await box.locator('.panel .button').click();
  if (!/jo@example/i.test(await text())) throw new Error('a reward is not sent');
  await box.locator('[data-do=open]').first().click();
  await box.locator('[data-do=apply]').first().click();
  if (!/in your cart/i.test(await text())) throw new Error('a reward is not applied');
  await box.locator('[data-do=open]').first().click();
  await box.locator('[data-do=ask]').click();
  await box.locator('[data-do=revoke]').click();
  if (!/revoked/i.test(await text())) throw new Error('a reward is not revoked');
}
