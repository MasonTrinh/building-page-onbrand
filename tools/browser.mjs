// Opens pages with the Chrome already on this machine. Nothing is downloaded or installed.
import {execSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {connect} from 'node:net';
import {join} from 'node:path';
import {interfaceAddress, startInterfaceProxy} from './interface-proxy.mjs';

export const VIEWPORTS = {
  desktop: {width: 1440, height: 900},
  mobile: {width: 390, height: 844, isMobile: true, hasTouch: true}
};

const localAddress = process.env.NETWORK_INTERFACE ? interfaceAddress(process.env.NETWORK_INTERFACE) : undefined;

export async function launchBrowser() {
  const options = {channel: 'chrome', headless: true};
  if (localAddress) {
    const proxy = await startInterfaceProxy(localAddress);
    options.proxy = {server: proxy.url};
    process.on('exit', () => console.log(`downloaded ${Math.round(proxy.traffic.bytesReceived / 1e6)} MB over ${process.env.NETWORK_INTERFACE}`));
  }
  return loadPlaywright().chromium.launch(options);
}

export async function openPage(browser, url, viewportName = 'desktop') {
  const {isMobile = false, hasTouch = false, ...viewport} = VIEWPORTS[viewportName];
  const context = await browser.newContext({viewport, isMobile, hasTouch, locale: 'en-US'});
  const page = await context.newPage();
  // Some sites keep loading for a long time, so wait for the first response and give the rest a limit.
  const response = await page.goto(url, {waitUntil: 'commit', timeout: 25000});
  await page.waitForLoadState('domcontentloaded', {timeout: 20000}).catch(() => {});
  await page.waitForLoadState('networkidle', {timeout: 6000}).catch(() => {});
  await page.waitForTimeout(1500);
  return {context, page, httpStatus: response ? response.status() : null};
}

// Runs `worker` over `items`, a few at a time, so a slow page does not hold up the others.
export async function runPool(items, worker, size = 4) {
  const queue = [...items];
  const runNext = async () => {
    while (queue.length) await worker(queue.shift());
  };
  await Promise.all(Array.from({length: size}, runNext));
}

// Waits while the machine is offline, so a dropped connection is not mistaken for a blocked site.
export async function waitForNetwork(maxMinutes = 20) {
  const deadline = Date.now() + maxMinutes * 60000;
  // Either address family is enough: a line can lose IPv4 and keep IPv6.
  const hosts = localAddress ? ['1.1.1.1'] : ['1.1.1.1', '2606:4700:4700::1111'];
  while (!(await Promise.all(hosts.map(canConnect))).includes(true)) {
    if (Date.now() > deadline) throw new Error(`machine offline for ${maxMinutes} minutes`);
    await new Promise(resolve => setTimeout(resolve, 3000));
  }
}

function canConnect(host) {
  return new Promise(resolve => {
    const socket = connect({host, port: 443, timeout: 3000, localAddress});
    const finish = online => { socket.destroy(); resolve(online); };
    socket.on('connect', () => finish(true));
    socket.on('error', () => finish(false));
    socket.on('timeout', () => finish(false));
  });
}

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const globalModules = execSync('npm root -g').toString().trim();
  const candidates = [
    'playwright-core',
    join(globalModules, '@playwright/cli/node_modules/playwright-core')
  ];
  const found = candidates.find(path => path === 'playwright-core' ? canResolve(require, path) : existsSync(path));
  if (!found) throw new Error('playwright-core not found. Ask the owner before installing anything.');
  return require(found);
}

function canResolve(require, name) {
  try {
    require.resolve(name);
    return true;
  } catch {
    return false;
  }
}
