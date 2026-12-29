// A second page for a store: the Joy blocks its loyalty page does not have to show. One file per store: products/<id>/more-blocks/build.mjs
// calls buildMore(id, store). The store's header, footer, fonts and questions come from its loyalty page, so build that page first.
// `store.blocks` is the order: [block, layout, tone]. Layouts are in more.css. Every number comes from program.txt, or `refer.example` is true.
import {readFileSync} from 'node:fs';
import {openKit} from '../../page-kit.mjs';
import {goalPicker, renderGoalTypes} from './goals.mjs';
import {readQr} from './qr.mjs';

const WORDS = {invite: 'Invite a friend', back: 'See rewards'};
const RENDER = {hero, milestones, referral, referralManagement, walletPass, linkAccounts, faq, inlineBanner};
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');

export function buildMore(id, store) {
  const kit = openKit(id, 'more-blocks');
  const main = readFileSync(new URL(`../../../products/${id}/loyalty-page/index.html`, import.meta.url), 'utf8');
  const {fonts, frame, header, footer, questions} = splitPage(main);
  const pics = Object.fromEntries(Object.entries(store.pics).map(([name, [file, options]]) => [name, kit.image(file, {width: 1200, quality: 5, ...options})]));
  const page = {...store, start: (store.join.match(/get ([\d,]+) \w+ for (?:your|ur) account/) || [])[1], words: {...WORDS, ...store.words}, friends: store.friends || friendsList(store.refer.each), pics, questions, logo: wholeLogo(store.logo || kit.logo(store.name)), qr: readQr(id)};
  const sections = store.blocks.map(([block, layout, tone]) => `<section id="${block}" data-joy-block="${block}" data-layout="${layout}"${tone ? ` data-tone="${tone}"` : ''}${block === 'referralManagement' ? ' data-on="member new"' : ''}>${RENDER[block](page)}</section>`).join('\n');
  kit.write({
    title: `${store.program}: more blocks`,
    css: `${fonts}${read('more.css')}:root{${store.look}}${store.phone ? `@media(max-width:760px){:root{${store.phone}}}` : ''}${Object.entries(store.tones || {}).map(([name, look]) => `[data-tone=${name}]{${look}}`).join('')}${store.css || ''}`,
    body: `${previewBar(store)}<div class="frame" data-part="header"></div><main>${sections}</main><div class="frame" data-part="footer"></div>
<template id="frame-css"><style>${frame}${store.frameCss || ''}</style></template><template id="header">${header}</template><template id="footer">${footer}</template><dialog aria-labelledby="dialog-title"></dialog>`,
    script: `const STORE=${JSON.stringify({name: store.name, link: store.link, program: store.program, join: store.join, passWord: store.passWord || 'card'}).replaceAll('</', '<\\/')};\n${read('more.js')}`
  });
}

// Joy: a heading, a line of text, up to 2 buttons, 1 picture. Signed in: customer name, balance.
function hero({pics, copy: {hero: [title, guest, member]}, words}) {
  return `${photo(pics.hero, 'hero')}<div class="words"><h1>${title}</h1>${on('guest', `<p>${guest}</p>${joinButtons(words)}`)}${on('member', `<p>${member}</p>`)}${on('new', `<p>Welcome, Maya. ${guest}</p>`)}${on('member new', `<div class="buttons"><a class="button full" href="#referral">${words.invite}</a><a class="button" href="loyalty-page">${words.back}</a></div>`)}</div>`;
}

// Joy: name, steps, reward of each step. Signed in: progress. A step is [label, reward, drawing]; the drawing is optional.
function milestones(store) {
  const {pics, copy: {milestones: [title, text]}, goal: {steps, done, begin = 0, now, none}} = store;
  return `${photo(pics.goal, 'goal')}<div class="words"><div class="goal-type" data-goal="">${head(title, text)}<ol class="steps" style="--count:${steps.length}">${steps.map(([label, reward, mark], index) => `<li${index < done ? ` data-reached="${index < begin ? 'member new' : 'member'}"` : ''}><i>${mark || `<b>${index + 1}</b>`}</i><div><h3>${label}</h3>${reward ? `<p>${reward}</p>` : ''}</div></li>`).join('')}</ol>${on('member', `<p class="now">${now}</p>`)}${on('new', `<p class="now">${none}</p>`)}</div>${renderGoalTypes(store)}</div>`;
}

// Joy: what the friend gets, what the member gets, 1 picture, email field to get the link, copy link, share buttons.
function referral({pics, copy: {referral: [title, text]}, refer: {friend, member}, link, words}) {
  const gets = (name, [value, note]) => `<div><dt>${name}</dt><dd>${value}</dd><dd class="note">${note}</dd></div>`;
  return `${photo(pics.friend, 'friend')}<div class="words">${head(title, text)}<dl>${gets(words.they || 'Your friend gets', friend)}${gets(words.you || 'You get', member)}</dl><div class="act">
${on('guest', `<form class="field" data-form="link"><label for="mail">Your email, to get a link</label><span><input id="mail" type="email" required autocomplete="email" placeholder="name@email.com"><button class="button full">${words.getLink || 'Get link'}</button></span></form>`)}
${on('member new', `<div class="field"><label for="own">Your link</label><span><input id="own" readonly value="${link}/maya"><button class="button full" data-copy>${words.copy || 'Copy'}</button></span></div><p class="share"><button data-share="Email">Email</button><button data-share="WhatsApp">WhatsApp</button><button data-share="Messenger">Messenger</button></p>`)}<p class="said" role="status"></p></div></div>`;
}

// Joy: personal link with copy, list of referral activities. The friends are made up.
function referralManagement({copy: {manage: [title, none]}, friends, link, words}) {
  return `<div class="top">${head(title, on('member', friends.total))}<div class="field"><label for="own-2">Your link</label><span><input id="own-2" readonly value="${link}/maya"><button class="button" data-copy>${words.copy || 'Copy'}</button></span><p class="said" role="status"></p></div></div>
<ul class="friends" data-on="member">${friends.list.map(([name, state, reward, date]) => `<li${reward ? '' : ' class="waiting"'}><h3>${name}</h3><p>${state}</p><b>${reward}</b><time>${date}</time></li>`).join('')}</ul>${on('new', `<p class="none">${none}</p>`)}`;
}

// Joy: text, 1 picture, Apple Wallet and Google Wallet buttons, QR code. The card shows only what Joy knows: program, name, balance or level.
function walletPass({pics, copy: {wallet: [title, text]}, card: {value, unit, level}, program, logo, qr, start}) {
  const field = (label, body) => `<div><dt>${label}</dt><dd>${body}</dd></div>`;
  return `<div class="stage">${photo(pics.wallet, 'behind')}<div class="pass" role="img" aria-label="${program} card for a phone wallet"><div class="pass-top"><span class="pass-logo">${logo}</span><p>${on('member', `<b>${value}</b> ${unit}`)}${on('guest', `<b>${card0(value)}</b> ${unit}`)}${on('new', `<b>${start || card0(value)}</b> ${unit}`)}</p></div><div class="pass-pic">${pics.pass ? `<img src="${pics.pass}" alt="">` : ''}<strong>${program}</strong></div><dl>${field('Name', `${on('member new', 'Maya')}${on('guest', 'Your name')}`)}${field(level[0], level[2] ? `${on('member', level[1])}${on('guest new', level[2])}` : level[1])}</dl><div class="qr">${qr}</div></div></div>
<div class="words">${head(title, text)}<div class="buttons"><button class="button full" data-open="apple">Apple Wallet</button><button class="button full" data-open="google">Google Wallet</button></div><div class="scan"><span class="qr">${qr}</span><p>On a computer? Scan this with your phone.</p></div></div>`;
}

// Joy: text, 1 button, a form with email or phone.
function linkAccounts({pics, copy: {link: [title, text, button]}}) {
  return `${photo(pics.link, 'link')}<div class="words">${head(title, text)}<button class="button full" data-open="link">${button || 'Link an account'}</button></div>`;
}

function faq({copy, questions}) {
  return `${head(copy.faq || 'Questions')}<div class="asks">${questions.map(([question, answer], index) => `<details${index ? '' : ' open'}><summary>${question}<i></i></summary><p>${answer}</p></details>`).join('')}</div>`;
}

function inlineBanner({pics, copy: {banner: [title, guest, member]}, words, start, card}) {
  return `${photo(pics.banner, 'banner')}<div class="words"><h2>${title}</h2>${on('guest', `<p>${guest}</p>${joinButtons(words)}`)}${on('member', `<p>${member}</p>`)}${on('new', `<p>${start ? `You have ${start} ${card.unit}, Maya.` : guest}</p>`)}${on('member new', `<div class="buttons"><a class="button full" href="loyalty-page">${words.back}</a></div>`)}</div>`;
}

// The goal most programs have: `orders` orders of at least `least` give `points` points, once.
export const orderGoal = (orders, least, points, marks = []) => ({
  text: `Place ${orders} orders of at least $${least} each and get ${points} points. Once, on top of the points from your orders.`,
  steps: Array.from({length: orders}, (_, index) => [`Order ${index + 1}`, index === orders - 1 ? `${points} points` : '', marks[index]]),
  done: orders - 1, now: `${orders - 1} of ${orders} orders. One more to go.`, none: `0 of ${orders} orders. Your next one is the first.`
});

export const pointsRefer = (dollars, points) => ({friend: [`$${dollars}`, 'off one order, if they have no orders yet. No minimum.'], member: [points, 'points for each friend who orders. No limit.'], each: `${points} points`});

function friendsList(each) {
  return {total: '2 friends have ordered', list: [['Noor', 'First order placed', each, 'Dec 12'], ['Theo', 'First order placed', each, 'Dec 3'], ['Iris', 'No order yet', '', 'Nov 28']]};
}

function previewBar(store) {
  const {refer} = store;
  return `<div class="preview"><span>Preview as</span>${[['member', 'Signed in'], ['new', 'Just joined'], ['guest', 'Guest']].map(([id, name]) => `<button data-state="${id}">${name}</button>`).join('')}${goalPicker(store)}<a href="loyalty-page">Loyalty page</a>${refer.example ? '<em>Referral rewards are examples: this program has none yet</em>' : ''}</div>`;
}

const on = (states, html) => `<span class="on" data-on="${states}">${html}</span>`;
const head = (title, text = '') => `<header><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}</header>`;
const photo = (file, kind) => file ? `<div class="photo ${kind}"><img src="${file}" alt=""></div>` : '';
const joinButtons = words => `<div class="buttons"><button class="button full" data-open="join">${words.join || 'Join'}</button><button class="button" data-open="signin">${words.signIn || 'Sign in'}</button></div>`;
const card0 = value => /^[\d,]+$/.test(value) ? '0' : value;

// A logo without a viewBox is cut when it is drawn smaller.
const wholeLogo = logo => /<svg[^>]*viewBox/i.test(logo) ? logo : logo.replace(/<svg([^>]*?)width="([\d.]+)(?:px)?"([^>]*?)height="([\d.]+)(?:px)?"/, '<svg viewBox="0 0 $2 $4"$1width="$2"$3height="$4"');

// Fonts stay in the page. The rest of the CSS goes with the header and footer into a shadow root, so it cannot touch the blocks.
function splitPage(html) {
  const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  const frame = css.replace(/@font-face\{[^}]*\}/g, '').replace(/:root(\[[^\]]+\])/g, ':host($1)').replace(/(^|[{},\s])body(\[[^\]]+\])/g, '$1:host($2)').replace(/(^|[{},\s;])(?::root|html|body)(?=[\s{,>])/g, '$1:host');
  const part = pattern => (html.match(pattern)?.[0] || '').replace(/href="#/g, 'href="loyalty-page#');
  const list = html.match(/data-joy-block="faq"[\s\S]*?<\/section>/)[0];
  return {fonts: (css.match(/@font-face\{[^}]*\}/g) || []).join(''), frame, header: part(/<header[\s\S]*?<\/header>/), footer: part(/<footer[\s\S]*<\/footer>/),
    questions: [...list.matchAll(/<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)].map(([, question, answer]) => [question.replace(/<i[^>]*>[\s\S]*?<\/i>|<[^>]+>/g, '').trim(), answer.replace(/<[^>]+>/g, '').trim()])};
}
