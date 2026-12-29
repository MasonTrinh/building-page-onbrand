// Checks every second page: node tools/loyalty/more/test.mjs [store ...]. The server must run on port 4100. It does not judge beauty.
import {existsSync, readdirSync} from 'node:fs';
import {launchBrowser} from '../../browser.mjs';

const PRODUCTS = new URL('../../../products/', import.meta.url).pathname;
const BLOCKS = ['faq', 'hero', 'inlineBanner', 'linkAccounts', 'milestones', 'referral', 'referralManagement', 'walletPass'];
const ids = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(PRODUCTS).filter(id => existsSync(`${PRODUCTS}${id}/more-blocks/index.html`));
const queue = [...ids];
const faults = [];
let goals = 0;
const browser = await launchBrowser();

await Promise.all([1, 2, 3].map(async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  let id;
  page.on('pageerror', error => faults.push(`${id} script: ${error.message}`));
  while ((id = queue.shift())) {
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({width, height: 900});
      await page.goto(`http://localhost:4100/product/${id}/more-blocks`);
      await page.evaluate(() => document.fonts.ready);
      for (const state of ['member', 'new', 'guest']) {
        await page.click(`.preview [data-state=${state}]`);
        // Every milestone type the store shows, one after the other in the same block.
        for (const goal of await page.$$eval('.pick-goal option', options => options.map(({value}) => value))) {
          await page.selectOption('.pick-goal select', goal);
          goals += 1;
          (await page.evaluate(look, BLOCKS)).forEach(fault => faults.push(`${id} ${width} ${state} ${goal} ${fault}`));
        }
        await page.selectOption('.pick-goal select', '');
      }
    }
    await useIt(page).catch(error => faults.push(`${id} use: ${error.message.split('\n')[0]}`));
  }
}));
await browser.close();
console.log([...faults, `${ids.length} pages, 3 widths, 3 states, ${goals} milestone views, ${faults.length} faults`].join('\n'));

// Runs in the page: blocks, broken pictures, words outside their box or over other words, contrast of words on a plain ground, small touch targets.
function look(blocks) {
  const found = [];
  const seen = element => element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden';
  const have = [...document.querySelectorAll('[data-joy-block]')].map(block => block.dataset.joyBlock).sort().join();
  if (have !== blocks.join()) found.push(`blocks: ${have}`);
  if (document.querySelectorAll('.goal-type:not([hidden])').length !== 1) found.push('not one milestone type on screen');
  const text = document.querySelector('main').innerText + [...document.querySelectorAll('main input')].filter(seen).map(input => input.value).join();
  const state = document.body.dataset.state;
  if (state === 'guest' && /maya|noor|theo\b/i.test(text)) found.push('a guest sees the member');
  if (state === 'new' && /noor|320|first order placed/i.test(text)) found.push('someone new sees the progress of the member');
  if (state !== 'member' && document.querySelectorAll('.goal-type:not([hidden]) li.reached').length > (state === 'new' ? 1 : 0)) found.push('steps are done before any order');
  const picked = document.querySelector('.pick-goal select').value;
  if (!picked && document.querySelectorAll('.goal-type:not([hidden]) .program').length < 5) found.push('fewer than 5 programs together');
  if (location.pathname.includes('/shopifyhardware/') && /shopify/i.test(document.body.innerText)) found.push('the word Shopify');
  if (document.documentElement.scrollWidth > innerWidth) found.push(`scrolls sideways by ${document.documentElement.scrollWidth - innerWidth}`);
  document.querySelectorAll('main img').forEach(image => { if (image.complete && !image.naturalWidth) found.push('broken picture'); });
  const words = [...document.querySelectorAll('main :is(h1,h2,h3,p,dt,dd,b,time,label,summary,strong,.button)')].filter(element => seen(element) && element.innerText.trim() && !element.closest('.part'));
  const boxes = words.map(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const {left, right, top, bottom} = range.getBoundingClientRect();
    if (right > innerWidth + 1 || left < -1) found.push(`cut by the screen: ${element.innerText.slice(0, 30)}`);
    const frame = element.closest('li,.pass,.words,.button');
    if (frame && right > frame.getBoundingClientRect().right + 2) found.push(`wider than its box: ${element.innerText.slice(0, 30)}`);
    const contrast = measure(element);
    if (contrast && contrast < 4.4 && !element.closest('.steps i')) found.push(`contrast ${contrast.toFixed(1)}: ${element.innerText.slice(0, 30)}`);
    return {element, left, right, top: top + (bottom - top) * .2, bottom: bottom - (bottom - top) * .2};
  });
  boxes.forEach((a, index) => boxes.slice(index + 1).forEach(b => {
    if (a.element.contains(b.element) || b.element.contains(a.element)) return;
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) found.push(`words on words: ${a.element.innerText.slice(0, 20)} / ${b.element.innerText.slice(0, 20)}`);
  }));
  if (innerWidth < 500) document.querySelectorAll('main :is(button,a.button,summary)').forEach(target => { if (seen(target) && target.getBoundingClientRect().height < 43) found.push(`small target: ${target.innerText}`); });
  return [...new Set(found)];

  function measure(element) {
    let ground = element;
    while (ground) {
      const style = getComputedStyle(ground);
      if (style.backgroundImage !== 'none' || ground.matches('.pass-pic,[data-layout=full]#hero,[data-layout=photo]#inlineBanner')) return null;
      const color = parse(style.backgroundColor);
      if (color[3] === 1) { const [x, y] = [light(parse(getComputedStyle(element).color)), light(color)].sort((p, q) => q - p); return (x + .05) / (y + .05); }
      ground = ground.parentElement;
    }
    return null;
  }
  function parse(color) { const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number); return [r, g, b, a]; }
  function light(color) { const [r, g, b] = color.slice(0, 3).map(part => { const share = part / 255; return share <= .03928 ? share / 12.92 : ((share + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }
}

// Clicks through every form and dialog, as a guest and as a member, on the phone width.
async function useIt(page) {
  const title = () => page.innerText('#dialog-title');
  await page.click('.preview [data-state=guest]');
  await page.fill('#mail', 'jo@example.com');
  await page.click('[data-form=link] button');
  if (!(await page.innerText('#referral .said')).toLowerCase().includes('/jo')) throw new Error('no referral link for a guest');
  await page.click('#walletPass [data-open=apple]');
  if (!/join first/i.test(await title())) throw new Error('a guest can add the card');
  await page.click('dialog .close');
  await page.click('#hero [data-open=join]');
  await page.fill('#dialog-mail', 'jo@example.com');
  await page.click('dialog .button');
  if (await page.getAttribute('body', 'data-state') !== 'new') throw new Error('joining does not sign in');
  await page.click('.preview [data-state=member]');
  await page.click('#walletPass [data-open=google]');
  if (!await page.isVisible('dialog .qr svg')) throw new Error('no code in the wallet dialog');
  await page.click('dialog .close');
  await page.click('#linkAccounts [data-open=link]');
  await page.click('dialog [data-by=phone]');
  await page.fill('#dialog-mail', '+15550100');
  await page.click('dialog form .button');
  if (!/request sent/i.test(await title())) throw new Error('linking does not finish');
  await page.click('dialog .close');
  await page.click('#referralManagement [data-copy]');
  await page.click('#referral [data-share=Email]');
  await page.click('#faq details:nth-child(2) summary');
  const line = page.locator('#milestones details.program:visible').nth(1);
  if (await line.count()) { await line.locator('summary').click(); if (!await line.locator('.steps').isVisible()) throw new Error('a program does not open'); }
}
