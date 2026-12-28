// Walks every way to earn of a page that uses earn.js, in three widths: node tools/loyalty/test-earn.mjs <id> <folder for pictures>
import {launchBrowser} from '../browser.mjs';

const [id, folder] = process.argv.slice(2);
const url = `http://localhost:4100/product/${id}/loyalty-page`;
const browser = await launchBrowser();
const bad = [];
await Promise.all([1440, 768, 390].map(testWidth));
console.log(id, 'bad', bad);
await browser.close();

async function testWidth(width) {
  const page = await browser.newPage({viewport: {width, height: width < 500 ? 844 : 900}, reducedMotion: 'reduce'});
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => bad.push(`${width} ${error.message}`));
  const ok = (name, value) => { if (!value) bad.push(`${width} ${name}`); };
  const go = async state => { await page.goto(`${url}#${state}`); await page.reload(); await page.evaluate(() => document.fonts.ready); };
  // Some pages fold each way: open it first.
  const open = async way => { await page.evaluate(way => { const box = document.querySelector(`[data-way="${way}"]`); if (box.matches('details')) box.open = true; }, way); await page.locator(`[data-way="${way}"] [data-earn]`).click(); };
  const read = () => page.locator('dialog[open]').innerText();
  const press = selector => page.locator(`#way ${selector}`).first().click();
  const title = text => page.waitForFunction(text => new RegExp(text, 'i').test(document.querySelector('#way[open] h2')?.textContent), text);
  const has = () => page.evaluate(() => person.balance);
  const shot = async name => {
    await page.waitForTimeout(80);
    await page.screenshot({path: `${folder}/${id}-${name}-${width}.png`});
    const [x, y] = await page.evaluate(() => { const box = document.querySelector('dialog[open]'); return box ? [box.scrollWidth - box.clientWidth, box.scrollHeight - box.clientHeight] : [0, 0]; });
    if (x > 0 || y > 1) bad.push(`${width} ${name}: dialog scrolls ${x} ${y}`);
  };
  try {
    await go('guest');
    const ways = await page.evaluate(() => EARN.map(({id, gives}) => ({id, gives})));
    const gives = Object.fromEntries(ways.map(way => [way.id, way.gives]));
    ok('every way gives points', ways.every(way => way.gives > 0));

    // A guest opens every way, then joins from the birthday and comes back to it.
    for (const way of ways) { await open(way.id); ok(`guest ${way.id}`, /sign in/i.test(await read())); await page.keyboard.press('Escape'); ok(`${way.id} closes`, !(await page.locator('dialog[open]').count())); }
    await open('birthday'); await shot('1guest'); await press('[data-enter=join]');
    await page.locator('#account-mail').fill('a@example.com'); await page.locator('#account form button').click(); await page.locator('#account [data-earn=birthday]').waitFor(); await shot('2welcome');
    await page.locator('#account [data-earn=birthday]').click(); await shot('3date');

    // The date: nothing is sent without it, the days follow the month, and no points come before the day itself.
    const before = await has();
    await press('.actions button'); await page.waitForTimeout(100); ok('needs a date', !(await page.evaluate(() => 'busy' in document.querySelector('#way').dataset || person.birthday)));
    await page.locator('#way [name=month]').selectOption({label: 'January'}); await page.locator('#way [name=day]').selectOption('31'); await page.locator('#way [name=month]').selectOption({label: 'February'});
    ok('29 days in February', await page.locator('#way [name=day] option').count() === 30 && await page.locator('#way [name=day]').inputValue() === '');
    await page.locator('#way [name=month]').selectOption({label: 'May'}); await page.locator('#way [name=day]').selectOption('14');
    await page.evaluate(() => { document.querySelector('.fail input').checked = true; }); await press('.actions button'); await title('did not go through'); await shot('4fail'); ok('nothing saved', !(await page.evaluate(() => person.birthday)));
    await press('[data-earn]'); await page.locator('#way [name=month]').selectOption({label: 'May'}); await page.locator('#way [name=day]').selectOption('14'); await press('.actions button');
    await page.keyboard.press('Escape'); ok('stays open while busy', await page.locator('#way[open]').count());
    await title('is saved'); await shot('5saved'); ok('no points yet', await has() === before); await press('.close'); ok('date on the page', /14 May/i.test(await page.locator('[data-way=birthday] [data-earn]').textContent()));

    // Every other way, for the same new member.
    let sum = before;
    if (gives.newsletter) { await open('newsletter'); await shot('6email'); await page.locator('#way-mail').fill('nothing'); await press('.actions button'); await page.waitForTimeout(100); ok('email is checked', await page.locator('#way-mail').isVisible());
    await page.locator('#way-mail').fill('a@example.com'); await press('.actions button'); await title('added'); sum += gives.newsletter; ok('newsletter points', await has() === sum); await shot('7added'); await press('.close');
    ok('focus is not lost', await page.evaluate(() => document.activeElement !== document.body)); }
    const quick = ['survey', 'instagram', 'youtube', 'tiktok', 'pinterest', 'facebook'].filter(way => gives[way]);
    for (const way of quick) { await open(way); if (way === 'instagram') await shot('8follow'); await press('[data-finish]'); await title('added'); sum += gives[way]; ok(`${way} points`, await has() === sum); await press('.close'); }
    await page.waitForTimeout(100); ok('done marks', await page.locator('[data-way].done').count() === quick.length + (gives.newsletter ? 2 : 1));

    // A member: orders and reviews lead to the store, sign in comes back to the way.
    await go('guest'); await open('order'); await press('[data-enter=login]'); await page.locator('#account-mail').fill('a@example.com'); await page.locator('#account form button').click(); await page.locator('#way[open]').waitFor(); await shot('9order');
    for (const way of ['order', 'subscription', 'review', 'first'].filter(way => gives[way])) { if (!(await page.locator('#way[open]').count())) await open(way); ok(`${way} link`, await page.locator('#way .actions a[target=_blank]').count() === 1); await page.keyboard.press('Escape'); }
    await go('empty'); await open('birthday'); await page.keyboard.press('Escape');
    // The whole card opens the dialog, for ways that are done too.
    await go('member');
    for (const way of Object.keys(gives)) { await page.locator(`[data-way="${way}"]`).click({position: {x: 8, y: 8}}); ok(`${way} opens from its card`, await page.locator('#way[open]').count() === 1); await page.keyboard.press('Escape'); }
    ok('no sideways scroll', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  } catch (error) { bad.push(`${width} ${error.message.slice(0, 260)}`); }
}
