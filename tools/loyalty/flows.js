// Shared states and dialogs for a loyalty page whose program is not the usual set of points rewards (no points, orders, friends, services).
// The page gives, before this file:
//   STORE {url, link, club, code, joinText, signInText, welcome}   welcome: text after joining
//     optional words: joinTitle, joinLabel, joinButton, keep, back, seen
//   STATES {member, new, empty, ...}                               each a person: {name, coupons: [{id, name, code, text, used, until}], ...}; `guest` needs no entry
//   REWARDS [{id, name, text}]                                     may be empty
//   draw()                       redraws the page for `person` (null for a guest)
//   check(reward)                {ok, html, action, main, more}: what the dialog says to a member and the label of its main button; when not ok, `main` and `more` replace the two links
//   take(reward, option)         changes `person` and returns the coupon {name, code, text, note}; the note shows once, not when the code is opened again
//   options(reward)              optional: [{name, note, pic, large}] to pick one from; `large` is the HTML of the large picture
//   preset(reward)               optional: the option already picked on the page
//   UNIT ['point', 'points']      optional, with person.balance and person.history [[date, what, change]]
//   pictured(picture, reward, coupon)  optional: corrects the copied picture in the dialog, coupon is null before a code exists
//   VOICE(text)                  optional: puts the shared sentences in the store's own way of speaking
//   guestText(reward)            optional: what a guest reads, instead of the reward's text
const SHOP = `href="${STORE.url}" target="_blank" rel="noopener"`;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const rewardDialog = $('#reward');
const accountDialog = $('#account');
const voice = text => typeof VOICE === 'function' ? VOICE(text) : text;
let person = null;
let chosen = null; // the reward in the dialog
let kept = null; // the reward a guest wanted before joining, or {open(), keep, back} for anything else the page wants to return to
let picked = ''; // the option, survives a failed try

function show(state) {
  person = STATES[state] ? structuredClone(STATES[state]) : null;
  document.body.dataset.state = state;
  $$('[data-on]').forEach(part => { part.hidden = !part.dataset.on.split(' ').includes(state); });
  $$('.preview [data-state]').forEach(button => button.setAttribute('aria-pressed', button.dataset.state === state));
  if ($('.fail')) { $('.fail').hidden = !person; $('.fail input').checked = false; }
  if ($('form.link')) drawLinkForm();
  redraw();
}

let showsAllHistory = false;
const amount = number => `${number.toLocaleString('en-US')} ${number === 1 ? UNIT[0] : UNIT[1]}`;

function drawHistory() {
  $$('.balance').forEach(part => { part.textContent = amount(person.balance); });
  $('.history tbody').innerHTML = person.history.slice(0, showsAllHistory ? undefined : 6).map(([date, what, change]) => `<tr><td>${date}</td><td>${what}</td><td>${change > 0 ? '+' : '−'}${Math.abs(change).toLocaleString('en-US')}</td></tr>`).join('') || voice(`<tr><td>Nothing yet. Each change to your ${UNIT[1]} is listed here.</td></tr>`);
  const toggle = $('.all-history');
  toggle.hidden = person.history.length < 7;
  toggle.textContent = showsAllHistory ? 'Show less' : `Show all ${person.history.length}`;
  toggle.setAttribute('aria-expanded', showsAllHistory);
  toggle.onclick = () => { showsAllHistory = !showsAllHistory; drawHistory(); };
}

function redraw() {
  if (person?.history && $('.history')) drawHistory();
  $$('.name').forEach(part => { part.textContent = person?.name || ''; });
  $$('.coupons').forEach(part => {
    part.innerHTML = (person?.coupons || []).map(({name, code, used, until}, index) => `<div><p>${name}<span>${code}${used ? ', used' : until ? `, until ${until}` : ''}</span></p>${used ? '' : `<button type="button" class="under" data-coupon="${index}">Use it</button>`}</div>`).join('') || `<p>${part.dataset.none || 'No codes yet.'}</p>`;
  });
  draw();
}

function openReward() {
  if (!person) return fillReward(`<p>${typeof guestText === 'function' ? guestText(chosen) : chosen.text}</p>`, `<button type="button" class="button full" data-account="join">${STORE.joinButton || 'Join'}</button><button type="button" class="button" data-account="login">Sign in</button>`);
  const {ok, html, action, main = `<a class="button full" ${SHOP}>Shop</a>`, more = ''} = check(chosen);
  if (!ok) return fillReward(html, `${main}${more || '<button type="button" class="button" data-close>Close</button>'}`);
  const list = typeof options === 'function' && options(chosen);
  const choice = list ? `<fieldset><legend>${chosen.pick || `Pick 1 of ${list.length}`}</legend>${list.map(({name, note, pic}) => `<label><input type="radio" name="option" value="${name.replaceAll('"', '&quot;')}"${picked === name ? ' checked' : ''}>${pic ? `<img src="${pic}" alt="">` : ''}<span>${name}</span><span>${note || ''}</span></label>`).join('')}</fieldset>` : '';
  fillReward(`${html}${choice}`, `<button type="button" class="button full take"${list && !picked ? ' disabled' : ''}>${action}</button><button type="button" class="button" data-close>Not now</button>`);
  $$('[name=option]', rewardDialog).forEach(input => input.addEventListener('change', () => { picked = input.value; drawOption(); $('.take', rewardDialog).disabled = false; }));
  $('.take', rewardDialog).onclick = takeReward;
}

// The big picture follows the option that is picked.
function drawOption(name = picked) {
  const option = name && typeof options === 'function' && options(chosen)?.find(item => name.startsWith(item.name));
  if (option?.large || option?.pic) $('.side .pic', rewardDialog).innerHTML = option.large || `<img src="${option.pic}" alt="">`;
}

function takeReward() {
  const button = $('.take', rewardDialog);
  button.setAttribute('aria-disabled', 'true');
  button.onclick = null;
  button.textContent = 'One moment';
  rewardDialog.dataset.busy = '';
  setTimeout(() => {
    delete rewardDialog.dataset.busy;
    if ($('.fail input').checked) {
      $('.fail input').checked = false;
      fillReward(`<p>We could not do this right now. Nothing was taken from your account.</p>`, '<button type="button" class="button full again">Try again</button><button type="button" class="button" data-close>Close</button>', 'That did not go through');
      $('.again', rewardDialog).onclick = openReward;
      return;
    }
    const {note, ...taken} = take(chosen, picked);
    const coupon = {id: chosen.id, used: false, ...taken};
    picked = '';
    person.coupons.unshift(coupon);
    redraw();
    showCoupon(coupon, 'It’s yours', note);
  }, 700);
}

const newCode = () => `${STORE.code}-${7 + person.coupons.length * 13}${'KRTWX'[person.coupons.length % 5]}Q${person.coupons.length + 1}`;

// Also opened from the list of codes, so a code can be found again.
function showCoupon(coupon, title, note) {
  const {id, name, code, text} = coupon;
  chosen = REWARDS.find(reward => reward.id === id);
  fillReward(`<p>${name}</p><p class="code"><span>${code}</span><button type="button" data-copy="${code}">Copy</button></p><p>${text}</p>${note ? `<p>${note}</p>` : ''}`, `<a class="button full" ${SHOP}>Shop</a><a class="button" href="#codes" data-close>See your codes</a>`, title, coupon);
  drawOption(name);
}

function fillReward(text, actions, title = chosen.name, coupon = null) {
  rewardDialog.dataset.id = chosen.id;
  $('.side', rewardDialog).innerHTML = $(`[data-picture="${chosen.id}"]`).outerHTML;
  $('.side', rewardDialog).inert = true;
  if (typeof pictured === 'function') pictured($('.side', rewardDialog), chosen, coupon);
  $('.words', rewardDialog).innerHTML = voice(`<h2 id="reward-title" tabindex="-1">${title}</h2>${text}<div class="actions">${actions}</div>`);
  drawOption();
  if (!rewardDialog.open) rewardDialog.showModal();
  $('h2', rewardDialog).focus({preventScroll: true});
}

function renderSum(rows) {
  return `<dl>${rows.map(([name, value]) => `<div><dt>${name}</dt><dd>${value.toLocaleString('en-US')}</dd></div>`).join('')}</dl>`;
}

// The store's own login, not a Joy block. In this design any email works and nothing is sent.
function openAccount(kind, reason = '') {
  if (rewardDialog.open) { kept = chosen; rewardDialog.close(); }
  const isJoining = kind === 'join';
  fillAccount(isJoining ? STORE.joinTitle || `Join ${STORE.club}` : 'Welcome back', `${reason && `<p>${reason}</p>`}<p>${isJoining ? STORE.joinText : STORE.signInText}${kept ? ` ${(kept.open && kept.keep) || STORE.keep || 'We’ll keep your reward open.'}` : ''}</p><form><label for="account-mail">Email Address</label><input id="account-mail" type="email" required autocomplete="email"><button class="button full">${isJoining ? STORE.joinLabel || 'Join' : 'Sign in'}</button></form><p>Preview: any email works and nothing is sent.</p>`, isJoining ? '<button type="button" class="under" data-account="login">Already have an account? Sign in</button>' : `<button type="button" class="under" data-account="join">New here? ${STORE.joinLabel || 'Join'}</button>`);
  $('#account-mail').focus();
  $('form', accountDialog).onsubmit = event => {
    event.preventDefault();
    const reward = kept;
    show(isJoining ? 'new' in STATES ? 'new' : 'empty' : 'member');
    if (isJoining) return welcome(reward);
    accountDialog.close();
    if (reward) reopen(reward); else scrollTo({top: 0});
  };
}

function welcome(reward) {
  fillAccount(`Welcome, ${person.name}`, `<p>${STORE.welcome}</p>`, `${reward ? `<button type="button" class="button full back">${(reward.open && reward.back) || STORE.back || 'Back to your reward'}</button>` : ''}${reward ? '<button type="button" class="button" data-close>Close</button>' : `<a class="button full" href="${STORE.seenAt || '#account-block'}" data-close>${STORE.seen || 'See your account'}</a>`}`);
  $('h2', accountDialog).focus({preventScroll: true});
  if (reward) $('.back', accountDialog).onclick = () => { accountDialog.close(); reopen(reward); };
}

function reopen(wanted) {
  if (wanted.open) return wanted.open();
  chosen = wanted;
  openReward();
}

function fillAccount(title, text, actions) {
  $('.words', accountDialog).innerHTML = voice(`<h2 id="account-title" tabindex="-1">${title}</h2>${text}<div class="actions">${actions}</div>`);
  if (!accountDialog.open) accountDialog.showModal();
}

function drawLinkForm(isReady = false) {
  $('form.link').innerHTML = voice(isReady ? `<label for="guest-link">Your link</label><div class="copyline"><input id="guest-link" readonly value="${STORE.link}/?ref=yourlink"><button type="button" data-copy="${STORE.link}/?ref=yourlink">Copy</button></div><p class="unit-note">Preview: this link is made up.</p>` : '<label for="guest-mail">Your email, to get your link</label><div class="copyline"><input id="guest-mail" type="email" required autocomplete="email"><button>Get link</button></div>');
}

async function copy(text, button) {
  try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; }
  catch {
    const field = button.previousElementSibling;
    if (field.select) field.select(); else getSelection().selectAllChildren(field);
    button.textContent = 'Selected';
  }
  setTimeout(() => { button.textContent = 'Copy'; }, 2000);
}

function say(text) {
  const toast = $('.toast');
  toast.textContent = text;
  toast.classList.add('up');
  clearTimeout(say.timer);
  say.timer = setTimeout(() => toast.classList.remove('up'), 3500);
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  const {state, account, reward, coupon, copy: text} = button?.dataset || {};
  if (state) show(state);
  if (account) openAccount(account);
  if (reward) { chosen = REWARDS.find(({id}) => id === reward); picked = typeof preset === 'function' ? preset(chosen) : ''; openReward(); }
  if (coupon) showCoupon(person.coupons[coupon], 'Your code');
  if (text) copy(text, button);
  if (event.target.matches('dialog') && !('busy' in event.target.dataset)) event.target.close();
  const closer = event.target.closest('.close, [data-close]');
  if (closer && !('busy' in closer.closest('dialog').dataset)) {
    closer.closest('dialog').close();
    const heading = closer.hash && $(`${closer.hash} :is(h2, h3)`);
    if (heading) { heading.tabIndex = -1; setTimeout(() => heading.focus({preventScroll: true})); } // after the browser has followed the link
  }
  if (event.target.closest('.menu a')) $('.menu').open = false;
});
document.addEventListener('keydown', event => { if (event.key === 'Escape' && $('.menu')?.open) { $('.menu').open = false; $('.menu summary').focus(); } });
$('form.link')?.addEventListener('submit', event => { event.preventDefault(); drawLinkForm(true); $('form.link button').focus(); });
// A second Escape would skip `cancel`, so the key itself is stopped while a reward is being taken.
rewardDialog.addEventListener('keydown', event => { if (event.key === 'Escape' && 'busy' in rewardDialog.dataset) event.preventDefault(); });
rewardDialog.addEventListener('cancel', event => { if ('busy' in rewardDialog.dataset) event.preventDefault(); });
// When the button that opened a dialog is gone, focus goes to the main heading instead of the top of the document.
[rewardDialog, accountDialog].forEach(dialog => dialog.addEventListener('close', () => setTimeout(() => {
  if (document.activeElement !== document.body || $('dialog[open]')) return;
  $('h1').tabIndex = -1;
  $('h1').focus({preventScroll: true});
})));
accountDialog.addEventListener('close', () => { kept = null; });
addEventListener('hashchange', () => { const state = location.hash.slice(1); if (state === 'guest' || state in STATES) show(state); });

show(location.hash.slice(1) in STATES ? location.hash.slice(1) : 'guest');

// In the earn block a gift opens from anywhere on its card, not only from its button.
document.addEventListener('click', event => {
  if (event.target.closest('a, button, summary, input, label') || String(getSelection())) return;
  const block = event.target.closest('[data-joy-block=earn]');
  let card = event.target;
  while (block && card !== block && !$('button[data-reward], button[data-coupon]', card)) card = card.parentElement;
  if (!block || card === block) return;
  const button = $('button[data-reward], button[data-coupon]', card);
  button.focus({preventScroll: true});
  button.click();
});
