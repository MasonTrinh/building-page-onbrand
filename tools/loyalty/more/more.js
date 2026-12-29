const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const dialog = $('dialog');

// The dialogs. Nothing is sent: this page is a design.
const DIALOGS = {
  join: () => `<h2 id="dialog-title">Join ${STORE.program}</h2><p>${STORE.join}</p>${mailForm('Create account')}`,
  signin: () => `<h2 id="dialog-title">Sign in</h2><p>Use the email of your ${STORE.name} account.</p>${mailForm('Sign in')}`,
  apple: () => wallet('Apple Wallet'),
  google: () => wallet('Google Wallet'),
  link: () => `<h2 id="dialog-title">Link an account</h2><p>Use the email or phone number of your other account.</p><div class="tabs" role="group" aria-label="Link by"><button data-by="email" aria-pressed="true">Email</button><button data-by="phone" aria-pressed="false">Phone</button></div>${mailForm('Link account')}`
};

$$('.frame').forEach(host => host.attachShadow({mode: 'open'}).append($('#frame-css').content.cloneNode(true), $(`#${host.dataset.part}`).content.cloneNode(true)));
show(new URLSearchParams(location.search).get('state') || 'member');
const goalPick = $('.pick-goal select');
goalPick.value = new URLSearchParams(location.search).get('goal') || '';
goalPick.onchange = () => { showGoal(goalPick.value); $('#milestones').scrollIntoView(); };
showGoal(goalPick.value);

// One milestone block, one type at a time.
function showGoal(type) {
  $$('.goal-type').forEach(goal => { goal.hidden = goal.dataset.goal !== type; });
}

function show(state) {
  document.body.dataset.state = state;
  $$('.frame').forEach(host => { 
    host.dataset.state = state;
    $$('[data-on]', host.shadowRoot).forEach(part => { part.hidden = !part.dataset.on.split(' ').includes(state); });
  });
  $$('.preview [data-state]').forEach(button => button.setAttribute('aria-pressed', button.dataset.state === state));
  $$('[data-reached]').forEach(step => step.classList.toggle('reached', step.dataset.reached.split(' ').includes(state)));
  $$('.said').forEach(line => { line.textContent = ''; });
}

function open(name) {
  dialog.innerHTML = `<button class="close" aria-label="Close"></button>${DIALOGS[name]()}`;
  dialog.showModal();
}

function wallet(name) {
  if (document.body.dataset.state === 'guest') return `<h2 id="dialog-title">Join first</h2><p>Your ${STORE.passWord} is made when you have an account. ${STORE.join}</p>${mailForm('Create account')}`;
  return `<h2 id="dialog-title">Add to ${name}</h2><p>On your phone, this button opens ${name} with your ${STORE.passWord}. On a computer, scan the code.</p><div class="qr">${$('.scan .qr').innerHTML}</div>`;
}

function mailForm(action) {
  return `<form class="field" data-form="dialog"><label for="dialog-mail">Email</label><input id="dialog-mail" type="email" required autocomplete="email" placeholder="name@email.com"><button class="button full">${action}</button></form>`;
}

document.addEventListener('click', event => {
  const inFrame = event.composedPath().find(node => node.matches?.('.frame button, .frame a, button, a'));
  const button = event.target.closest('button');
  if (event.target.closest('.frame')) return inFrame?.dataset?.account ? open(inFrame.dataset.account === 'join' ? 'join' : 'signin') : null;
  if (event.target === dialog || button?.matches('.close')) return dialog.close();
  if (!button) return;
  const {state, open: name, share, by} = button.dataset;
  if (state) show(state);
  if (name) open(name);
  if ('copy' in button.dataset) copyLink(button);
  if (share) say(button, `Your link is ready to send by ${share}.`);
  if (by) pickBy(by);
});

document.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const typed = $('input', form).value;
  if (form.dataset.form === 'link') return say(form, `Your link: ${STORE.link}/${typed.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '')}`);
  const title = $('h2', dialog).textContent;
  if (title.startsWith('Link')) { dialog.innerHTML = '<button class="close" aria-label="Close"></button><h2 id="dialog-title">Request sent</h2><p></p><button class="button full close-text" onclick="this.closest(\'dialog\').close()">Done</button>'; $('p', dialog).textContent = `We are checking ${typed}.`; return; }
  dialog.close();
  show(title === 'Sign in' ? 'member' : 'new');
});

async function copyLink(button) {
  const input = button.parentElement.querySelector('input');
  await navigator.clipboard?.writeText(input.value).catch(() => input.select());
  say(button, 'Link copied.');
}

function say(from, text) {
  $('.said', from.closest('.act, .top')).textContent = text;
}

function pickBy(by) {
  $$('.tabs button', dialog).forEach(tab => tab.setAttribute('aria-pressed', tab.dataset.by === by));
  const input = $('input', dialog);
  $('label', dialog).textContent = by === 'email' ? 'Email' : 'Phone number';
  Object.assign(input, by === 'email' ? {type: 'email', autocomplete: 'email', placeholder: 'name@email.com', value: ''} : {type: 'tel', autocomplete: 'tel', placeholder: '+1 555 010 0000', value: ''});
  input.focus();
}
