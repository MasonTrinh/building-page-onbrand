// Turns the answers about visible signs into one independent score per style. Method: knowledge/scoring.md
import {readFileSync} from 'node:fs';

const ANSWER_VALUE = {yes: 1, partial: 0.5, no: 0};
const MANDATORY_POINTS = 2;
const COMMON_POINTS = 1;
const TILE_HEIGHT = 1400;
const FIRST_SCREEN_HEIGHT = 900;

export function scoreSite(siteId, styles, signs) {
  const capture = readJson(`data/shots/${siteId}/measure.json`).viewports.desktop;
  const seen = {...readEyeSigns(siteId, signs.eye, capture.pageHeight), ...readMeasuredSigns(signs.measured, capture)};
  const results = styles.map(style => scoreStyle(style, seen)).sort((a, b) => b.percent - a.percent || b.total - a.total); // on a tie, the style that asked for more signs says more
  return {seen, results, verdict: pickVerdict(results)};
}

function scoreStyle(style, seen) {
  const items = [
    ...style.mandatory.map(sign => ({sign, role: 'mandatory', points: MANDATORY_POINTS})),
    ...style.common.map(sign => ({sign, role: 'common', points: COMMON_POINTS}))
  ];
  const checked = items.filter(item => seen[item.sign].value !== null);
  const total = sum(checked, item => item.points);
  const earned = sum(checked, item => item.points * seen[item.sign].value);
  const blockedBy = style.blockers.filter(sign => isPresent(seen[sign]));
  return {
    style: style.id,
    percent: total ? Math.round((earned / total) * 100) : 0,
    earned,
    total,
    unchecked: items.length - checked.length,
    blockedBy,
    level: getLevel(style, seen, blockedBy, earned / total)
  };
}

function getLevel(style, seen, blockedBy, share) {
  if (blockedBy.length) return 'none';
  const common = style.common.filter(sign => seen[sign].value !== null);
  const hasHalfOfCommon = sum(common, sign => seen[sign].value) >= common.length / 2;
  if (style.mandatory.every(sign => isPresent(seen[sign])) && hasHalfOfCommon) return 'clear';
  return style.mandatory.every(sign => seen[sign].value > 0) && share >= 0.5 ? 'leaning' : 'none';
}

function pickVerdict(results) {
  const clear = results.find(result => result.level === 'clear');
  if (!clear) return results[0].level === 'leaning' ? results[0] : null;
  // Another style scored higher without being blocked: the match is real but not the only reading.
  const isTop = results.every(result => result.percent <= clear.percent || result.blockedBy.length);
  return isTop ? clear : {...clear, level: 'leaning'};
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
