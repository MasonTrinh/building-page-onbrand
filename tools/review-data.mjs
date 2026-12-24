// Turns the reviewers' files into one verdict per round. The pass rules are the ones in knowledge/review.md.
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {scoreSite} from './score.mjs';

const MAX_ROUNDS = 3;

export function getReview(id, styles, signs) {
  const folder = `data/review/${id}`;
  if (!existsSync(folder)) return null;
  const rules = readIfThere(`${folder}/rules.json`)?.rules || [];
  const answers = readIfThere(`${folder}/review.json`) || {};
  const realBest = getBestStyle(id, styles, signs);
  const rounds = readdirSync(folder).filter(name => /^\d+$/.test(name)).sort((one, other) => one - other)
    .map(round => getRound({id, round, rules, realBest, answers: answers[round] || []}, styles, signs));
  const latest = rounds.at(-1);
  const decision = getDecision(folder, latest);
  return {rules, rounds, decision, planted: readIfThere(`${folder}/keys/planted.json`), state: decision ? 'decided' : getState(latest, rounds.length)};
}

function getRound({id, round, rules, realBest, answers}, styles, signs) {
  const folder = `data/review/${id}/${round}`;
  const madeId = `made-${id}-${round}`;
  const check = readIfThere(`${folder}/check.json`);
  const faults = readIfThere(`${folder}/faults.json`);
  const key = readIfThere(`data/review/${id}/keys/${round}.json`);
  const pageBest = getBestStyle(madeId, styles, signs);
  const isDone = Boolean(check && faults?.facts && pageBest);
  // A fresh reviewer looked at the corrected page and says this point no longer holds, or that the maker's reason for keeping it is true. The maker cannot write this file.
  const confirmed = new Set((readIfThere(`data/review/${id}/confirm.json`) || []).filter(item => String(item.round) === round && item.confirmed).map(({about}) => about));
  const checked = (check?.rules || []).map(item => ({...item, settled: confirmed.has(item.id)}));
  const facts = (faults?.facts || []).map((item, index) => ({...item, id: `fact-${index + 1}`, settled: confirmed.has(`fact-${index + 1}`)}));
  const failed = checked.filter(({id: ruleId, result}) => result === 'fail' && !confirmed.has(ruleId)).length;
  const openFacts = facts.filter(({settled: isSettled}) => !isSettled).length;
  const sameStyle = Boolean(pageBest && realBest && pageBest.style === realBest.style);
  return {
    round, madeId, isDone, answers, checked, facts, failed, openFacts, sameStyle, realBest, pageBest,
    extra: check?.extra || [],
    words: faults?.words || [],
    blind: isDone ? faults.blind.map(guess => ({...guess, is: key[guess.picture].side === 'real' ? 'real' : 'fake'})) : [],
    missing: rules.filter(rule => !checked.some(({id: ruleId}) => ruleId === rule.id)).map(({id: ruleId}) => ruleId),
    isPassed: isDone && !failed && !openFacts && sameStyle
  };
}

// Settles a disagreement left after the last round. It never hides that the reviewers did not pass the page, and it cannot wave through a wrong or missing fact.
function getDecision(folder, latest) {
  const decision = readIfThere(`${folder}/decision.json`);
  if (!decision || !latest?.isDone || latest.isPassed || latest.openFacts || String(decision.round) !== latest.round) return null;
  return decision.reviewers && decision.maker && decision.why ? decision : null;
}

function getState(latest, count) {
  if (!latest) return 'none';
  if (!latest.isDone) return 'reviewing';
  if (latest.isPassed) return 'passed';
  return count >= MAX_ROUNDS ? 'failed' : 'fixing';
}

function getBestStyle(siteId, styles, signs) {
  if (!['a', 'b'].every(scorer => existsSync(`data/answers/${siteId}/${scorer}.json`))) return null;
  const {verdict, results} = scoreSite(siteId, styles, signs);
  const best = verdict ? results.find(({style}) => style === verdict.style) : results.find(({blockedBy}) => !blockedBy?.length) || results[0]; // results are sorted; a style the page contradicts cannot be its best match
  return {style: best.style, percent: best.percent};
}

function readIfThere(path) {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
}
