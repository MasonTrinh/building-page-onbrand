// Checks How it works and My rewards on every loyalty page. Usage: node tools/loyalty/test-guide.mjs [shop ...]
import {existsSync, readdirSync} from 'node:fs';
import {launchBrowser} from '../browser.mjs';

const PRODUCTS = new URL('../../products/', import.meta.url).pathname;
const NO_CODES = ['mcmaster', 'therow']; // perks apply by themselves, so there is nothing to keep
const FULL = {theordinary: 'year', txtbooks: 'done'}; // the state with a reward, when it is not #member
const EMPTY = {onlineceramics: 'new', theordinary: 'new', txtbooks: 'new'}; // these have no state called #empty
const shops = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(PRODUCTS).filter(id => existsSync(`${PRODUCTS}${id}/loyalty-page/build.mjs`));
const bad = [];
const browser = await launchBrowser();
const queue = [...shops];
await Promise.all([1, 2, 3].map(async () => { while (queue.length) await check(queue.shift()); }));
await browser.close();
console.log(`${shops.length} shops, ${bad.length} problems`, bad);
process.exitCode = bad.length ? 1 : 0;

async function check(id) {
  const note = text => bad.push(`${id}: ${text}`);
  for (const width of [1440, 390]) for (const state of ['guest', FULL[id] || 'member', EMPTY[id] || 'empty']) {
    const page = await browser.newPage({viewport: {width, height: 900}, reducedMotion: 'reduce'});
    page.on('pageerror', error => note(`${state} ${width} ${error.message}`));
    await page.goto(`http://localhost:4100/product/${id}/loyalty-page#${state}`);
    await page.waitForTimeout(250);
    const seen = await page.evaluate(() => {
      const shown = part => !!part && part.offsetHeight > 0;
      const blocks = name => [...document.querySelectorAll(`[data-joy-block=${name}]`)];
      const mine = document.querySelector('[data-joy-block=myRewards]');
      return {how: blocks('howItWorks').length, howShown: shown(blocks('howItWorks')[0]), mine: blocks('myRewards').length, mineShown: shown(mine), codes: mine?.querySelectorAll('.mr-code').length || 0, empty: !!mine?.querySelector('.mr-none'), link: mine?.querySelector('.mr-none a')?.getAttribute('href'), linkWorks: !!document.querySelector(mine?.querySelector('.mr-none a')?.getAttribute('href') || 'nothing'), blankPictures: [...document.querySelectorAll('.mr-pic')].filter(part => shown(part) && !part.textContent.trim() && ![...part.querySelectorAll('img')].some(image => image.naturalWidth) && !part.querySelector('svg')).length, noPicture: [...document.querySelectorAll('.mr-list:not(.mr-none) li')].filter(item => !item.querySelector('.mr-pic')).length, wide: document.documentElement.scrollWidth > innerWidth};
    });
    const where = `${state} ${width}`;
    if (seen.how !== 1 || !seen.howShown) note(`${where} How it works is not shown once`);
    if (seen.wide) note(`${where} the page scrolls sideways`);
    if (!NO_CODES.includes(id)) {
      if (seen.mine !== 1) note(`${where} My rewards is on the page ${seen.mine} times`);
      if (state === 'guest' && seen.mineShown) note(`${where} a guest sees My rewards`);
      if (state === (EMPTY[id] || 'empty') && !(seen.mineShown && seen.empty && seen.linkWorks)) note(`${where} the empty My rewards has no words or no working link (${seen.link})`);
      if (!['guest', 'empty', 'new'].includes(state)) {
        if (!seen.mineShown || !seen.codes) note(`${where} My rewards has no codes`);
        if (seen.blankPictures || seen.noPicture) note(`${where} rewards without a picture: ${seen.blankPictures + seen.noPicture}`);
        const code = await page.locator('.mr li:not(.used) .mr-code').first().textContent({timeout: 1000}).catch(() => '');
        if (!code) note(`${where} nothing can be used`);
        else {
          await page.locator('.mr li:not(.used) .mr-open').first().click();
          await page.waitForTimeout(150);
          if (!(await page.locator('dialog[open]').textContent({timeout: 1000}).catch(() => '')).includes(code)) note(`${where} "Use it" does not open the code`);
        }
      }
    }
    await page.close();
  }
}
