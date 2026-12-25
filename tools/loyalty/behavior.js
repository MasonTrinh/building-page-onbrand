// Shared behaviour of a points loyalty page: the four states, the reward and account dialogs, codes, history.
// The page gives the data (REWARDS, GIFTS, EARN, TIERS, GOAL, STORE, MEMBER) and `renderPoints(number, {off, missing})`, the brand's own picture of a number of points.
// A page may also define `decorate()`, called after every draw.
const TODAY = '12 Apr 2027';
const PEOPLE = {
  guest: null,
  member: MEMBER,
  new: {name: MEMBER.name, balance: STORE.joinPoints, spent: 0, orders: 0, done: ['account'], history: [[TODAY, 'Account created', STORE.joinPoints]], coupons: [], friends: []},
  empty: {name: MEMBER.name, balance: 0, spent: 0, orders: 0, done: [], history: [], coupons: [], friends: []}
};
const SHOP = `href="${STORE.url}" target="_blank" rel="noopener"`;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const points = number => `${number.toLocaleString('en-US')} ${number === 1 ? 'point' : 'points'}`;
const rewardDialog = $('#reward');
const accountDialog = $('#account');
let person = null;
let chosen = null; // the reward in the dialog
let kept = null; // the reward a guest wanted before joining
let pickedGift = ''; // survives a failed try
let tab = 'all';

function show(state) {
  person = PEOPLE[state] && structuredClone(PEOPLE[state]);
  document.body.dataset.state = state;
  $$('[data-on]').forEach(part => { part.hidden = !part.dataset.on.split(' ').includes(state); });
  $$('.preview [data-state]').forEach(button => button.setAttribute('aria-pressed', button.dataset.state === state));
  $('.fail').hidden = !person;
  $('.more').hidden = !person;
  $('.fail input').checked = false;
  if (!person && tab === 'reach') tab = 'all';
  drawLinkForm();
  draw();
}

function draw() {
  if (person) drawAccount();
  drawRewards();
  drawWays();
  const orders = person?.orders || 0;
  $$('.goal li').forEach((item, index) => item.classList.toggle('placed', index < orders || orders >= GOAL.orders));
  $('.goal-now').textContent = orders >= GOAL.orders ? `You placed ${GOAL.orders} of ${GOAL.orders}. The ${points(GOAL.points)} are yours.` : `You have placed ${orders} of ${GOAL.orders}.`;
  const tier = person && tierOf(person.spent).name;
  $$('.tiers li').forEach(item => { $('.tag', item).hidden = item.dataset.tier !== tier; });
  if (typeof decorate === 'function') decorate();
}

let showsAllHistory = false;

function drawAccount() {
  $$('.name').forEach(part => { part.textContent = person.name; });
  $$('.balance').forEach(part => { part.textContent = points(person.balance); });
  const first = REWARDS[0];
  $$('.first-reward').forEach(part => { part.textContent = person.balance < first.cost ? `Your first reward is at ${points(first.cost)}.` : 'You have a reward in reach.'; });
  const tier = tierOf(person.spent);
  const next = TIERS[TIERS.indexOf(tier) + 1];
  $('.mine').innerHTML = renderPoints(person.balance);
  $('.account .now').textContent = tier.name;
  $('.meter i').style.width = `${next ? person.spent / next.from * 100 : 100}%`;
  $('.meter').setAttribute('aria-label', next ? `$${person.spent} spent of $${next.from}, for ${next.name}` : `$${person.spent} spent, the highest level`);
  $('.account .next').textContent = `$${person.spent} spent. ${next ? `$${next.from - person.spent} more to ${next.name}.` : ''}`;
  $('.coupons').innerHTML = person.coupons.map(({name, code, used}, index) => `<div><p>${name}<span>${used ? `${code}, used` : code || 'Redeemed'}</span></p>${used ? '' : `<button type="button" class="under" data-coupon="${index}">${code ? 'Use it' : 'Details'}</button>`}</div>`).join('') || '<p>No codes yet.</p>';
  $('.account tbody').innerHTML = person.history.slice(0, showsAllHistory ? undefined : 6).map(([date, what, change]) => `<tr><td>${date}</td><td>${what}</td><td>${change > 0 ? '+' : '−'}${Math.abs(change).toLocaleString('en-US')}</td></tr>`).join('') || '<tr><td>Nothing yet. Each change to your points is listed here.</td></tr>';
  const toggle = $('.all-history');
  toggle.hidden = person.history.length < 7;
  toggle.textContent = showsAllHistory ? 'Show less' : `Show all ${person.history.length}`;
  toggle.setAttribute('aria-expanded', showsAllHistory);
  $('.friends').innerHTML = person.friends.map(([who, what, got]) => `<p><span>${who}</span><span>${what}</span><span>${got}</span></p>`).join('') || '<p><span>No referrals yet. Friends who use your link are listed here.</span></p>';
}

function drawRewards() {
  const inReach = cost => Boolean(person) && cost <= person.balance;
  $$('.cards li').forEach(card => {
    const cost = Number(card.dataset.cost);
    $('.tag', card).textContent = !person ? '' : inReach(cost) ? 'In reach' : `${(cost - person.balance).toLocaleString('en-US')} to go`;
    const gap = person ? cost - person.balance : 0;
    const button = $('[data-reward]', card);
    $('.verb', button).textContent = inReach(cost) ? 'Redeem' : 'View';
    button.classList.toggle('far', gap > 0);
    button.setAttribute('aria-label', `${inReach(cost) ? 'Redeem' : 'View'} ${$('h3', card).textContent}, ${points(cost)}${gap > 0 ? `, ${gap} to go` : ''}`);
    card.hidden = !(tab === 'all' || tab === card.dataset.kind || (tab === 'reach' && inReach(cost)));
  });
  $$('[data-tab]').forEach(button => button.setAttribute('aria-pressed', button.dataset.tab === tab));
  $('[data-tab=reach]').hidden = !person;
  const shown = $$('.cards li:not([hidden])').length;
  $('.none').hidden = shown > 0;
  if (person) $('.none').textContent = `Nothing in reach yet. ${points(REWARDS[0].cost - person.balance)} more for ${REWARDS[0].name}.`;
  $('.count').textContent = `${shown} ${shown === 1 ? 'reward' : 'rewards'}`;
}

function drawWays() {
  EARN.forEach(({id, gives}) => {
    const way = $(`[data-way="${id}"]`);
    // The empty state has no history, so the account points are not marked done there, and there is nothing to press either.
    const isAccount = id === 'account' && Boolean(person);
    const isDone = Boolean(person && gives && (isAccount ? person.history.length : person.done.includes(id)));
    $('.did', way).hidden = !isDone;
    const button = $('[data-do]', way);
    if (button) button.hidden = isDone || isAccount;
  });
}

// Everything that can happen to a reward, in one dialog.
function openReward() {
  const {cost, text, id} = chosen;
  const gap = person ? cost - person.balance : 0;
  if (!person) return fillReward(`<p>${text}</p><p>${points(cost)}. Your account starts you with ${STORE.joinPoints}.</p>`, '<button type="button" class="button full" data-account="join">Join</button><button type="button" class="button" data-account="login">Sign in</button>');
  if (gap > 0) return fillReward(`<p>${text}</p>${renderPoints(person.balance, {missing: gap})}${unitNote()}${renderSum([['This reward', cost], ['You have', person.balance], ['Still to go', gap]])}<p>Every $1 you spend adds 1 point.${tierOf(person.spent).extra ? ` You are ${tierOf(person.spent).name}, so each order adds ${tierOf(person.spent).extra} more.` : ''}</p>`, `<a class="button full" ${SHOP}>Shop</a><a class="button" href="#earn" data-close>Other ways to earn</a>`);
  const gifts = `<fieldset><legend>Pick 1 of 3. No minimum order.</legend>${GIFTS.map(({name, price, pic}) => `<label><input type="radio" name="gift" value="${name.replace('"', '&quot;')}"${pickedGift === name ? ' checked' : ''}><img src="${pic}" alt=""><span>${name}</span><span>Sold at $${price}</span></label>`).join('')}</fieldset>`;
  fillReward(`${id === 'gift' ? gifts : `<p>${text}</p>`}${id === 'session' ? '<p>Preview: how the session is booked is not decided yet.</p>' : ''}${renderPoints(-gap, {off: cost})}${unitNote()}${renderSum([['You have', person.balance], ['This reward', `−${cost.toLocaleString('en-US')}`], ['You keep', person.balance - cost]])}`, `<button type="button" class="button full take"${id === 'gift' && !pickedGift ? ' disabled' : ''}>Redeem for ${points(cost)}</button><button type="button" class="button" data-close>Not now</button>`);
  $$('[name=gift]', rewardDialog).forEach(input => input.addEventListener('change', () => { pickedGift = input.value; drawGift(); $('.take', rewardDialog).disabled = false; }));
  $('.take', rewardDialog).onclick = takeReward;
}

// The picture follows the gift that is picked, or the one that was taken.
function drawGift(name = pickedGift) {
  const gift = GIFTS.find(item => item.name === name);
  if (!gift || chosen.id !== 'gift') return;
  $('.side img', rewardDialog).src = gift.pic;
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
      fillReward(`<p>We could not redeem this reward. No points were taken. You still have ${points(person.balance)}.</p>`, '<button type="button" class="button full again">Try again</button><button type="button" class="button" data-close>Close</button>', 'That did not go through');
      $('.again', rewardDialog).onclick = openReward;
      return;
    }
    const {id, cost, name} = chosen;
    const coupon = {id, name: id === 'gift' ? pickedGift : name, code: id === 'session' ? '' : `${STORE.code}-${cost}${'KRTWX'[person.coupons.length % 5]}${person.coupons.length + 1}`, used: false};
    pickedGift = '';
    person.balance -= cost;
    person.history.unshift([TODAY, coupon.name, -cost]);
    person.coupons.unshift(coupon);
    draw();
    showCoupon(coupon, 'It’s yours');
  }, 700);
}

// Also opened from the account block, so a code can be found again.
function showCoupon({id, name, code}, title) {
  chosen = REWARDS.find(reward => reward.id === id);
  const how = code ? `<p class="code"><span>${code}</span><button type="button" data-copy="${code}">Copy</button></p><p>Enter this code in the online store. It does not expire.</p>` : '<p>One-on-one session with our team.</p><p>Preview: how the session is booked is not decided yet.</p>';
  fillReward(`<p>${name}</p>${id === 'session' ? '' : `<p>${id === 'gift' ? 'No minimum order.' : chosen.text}</p>`}${how}<p>You have ${points(person.balance)} left.</p>`, `${code ? `<a class="button full" ${SHOP}>Shop</a>` : ''}<a class="button" href="#account-block" data-close>${code ? 'See your codes' : 'See your account'}</a>`, title);
  drawGift(name);
}

function fillReward(text, actions, title = chosen.name) {
  rewardDialog.dataset.id = chosen.id;
  $('.side', rewardDialog).innerHTML = $(`[data-reward="${chosen.id}"]`).closest('li').querySelector('.pic').outerHTML;
  $('.words', rewardDialog).innerHTML = `<h2 id="reward-title" tabindex="-1">${title}</h2>${text}<div class="actions">${actions}</div>`;
  drawGift();
  if (!rewardDialog.open) rewardDialog.showModal();
  $('h2', rewardDialog).focus({preventScroll: true});
}

function renderSum(rows) {
  return `<dl>${rows.map(([name, value]) => `<div><dt>${name}</dt><dd>${value.toLocaleString('en-US')}</dd></div>`).join('')}</dl>`;
}

// The store's own login, not a Joy block. In this design any email works and nothing is sent.
function openAccount(kind) {
  if (rewardDialog.open) { kept = chosen; rewardDialog.close(); }
  const isJoining = kind === 'join';
  fillAccount(isJoining ? 'Join ' + STORE.club : 'Welcome back', `<p>${isJoining ? `Your account starts with ${STORE.joinPoints} points.` : 'Sign in to see your points.'}${kept ? ' We’ll keep your reward open.' : ''}</p><form><label for="account-mail">Email Address</label><input id="account-mail" type="email" required autocomplete="email"><button class="button full">${isJoining ? 'Join' : 'Sign in'}</button></form><p>Preview: any email works and nothing is sent.</p>`, isJoining ? '<button type="button" class="under" data-account="login">Already a member? Sign in</button>' : '<button type="button" class="under" data-account="join">New here? Join</button>');
  $('#account-mail').focus();
  $('form', accountDialog).onsubmit = event => {
    event.preventDefault();
    const reward = kept;
    show(isJoining ? 'new' : 'member');
    if (isJoining) return welcome(reward);
    accountDialog.close();
    if (reward) { chosen = reward; openReward(); } else scrollTo({top: 0});
  };
}

function welcome(reward) {
  const first = REWARDS[0];
  const gap = first.cost - person.balance;
  const newsletter = EARN.find(({id}) => id === 'newsletter').gives;
  fillAccount(`${person.name}, you have ${points(person.balance)}`, `${renderPoints(person.balance, {missing: gap})}<p>Your first reward is at ${points(first.cost)}: ${first.name.toLowerCase()}. ${first.text}</p><p>${newsletter >= gap ? `You need ${gap} more, and joining the newsletter adds ${newsletter}.` : `You need ${gap} more. Joining the newsletter adds ${newsletter} of them.`}</p>`, reward ? '<button type="button" class="button full back">Back to your reward</button><a class="button" href="#earn" data-close>Ways to earn</a>' : '<a class="button full" href="#earn" data-close>Ways to earn</a><a class="button" href="#rewards" data-close>See rewards</a>');
  $('h2', accountDialog).focus({preventScroll: true});
  if (reward) $('.back', accountDialog).onclick = () => { accountDialog.close(); chosen = reward; openReward(); };
}

function fillAccount(title, text, actions) {
  $('.words', accountDialog).innerHTML = `<h2 id="account-title" tabindex="-1">${title}</h2>${text}<div class="actions">${actions}</div>`;
  if (!accountDialog.open) accountDialog.showModal();
}

// A guest is asked to join. For a member the preview counts the action as done at once.
function doWay(id) {
  if (!person) return openAccount('join');
  const {name, gives} = EARN.find(way => way.id === id);
  person.done.push(id);
  person.balance += gives;
  person.history.unshift([TODAY, name, gives]);
  draw();
  const heading = $(`[data-way="${id}"] :is(h3, h4)`);
  heading.tabIndex = -1;
  heading.focus({preventScroll: true});
  say(`Preview: counted as done. ${points(gives)} added.`);
}

function drawLinkForm(isReady = false) {
  $('form.link').innerHTML = isReady ? `<label for="guest-link">Your link</label><div class="copyline"><input id="guest-link" readonly value="${STORE.link}/?ref=yourlink"><button type="button" data-copy="${STORE.link}/?ref=yourlink">Copy</button></div><p class="unit-note">Preview: this link is made up.</p>` : '<label for="guest-mail">Your email, to get your link</label><div class="copyline"><input id="guest-mail" type="email" required autocomplete="email"><button>Get link</button></div>';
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

// How many points one mark of the brand's drawing stands for, so a big balance never needs more than `most` marks.
let lastUnit = 0;
function unitFor(total, base, most) {
  lastUnit = base * Math.max(1, Math.ceil(total / (base * most)));
  return lastUnit;
}

// Pages with a drawing set MARK = {name, points}. The note shows when a dialog has to use another scale than the account.
function unitNote() {
  return typeof MARK === 'undefined' || lastUnit === MARK.points ? '' : `<p class="unit-note">Here one ${MARK.name} is ${lastUnit} points.</p>`;
}

function tierOf(spent) { return TIERS.findLast(tier => spent >= tier.from); }

$('.all-history').addEventListener('click', () => { showsAllHistory = !showsAllHistory; drawAccount(); });
// Only for the preview: enough points to try the expensive rewards.
$('.more').addEventListener('click', () => { person.balance += 1000; person.history.unshift([TODAY, 'Preview points', 1000]); draw(); });
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  const {state, account, reward, tab: nextTab, coupon, copy: text, do: way} = button?.dataset || {};
  if (state) show(state);
  if (account) openAccount(account);
  if (reward) { chosen = REWARDS.find(({id}) => id === reward); pickedGift = ''; openReward(); }
  if (nextTab) { tab = nextTab; drawRewards(); }
  if (coupon) showCoupon(person.coupons[coupon], 'Your code');
  if (text) copy(text, button);
  if (way) doWay(way);
  if (event.target.matches('dialog') && !('busy' in event.target.dataset)) event.target.close();
  const closer = event.target.closest('.close, [data-close]');
  if (closer) {
    closer.closest('dialog').close();
    const heading = closer.hash && $(`${closer.hash} h2`);
    if (heading) { heading.tabIndex = -1; setTimeout(() => heading.focus({preventScroll: true})); } // after the browser has followed the link
  }
  if (event.target.closest('.menu a')) $('.menu').open = false;
});
document.addEventListener('keydown', event => { if (event.key === 'Escape' && $('.menu').open) { $('.menu').open = false; $('.menu summary').focus(); } });
$('form.link').addEventListener('submit', event => { event.preventDefault(); drawLinkForm(true); $('form.link button').focus(); });
// A second Escape would skip `cancel`, so the key itself is stopped while a reward is being taken.
rewardDialog.addEventListener('keydown', event => { if (event.key === 'Escape' && 'busy' in rewardDialog.dataset) event.preventDefault(); });
rewardDialog.addEventListener('cancel', event => { if ('busy' in rewardDialog.dataset) event.preventDefault(); });
// When the button that opened a dialog is gone, focus goes to the nearest heading instead of the top of the document.
[rewardDialog, accountDialog].forEach(dialog => dialog.addEventListener('close', () => setTimeout(() => {
  if (document.activeElement !== document.body || $('dialog[open]')) return;
  const heading = $(dialog === rewardDialog ? '#rewards h2' : 'h1');
  heading.tabIndex = -1;
  heading.focus({preventScroll: true});
})));
accountDialog.addEventListener('close', () => { kept = null; });
addEventListener('hashchange', () => { if (location.hash.slice(1) in PEOPLE) show(location.hash.slice(1)); });

show(location.hash.slice(1) in PEOPLE ? location.hash.slice(1) : 'guest');
