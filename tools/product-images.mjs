// node tools/product-images.mjs <id> <handle...>
// Saves the first pictures of the named products from data/sources/<id>/catalog.json
// to data/sources/<id>/products/<handle>-<n>.<ext>. Use them with kit.image('products/...').
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {download} from './download.mjs';

const EXTENSIONS = [['ffd8', 'jpeg'], ['8950', 'png'], ['5249', 'webp'], ['4749', 'gif']];
const [id, ...handles] = process.argv.slice(2);
const dir = `data/sources/${id}/products`;
const {items} = JSON.parse(readFileSync(`data/sources/${id}/catalog.json`, 'utf8'));
mkdirSync(dir, {recursive: true});
await Promise.all(handles.map(saveProduct));

async function saveProduct(handle) {
  const catalogProduct = items.find(product => product.handle === handle);
  if (!catalogProduct) return console.log(`${handle}\tnot in the catalog`);
  await Promise.all(catalogProduct.images.map(async ({src}, index) => {
    const body = await download(`${src}${src.includes('?') ? '&' : '?'}width=1400`);
    const extension = body && EXTENSIONS.find(([start]) => body.toString('hex', 0, 2) === start)?.[1];
    if (!extension) return;
    writeFileSync(`${dir}/${handle}-${index + 1}.${extension}`, body);
    console.log(`products/${handle}-${index + 1}.${extension}\t$${catalogProduct.price}\t${catalogProduct.title}`);
  }));
}
