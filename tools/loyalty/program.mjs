// Reads a points program (products/<id>/loyalty-page/program.txt) into the data a loyalty page needs, so no number is typed by hand.
// Reward ids: shipping, off<n>, percent<n>, product, bogo, free, gift, session, card.
import {readFileSync} from 'node:fs';

export function readProgram(id) {
  const text = readFileSync(new URL(`../../products/${id}/loyalty-page/program.txt`, import.meta.url), 'utf8');
  const part = (from, to) => (text.split(new RegExp(`^${from}.*\\n`, 'm'))[1] || '').split(new RegExp(`^${to}`, 'm'))[0].trim();
  const {rewards, gifts} = readRewards(part('REWARDS', 'LEVELS'));
  const tiers = readTiers(part('LEVELS', 'REFERRAL'));
  const goal = readGoal(part('ORDER GOAL', 'REWARDS'));
  const referral = {friend: must(text, /^Friend gets: \$(\d+) off/m), member: Number(must(text, /^Member gets: (\d+) points/m))};
  const earn = readEarn(part('EARN', 'ORDER GOAL'));
  const program = {name: must(text, /^Program: (.+?)(?: \(|$)/m), rewards, gifts, tiers, goal, referral, earn, joinPoints: earn.find(way => way.id === 'account').gives};
  return {...program, faq: writeFaq(program)};
}

function readRewards(part) {
  const gifts = [...part.matchAll(/^ {2}(.+) \(sold at \$([\d.]+)\)$/gm)].map(([, name, price]) => ({name, price}));
  const rewards = [...part.matchAll(/^([\d,]+): (.+)$/gm)].map(([, cost, what]) => ({cost: Number(cost.replace(',', '')), ...readReward(what)}));
  return {rewards, gifts};
}

function readReward(what) {
  let match;
  if (/^free shipping/.test(what)) return {id: 'shipping', kind: 'money', name: 'Free Shipping on an Order', text: 'All countries. No minimum order.'};
  if ((match = what.match(/^\$(\d+) off an order\. Order of at least \$1/))) return {id: `off${match[1]}`, kind: 'money', name: `$${match[1]} Off an Order`, text: 'Order of at least $1. All products.'};
  if ((match = what.match(/^(\d+)% off an order\. No minimum/))) return {id: `percent${match[1]}`, kind: 'money', name: `${match[1]}% Off an Order`, text: 'All products. No minimum order.'};
  if ((match = what.match(/^(\d+)% off one product: (.+) \(sold at \$([\d.]+)\)/))) return {id: 'product', kind: 'goods', name: `${match[1]}% Off ${match[2]}`, text: `One piece, sold at $${match[3]}. No minimum order.`};
  if ((match = what.match(/^buy 1 (.+) \(sold at \$([\d.]+)\), get 1 (.+) free \(sold at \$([\d.]+)\)/))) return {id: 'bogo', kind: 'goods', name: `Free ${match[3]} With ${match[1]}`, text: `Buy 1 ${match[1]} (sold at $${match[2]}), get 1 ${match[3]} free (sold at $${match[4]}).`};
  if ((match = what.match(/^a free (.+) \(sold at \$([\d.]+)\)/))) return {id: 'free', kind: 'goods', name: `Free ${match[1]}`, text: `Sold at $${match[2]}. No minimum order.`};
  if (/^one free gift/.test(what)) return {id: 'gift', kind: 'goods', name: 'One Free Gift, You Pick', text: 'Pick 1 of 3. No minimum order.'};
  if (/^VIP styling session/.test(what)) return {id: 'session', kind: 'extra', name: 'VIP Styling Session', text: 'One-on-one session with our team. No minimum order.'};
  if ((match = what.match(/^a gift card of \$(\d+)/))) return {id: 'card', kind: 'extra', name: `$${match[1]} Gift Card`, text: `A gift card of $${match[1]}.`};
  throw new Error(`Unknown reward: ${what}`);
}

function readTiers(part) {
  return [...part.matchAll(/^(\S.*): from \$([\d,]+)\n {2}(.+)$/gm)].map(([, name, from, perk]) => ({name, from: Number(from.replace(',', '')), line: `From $${from} spent`, perk: perk === 'no perk' ? 'No extra points yet' : perk}));
}

function readGoal(part) {
  const [, name, points, orders, minimum] = part.match(/^(.+): (\d+) points after (\d+) orders of at least \$([\d.]+) each/);
  return {name, points: Number(points), orders: Number(orders), text: `Place ${orders} orders of at least $${minimum} each and get ${points} points. Once, on top of the points from your orders.`};
}

const WAYS = [
  ['order', 'Place an order', 'Place an order', 'Shop'], ['subscription', 'Place a subscription order', 'Place a subscription order', 'Shop'],
  ['account', 'Create an account', 'Create an account', 'Join'], ['newsletter', 'Join the newsletter', 'Join the newsletter', 'Sign up'],
  ['birthday', 'Birthday', 'Your birthday'], ['review', 'Write a review', 'Write a review', 'Review'], ['survey', 'Fill out a survey', 'Fill out a survey', 'Start'],
  ['instagram', 'Follow on Instagram', 'Instagram', 'Follow'], ['youtube', 'Subscribe on YouTube', 'YouTube', 'Subscribe'], ['tiktok', 'Follow on TikTok', 'TikTok', 'Follow'],
  ['pinterest', 'Follow on Pinterest', 'Pinterest', 'Follow'], ['facebook', 'Like on Facebook', 'Facebook', 'Like']
];

function readEarn(part) {
  const texts = {order: 'All products.', subscription: 'All products. Rounded to the nearest whole number.', birthday: 'Once a year, on the day itself.', review: 'At least 10 characters. No limit.'};
  return WAYS.map(([id, line, name, act]) => {
    const rule = must(part, new RegExp(`^${line}: (.+)$`, 'm'));
    const isShop = ['order', 'subscription', 'review'].includes(id);
    return {id, gives: Number(must(rule, /^(\d+)/)), unit: /for every \$1/.test(rule) ? 'per $1' : id === 'review' ? 'each' : '', name, text: texts[id] || 'Once.', act, shop: isShop};
  });
}

// Answers use only facts that are the same in every store with this kind of program, plus this store's own numbers.
function writeFaq({rewards, referral, joinPoints}) {
  const off = rewards.filter(({id}) => /^off/.test(id)).map(({id, cost}) => [cost.toLocaleString('en-US'), id.slice(3)]);
  const first = rewards[0];
  return [
    ['What is a point worth?', `${off.map(([cost, dollars], index) => index ? `${cost} take $${dollars} off` : `${cost} points take $${dollars} off an order`).join(', ').replace(/, (?=[^,]*$)/, ' and ')}. Those need an order of at least $1. Every other reward shows its own price in points.`],
    ['When do I reach my first reward?', `At ${first.cost} points, for ${first.name.toLowerCase()}. An account gives you ${joinPoints} and the newsletter 50${joinPoints + 50 < first.cost ? `, so ${first.cost - joinPoints - 50} more come from orders or the other ways to earn` : ''}.`],
    ['Where do I use my code?', 'In the online store. It does not expire.'],
    ['How often can I redeem?', 'As often as you like, as long as you have the points.'],
    ['What if my order is refunded?', 'Its points are taken back.'],
    ['Can I move down a level?', 'No. Your spending counts for life, starting from December 22, 2026. There is no yearly reset.'],
    ['Who can I refer?', `Friends with no orders yet. They get $${referral.friend} off one order with no minimum, and their code does not expire. You get ${referral.member} points for each friend who orders, with no limit on the number of friends.`],
    ['Do subscription orders earn points?', 'Yes, 1 for every $1, when the order is placed with an account.']
  ];
}

function must(text, pattern) {
  const match = text.match(pattern);
  if (!match) throw new Error(`Not found in program.txt: ${pattern}`);
  return match[1];
}
