// The second version of a loyalty page. Runs after the page's own script and uses its `person`, `show`, `draw` and `drawRewards`.
// NEXT = {order: {guest, member}, limits, buttons: [main, second, quiet on white], words, prices}.
{
  const main = document.querySelector('main');
  const opened = {};
  const shortName = ({name}) => name.match(/^\$\d+ off/i)?.[0].replace('Off', 'off') || (/^free shipping/i.test(name) ? 'free shipping' : name);
  const isMoney = ({name}) => /^\$\d+ off/i.test(name);
  const capital = text => text[0].toUpperCase() + text.slice(1);
  const button = (kind, attributes, text) => `<button type="button" class="${NEXT.buttons[kind]}" ${attributes}>${text}</button>`;
  const link = (kind, href, text) => `<a class="${NEXT.buttons[kind]}" href="${href}">${text}</a>`;

  const showBefore = show;
  show = state => { showBefore(state); arrange(); };
  const drawBefore = draw;
  draw = () => { drawBefore(); drawNext(); };
  const drawRewardsBefore = drawRewards;
  drawRewards = () => { drawRewardsBefore(); shorten('rewards', '.cards'); };

  // What this member should do next: use the best money reward, or see how far the next one is.
  function findNext() {
    const reached = REWARDS.filter(reward => reward.cost <= person.balance);
    const best = reached.filter(isMoney).at(-1) || reached.at(-1);
    const ahead = REWARDS.filter(reward => reward.cost > person.balance);
    const goal = (best && ahead.find(isMoney)) || ahead[0];
    return {best, goal, gap: goal ? goal.cost - person.balance : 0};
  }

  function drawNext() {
    drawShop();
    putDoneLast();
    shorten('earn', 'ul');
    if (!person) return;
    const {best, goal, gap} = findNext();
    const news = EARN.find(({id}) => id === 'newsletter');
    const canSubscribe = news && !person.done.includes('newsletter');
    const code = person.coupons.find(coupon => !coupon.used);
    $('.nx-title').textContent = best ? `${capital(shortName(best))}, ready to use` : `${gap} points to ${shortName(goal)}`;
    $('.nx-line').innerHTML = `${person.name}, you have ${points(person.balance)}.${best && goal ? ` ${gap} more for ${shortName(goal)}.` : canSubscribe ? ` The newsletter adds ${news.gives}.` : ''}`;
    $('.nx-actions').innerHTML = best ? button(0, `data-nx-reward="${best.id}"`, `Use ${shortName(best)}`) + link(1, '#rewards', 'All rewards')
      : canSubscribe ? button(0, 'data-nx-way="newsletter"', 'Join the newsletter') + link(1, '#shop', 'Shop') : link(0, '#shop', 'Shop') + link(1, '#earn', 'Ways to earn');
    $('.nx-code').innerHTML = code ? `<a href="#my-rewards">${code.name}: your code is waiting</a>` : '';
    const meter = $('.nx-meter, .nx-bar');
    if (meter) meter.innerHTML = typeof renderBar === 'function' ? renderBar(person.balance, {missing: gap}) : `<i style="width:${goal ? person.balance / goal.cost * 100 : 100}%"></i>`;
  }

  function drawShop() {
    const {goal, gap} = person ? findNext() : {};
    const reaches = goal && NEXT.prices.map(price => Math.floor(price) >= gap);
    $('.nx-why').textContent = !person ? NEXT.words.shop || 'Every $1 you spend is 1 point.' : !goal ? 'Every $1 you spend is 1 point.'
      : `${gap} points to ${shortName(goal)}.${reaches.every(Boolean) ? ' Any one of these gets you there.' : ''}`;
    $$('.nx-gives').forEach((note, index) => { note.textContent = goal && reaches[index] && !reaches.every(Boolean) ? `Gets you ${shortName(goal)}` : `${Number.isInteger(NEXT.prices[index]) ? '' : 'about '}${Math.round(NEXT.prices[index])} points`; });
  }

  // What the member has already done goes to the end of the list.
  function putDoneLast() {
    const list = $('#earn ul');
    const place = item => EARN.findIndex(({id}) => id === item.dataset.way);
    const isDone = item => Number(Boolean(person?.done.includes(item.dataset.way)));
    list.append(...[...list.children].sort((one, two) => isDone(one) - isDone(two) || place(one) - place(two)));
  }

  function shorten(id, selector) {
    const list = $(`#${id} ${selector}`);
    const limit = NEXT.limits[id];
    if (!list || !limit) return;
    let toggle = $(`#${id} .nx-all`);
    if (!toggle) {
      list.insertAdjacentHTML('afterend', `<div class="nx-all">${button(2, `data-nx-open="${id}"`, '')}</div>`);
      toggle = $(`#${id} .nx-all`);
    }
    const shown = [...list.children].filter(item => !item.hidden);
    [...list.children].forEach(item => item.classList.toggle('nx-cut', !opened[id] && shown.indexOf(item) >= limit));
    toggle.hidden = shown.length <= limit;
    toggle.firstChild.textContent = opened[id] ? 'Show less' : `Show all ${shown.length}`;
    toggle.firstChild.setAttribute('aria-expanded', Boolean(opened[id]));
  }

  // Moving the blocks themselves, not only their look, keeps the order the same for a keyboard and a screen reader.
  function arrange() {
    const order = person ? NEXT.order.member : NEXT.order.guest;
    main.append(...order.map(id => document.getElementById(id)));
    [...main.children].forEach(block => block.classList.toggle('nx-off', Boolean(block.id) && block.id !== 'top' && !order.includes(block.id)));
  }

  document.addEventListener('click', event => {
    const {nxReward, nxWay, nxOpen} = event.target.closest('button')?.dataset || {};
    if (nxReward) $(`#rewards [data-reward="${nxReward}"]`).click();
    if (nxWay) $(`#earn [data-way="${nxWay}"] button`).click();
    if (nxOpen) { opened[nxOpen] = !opened[nxOpen]; shorten(nxOpen, nxOpen === 'earn' ? 'ul' : '.cards'); }
  });
  // A brand with its own picture of points (renderBar) shows it to a guest too: data-has now, data-missing still to earn.
  $$('.nx-guest-bar').forEach(bar => { bar.innerHTML = renderBar(Number(bar.dataset.has), {missing: Number(bar.dataset.missing)}); });
  $$('[data-load]').forEach(bar => { bar.innerHTML = renderBar(Number(bar.dataset.load)); });
  $$('.sub a, .menu a').forEach(item => { if (item.hash && !document.getElementById(item.hash.slice(1))) item.remove(); });
  show(document.body.dataset.state || 'guest');
}
