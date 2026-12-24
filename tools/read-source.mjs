// Saves the visible text of source pages: node tools/read-source.mjs <outDir> <name=url> ...
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launchBrowser, openPage, runPool} from './browser.mjs';

const [outDir, ...entries] = process.argv.slice(2);

async function main() {
  mkdirSync(outDir, {recursive: true});
  const browser = await launchBrowser();
  await runPool(entries, async entry => {
    const [name, url] = [entry.slice(0, entry.indexOf('=')), entry.slice(entry.indexOf('=') + 1)];
    try {
      const {context, page, httpStatus} = await openPage(browser, url);
      const title = await page.title();
      const text = await page.evaluate(() => document.body.innerText);
      const viewedAt = new Date().toISOString().slice(0, 10);
      writeFileSync(join(outDir, `${name}.txt`), `URL: ${page.url()}\nTITLE: ${title}\nHTTP: ${httpStatus}\nVIEWED: ${viewedAt}\n\n${text}`);
      console.log(`${name}\t${httpStatus}\t${text.length} chars\t${title}`);
      await context.close();
    } catch (error) {
      console.log(`${name}\tFAILED\t${error.message.split('\n')[0]}`);
    }
  });
  await browser.close();
}

main();
