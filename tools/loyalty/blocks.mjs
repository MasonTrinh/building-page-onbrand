// Markup that behavior.js needs, one function per Joy block. A page may replace any of them with its own, as long as the hooks (class names, data- attributes) stay.
const icons = {search: '<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>', bag: '<path d="M4 8h16v13H4zM8 8V6a4 4 0 0 1 8 0v2"/>'};
export const SIGNED_IN = 'member new empty';
export const nice = number => number.toLocaleString('en-US');
export const on = (states, html) => `<div class="on" data-on="${states}">${html}</div>`;
export const icon = name => `<svg class="icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.500" aria-hidden="true">${icons[name]}</svg>`;
export const outside = url => `href="${url}" target="_blank" rel="noopener"`;
export const joinButtons = (first = 'button full', second = 'button', label = 'Join') => `<div class="buttons"><button type="button" class="${first}" data-account="join">${label}</button><button type="button" class="${second}" data-account="login">Sign in</button></div>`;
export const goButtons = (first = 'button full', second = 'button') => `<div class="buttons"><a class="${first}" href="#rewards">See rewards</a><a class="${second}" href="#earn">Ways to earn</a></div>`;
export const pageLinks = goal => [['rewards', 'Rewards'], ['earn', 'Earn'], ['goal', goal], ['levels', 'Levels'], ['refer', 'Refer'], ['faq', 'Questions']].map(([id, name]) => `<a href="#${id}">${name}</a>`).join('');
export const accountIcons = url => `<nav class="right" aria-label="Account"><a class="search" ${outside(`${url}search`)} aria-label="Search">${icon('search')}</a><button type="button" data-account="login" class="on" data-on="guest" aria-label="Sign in">${icon('user')}</button><a href="#account-block" class="on" data-on="${SIGNED_IN}" aria-label="Your account">${icon('user')}</a><a ${outside(`${url}cart`)} aria-label="Bag">${icon('bag')}</a></nav>`;

const STATES = [['guest', 'Guest'], ['member', 'Signed in'], ['new', 'Just joined'], ['empty', 'Empty']];
const TOOLS = '<button type="button" class="more">+1,000 points</button><label class="fail"><input type="checkbox"> Next reward fails</label>';
export const FAIL = '<label class="fail"><input type="checkbox"> Next reward fails</label>';

// `states` and `tools` fill the grey preview bar. Pages with flows.js pass their own.
export function shell({header, blocks, footer, accountPicture, states: list = STATES, tools = TOOLS}) {
  const states = list.map(([id, name]) => `<button type="button" data-state="${id}">${name}</button>`).join('');
  const close = '<button type="button" class="close" aria-label="Close"></button>';
  return `<div class="preview"><span>Preview as</span>${states}${tools}</div>
${header}
<main>${blocks.join('\n')}</main>
${footer}
<dialog id="reward" aria-labelledby="reward-title"><div class="side"></div><div class="words"></div>${close}</dialog>
<dialog id="account" data-store="account" aria-labelledby="account-title"><div class="side">${accountPicture}</div><div class="words"></div>${close}</dialog>
<p class="toast" role="status"></p>`;
}

export function dashboard({title = '<span class="balance"></span>', note = ''} = {}) {
  return `<section class="account on" data-on="${SIGNED_IN}" data-joy-block="accountDashboard" id="account-block"><div class="top"><div><h2>${title}</h2>${note && `<p class="caps">${note}</p>`}</div><div class="mine"></div></div>
  <div class="three"><div><h3 class="now"></h3><div class="meter" role="img"><i></i></div><p class="next"></p></div><div><h3>Reward codes</h3><div class="coupons" aria-live="polite"></div></div><div><h3>Points history</h3><table><tbody></tbody></table><button type="button" class="under all-history"></button></div></div></section>`;
}

// `picture(reward)` returns the inside of the reward's picture: an <img> or the brand's own drawing.
export function rewards({rewards: list, picture, title, tabs = {}}) {
  const names = {all: 'All', money: 'Money off', goods: 'Pieces', extra: 'Extras', reach: 'In reach', ...tabs};
  return `<section class="rewards" data-joy-block="redeemProgram" id="rewards"><h2>${title}</h2><div class="tabs">${Object.entries(names).map(([id, name]) => `<button type="button" data-tab="${id}">${name}</button>`).join('')}</div><p class="count" role="status"></p>
  <ul class="cards">${list.map(reward => `<li data-kind="${reward.kind}" data-cost="${reward.cost}"><div class="pic">${picture(reward)}<i class="tag"></i></div><h3>${reward.name}</h3><p>${reward.text}</p><button type="button" class="buy" data-reward="${reward.id}" aria-haspopup="dialog"><span class="verb">Redeem</span><span>${nice(reward.cost)} points</span></button></li>`).join('')}</ul><p class="none"></p></section>`;
}

export const wayAction = (way, url) => `<span class="act">${way.act ? way.shop ? `<a class="under" ${outside(url)}>${way.act}</a>` : `<button type="button" class="under" data-do="${way.id}">${way.act}</button>` : ''}<span class="did">Done</span></span>`;

export function referral({referral: {friend, member}, link, title, picture}) {
  return `<section class="refer" data-joy-block="referral" id="refer"><div class="words"><h2>${title}</h2><p class="caps">They get $${friend} off. You get ${member} points.</p><p>Their $${friend} is for one order, with no minimum, and only for friends with no orders yet. You get ${member} points for each friend who orders, with no limit on the number of friends.</p>${on('guest', '<form class="link"></form>')}${on(SIGNED_IN, `<label for="my-link">Your link</label><div class="copyline"><input id="my-link" readonly value="${link}/?ref=maya"><button type="button" data-copy="${link}/?ref=maya">Copy</button></div>`)}</div>${picture}</section>`;
}

export const friends = (title = 'Your Referrals') => `<section class="referrals on" data-on="${SIGNED_IN}" data-joy-block="referralManagement" id="referrals"><h2>${title}</h2><div class="friends"></div></section>`;
export const faq = (list, title = 'Questions') => `<section class="faq" data-joy-block="faq" id="faq"><h2>${title}</h2><div>${list.map(([question, answer]) => `<details><summary><span>${question}</span><i></i></summary><p>${answer}</p></details>`).join('')}</div></section>`;
export const legal = (brand, what = 'customer, codes and history') => `<p class="legal">Unofficial concept — not affiliated with ${brand}. The ${what} on this page are made up. For internal review only.</p>`;

// The page script: the data, the brand's own drawing code, then the shared behaviour.
export function script({program, store, gifts, own, behavior}) {
  const data = {REWARDS: program.rewards, GIFTS: gifts, EARN: program.earn, TIERS: program.tiers.map(tier => ({...tier, extra: parseInt(tier.perk) || 0})), GOAL: program.goal, STORE: {...store, joinPoints: program.joinPoints}};
  return Object.entries(data).map(([name, value]) => `const ${name} = ${JSON.stringify(value)};\n`).join('') + own + behavior;
}

export const codes = (title = 'Reward codes', none = '') => `<div id="codes"><h3>${title}</h3><div class="coupons" aria-live="polite"${none && ` data-none="${none}"`}></div></div>`;
export const history = (title = 'Points history') => `<div class="history"><h3>${title}</h3><table><tbody></tbody></table><button type="button" class="under all-history"></button></div>`;
// Pictures that only a dialog shows: {reward id: markup}.
export const pictures = list => `<div hidden>${Object.entries(list).map(([id, html]) => `<div class="pic" data-picture="${id}">${html}</div>`).join('')}</div>`;

// The script of a page with flows.js: constants, the brand's own code, then the shared states and dialogs.
export const flowScript = ({data, own, flows}) => Object.entries(data).map(([name, value]) => `const ${name} = ${JSON.stringify(value)};\n`).join('') + own + flows;
