// Walks the dialogs of a page that uses flows.js in three widths: node tools/loyalty/test-flows.mjs <id> <folder for pictures>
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
  const isClosed = async () => !(await page.locator('dialog[open]').count());
  const read = () => page.locator('dialog[open]').innerText();
  const pick = reward => page.locator(`[data-reward="${reward}"]:visible`).first().click();
  const shot = async name => {
    await page.waitForTimeout(100);
    await page.screenshot({path: `${folder}/M-${name}-${width}.png`});
    const [x, y] = await page.evaluate(() => { const box = document.querySelector('dialog[open]'); return box ? [box.scrollWidth - box.clientWidth, box.scrollHeight - box.clientHeight] : [0, 0]; });
    if (x > 0 || y > 1) console.log(width, name, 'dialog scrolls', x, y);
  };
  const signIn = async () => { await page.locator('#account-mail').fill('a@example.com'); await page.locator('#account form button').click(); };
  try {
    // Every state draws without an error and without a sideways scroll.
    await go('guest');
    const states = await page.evaluate(() => Object.keys(STATES));
    for (const state of states) {
      await go(state);
      await page.screenshot({path: `${folder}/${state}-${width}.png`, fullPage: true});
      ok(`${state} too wide`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }

    // Join and sign in from the page.
    await go('guest'); await page.screenshot({path: `${folder}/guest-${width}.png`, fullPage: true});
    await page.locator('main [data-account=join]:visible').first().click(); await shot('2join'); await signIn(); await shot('3welcome');
    ok('welcome', /Welcome/i.test(await read())); await page.locator('#account .close').click(); ok('joined', await page.evaluate(() => Boolean(person)));
    await go('guest'); await page.locator('main [data-account=login]:visible').first().click(); await signIn(); ok('signed in', await isClosed() && await page.evaluate(() => document.body.dataset.state === 'member'));
    if (await page.locator('form.link').count()) { await go('guest'); await page.locator('#guest-mail').fill('a@example.com'); await page.locator('form.link button').click(); ok('guest link', await page.locator('#guest-link').isVisible()); }

    // Every reward opens in every state; the ones a member can take are taken, the first after one failed try.
    const rewards = await page.evaluate(() => REWARDS.map(({id}) => id));
    if (rewards.length) {
      await go('guest'); await pick(rewards[0]); await shot('1guest');
      await page.locator('#reward [data-account=join]').click(); ok('reward kept', /keep|back/i.test(await read())); await signIn(); await page.locator('.back').click(); await shot('4after-join'); await page.keyboard.press('Escape');
    }
    let hasFailed = false;
    for (const state of states) {
      for (const reward of rewards) {
        await go(state);
        if (!(await page.locator(`[data-reward="${reward}"]:visible`).count())) continue;
        await pick(reward); await shot(`5${state}-${reward}`);
        if (!(await page.locator('.take').count())) { await page.keyboard.press('Escape'); ok(`${reward} closes`, await isClosed()); continue; }
        const choice = page.locator('#reward label:has(input[type=radio])');
        const hasChoice = await choice.count();
        if (hasChoice) { ok(`${reward} needs a choice`, await page.locator('.take').isDisabled() || await page.locator('[name=option]:checked').count() === 1); await choice.nth(1).click(); await shot(`6${state}-${reward}-picked`); }
        if (!hasFailed) {
          hasFailed = true;
          await page.evaluate(() => { document.querySelector('.fail input').checked = true; });
          await page.locator('.take').click(); ok('busy', await page.locator('.take').getAttribute('aria-disabled') === 'true');
          await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); ok('busy stays open', !(await isClosed()));
          await page.waitForSelector('.again'); await shot('7fail'); await page.locator('.again').click();
          if (hasChoice) ok('choice kept', await page.locator('#reward input[type=radio]').nth(1).isChecked());
        }
        await page.locator('.take').click(); await page.waitForSelector('.code'); await shot(`8${state}-${reward}-done`);
        const code = await page.locator('.code span').innerText();
        await page.locator('#reward .actions .button:last-child').click(); ok(`${reward} code is listed`, (await page.locator('.coupons:visible').first().textContent()).includes(code));
        await page.locator('[data-coupon]:visible').first().click(); ok('code opens again', (await read()).includes(code)); await page.locator('#reward .close').click();
      }
    }
    ok('ids', await page.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map(part => part.id); return ids.length === new Set(ids).size; }));
  } catch (error) { bad.push(`${width} ${error.message.slice(0, 200)}`); }
  await page.close();
}
