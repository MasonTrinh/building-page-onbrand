// Milestones of every type Joy has (help.joy.so, "Set up a milestone"), from one template. Values are examples; only "This store" is real.
// Things you can count are drawn one mark each. Money and points fill a mark. Going quiet has no progress. A mixed goal goes in order.
const on = (states, html) => `<span class="on" data-on="${states}">${html}</span>`;
const MOST_MARKS = 6;

const TYPES = [
  ['orders', 'Number of orders'], ['products', 'Number of products'], ['spent', 'Amount spent'], ['points', 'Earned points'], ['reviews', 'Number of reviews'],
  ['referrals', 'Number of referrals'], ['quiet', 'Inactivity'], ['cycles', 'Subscription cycles'], ['mixed', 'Mixed, in order']
];

// What the block can show. "" is how a store runs: several programs together, its own first. The rest is for looking at one type.
export function renderMilestones(store) {
  const examples = getExamples(store);
  const own = ownProgram(store);
  const types = TYPES.filter(([type]) => examples[type]).map(([type]) => type);
  const together = [own, ...pickExamples(store).map(type => toProgram(type, examples[type], store))];
  const views = {
    '': renderPrograms(together, store),
    all: renderPrograms(types.map(type => toProgram(type, examples[type], store)), store),
    own: renderAlone(own),
    ...Object.fromEntries(types.map(type => [type, renderAlone(toProgram(type, examples[type], store))]))
  };
  return Object.entries(views).map(([view, html]) => `<div class="goal-type" data-goal="${view}"${view ? ' hidden' : ''}>${html}</div>`).join('');
}

export function goalPicker(store) {
  const examples = getExamples(store);
  const types = TYPES.filter(([type]) => examples[type]);
  return `<label class="pick-goal">Milestones <select><option value="">${pickExamples(store).length + 1} programs</option><option value="all">${types.length} programs, every type</option><option value="own">Only the store’s own</option>${types.map(([type, name]) => `<option value="${type}">Only: ${name}</option>`).join('')}</select></label>`;
}

// "stack": one program under the other, all steps in sight. "grid": two beside each other. "open": lines that open, the first is open.
function renderPrograms(programs, {programs: [layout, title, text = 'Each one counts on its own.']}) {
  const items = programs.map(({title: name, about, steps, now, none}, index) => {
    const progress = `${on('member', now)}${on('new', none)}${on('guest', about)}`;
    return layout === 'open'
      ? `<details class="program"${index ? '' : ' open'}><summary><span class="name">${name}</span><span class="next">${progress}</span><i></i></summary><p class="about">${on('member new', about)}</p>${steps}</details>`
      : `<article class="program"><div class="what"><h3 class="name">${name}</h3><p class="about">${about}</p><p class="next">${on('member', now)}${on('new', none)}</p></div>${steps}</article>`;
  });
  return `<header><h2>${title}</h2><p>${text}</p></header><div class="programs" data-programs="${layout}">${items.join('')}</div>`;
}

function renderAlone({title, about, steps, now, none}) {
  return `<header><h2>${title}</h2><p>${about}</p></header>${steps}${now ? `${on('member', `<p class="now">${now}</p>`)}${on('new', `<p class="now">${none}</p>`)}` : ''}`;
}

// The store's real program, as build.mjs of the store gives it.
function ownProgram({copy: {milestones: [title, about]}, goal: {steps, done, begin = 0, now, none}}) {
  return {title, about, now, none, steps: `<ol class="steps own" style="--count:${steps.length}">${steps.map(([label, reward, mark], index) => `<li${index < done ? ` data-reached="${index < begin ? 'member new' : 'member'}"` : ''}><div class="mark"><i>${mark || `<b>${index + 1}</b>`}</i></div><div><h3>${label}</h3>${reward ? `<p>${reward}</p>` : ''}</div></li>`).join('')}</ol>`};
}

// Four examples beside the store's own program. What its own program counts already is not counted twice.
const pickExamples = ({goalCounts = 'orders'}) => ['orders', 'spent', 'reviews', 'referrals', 'mixed'].filter(type => type !== goalCounts).slice(goalCounts === 'other' ? 1 : 0);

function toProgram(type, goal, store) {
  const {title, text: about, now, none} = goal;
  if (type === 'quiet') return {title, about, now: '', none: '', steps: `<ol class="steps quiet">${goal.steps.map(([label, reward]) => `<li><div><h3>${label}</h3><p>${reward}</p></div></li>`).join('')}</ol>`};
  const steps = type === 'mixed' ? mixedSteps(goal) : countedSteps(goal, store);
  return {title, about, now, none, steps: `<ol class="steps${steps.length > 3 ? ' many' : ''}" style="--count:${steps.length};--phone-count:${steps.length > 3 ? 3 : steps.length}">${steps.map((step, index) => renderStep(step, index, store)).join('')}</ol>`};
}

function countedSteps({steps, have, unit, isMoney}, store) {
  const last = steps.at(-1).at;
  const areShapes = getMilestoneLayout(store) === 'shapes';
  if (areShapes && !isMoney && last <= MOST_MARKS) {
    return Array.from({length: last}, (_, index) => {
      const step = steps.find(({at}) => at === index + 1);
      return {mark: index + 1, label: step ? amount(unit, step.at) : '', reward: step?.reward, isReached: index < have};
    });
  }
  return steps.map(({at, reward}, index) => {
    const from = index ? steps[index - 1].at : 0;
    const share = Math.min(1, Math.max(0, (have - from) / (at - from)));
    const isBare = areShapes && isMoney && !hasShape(store);
    return {mark: !isMoney ? at : isBare ? short(unit, at) : areShapes ? '' : index + 1, isLong: isBare, label: isBare ? '' : amount(unit, at), reward, isReached: have >= at, share: share < 1 ? share : 0};
  });
}

function mixedSteps({steps}) {
  return steps.map(({label, reward, have, of}, index) => ({mark: index + 1, label, reward, isReached: have >= of, share: have < of ? have / of : 0}));
}

function renderStep({mark, isLong, label, reward, isReached, share}, index, store) {
  const drawing = drawMark(index, mark, isLong, store);
  const part = share && getMilestoneLayout(store) === 'shapes' ? `<span class="part" aria-hidden="true" style="--share:${share.toFixed(2)}"><span class="reached">${drawing}</span></span>` : '';
  return `<li${isReached ? ' data-reached="member"' : ''}${share ? ` data-share style="--share:${share.toFixed(2)}"` : ''}><div class="mark">${drawing}${part}</div><div>${label ? `<h3>${label}</h3>` : ''}${reward ? `<p>${reward}</p>` : ''}</div></li>`;
}

function getExamples({card, refer, money = '$', bigSpender}) {
  const pointsName = card.unit;
  const small = pointsName && refer.each.includes(pointsName) || /^\d/.test(refer.each) && pointsName ? refer.each : `Free shipping`;
  const [first, second, third] = [small, `${money}10 off`, 'A free product'];
  const spending = bigSpender ? [5000, 10000, 25000, 8240] : [250, 500, 1000, 360];
  const each = Number(refer.each.replace(/\D/g, ''));
  const earning = each >= 1000 ? [1000, 2500, 5000, 1750] : each >= 100 ? [500, 1000, 2500, 820] : [5, 10, 20, 8];
  const counted = (title, text, unit, [one, two, three, have], isMoney) => {
    const steps = [[one, first], [two, second], [three, third]].map(([at, reward]) => ({at, reward}));
    const next = steps.find(({at}) => at > have);
    return {title, text, unit, have, isMoney, steps, now: `${short(unit, have)} of ${amount(unit, next.at)}. ${moreOf(unit, next.at - have)} for ${lower(next.reward)}.`, none: `${short(unit, 0)} of ${amount(unit, one)}. The first reward is ${lower(first)}.`};
  };
  return {
    orders: counted('Your Orders', 'A reward at 1, 3 and 5 orders.', ['order', 'orders'], [1, 3, 5, 2]),
    products: counted('Products You Bought', 'Counted across all your orders. Free gifts do not count.', ['product', 'products'], [5, 10, 20, 7]),
    spent: counted('What You Spent', 'Added up over your orders.', [money, money], spending, true),
    points: pointsName ? counted(`${capital(pointsName)} You Earned`, `A little extra, on top of the ${pointsName} themselves.`, [pointsName, pointsName], earning, true) : null,
    reviews: counted('Your Reviews', 'A reward for your 1st, 3rd and 5th review.', ['review', 'reviews'], [1, 3, 5, 2]),
    referrals: counted('Friends You Brought', 'A friend counts after a first order.', ['friend', 'friends'], [1, 3, 5, 2]),
    quiet: {title: 'It’s Been a While', text: 'For when you have not ordered in some time.', steps: [['3 months away', `${first} to come back to.`]]},
    cycles: counted('Your Subscription', 'Paid deliveries in a row. A pause keeps your count.', ['delivery', 'deliveries'], [3, 6, 12, 4]),
    mixed: {title: 'One Step at a Time', text: 'Three things, in this order. Each one opens the next.', now: '1 of 2 reviews. One more opens step 3.', none: 'Start with your first order.', steps: [
      {label: 'Place 1 order', reward: first, have: 1, of: 1}, {label: 'Write 2 reviews', reward: second, have: 1, of: 2}, {label: 'Bring 1 friend', reward: third, have: 0, of: 1}]}
  };
}

// The store's drawing when it is a drawing. Pictures of its own gifts say something else here, so a number takes their place.
function drawMark(index, mark, isLong, {goal}) {
  const svg = goal.steps.map(step => step[2]).filter(drawing => /^<svg/.test(drawing || ''));
  if (svg.length) return `<i>${svg[index % svg.length]}</i>`;
  return `<i>${mark === '' ? '' : `<b${isLong ? ' class="long"' : ''}>${mark}</b>`}</i>`;
}

const hasShape = ({goal, bareMarks}) => !bareMarks && !/^<img/.test(goal.steps[0][2] || '');
const getMilestoneLayout = ({blocks}) => blocks.find(([block]) => block === 'milestones')[1];
const number = value => value.toLocaleString('en-US');
const isSign = ([one]) => one.length === 1;
const short = (unit, value) => isSign(unit) ? unit[0] + number(value) : number(value);
const amount = (unit, value) => isSign(unit) ? short(unit, value) : `${number(value)} ${unit[value === 1 ? 0 : 1]}`;
const moreOf = (unit, value) => isSign(unit) ? `${short(unit, value)} more` : `${number(value)} more ${unit[value === 1 ? 0 : 1]}`;
const lower = text => text.replace(/^[A-Z]/, letter => letter.toLowerCase());
const capital = text => text.replace(/^./, letter => letter.toUpperCase());
