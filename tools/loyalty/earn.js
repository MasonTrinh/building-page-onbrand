// Ways to earn: every way opens a dialog that says what it gives and asks for what it needs (a birthday, an email).
// Goes before the page's own script and behavior.js. Needs from them: EARN [{id, name, text, gives, unit, act}], person, draw(), points(), openAccount(), renderSum(), SHOP, TODAY, REWARDS.
// Each way is an element [data-way=id] with a `.did` mark. Its button is [data-earn=id]; prepareWays() makes one out of an older [data-do] button or shop link.
// Optional from the page: WAY_BUTTONS [class of the main button, class of the second], WAY_LEVEL(spent) {name, extra}, wayAdded() after points are added.
// A way with its own rules may carry `rule` (the sentence), `rows` (a function that returns the lines of the sum) and `info: true` (nothing to do in the dialog, only the shop), `note` (a line under the sum) and `guest` (what a guest reads instead of "Join first").
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
let typed = {}; // what was in the form when a try failed
let wantedWay = ''; // the way a guest wanted before joining
document.body.insertAdjacentHTML('beforeend', '<dialog id="way" aria-labelledby="way-title"><div class="side" inert></div><div class="words"></div><button type="button" class="close" aria-label="Close"></button></dialog>');
const wayDialog = document.querySelector('#way');

function openWay(id) {
  if (!person && id === 'account') return openAccount('join');
  const way = EARN.find(item => item.id === id);
  if (!person) return fillWay(way, wayTitle(way), `<p>${wayRule(way)}</p>${wayExample(way)}${way.note ? `<p>${way.note}</p>` : ''}<p>${way.guest || {order: 'Join first, so your order is linked to your account.', subscription: 'Join first, so your order is linked to your account.', birthday: 'Join first, then add your date.'}[id] || 'Join first, so the points have an account to go to.'}</p>`, `${wayButton('Join', 'data-enter="join"')}${wayButton('Sign in', 'data-enter="login"', 1)}`);
  if (id === 'birthday') return person.birthday ? showBirthday(way) : askBirthday(way);
  if (isWayDone(id)) return fillWay(way, wayTitle(way), `<p>${wayRule(way)}</p>${id === 'account' && !person.history.length ? '<p>You have your account.</p><p class="unit-note">Preview: this state shows an account with no points yet.</p>' : '<p>Done. These points are in your history.</p>'}`, `${wayLink('See your account', '#account-block')}${wayClose()}`);
  if (id === 'newsletter') return askEmail(way);
  if (id === 'order' || id === 'subscription' || way.info) return fillWay(way, wayTitle(way), `<p>${wayRule(way)}</p>${wayExample(way)}${way.note ? `<p>${way.note}</p>` : ''}`, `<a class="${wayClasses()[0]}" ${SHOP}>Shop</a>${wayClose()}`);
  if (id === 'review') return fillWay(way, wayTitle(way), `<p>${wayRule(way)}</p><p>Open the product you want to review and write at least 10 characters. Each review adds ${points(way.gives)}.</p>`, `<a class="${wayClasses()[0]}" ${SHOP}>Find your product</a>${wayClose()}`);
  const note = id === 'survey' ? 'Preview: the survey is not ready yet, so this counts as done at once.' : 'Preview: no page opens, this counts as done at once.';
  fillWay(way, wayTitle(way), `<p>${wayRule(way)}</p><p class="unit-note">${note}</p>`, `${wayButton(id === 'survey' ? 'Start the survey' : wayTitle(way), 'data-finish')}${wayClose('Not now')}`);
  $('[data-finish]', wayDialog).onclick = () => sendWay(() => finishWay(way));
}

function askBirthday(way) {
  const months = MONTHS.map((name, index) => `<option value="${index}">${name}</option>`).join('');
  fillWay(way, 'When is your birthday?', `<p>${wayRule(way)}</p><form id="way-form"><div class="date"><label>Month<select name="month" required autocomplete="bday-month"><option value="">Month</option>${months}</select></label><label>Day<select name="day" required autocomplete="bday-day"></select></label></div></form><p class="unit-note">Preview: changing a saved date is not decided yet.</p>`, `${wayButton('Save birthday', 'form="way-form"', 0, 'submit')}${wayClose('Not now')}`);
  const {month, day} = $('#way-form').elements;
  const drawDays = () => {
    const old = day.value;
    const count = month.value ? MONTH_DAYS[month.value] : 31;
    day.innerHTML = `<option value="">Day</option>${Array.from({length: count}, (_, index) => `<option>${index + 1}</option>`).join('')}`;
    day.value = old <= count ? old : '';
  };
  month.value = typed.month ?? '';
  drawDays();
  day.value = typed.day ?? '';
  month.onchange = drawDays;
  $('#way-form').onsubmit = event => {
    event.preventDefault();
    const birthday = {day: Number(day.value), month: Number(month.value)};
    sendWay(() => { person.birthday = birthday; drawAll(); showBirthday(way, 'Your birthday is saved'); });
  };
}

function showBirthday(way, title = 'Your birthday') {
  fillWay(way, title, `<p class="way-date">${birthdayText()}</p>${person.birthday.month === 1 && person.birthday.day === 29 ? `<p>${points(way.gives)}, once a year.</p><p class="unit-note">Preview: the day used in years without 29 February is not decided yet.</p>` : `<p>${points(way.gives)} are added on that day, every year.</p>`}`, `${wayLink('See rewards', '#rewards')}${wayClose()}`);
}

const birthdayText = () => `${person.birthday.day} ${MONTHS[person.birthday.month]}`;

function askEmail(way) {
  fillWay(way, wayTitle(way), `<p>${wayRule(way)}</p><form id="way-form"><label for="way-mail">Email Address</label><input id="way-mail" name="mail" type="email" required autocomplete="email"></form><p class="unit-note">Preview: nothing is sent.</p>`, `${wayButton('Sign up', 'form="way-form"', 0, 'submit')}${wayClose('Not now')}`);
  $('#way-mail').value = typed.mail ?? 'maya@example.com';
  $('#way-form').onsubmit = event => { event.preventDefault(); sendWay(() => finishWay(way)); };
}

// One wait for every way, and one failure: the preview bar can make the next one fail.
function sendWay(finish) {
  const {id} = wayDialog.dataset;
  const button = $('.actions button', wayDialog);
  const form = $('#way-form');
  typed = form ? Object.fromEntries(new FormData(form)) : {};
  button.textContent = 'One moment';
  button.disabled = true;
  wayDialog.dataset.busy = '';
  setTimeout(() => {
    delete wayDialog.dataset.busy;
    const fail = $('.fail input');
    if (!fail?.checked) { typed = {}; return finish(); }
    fail.checked = false;
    fillWay(EARN.find(way => way.id === id), 'That did not go through', '<p>Nothing was saved and no points were added.</p>', `${wayButton('Try again', `data-earn="${id}"`)}${wayClose()}`);
  }, 600);
}

function finishWay(way) {
  person.done.push(way.id);
  person.balance += way.gives;
  person.history.unshift([TODAY, way.name, way.gives]);
  if (typeof wayAdded === 'function') wayAdded();
  drawAll();
  const next = REWARDS.filter(({cost}) => cost > person.balance).sort((one, two) => one.cost - two.cost)[0];
  fillWay(way, `${points(way.gives)} added`, `<p>You have ${points(person.balance)}.${next ? ` ${(next.cost - person.balance).toLocaleString('en-US')} more for ${next.name}.` : ''}</p>`, `${wayLink('See rewards', '#rewards')}${wayLink('Other ways to earn', '#earn', 1)}`);
}

function fillWay(way, title, text, actions) {
  wayDialog.dataset.id = way.id;
  const picture = $(`[data-way="${way.id}"] .pic`);
  $('.side', wayDialog).innerHTML = picture ? picture.outerHTML : `<p class="way-gives"><b>${way.gives}</b><span>${points(way.gives).replace(/^\S+ /, '')}${way.unit ? ` ${way.unit}` : ''}</span></p>`;
  $('.words', wayDialog).innerHTML = waySpeak(`<h2 id="way-title" tabindex="-1">${title}</h2>${text}<div class="actions">${actions}</div>`);
  const number = $('.way-gives b', wayDialog); // the number wears the headline's type
  if (number) {
    const {fontFamily, fontWeight} = getComputedStyle($('h2', wayDialog));
    Object.assign(number.style, {fontFamily, fontWeight});
  }
  if (!wayDialog.open) wayDialog.showModal();
  $('h2', wayDialog).focus({preventScroll: true});
}

const isWayDone = id => Boolean(person && (id === 'account' || person.done?.includes(id)));
const wayTitle = ({id, name}) => ({birthday: 'Your birthday', instagram: 'Follow on Instagram', youtube: 'Subscribe on YouTube', tiktok: 'Follow on TikTok', pinterest: 'Follow on Pinterest', facebook: 'Like on Facebook'})[id] || name;
const drawAll = () => typeof redraw === 'function' ? redraw() : draw(); // pages with flows.js draw the history in redraw()
const waySpeak = text => typeof VOICE === 'function' ? VOICE(text) : text;
const wayRule = ({gives, unit, text, rule}) => rule || `${points(gives)}${unit ? ` ${unit}` : ''}. ${text}`;
const wayClasses = () => typeof WAY_BUTTONS === 'undefined' ? ['button full', 'button'] : WAY_BUTTONS;
const wayButton = (label, attributes, rank = 0, type = 'button') => `<button type="${type}" class="${wayClasses()[rank]}" ${attributes}>${label}</button>`;
const wayLink = (label, hash, rank = 0) => `<a class="${wayClasses()[rank]}" href="${hash}" data-close>${label}</a>`;
const wayClose = (label = 'Close') => wayButton(label, 'data-close', 1);

function wayExample({id, rows}) {
  if (rows) return renderSum(rows());
  if (id !== 'order' && id !== 'subscription') return '';
  const level = person && (typeof WAY_LEVEL === 'function' ? WAY_LEVEL : tierOf)(person.spent);
  return renderSum([['An order of $50', points(50)], ...(level?.extra ? [[`${level.name} adds`, points(level.extra)]] : [])]);
}

function prepareWays() {
  const usual = $('[data-way] [data-do]')?.className || 'under';
  EARN.forEach(({id, act}) => {
    const way = $(`[data-way="${id}"]`);
    if ($('[data-earn]', way)) return;
    const old = $('[data-do]', way) || $('a', way) || $('.plain', way);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = old?.className.replace('plain', usual) || usual;
    button.innerHTML = old?.innerHTML || act || (id === 'birthday' ? 'Add date' : 'See how');
    button.dataset.earn = id;
    button.setAttribute('aria-haspopup', 'dialog');
    if (old) old.replaceWith(button); else if ($('.did', way)) $('.did', way).before(button); else way.lastElementChild.append(button);
  });
  document.body.dataset.ways = '';
}

function drawWays() {
  if (!('ways' in document.body.dataset)) prepareWays();
  EARN.forEach(({id, name}) => {
    const way = $(`[data-way="${id}"]`);
    const button = $('[data-earn]', way);
    // The empty state has no history, so the account points are not marked done there.
    const isDone = isWayDone(id) && !(id === 'account' && !person.history.length);
    way.classList.toggle('done', isDone);
    // A mark right beside the button becomes the button's own label, so a finished way still opens.
    const did = $('.did', way);
    const isBeside = did && [did.nextElementSibling, did.previousElementSibling].includes(button) && getComputedStyle(did).position !== 'absolute';
    if (did) did.hidden = !isDone || isBeside;
    button.dataset.label ||= button.innerHTML;
    button.innerHTML = id === 'birthday' && person?.birthday ? birthdayText() : isDone && isBeside ? 'Done' : isWayDone(id) ? 'Details' : button.dataset.label;
    button.setAttribute('aria-label', `${button.textContent}: ${name}`);
  });
}

// A guest who joins or signs in from a way comes back to that way.
document.addEventListener('submit', event => {
  if (!wantedWay || !event.target.closest('#account')) return;
  const id = wantedWay;
  setTimeout(() => {
    const actions = $('#account[open] .actions');
    if (!actions) return openWay(id);
    const way = EARN.find(item => item.id === id);
    const [first, ...others] = $$('#account .words > p');
    if (first) first.textContent = {birthday: `Add your date to get ${points(way.gives)} on your birthday.`, order: `Your orders now earn ${points(way.gives)}${way.unit ? ` ${way.unit}` : ''}.`, subscription: 'Your subscription orders now earn points.'}[id] || `Next: ${wayTitle(way)}, for ${points(way.gives)}.`;
    others.forEach(part => part.remove());
    $$('.full', actions).forEach(button => button.classList.remove('full'));
    actions.insertAdjacentHTML('afterbegin', wayButton(id === 'birthday' ? 'Add your birthday' : wayTitle(way), `data-earn="${id}"`));
    while (actions.children.length > 2) actions.lastElementChild.remove();
  });
}, true);
document.addEventListener('close', event => {
  if (event.target.id === 'account') wantedWay = '';
  if (event.target.id !== 'way') return;
  typed = {};
  setTimeout(() => { // the button that opened it can be gone
    if (document.activeElement !== document.body || $('dialog[open]')) return;
    const heading = $(`[data-way="${event.target.dataset.id}"] :is(h3, h4, summary)`);
    heading.tabIndex = -1;
    heading.focus({preventScroll: true});
  });
}, true);
document.addEventListener('click', event => {
  const {earn, enter} = event.target.closest('button')?.dataset || {};
  if (enter) { const {id} = wayDialog.dataset; wayDialog.close(); openAccount(enter); wantedWay = id; }
  if (earn) { if (accountDialog.open) accountDialog.close(); return openWay(earn); }
  // The whole card is a target, not only its button.
  const card = event.target.closest('[data-way]');
  if (!card || event.target.closest('a, button, summary, input, label') || String(getSelection())) return;
  $('[data-earn]', card).focus({preventScroll: true});
  openWay(card.dataset.way);
});
wayDialog.addEventListener('cancel', event => { if ('busy' in wayDialog.dataset) event.preventDefault(); });
wayDialog.addEventListener('keydown', event => { if (event.key === 'Escape' && 'busy' in wayDialog.dataset) event.preventDefault(); });
