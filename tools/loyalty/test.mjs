// Walks every path of the reward dialog in three widths: node tools/loyalty/test.mjs <id> <folder for pictures>
// Expected numbers come from the page's own data, so the same test fits every store that uses behavior.js.
import {launchBrowser} from '../browser.mjs';

const [id, folder] = process.argv.slice(2);
const url = `http://localhost:4100/product/${id}/loyalty-page`;
const browser = await launchBrowser();
const bad = [];
await Promise.all([1440, 768, 390].map(testWidth));
console.log('bad', bad);
await browser.close();

async function testWidth(width) {
  const page = await browser.newPage({viewport: {width, height: width < 500 ? 844 : 900}, reducedMotion: 'reduce'});
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => bad.push(`${width} ${error.message}`));
  const ok = (name, value) => { if (!value) bad.push(`${width} ${name}`); };
  const go = async state => { await page.goto(`${url}#${state}`); await page.reload(); await page.evaluate(() => document.fonts.ready); };
  const shot = async name => {
    await page.waitForTimeout(100);
    await page.screenshot({path: `${folder}/M-${name}-${width}.png`});
    const [x, y] = await page.evaluate(() => { const box = document.querySelector('dialog[open]'); return box ? [box.scrollWidth - box.clientWidth, box.scrollHeight - box.clientHeight] : [0, 0]; });
    if (x > 0 || y > 1) console.log(width, name, 'dialog scrolls', x, y);
  };
  const read = () => page.locator('dialog[open]').innerText();
  const pick = reward => page.locator(`[data-reward=${reward}]`).click();
  const isClosed = async () => !(await page.locator('dialog[open]').count());
  const balance = () => page.locator('.balance').first().textContent();
  const failNext = () => page.evaluate(() => { document.querySelector('.fail input').checked = true; });
  const mail = selector => page.locator(selector).fill('a@example.com');
  const nice = number => number.toLocaleString('en-US');
  try {
    await go('guest');
    const {first, join, news, has, take, reach, old, gift} = await page.evaluate(() => {
      const inReach = REWARDS.filter(({cost}) => cost <= MEMBER.balance);
      return {first: REWARDS[0], join: STORE.joinPoints, news: EARN.find(way => way.id === 'newsletter').gives, has: MEMBER.balance, take: inReach.filter(({kind}) => kind === 'money').at(-1), reach: inReach.length, old: MEMBER.coupons.find(({used}) => !used).code, gift: GIFTS[1].name};
    });

    // A guest wants a reward, joins, is short, and earns a little.
    await pick(first.id); await shot('1guest'); ok('guest text', (await read()).includes(`starts you with ${join}`));
    await page.locator('#reward [data-account=join]').click(); await shot('2join'); ok('reward kept', /keep your reward/i.test(await read()));
    await mail('#account-mail'); await page.locator('#account form button').click(); await shot('3welcome');
    await page.locator('.back').click(); await shot('4short'); ok('short', new RegExp(`Still to go\\s*${first.cost - join}\\b`, 'i').test(await read()));
    await page.locator('#reward .actions .button:last-child').click(); await page.waitForTimeout(150);
    ok('ways to earn', await isClosed() && await page.evaluate(() => document.activeElement === document.querySelector('#earn h2')));
    await page.locator('[data-earn=newsletter]').click(); await page.locator('#way .actions button').first().click(); await page.waitForFunction(() => /added/i.test(document.querySelector('#way h2').textContent)); await page.locator('#way .close').click(); ok('newsletter', (await balance()).startsWith(`${join + news} `) && await page.locator('[data-way=newsletter].done').isVisible());

    // A member signs in, fails once, then redeems.
    await go('guest'); await pick(take.id); await page.locator('#reward [data-account=login]').click(); await mail('#account-mail'); await page.keyboard.press('Enter'); await shot('5confirm');
    ok('confirm', new RegExp(`You keep\\s*${nice(has - take.cost)}\\b`, 'i').test(await read()));
    await failNext(); await page.locator('.take').click(); await page.waitForSelector('.again'); await shot('6fail'); ok('no points lost', (await balance()).startsWith(nice(has)));
    await page.locator('.again').click(); await page.locator('.take').click(); ok('busy', await page.locator('.take').getAttribute('aria-disabled') === 'true');
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); ok('busy stays open', !(await isClosed()));
    await page.waitForSelector('.code'); await shot('7done'); ok('points left', (await read()).includes(`${nice(has - take.cost)} point`));
    await page.locator('#reward .actions .button:last-child').click(); ok('code is listed', (await page.locator('.coupons').textContent()).includes(take.name));
    await page.locator('[data-coupon]').nth(1).click(); ok('older code opens', (await read()).includes(old)); await page.locator('#reward .close').click();

    // The gift needs a choice; the choice survives a failed try.
    await page.locator('.more').click(); await pick('gift'); ok('gift needs a choice', await page.locator('.take').isDisabled());
    await page.locator('#reward label').nth(1).click(); await shot('8gift');
    await failNext(); await page.locator('.take').click(); await page.waitForSelector('.again'); await page.locator('.again').click(); ok('gift choice kept', await page.locator('#reward label input').nth(1).isChecked());
    await page.locator('.take').click(); await page.waitForSelector('.code');
    ok('gift picture', await page.evaluate(() => document.querySelector('#reward .side img').src === new URL(GIFTS[1].pic, location).href)); ok('gift name', (await page.locator('#reward').textContent()).includes(gift));
    await page.mouse.click(3, 3); ok('click outside closes', await isClosed());
    await page.locator('.more').click(); await pick('session'); await page.locator('.take').click(); await page.waitForFunction(() => /It’s yours/i.test(document.querySelector('#reward').innerText));
    ok('session has no code', !(await page.locator('.code').count())); await shot('9session'); await page.keyboard.press('Escape');

    // The rest of the page.
    await go('guest'); await mail('#guest-mail'); await page.locator('form.link button').click(); ok('guest link', await page.locator('#guest-link').isVisible());
    await page.locator('.banner [data-account=join]').click(); await page.locator('#account [data-account=login]').click(); ok('join to sign in', /Welcome Back/i.test(await read())); await page.locator('#account .close').click();
    for (const [state, count] of [['empty', 0], ['new', 0], ['member', reach]]) {
      await page.locator(`[data-state=${state}]`).click(); await page.evaluate(() => { tab = 'reach'; drawRewards(); });
      ok(`in reach ${state}`, await page.locator('.cards li:visible').count() === count && await page.locator('.none').isVisible() === !count);
      await page.locator('[data-tab=all]').click();
    }
    ok('one level marked', await page.locator('.tiers .tag:visible').count() === 1);
    if (width === 390) {
      const small = await page.evaluate(() => [...document.querySelectorAll('main button, main a, .menu summary, header a, header button')].filter(part => part.offsetParent && (part.offsetHeight < 43 || part.offsetWidth < 20)).map(part => `${part.innerText} ${part.offsetHeight}`));
      if (small.length) console.log('small targets:', small.join(' | '));
      await page.locator('.menu summary').click(); await shot('menu'); await page.keyboard.press('Escape'); ok('menu closes', !(await page.locator('.menu>div').isVisible()));
    }
    ok('no sideways scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  } catch (error) { bad.push(`${width} ${error.message.slice(0, 300)}`); }
}
