// Turns the answers about visible signs into one independent score per style. Method: knowledge/scoring.md
import {readFileSync} from 'node:fs';

const ANSWER_VALUE = {yes: 1, partial: 0.5, no: 0};
const MANDATORY_TIMES = 2;
const TILE_HEIGHT = 1400;
const FIRST_SCREEN_HEIGHT = 900;

export function scoreSite(siteId, styles, signs) {
  const seen = readSigns(siteId, signs);
  const results = styles.map(style => scoreStyle(style, seen, signs)).sort((a, b) => b.points - a.points || b.most - a.most); // on a tie, the style that asked for more signs says more
  return {seen, results, verdict: results.find(result => !result.blockedBy.length && result.level !== 'none' && isTop(result, results)) || null};
}

export function readSigns(siteId, signs) {
  const capture = readJson(`data/shots/${siteId}/measure.json`).viewports.desktop;
  return {...readEyeSigns(siteId, signs.eye, capture.pageHeight), ...readMeasuredSigns(signs.measured, capture)};
}

// A sign that is there adds its points, a missing one takes them away, a half-seen one does neither.
function scoreStyle(style, seen, signs) {
  const getWeight = sign => (signs.eye[sign] || signs.measured[sign]).points;
  const items = [
    ...style.mandatory.map(sign => ({sign, role: 'mandatory', weight: getWeight(sign) * MANDATORY_TIMES})),
    ...style.common.map(sign => ({sign, role: 'common', weight: getWeight(sign)}))
  ].map(item => ({...item, points: seen[item.sign].value === null ? null : item.weight * (2 * seen[item.sign].value - 1)}));
  const checked = items.filter(item => item.points !== null);
  const blockedBy = style.blockers.filter(sign => isPresent(seen[sign]));
  const against = blockedBy.map(sign => ({sign, role: 'blocker', points: -getWeight(sign) * MANDATORY_TIMES}));
  const points = sum([...checked, ...against], item => item.points);
  return {
    style: style.id,
    points,
    most: sum(checked, item => item.weight),
    items: [...items, ...against].map(({sign, role, points: earned}) => ({sign, role, points: earned})),
    unchecked: items.length - checked.length,
    blockedBy,
    level: getLevel(style, seen, blockedBy, points)
  };
}

function getLevel(style, seen, blockedBy, points) {
  if (blockedBy.length || points <= 0) return 'none';
  const common = style.common.filter(sign => seen[sign].value !== null);
  const hasHalfOfCommon = sum(common, sign => seen[sign].value) >= common.length / 2;
  if (style.mandatory.every(sign => isPresent(seen[sign])) && hasHalfOfCommon) return 'clear';
  return style.mandatory.every(sign => seen[sign].value > 0) ? 'leaning' : 'none';
}

// Only the style with the most points can be the conclusion.
function isTop(result, results) {
  return results.every(other => other.points <= result.points || other.blockedBy.length);
}

function readEyeSigns(siteId, eyeSigns, pageHeight) {
  const folder = `data/answers/${siteId}`;
  const scorers = [readJson(`${folder}/a.json`), readJson(`${folder}/b.json`)];
  return Object.fromEntries(Object.keys(eyeSigns).map(sign => {
    const pair = scorers.map(answers => answers[sign]);
    const values = pair.map(answer => ANSWER_VALUE[answer.answer]).filter(value => value !== undefined);
    const value = values.length ? sum(values, v => v) / values.length : null;
    const best = [...pair].sort((a, b) => Math.abs((ANSWER_VALUE[a.answer] ?? 9) - value) - Math.abs((ANSWER_VALUE[b.answer] ?? 9) - value))[0];
    const spot = best.tile ? best : pair.find(answer => answer.tile) || best;
    return [sign, {
      value,
      note: best.note,
      y: getShareOfPage(spot, pageHeight),
      answers: pair.map(({answer, note}) => ({answer, note}))
    }];
  }));
}

function readMeasuredSigns(measuredSigns, capture) {
  const values = {...capture, squareButtonShare: getSquareButtonShare(capture.dom.buttons)};
  return Object.fromEntries(Object.entries(measuredSigns).map(([sign, rule]) => {
    const number = rule.path.split('.').reduce((part, key) => part?.[key], values) ?? null;
    return [sign, {value: number === null ? null : Number(number >= rule.min), number, y: null}];
  }));
}

function getSquareButtonShare({count, radius}) {
  if (!count) return null;
  return sum(Object.entries(radius).filter(([size]) => parseFloat(size) <= 2), ([, n]) => n) / count;
}

function getShareOfPage({tile, at}, pageHeight) {
  if (!tile) return null;
  const shotHeight = Math.min(pageHeight, 7000);
  if (!Number(tile)) return (at * FIRST_SCREEN_HEIGHT) / shotHeight;
  const top = (tile - 1) * TILE_HEIGHT;
  return Math.min(1, (top + at * Math.min(TILE_HEIGHT, shotHeight - top)) / shotHeight);
}

function isPresent({value}) {
  return value !== null && value >= 0.75;
}

function sum(list, pick) {
  return list.reduce((total, item) => total + pick(item), 0);
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}
