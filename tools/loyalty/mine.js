// My rewards: one card for every reward the member has. Goes before the page's own script, which calls drawMyRewards(list) with
// [{id, name, code, used, until, button}]. `button` holds the attribute that opens the reward; by default data-coupon and its place in the list.
function drawMyRewards(list) {
  const box = document.querySelector('.mr-list');
  if (!box) return;
  const {none, link, ready = 'Ready to use', used: usedWord = 'Used', open = 'Use it'} = box.dataset;
  const cards = list.map((reward, index) => ({button: `data-coupon="${index}"`, ...reward}));
  // What can still be used comes first.
  const sorted = [...cards.filter(({used}) => !used), ...cards.filter(({used}) => used)];
  const target = ['redeemProgram', 'redeem', 'milestones'].map(block => document.querySelector(`[data-joy-block=${block}][id]`)).find(Boolean);
  box.classList.toggle('mr-none', !list.length);
  box.innerHTML = sorted.map(reward => {
    const {name, code, used, until, button} = reward;
    const picture = findRewardPicture(reward);
    const state = used ? usedWord : until ? `Use by ${until}` : code ? ready : 'Redeemed';
    return `<li class="${used ? 'used' : ''}">${picture ? `<span class="mr-pic" aria-hidden="true">${picture}</span>` : ''}<span class="mr-words"><span class="mr-state">${state}</span><b>${name}</b>${code ? `<span class="mr-code">${code}</span>` : ''}</span>${used ? '' : `<button type="button" class="mr-open" ${button}>${code ? open : 'Details'}</button>`}</li>`;
  }).join('') || `<li><span>${none}</span>${target?.id ? `<a class="mr-open" href="#${target.id}">${link}</a>` : ''}</li>`;
}

// The picture the reward already has on the page, or the gift that was picked.
function findRewardPicture(reward) {
  const {id, name} = reward;
  const gift = typeof GIFTS !== 'undefined' && Array.isArray(GIFTS) && GIFTS.find(item => item.name === name && item.pic);
  if (gift) return `<span class="pic"><img src="${gift.pic}" alt=""></span>`;
  if (typeof rewardPicture === 'function') return rewardPicture(id, name);
  const home = document.querySelector(`[data-picture="${id}"]`) || document.querySelector(`[data-reward="${id}"]:not(.mr *)`);
  const picture = home && (home.matches('.pic') ? home : home.querySelector('.pic, .plate') || home.closest('li')?.querySelector('.pic'));
  if (!picture) return '';
  const copy = picture.cloneNode(true);
  copy.removeAttribute('data-picture');
  copy.querySelectorAll('.tag, .plus, .did').forEach(part => part.remove());
  // The same correction the dialog makes, for example the amount of money that was chosen.
  const holder = document.createElement('div');
  holder.append(copy);
  if (typeof pictured === 'function') pictured(holder, {...REWARDS.find(item => item.id === id), id}, reward);
  // Only a picture from here on: the page must not find it when it redraws its own controls.
  holder.querySelectorAll('.dollars').forEach(part => part.classList.replace('dollars', 'fixed-amount'));
  return holder.innerHTML;
}
