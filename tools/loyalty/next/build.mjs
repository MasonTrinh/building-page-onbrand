// Turns a finished loyalty page into its second version: the same brand, a new frame.
// The first screen says what the visitor gets or can use now, the order of the blocks follows who is looking, and there is a way to the products.
import {mkdirSync, readFileSync} from 'node:fs';
import {writePage} from '../../page-kit.mjs';
const here = file => readFileSync(new URL(file, import.meta.url), 'utf8');

export function buildNext(id, {hero, how, shop, pair, css, order, limits, buttons, words = {}}) {
  const folder = new URL(`../../../products/${id}/`, import.meta.url).pathname;
  const old = readFileSync(`${folder}loyalty-page/index.html`, 'utf8');
  const [, title] = old.match(/<title>(.*?)<\/title>/);
  let body = old.slice(old.indexOf('<body>') + 6, old.lastIndexOf('<script>'));
  const script = old.slice(old.lastIndexOf('<script>') + 8, old.lastIndexOf('</script>'));
  const style = old.slice(old.indexOf('<style>') + 7, old.indexOf('</style>'));

  body = replaceInside(body, 'top', hero);
  body = replaceInside(body, 'how', how(inside(body, 'how')));
  body = replaceInside(body, 'refer', addPair(inside(body, 'refer'), pair));
  body = body.replace('</main>', `${renderShop(shop)}</main>`)
    .replace(/(<div class="preview"[^>]*>[\s\S]*?)<\/div>/, '$1<a href="loyalty-page" class="nx-old">First version</a></div>');
  const settings = {order, limits, buttons, words, prices: shop.products.map(({price}) => price)};
  mkdirSync(`${folder}loyalty-page-next`, {recursive: true});
  writePage(`${folder}loyalty-page-next/index.html`, {title, css: style + here('next.css') + css, body, script: `${script}</script><script>const NEXT = ${JSON.stringify(settings)};\n${here('next.js')}`});
}

function renderShop({title, link, css = '', products}) {
  const items = products.map(({name, price, picture, alt = ''}) => `<li><a href="${link}" target="_blank" rel="noopener"><span class="nx-pic${picture.startsWith('data:image/png') ? ' nx-cutout' : ''}"><img src="${picture}" alt="${alt}"></span><span class="nx-name">${name}</span><span class="nx-price">$${Number.isInteger(price) ? price : price.toFixed(2)}</span><span class="nx-gives"></span></a></li>`).join('');
  return `<section class="nx-shop ${css}" id="shop"><div class="nx-head"><h2>${title}</h2><p class="nx-why"></p></div><ul style="--count:${products.length}">${items}</ul></section>`;
}

function addPair(html, {friend, member, worth}) {
  return html.replace('</h2>', `</h2><p class="nx-pair"><span><b>${friend}</b>for your friend</span><span><b>${member}</b>for you, worth ${worth}</span></p>`);
}

function findSection(body, id) {
  const start = body.search(new RegExp(`<section[^>]* id="${id}"`));
  if (start < 0) throw new Error(`no section ${id}`);
  return [body.indexOf('>', start) + 1, body.indexOf('</section>', start)];
}
const inside = (body, id) => body.slice(...findSection(body, id));
function replaceInside(body, id, html) {
  const [from, to] = findSection(body, id);
  return body.slice(0, from) + html + body.slice(to);
}
