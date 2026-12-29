const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const START = {state: 'member', count: '3', pictures: 'on', lang: 'en', parts: 'all', layout: '', money: '', page: 1, open: '', tab: 'rewards', all: false};
const view = {...START, ...Object.fromEntries(new URLSearchParams(location.search))};
view.page = Number(view.page);
const SHOWN = STORE.shown || 6;
const PER_PAGE = 10;
let rewards = [];

function reset() {
  rewards = pickRewards();
  draw();
}

function draw() {
  const isGuest = view.state === 'guest';
  document.body.dataset.state = isGuest ? 'guest' : 'member';
  document.documentElement.lang = view.lang;
  $$('.frame').forEach(host => {
    host.dataset.state = document.body.dataset.state;
    $$('[data-on]', host.shadowRoot).forEach(part => { part.hidden = !part.dataset.on.split(' ').includes(document.body.dataset.state); });
  });
  const blocks = {myRewards, activity, accountDashboard};
  $$('[data-joy-block]').forEach(section => {
    const name = section.dataset.joyBlock;
    if (view[name]) section.dataset.layout = view[name];
    section.setAttribute('aria-busy', view.state === 'loading');
    section.innerHTML = isGuest ? guest(name) : blocks[name](section.dataset.layout);
    // A tile in the colour of its ground would vanish: then ink and paper change places.
    $$('.tile.bare', section).forEach(tile => tile.classList.toggle('turned', getComputedStyle(tile).backgroundColor === getComputedStyle(section).backgroundColor));
  });
}

// ---- 1. My rewards
function myRewards(layout) {
  return `<header><h2>${t('rewards')}</h2></header>${rewardsBody(layout, SHOWN)}`;
}

function rewardsBody(layout, shown) {
  if (view.state === 'loading') return bones(layout === 'shelf' ? 'tiles' : 'rows', 3);
  if (view.state === 'empty' || !rewards.length) return nothing('none', 'noneText', 'see');
  const list = view.all ? rewards : rewards.slice(0, layout === 'first' ? shown + 1 : shown);
  const rest = list.length < rewards.length ? `<button class="button wide" data-do="all">${t('more')} (${rewards.length - list.length})</button>` : '';
  if (layout !== 'first') return `<ul class="rewards ${layout}" data-count="${Math.min(list.length, 3)}">${list.map(reward => rewardItem(reward, layout)).join('')}</ul>${rest}`;
  const [first, ...others] = list;
  return `<div class="first-of${others.length ? '' : ' only'}"><ul class="rewards lead">${rewardItem(first, 'lead')}</ul>${others.length ? `<div><ul class="rewards list">${others.map(reward => rewardItem(reward, 'list')).join('')}</ul>${rest}</div>` : ''}</div>`;
}

function rewardItem(reward, layout) {
  const {id, value, title, code, state, pic} = reward;
  const big = value || title;
  const picture = view.pictures === 'on' ? pic : '';
  const size = big.length > 16 ? ' longer' : big.length > 8 ? ' long' : '';
  const figure = `<b class="value${size}">${big}</b>`;
  const isOpen = view.open === id;
  const tile = layout === 'shelf' ? `<div class="tile${picture ? picture.startsWith('data:image/png') ? ' cut' : '' : ' bare'}">${picture ? `<img src="${picture}" alt="">` : figure}</div>` : picture ? `<div class="tile"><img src="${picture}" alt=""></div>` : '';
  const main = state === 'ready' ? `<button class="button full" data-do="apply" data-id="${id}">${t('apply')}</button>` : '';
  const quiet = state === 'revoked' ? '' : `<button class="quiet" data-do="open" data-id="${id}" aria-expanded="${isOpen}">${t(isOpen ? 'close' : 'details')}</button>`;
  return `<li class="reward${picture ? ' has-pic' : ''}" data-state="${state}">${tile}<div class="what">${layout === 'shelf' && !picture ? '' : figure}${value ? `<h3>${title}</h3>` : ''}<p class="when">${when(reward)}</p>${layout === 'lead' && code && state !== 'revoked' ? `<p class="code">${t('code')} <span>${code}</span></p>` : ''}</div><div class="do">${main}${quiet}</div>${isOpen ? panel(reward) : ''}</li>`;
}

// What stays quiet until it is asked for: the code, sending it on, giving it back.
function panel({id, code, asks}) {
  const line = asks === 'send' ? `<form class="field" data-id="${id}"><label for="to-${id}">${t('mail')}</label><span><input id="to-${id}" type="email" required placeholder="name@email.com"><button class="button full">${t('sendGo')}</button></span></form>`
    : asks === 'revoke' ? `<p>${t('sure')}</p><p class="acts"><button class="quiet" data-do="revoke" data-id="${id}">${t('revoke')}</button><button class="quiet" data-do="keep" data-id="${id}">${t('keep')}</button></p>`
    : `<p class="code">${t('code')} <span>${code}</span></p><p class="acts"><button class="quiet" data-do="copy" data-id="${id}">${t('copy')}</button><button class="quiet" data-do="send" data-id="${id}">${t('send')}</button><button class="quiet" data-do="ask" data-id="${id}">${t('revoke')}</button></p>`;
  return `<div class="panel">${line}<p class="said" role="status"></p></div>`;
}

function when({state, until, from}) {
  if (state === 'applied') return t('applied');
  if (state === 'revoked') return t('revoked');
  if (state === 'later') return `${t('from')} ${day(from)}`;
  return until ? `${t('until')} ${day(until)}` : t('always');
}

// ---- 2. Activity history
function activity(layout) {
  return `<header><h2>${t('history')}</h2></header>${historyBody(layout)}`;
}

function historyBody(layout) {
  if (view.state === 'loading') return bones('rows', 5);
  if (view.state === 'empty' || !STORE.history.length) return nothing('noHistory', 'noHistoryText');
  const pages = Math.ceil(STORE.history.length / PER_PAGE);
  const rows = STORE.history.slice((view.page - 1) * PER_PAGE, view.page * PER_PAGE);
  const body = layout === 'months' ? byMonth(rows).map(([month, items]) => `<div class="month"><h3>${month}</h3><ul class="rows">${items.map(historyRow).join('')}</ul></div>`).join('') : `<ul class="rows">${rows.map(historyRow).join('')}</ul>`;
  return `<div class="history ${layout}">${body}</div>${pages > 1 ? `<nav class="pages" aria-label="${t('history')}"><button class="quiet" data-do="previous"${view.page === 1 ? ' disabled' : ''}>${t('previous')}</button><span>${t('page')} ${view.page} / ${pages}</span><button class="quiet" data-do="next"${view.page === pages ? ' disabled' : ''}>${t('next')}</button></nav>` : ''}`;
}

function historyRow({id, action, amount, date, status, order, code, detail}) {
  const isOpen = detail && view.open === `row-${id}`;
  const extra = [status && `<span class="status">${t(status)}</span>`, order && `<a href="#order-${order}">${t('order')} #${order}</a>`, code && `<span>${t('code')} ${code}</span>`].filter(Boolean).join('');
  return `<li class="row"><b class="amount">${signed(amount)}</b><div class="what"><h4>${say(action)}</h4>${extra ? `<p class="extra">${extra}</p>` : ''}</div><time datetime="${date}">${day(date)}</time>${detail ? `<button class="quiet" data-do="open" data-id="row-${id}" aria-expanded="${isOpen}">${t(isOpen ? 'close' : 'details')}</button>` : ''}${isOpen ? `<ul class="lines">${detail.map(([name, value]) => `<li><span>${name}</span><span>${signed(value)}</span></li>`).join('')}</ul>` : ''}</li>`;
}

// ---- 3. Account dashboard. The name and the points stand where one of Joy's four headers goes.
function accountDashboard(layout) {
  const has = {rewards: STORE.rewards.length && !['history', 'none'].includes(view.parts), history: STORE.history.length && !['rewards', 'none'].includes(view.parts)};
  const used = STORE.use;
  const side = layout === 'columns';
  const parts = [
    has.rewards && ['rewards', t('rewards'), rewardsBody(side ? 'list' : used.myRewards?.[0] || 'list', 3)],
    has.history && ['history', t('history'), historyBody(side ? 'ledger' : used.activity?.[0] || 'ledger')]
  ].filter(Boolean);
  const isTabs = !side && parts.length === 2;
  const open = parts.find(([id]) => id === view.tab) || parts[0];
  const body = isTabs ? `<div class="tabs" role="tablist">${parts.map(([id, name]) => `<button role="tab" data-do="tab" data-id="${id}" aria-selected="${id === open[0]}">${name}</button>`).join('')}</div><div role="tabpanel">${open[2]}</div>` : parts.map(([, name, html]) => `<div class="part-of"><h3 class="name">${name}</h3>${html}</div>`).join('');
  return `<div class="dash${parts.length ? '' : ' alone'}"><div class="me">${standing()}</div>${parts.length ? `<div class="mine">${body}</div>` : ''}</div>`;
}

function standing() {
  const {points, level} = STORE;
  const isNew = view.state === 'empty';
  if (view.state === 'loading') return `<h2>${t('account')}</h2>${bones('rows', 2)}`;
  const facts = points && !isNew ? [points.expiring && `<p><b>${count(points.expiring[0])}</b> ${t('expire')} ${day(points.expiring[1])}</p>`, points.pending && `<p><b>${count(points.pending)}</b> ${t('waiting')}</p>`].filter(Boolean).join('') : '';
  return `<div class="points"><h2>Maya</h2>${points ? `<p class="balance"><b>${isNew ? points.start : points.balance}</b> ${say(points.unit)}</p>` : ''}${facts ? `<div class="facts">${facts}</div>` : ''}</div>${level && view.parts !== 'flat' ? levelBar(isNew ? {...level, now: level.first, share: level.share === undefined ? undefined : 0, note: level.firstNote} : level) : ''}`;
}

const levelBar = ({now, share, note}) => `<div class="level"><h3 class="name">${now}</h3>${share === undefined ? '' : `<div class="bar" role="img" aria-label="${Math.round(share * 100)}%"><i style="width:${share * 100}%"></i></div>`}<p>${note}</p></div>`;

// ---- shared
const guest = name => `<header><h2>${t({myRewards: 'rewards', activity: 'history', accountDashboard: 'account'}[name])}</h2><p>${t('guest')}</p></header><div class="buttons"><button class="button full">${t('join')}</button><button class="button">${t('signIn')}</button></div>`;
const nothing = (title, text, link) => `<div class="nothing"><h3 class="name">${t(title)}</h3><p>${t(text)}</p>${link ? `<a class="button" href="loyalty-page">${t(link)}</a>` : ''}</div>`;
const bones = (kind, count) => `<div class="bones ${kind}" role="status"><span class="hear">${t('loading')}</span>${'<div><i></i><i></i><i></i></div>'.repeat(count)}</div>`;

function pickRewards() {
  const all = STORE.rewards.map((reward, index) => ({...reward, value: sayValue(reward.value), title: say(reward.title), id: `r${index}`, state: 'ready'}));
  if (!all.length) return [];
  const many = Array.from({length: 12}, (_, index) => ({...all[index % all.length], id: `r${index}`, code: index < all.length ? all[index].code : `${all[index % all.length].code}${index}`}));
  const states = ['ready', 'applied', 'later', 'revoked'];
  if (view.count === 'states') return many.slice(0, 4).map((reward, index) => ({...reward, state: states[index], from: '2027-01-12'}));
  if (view.count === '12') return many.map((reward, index) => index === 4 ? {...reward, state: 'later', from: '2027-01-12'} : reward);
  return all.slice(0, Number(view.count)).map((reward, index) => index === 2 && STORE.points ? {...reward, state: 'later', from: '2027-01-12'} : reward);
}

function byMonth(rows) {
  const months = new Map();
  rows.forEach(row => { const month = new Date(`${row.date}T12:00`).toLocaleDateString(view.lang, {month: 'long', year: 'numeric'}); months.set(month, [...months.get(month) || [], row]); });
  return [...months];
}

function t(key) { return WORDS[view.lang][key]; }
function say(text = '') { return view.lang === 'de' ? GERMAN[text] || text : text; }
function sayValue(text = '') { return view.lang === 'de' ? GERMAN[text] || text.replace(' off', ' Rabatt') : text; }
function day(date) { return new Date(`${date}T12:00`).toLocaleDateString(view.lang === 'de' ? 'de' : 'en-GB', {day: 'numeric', month: view.lang === 'de' ? 'long' : 'short'}); }
function count(number) { return `${number.toLocaleString('en-US')} ${number === 1 ? say(STORE.points.unit).replace(/s$/, '') : say(STORE.points.unit)}`; }
function signed(amount) { const size = Math.abs(amount).toLocaleString('en-US', view.money ? {minimumFractionDigits: 2} : {}); return `${amount < 0 ? '−' : '+'}${view.money ? '$' : ''}${size}`; }

document.addEventListener('click', event => {
  const button = event.target.closest('[data-do]');
  if (!button) return;
  const {do: action, id} = button.dataset;
  const reward = rewards.find(item => item.id === id);
  const at = () => $(`[data-do=open][data-id="${id}"]`, blockOf);
  const block = button.closest('[data-joy-block]').id;
  let blockOf = document.getElementById(block);
  if (action === 'copy') { navigator.clipboard?.writeText(reward.code).catch(() => {}); $('.said', button.closest('.panel')).textContent = t('copied'); return; }
  if (action === 'open') { view.open = view.open === id ? '' : id; if (reward) reward.asks = ''; }
  if (action === 'apply') reward.state = 'applied';
  if (action === 'send') reward.asks = 'send';
  if (action === 'ask') reward.asks = 'revoke';
  if (action === 'keep') reward.asks = '';
  if (action === 'revoke') { reward.state = 'revoked'; view.open = ''; }
  if (action === 'all') view.all = true;
  if (action === 'tab') view.tab = id;
  if (action === 'next') view.page += 1;
  if (action === 'previous') view.page -= 1;
  draw();
  blockOf = document.getElementById(block);
  ($(`[data-do="${action}"]${id ? `[data-id="${id}"]` : ''}`, blockOf) || at() || $('h2,h3', blockOf))?.focus?.({preventScroll: true});
});

document.addEventListener('submit', event => {
  event.preventDefault();
  $('.said', event.target.closest('.panel')).textContent = `${t('sent')} ${$('input', event.target).value}`;
});

$$('.frame').forEach(host => host.attachShadow({mode: 'open'}).append($('#frame-css').content.cloneNode(true), $(`#${host.dataset.part}`).content.cloneNode(true)));
$$('[data-pick]').forEach(select => {
  select.value = view[select.dataset.pick];
  select.onchange = () => { view[select.dataset.pick] = select.value; view.page = 1; view.all = false; reset(); };
});
reset();
