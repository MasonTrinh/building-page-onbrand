// node tools/store-data.mjs <id...>   ids come from products/products.json
// Reads the public product list of a Shopify store and writes data/sources/<id>/catalog.json:
// what it sells, what things cost, what is new. The program and the layout are decided from this.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {download} from './download.mjs';

const PAGE_SIZE = 250;
const MAX_PAGES = 4;

const products = JSON.parse(readFileSync('products/products.json', 'utf8'));
for (const id of process.argv.slice(2)) await saveCatalog(products.find(product => product.id === id));

async function saveCatalog({id, shopUrl, url: homeUrl}) {
  const url = shopUrl || homeUrl; // some brands keep the shop on another address
  const items = (await readAllProducts(url)).map(toItem).filter(({price}) => price > 0);
  if (!items.length) return console.log(`${id}\tno public product list`);
  const catalog = {source: `${new URL(url).origin}/products.json`, readAt: new Date().toISOString(), summary: getSummary(items), items};
  mkdirSync(`data/sources/${id}`, {recursive: true});
  writeFileSync(`data/sources/${id}/catalog.json`, JSON.stringify(catalog, null, 1));
  const {count, isCut, cheapest, middle, dearest, types} = catalog.summary;
  console.log(`${id}\t${count}${isCut ? '+' : ''} products\t$${cheapest} / $${middle} / $${dearest}\t${types.slice(0, 5).map(([type, amount]) => `${type || 'no type'} ${amount}`).join(', ')}`);
}

async function readAllProducts(url) {
  const all = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const body = await download(`${new URL(url).origin}/products.json?limit=${PAGE_SIZE}&page=${page}`);
    const found = parseProducts(body);
    all.push(...found);
    if (found.length < PAGE_SIZE) break;
  }
  return all;
}

function parseProducts(body) {
  try {
    return JSON.parse(body).products || [];
  } catch {
    return [];
  }
}

function toItem({title, handle, product_type: type, tags, published_at: publishedAt, variants, images, options}) {
  const prices = variants.map(({price}) => Number(price));
  return {
    title, handle, type, tags, publishedAt,
    price: Math.min(...prices),
    priceTo: Math.max(...prices),
    isAvailable: variants.some(({available}) => available),
    options: options.map(({name, values}) => ({name, values: values.slice(0, 60)})),
    images: images.slice(0, 4).map(({src, width, height}) => ({src, size: [width, height]}))
  };
}

function getSummary(items) {
  const prices = items.map(({price}) => price).sort((a, b) => a - b);
  const types = Object.entries(Object.groupBy(items, ({type}) => type)).map(([type, group]) => [type, group.length]).sort((a, b) => b[1] - a[1]);
  return {
    count: items.length,
    isCut: items.length >= PAGE_SIZE * MAX_PAGES,
    cheapest: prices[0],
    quarter: prices[Math.floor(prices.length / 4)],
    middle: prices[Math.floor(prices.length / 2)],
    threeQuarters: prices[Math.floor(prices.length * 0.75)],
    dearest: prices.at(-1),
    types
  };
}
