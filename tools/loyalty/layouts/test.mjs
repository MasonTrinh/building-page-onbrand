// Every layout of every block, on every store: nothing sticks out sideways, no text is cut or overlaps, no picture is missing. Run: node tools/loyalty/layouts/test.mjs [folder for pictures]
import {launchBrowser} from '../../browser.mjs';
import {BLOCKS, PAGES} from './list.mjs';

const URL = 'http://localhost:4100/product/layouts/library';
const folder = process.argv[2];
const browser = await launchBrowser();
let faults = 0, checked = 0;
await Promise.all([1160, 1440, 390].map(async width => {
  const page = await browser.newPage({viewport: {width: width + 320, height: 900}});
  page.on('pageerror', error => report(width, 'script', error.message));
  await page.goto(URL);
  for (const store of await page.evaluate(() => STORES.map(({id}) => id))) {
    await page.click(`[data-store="${store}"]`);
    await page.waitForFunction(name => document.querySelector('iframe').contentDocument.querySelector('main section'), store);
    await page.waitForTimeout(500);
    const inner = page.frames()[1];
    await inner.evaluate(() => document.fonts.ready);
    for (const member of [true, false]) for (const few of [false, true]) for (let turn = 0; turn < 10; turn++) {
      const blocks = Object.fromEntries(BLOCKS.map(({id, layouts}) => [id, layouts[turn % layouts.length][0]]));
      // The last turns have a large number of points and a long name, as a merchant can type.
      if (turn === 5) await inner.evaluate(() => Object.assign(SHOP.program.earn[1], {gives: 12500, unit: '', name: 'Place your first subscription order'}));
      const found = await inner.evaluate(async ([next, check]) => { draw(next); await Promise.all([...document.images].map(image => image.decode().catch(() => {}))); return new Function(`return (${check})()`)(); }, [{blocks, member, few}, findFaults.toString()]);
      checked += BLOCKS.length;
      for (const fault of found) report(width, `${store} ${member ? 'member' : 'guest'}${few ? ' few' : ''}`, fault);
    }
    // The frame is made as tall as the page for a picture, so heights set from the screen are fixed first.
    if (folder) await inner.evaluate(tall => { const style = document.querySelector('#blocks'); style.textContent = style.textContent.replace(/([\d.]+)vh\b/g, (_, share) => `${share * tall / 100}px`); document.body.offsetHeight; return document.fonts.ready.then(() => true); }, width === 390 ? 844 : 900);
    if (folder) for (const {id, blocks} of PAGES) {
      await inner.evaluate(next => draw(next), {blocks, member: true, few: false});
      const height = await inner.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({width: width + 320, height: 900});
      if (width !== 1440) { await page.addStyleTag({content: `nav{display:none}body{display:block;height:auto;overflow:visible}.stage{overflow:visible}iframe{height:${height}px!important;width:${width}px}`}).then(tag => tag.evaluate(el => { el.id = 'shot'; })); await (await page.$('iframe')).screenshot({path: `${folder}/${store}-${id}-${width}.jpg`, type: 'jpeg', quality: 70}); await page.evaluate(() => document.querySelectorAll('#shot').forEach(el => el.remove())); }
    }
  }
  await page.close();
}));
await browser.close();
console.log(`${checked} blocks checked, ${faults} faults`);

function report(...words) { faults++; console.log(...words); }

function findFaults() {
  const faults = [];
  const name = el => { const section = el.closest('section'); return `${section.id}/${section.dataset.layout}`; };
  if (document.documentElement.scrollWidth > innerWidth) faults.push('page scrolls sideways');
  for (const image of document.images) if (image.closest('section') && !image.naturalWidth) faults.push(`${name(image)} picture missing`);
  for (const el of document.querySelectorAll('main :is(h1,h2,h3,p,b,span,button,dd,dt,summary)')) {
    if (el.closest('.hush') || !el.innerText?.trim() || getComputedStyle(el).visibility === 'hidden') continue;
    const box = el.getBoundingClientRect();
    if (!box.width) continue;
    const slides = getComputedStyle(el.closest('.items') || el).overflowX === 'auto';
    if (!slides && (box.right > innerWidth + 1 || box.left < -1)) faults.push(`${name(el)} sticks out: ${el.innerText.slice(0, 30)}`);
    const picture = el.closest('.drawn')?.getBoundingClientRect();
    if (picture) { const words = textBox(el); if (words.left < picture.left - 1 || words.right > picture.right + 1 || words.bottom > picture.bottom + 1) faults.push(`${name(el)} words leave the picture: ${el.innerText.replace(/\s+/g, ' ')}`); continue; }
    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth) faults.push(`${name(el)} text wider than its box: ${el.innerText.slice(0, 30)}`);
  }
  const texts = [...document.querySelectorAll('main :is(h1,h2,h3,p,dt,dd,small,.button,.link)')].filter(el => el.innerText?.trim() && !el.closest('.hush') && getComputedStyle(el).visibility !== 'hidden');
  for (const section of document.querySelectorAll('main section')) {
    const boxes = texts.filter(el => section.contains(el)).map(el => { return [el, textBox(el)]; });
    for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
      const [first, one] = boxes[a], [second, two] = boxes[b];
      if (first.contains(second) || getComputedStyle(first).display === 'inline') continue;
      if (Math.min(one.right, two.right) - Math.max(one.left, two.left) > 3 && Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) > 8) faults.push(`${name(first)} overlap: ${first.innerText.slice(0, 20)} / ${second.innerText.slice(0, 20)}`);
    }
  }
  return [...new Set(faults)];

  // Around the letters only: a block is as wide as its column, and a tight line height makes boxes taller than the letters.
  function textBox(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const rects = [];
    while (walker.nextNode()) { if (!walker.currentNode.data.trim()) continue; const range = document.createRange(); range.selectNodeContents(walker.currentNode); const spare = parseFloat(getComputedStyle(walker.currentNode.parentElement).fontSize) * .12; for (const rect of range.getClientRects()) rects.push({left: rect.left, right: rect.right, top: rect.top + spare, bottom: rect.bottom - spare}); }
    return {left: Math.min(...rects.map(rect => rect.left)), right: Math.max(...rects.map(rect => rect.right)), top: Math.min(...rects.map(rect => rect.top)), bottom: Math.max(...rects.map(rect => rect.bottom))};
  }
}
