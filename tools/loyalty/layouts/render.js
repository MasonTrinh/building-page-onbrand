// Draws the blocks. The markup of a block never changes with its layout: layouts.css reads data-layout and arranges it.
// window.SHOP is one store: {name, logo, pictures, program} plus its brand layer: `titles` (its own words), `tones` (colour of a block's ground),
// `pictures.marks` (drawings for rewards without a product photo) and `pictures.tiers` (photos, or drawings as markup). The member below is made up.
const MEMBER = {name: 'Maya', orders: 2};
const RENDER = {hero, accountDashboard, myRewards, howItWorks, redeemProgram, earn, milestones, tiers, referral, faq};
let state;

function draw(next) {
  state = next;
  const {program} = SHOP;
  MEMBER.spent = Math.round(program.tiers[1].from * .75);
  MEMBER.points = 320;
  document.documentElement.dataset.state = state.member ? 'member' : 'guest';
  document.querySelector('main').innerHTML = Object.entries(state.blocks).filter(([id]) => state.member || !['accountDashboard', 'myRewards'].includes(id)).map(([id, layout]) => `<section id="${id}" data-joy-block="${id}" data-layout="${layout}"${SHOP.tones[id] ? ` data-tone="${SHOP.tones[id]}"` : ''}>${RENDER[id](program)}</section>`).join('');
}

function hero({name, joinPoints}) {
  return `${photo('hero')}<div class="words"><h1>${name}</h1>${state.member
    ? `<p>Hi ${MEMBER.name}. You have <b>${MEMBER.points} points</b>.</p><div class="buttons"><a class="button full" href="#redeemProgram">See rewards</a></div>`
    : `<p>1 point for every $1. ${joinPoints} points for your account.</p><div class="buttons"><button class="button full" data-open="join">Join</button><button class="button" data-open="signin">Sign in</button></div>`}</div>`;
}

function accountDashboard({tiers, rewards}) {
  const next = rewards.find(({cost}) => cost > MEMBER.points);
  return `<h2 class="hush">Your account</h2><p class="fact points"><b>${MEMBER.points}</b> <span>points</span></p>
<div class="fact"><b>${tiers[0].name}</b><span>${money(tiers[1].from - MEMBER.spent)} to ${tiers[1].name}</span>${meter(MEMBER.spent / tiers[1].from)}</div>
<div class="fact"><b>${next.cost - MEMBER.points} points to go</b><span>${next.name}</span>${meter(MEMBER.points / next.cost)}</div>`;
}

function myRewards({rewards}) {
  const mine = [[rewards.find(({id}) => id === 'free'), 'FREE-7K2M', false], [rewards.find(({id}) => id === 'off5') || rewards[0], 'SAVE-3QX8', true]];
  return `${head('My rewards')}<ul class="items">${mine.map(([reward, code, used]) => `<li class="${used ? 'used' : ''}">${picture(reward)}<div class="text"><h3>${reward.name}</h3><p class="code">${code}</p></div>${used ? '<p class="done">Used</p>' : '<button class="link" data-open="code">Use it</button>'}</li>`).join('')}</ul>`;
}

function howItWorks({rewards, joinPoints}) {
  const off = rewards.find(({id}) => /^off/.test(id));
  const steps = [['Join', `Create an account and get ${joinPoints} points.`], ['Shop', 'Get 1 point for every $1 you spend.'], ['Redeem', `${off.cost} points take $${off.id.slice(3)} off an order.`]];
  return `${photo('how')}<div class="words">${head('How it works')}<ol class="items">${steps.map(([name, text], index) => `<li><i>${index + 1}</i><h3>${name}</h3><p>${text}</p></li>`).join(' ')}</ol></div>`;
}

function redeemProgram({rewards}) {
  const shown = state.few ? rewards.filter((reward, index) => index % 3 === 0) : rewards;
  const star = SHOP.star;
  const list = state.blocks.redeemProgram === 'feature' ? [...shown.filter(({id}) => id === star), ...shown.filter(({id}) => id !== star)] : shown;
  return `${head(SHOP.titles.redeemProgram || 'Redeem your points', state.member ? `You have ${MEMBER.points} points` : '')}<ul class="items" tabindex="-1">${list.map(reward => {
    const open = state.member && reward.cost <= MEMBER.points;
    return `<li><button class="cover" data-open="reward" data-id="${reward.id}" aria-label="${reward.name}"></button>${picture(reward)}<div class="text"><h3>${reward.name}</h3><p class="cost">${reward.cost.toLocaleString('en-US')} points</p></div>${state.member ? `<p class="state">${open ? 'Redeem' : `${(reward.cost - MEMBER.points).toLocaleString('en-US')} to go`}</p>` : ''}</li>`;
  }).join('')}</ul>`;
}

function earn({earn: ways}) {
  const shown = state.few ? ways.slice(0, 5) : ways;
  return `${head('Ways to earn')}<ul class="items">${shown.map(({id, name, gives, unit, text, act}) => {
    const done = state.member && ['account', 'newsletter', 'instagram'].includes(id);
    const file = SHOP.pictures.ways[id];
    return `<li class="${done ? 'used' : ''}" style="--digits:${String(gives).length}">${file ? `<div class="photo"><img src="${file}" alt=""></div>` : ''}<button class="cover" data-open="way" data-id="${id}" aria-label="${name}"></button><h3${state.blocks.earn === 'flow' ? ` role="button" tabindex="0" data-open="way" data-id="${id}"` : ''}>${name}</h3><p class="gives"><b>+${gives}</b> <span class="${unit ? 'unit' : 'points'}">${unit || 'points'}</span></p>${state.member ? `<p class="state">${done ? 'Done' : ''}</p>` : ''}<div class="more" data-gives="+${gives}" aria-hidden="true"><p>${text}</p><span class="button full">${done ? 'Done' : state.member ? act || 'Add date' : 'Join to earn'}</span></div></li>`;
  }).join(' ')}</ul>`;
}

function milestones({goal}) {
  const done = state.member ? Math.min(MEMBER.orders, goal.orders - 1) : 0;
  return `${photo('goal')}<div class="words">${head(goal.name)}<p class="lead">${goal.text}</p><ol class="stops">${Array.from({length: goal.orders}, (_, index) => `<li class="${index < done ? 'on' : ''}"><i>${index + 1}</i><span>Order ${index + 1}</span>${index === goal.orders - 1 ? `<b>+${goal.points} points</b>` : ''}</li>`).join('')}</ol>${state.member ? `<p class="count">${done} of ${goal.orders} orders</p>` : ''}</div>`;
}

function tiers({tiers: levels}) {
  return `${head(SHOP.titles.tiers || 'Levels')}<ul class="items">${levels.map(({name, from, perk}, index) => {
    const extra = perk.match(/^\d+/)?.[0];
    return `<li class="${state.member && !index ? 'now' : ''}">${photo('tiers', index)}<div class="text"><h3>${name}</h3>${state.member && !index ? '<p class="here">Your level</p>' : ''}${state.member && index === 1 ? `<div class="next">${meter(MEMBER.spent / from)}<p>${money(from - MEMBER.spent)} to go</p></div>` : ''}</div><p class="from">${index ? `${money(from)} spent` : 'Free to join'}</p><p class="perk"><span>Extra points per order</span><b>${extra ? `+${extra}` : '–'}</b></p></li>`;
  }).join('')}</ul>`;
}

function referral({referral: {friend, member}}) {
  return `${photo('friends')}<div class="words">${head(SHOP.titles.referral || 'Refer a friend')}<dl><div><dt>They get</dt><dd>$${friend} <small>off their first order</small></dd></div><div><dt>You get</dt><dd>${member} <small>points when they order</small></dd></div></dl><button class="button full" data-open="${state.member ? 'link' : 'join'}">${state.member ? 'Copy my link' : 'Join to get your link'}</button></div>`;
}

function faq({faq: list}) {
  const shown = state.few ? list.slice(0, 4) : list;
  const open = state.blocks.faq === 'open' ? ' open' : '';
  return `${head(SHOP.titles.faq || 'Questions')}<div class="items">${shown.map(([question, answer]) => `<details${open}><summary>${question}<i></i></summary><p>${answer}</p></details>`).join('')}</div>`;
}

const DIALOGS = {
  join: () => ['Join', `Create an account and get ${SHOP.program.joinPoints} points.`, 'Create an account'],
  signin: () => ['Sign in', 'See your points and your rewards.', 'Sign in'],
  code: () => ['FREE-7K2M', 'Use this code at checkout in the online store. It does not expire.', 'Copy code'],
  link: () => ['Your link', 'Send it to a friend who has no orders yet.', 'Copy link'],
  way: id => { const way = SHOP.program.earn.find(item => item.id === id); return [way.name, `${way.text} You get ${way.gives} points${way.unit ? ` ${way.unit === 'each' ? 'each time' : 'for every $1'}` : ''}.`, state.member ? way.act || 'Save my birthday' : 'Join to earn']; },
  reward: id => { const reward = SHOP.program.rewards.find(item => item.id === id); const lacks = reward.cost - MEMBER.points; return [reward.name, reward.text, !state.member ? 'Join to redeem' : lacks > 0 ? `${lacks.toLocaleString('en-US')} points to go` : `Redeem for ${reward.cost} points`, reward]; }
};

document.addEventListener('click', event => {
  const button = event.target.closest('[data-open]');
  const dialog = document.querySelector('dialog');
  const arrow = event.target.closest('[data-move]');
  if (arrow) { const list = arrow.closest('section').querySelector('.items'); return list.scrollBy({left: arrow.dataset.move * list.clientWidth * .8, behavior: 'smooth'}); }
  if (event.target === dialog || event.target.closest('[data-close]')) return dialog.close();
  if (!button) return;
  const [title, text, action, reward] = DIALOGS[button.dataset.open](button.dataset.id);
  dialog.innerHTML = `<button class="close" data-close aria-label="Close"></button>${reward ? picture(reward) : ''}<div class="text"><h2>${title}</h2><p>${text}</p><button class="button full" data-close>${action}</button></div>`;
  dialog.showModal();
});

document.addEventListener('keydown', event => {
  if (['Enter', ' '].includes(event.key) && event.target.matches('[role=button]')) { event.preventDefault(); event.target.click(); }
});

function head(title, note = '') {
  return `<header><h2>${title}</h2>${note ? `<p>${note}</p>` : ''}<div class="arrows"><button data-move="-1" aria-label="Back"></button><button data-move="1" aria-label="Next"></button></div></header>`;
}

function photo(name, index) {
  const file = index === undefined ? SHOP.pictures[name] : SHOP.pictures[name][index];
  return file.startsWith('<') ? `<div class="photo emblem">${file}</div>` : `<div class="photo"><img src="${file}" alt=""></div>`;
}

// A reward without a product picture shows its value in the brand's own type, so any list of rewards works.
function picture({id, name}) {
  if (SHOP.pictures.rewards[id]) return `<div class="pic"><img src="${SHOP.pictures.rewards[id]}" alt=""></div>`;
  if (SHOP.pictures.marks[id]) return `<div class="pic drawn">${SHOP.pictures.marks[id]}</div>`;
  const [value, word] = id === 'shipping' ? ['Free', 'shipping'] : id === 'session' ? ['VIP', 'session'] : id === 'card' ? [name.match(/\$\d+/)[0], 'gift card'] : [name.match(/\$?\d+%?/)[0], 'off'];
  return `<div class="pic mark"><p><b>${value}</b><span>${word}</span></p></div>`;
}

function meter(share) {
  return `<div class="meter"><i style="width:${Math.min(100, share * 100)}%"></i></div>`;
}

function money(amount) {
  return `$${amount.toLocaleString('en-US')}`;
}
