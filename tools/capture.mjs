// Screenshots and measures live pages.
// node tools/capture.mjs <sites.json> <outDir> [id,id,...]
// sites.json: [{"id": "aesop", "url": "https://..."}]
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launchBrowser, openPage, runPool, VIEWPORTS, waitForNetwork} from './browser.mjs';
import {measurePage} from './measure-page.mjs';
import {measurePixels} from './measure-pixels.mjs';

const MAX_SHOT_HEIGHT = Number(process.env.MAX_SHOT_HEIGHT || 7000); // enough for the section rhythm; very long pages are cut and marked. A review of our own page raises it
const SITE_TIMEOUT = 120000;
const MAX_ATTEMPTS = 3;
const MIN_HIDDEN_TEXT = 5; // texts still invisible after the whole page was scrolled once
const [sitesFile, outDir, onlyIds] = process.argv.slice(2);

async function main() {
  const wanted = onlyIds ? onlyIds.split(',') : null;
  // Without an id list, sites already captured are skipped. Name an id to capture it again.
  const sites = JSON.parse(readFileSync(sitesFile, 'utf8'))
    .filter(site => wanted ? wanted.includes(site.id) : !existsSync(join(outDir, site.id, 'measure.json')));
  const browser = await launchBrowser();
  await runPool(sites, async site => {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        await waitForNetwork();
        const summary = await withTimeout(captureSite(browser, site), SITE_TIMEOUT);
        console.log(`${site.id}\tOK\t${summary}`);
        return;
      } catch (error) {
        const reason = error.message.split('\n')[0];
        const siteRefused = /HTTP 4/.test(reason);
        if (siteRefused || attempt === MAX_ATTEMPTS) {
          console.log(`${site.id}\tFAILED\t${reason}`);
          return;
        }
      }
    }
  }, 4);
  await Promise.race([browser.close(), wait(3000)]);
  process.exit(0);
}

async function captureSite(browser, site) {
  const siteDir = join(outDir, site.id);
  mkdirSync(siteDir, {recursive: true});
  const result = {id: site.id, requestedUrl: site.url, viewedAt: new Date().toISOString(), viewports: {}};
  for (const viewportName of Object.keys(VIEWPORTS)) {
    const {context, page, httpStatus} = await openPage(browser, site.url, viewportName);
    if (httpStatus >= 400) throw new Error(`HTTP ${httpStatus}`);
    await expandInnerScroller(page);
    await loadLazyContent(page);
    const hiddenOverlays = await hideOverlays(page);
    await page.waitForTimeout(1200);
    hiddenOverlays.push(...await hideOverlays(page)); // some popups open only after the first scroll
    const {width, height} = VIEWPORTS[viewportName];
    const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    const shotHeight = Math.min(pageHeight, MAX_SHOT_HEIGHT);
    await page.screenshot({path: join(siteDir, `${viewportName}-top.jpg`), type: 'jpeg', quality: 82});
    if (await countHiddenText(page) >= MIN_HIDDEN_TEXT) await stayAtEnd(page);
    const fullShot = await page.screenshot({
      path: join(siteDir, `${viewportName}-full.jpg`), type: 'jpeg', quality: 72,
      fullPage: true, clip: {x: 0, y: 0, width, height: shotHeight}
    });
    result.finalUrl = page.url();
    result.title = await page.title();
    result.viewports[viewportName] = {
      httpStatus, hiddenOverlays, pageHeight, shotCut: pageHeight > shotHeight,
      dom: await page.evaluate(measurePage),
      pixels: await measurePixels(context, fullShot)
    };
    await context.close();
  }
  writeFileSync(join(siteDir, 'measure.json'), JSON.stringify(result, null, 1));
  const {dom} = result.viewports.desktop;
  return `${result.title.slice(0, 50)} | h1 ${dom.largestText?.size}px ${dom.largestText?.font} | words ${dom.wordCount}`;
}

// Some sites scroll a box inside the page. Unfold that box, or only the first screen is captured.
async function expandInnerScroller(page) {
  await page.evaluate(() => {
    if (document.documentElement.scrollHeight > innerHeight * 1.5) return;
    const scroller = [...document.querySelectorAll('body, body *')]
      .filter(el => el.clientWidth > innerWidth * 0.8 && el.scrollHeight > innerHeight * 1.5 && /auto|scroll/.test(getComputedStyle(el).overflowY))
      .sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
    for (let el = scroller; el; el = el.parentElement) {
      el.style.setProperty('height', 'auto', 'important');
      el.style.setProperty('max-height', 'none', 'important');
      el.style.setProperty('overflow', 'visible', 'important');
      if (/fixed|absolute/.test(getComputedStyle(el).position)) el.style.setProperty('position', 'relative', 'important');
    }
  });
}

// Scrolls once so lazy images load, then returns to the top.
async function loadLazyContent(page) {
  await page.evaluate(async maxHeight => {
    for (let y = 0; y < Math.min(document.documentElement.scrollHeight, maxHeight); y += 700) {
      window.scrollTo(0, y);
      await new Promise(resolve => setTimeout(resolve, 180));
    }
    window.scrollTo(0, 0);
    const pending = [...document.images].filter(image => !image.complete);
    const loaded = Promise.all(pending.map(image => new Promise(resolve => {
      image.onload = image.onerror = resolve;
    })));
    await Promise.race([loaded, new Promise(resolve => setTimeout(resolve, 5000))]);
  }, MAX_SHOT_HEIGHT);
  await page.waitForTimeout(700);
}

// Text that takes up room but is fully transparent.
async function countHiddenText(page) {
  return page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,p')].filter(element => {
    if (!element.innerText.trim() || !element.offsetWidth) return false;
    for (let node = element; node; node = node.parentElement) if (getComputedStyle(node).opacity < 0.1) return true;
    return false;
  }).length);
}

// Some sites hide every section again when it leaves the screen upwards. Scroll down slowly and shoot from the end,
// with the floating header put back at the top of the page.
async function stayAtEnd(page) {
  await page.evaluate(async maxHeight => {
    for (let y = 0; y < Math.min(document.documentElement.scrollHeight, maxHeight); y += 350) {
      window.scrollTo(0, y);
      await new Promise(resolve => setTimeout(resolve, 450));
    }
    document.querySelectorAll('body *').forEach(element => {
      if (['fixed', 'sticky'].includes(getComputedStyle(element).position)) element.style.setProperty('position', 'absolute', 'important');
    });
  }, MAX_SHOT_HEIGHT);
  await page.waitForTimeout(900);
}

// Hides cookie bars and popups instead of clicking them, so no consent is given on anyone's behalf.
async function hideOverlays(page) {
  return page.evaluate(() => {
    const hidden = [];
    const overlayName = /cookie|consent|onetrust|gdpr|popup|pop-up|modal|klaviyo|newsletter|overlay|backdrop|geoloc|attentive|truste|usercentrics|didomi|shopify-pc|chat/i;
    const consentText = /cookies?\b|your privacy|tracking technolog/i;
    for (const element of allElements(document.body)) {
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      const share = (box.width * box.height) / (innerWidth * innerHeight);
      const name = `${element.id} ${element.className} ${element.getAttribute('aria-label') || ''}`;
      const floats = style.position === 'fixed' || (style.position === 'absolute' && Number(style.zIndex) > 100);
      const isDialog = element.matches('dialog[open], [role="dialog"], [aria-modal="true"]');
      if (!floats && !isDialog && !overlayName.test(name)) continue; // reading text is slow, so only suspects are read
      const asksConsent = share < 1.2 && consentText.test(element.innerText || '') && (element.innerText || '').length < 1500
        && element.querySelectorAll('button, [role="button"]').length >= 1;
      const isHeader = element.matches('header, nav') || Boolean(element.querySelector('header, nav'));
      if (isHeader) continue;
      if (floats && (overlayName.test(name) || asksConsent || (share > 0.35 && Number(style.zIndex) > 10))) hide(element, name);
      else if (asksConsent && /cookie|consent/i.test(name)) hide(element, name);
      else if (isDialog) hide(element, name);
    }
    for (const root of [document.documentElement, document.body]) {
      root.style.setProperty('overflow', 'visible', 'important');
      if (getComputedStyle(root).position === 'fixed') root.style.setProperty('position', 'static', 'important');
    }
    return hidden;

    function hide(element, name) {
      hidden.push(name.trim().slice(0, 60) || element.tagName);
      element.style.setProperty('display', 'none', 'important');
    }

    // Consent tools often live in a shadow root, which querySelectorAll does not enter.
    function allElements(root) {
      return [...root.querySelectorAll('*')].flatMap(el => el.shadowRoot ? [el, ...allElements(el.shadowRoot)] : [el]);
    }
  });
}

function withTimeout(promise, ms) {
  return Promise.race([promise, wait(ms).then(() => {
    throw new Error(`took longer than ${ms / 1000}s`);
  })]);
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

main();
