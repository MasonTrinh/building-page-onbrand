// Gives every sign its points: the rarer a sign is among the real stores read so far, the more it says about a style.
// Run by hand (node tools/sign-points.mjs), so adding one store never moves the scores of the others.
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {readSigns} from './score.mjs';

const SIGNS_FILE = 'knowledge/signs.json';

function main() {
  // Step 1: read what was seen on each real store (pages we made ourselves are left out)
  const signs = JSON.parse(readFileSync(SIGNS_FILE, 'utf8'));
  const siteIds = readdirSync('data/answers').filter(id => !id.startsWith('made-') && ['a', 'b'].every(name => existsSync(`data/answers/${id}/${name}.json`)));
  const seenBySite = siteIds.map(id => readSigns(id, signs));

  // Step 2: share of stores that have the sign, then its points
  [signs.eye, signs.measured].forEach(group => Object.entries(group).forEach(([sign, rule]) => {
    const values = seenBySite.map(seen => seen[sign].value).filter(value => value !== null);
    const share = values.reduce((sum, value) => sum + value, 0) / values.length;
    Object.assign(rule, {share: Number(share.toFixed(3)), points: getPoints(share, values.length)});
  }));

  // Step 3: save
  signs.pointsFrom = {stores: siteIds.length, day: new Date().toISOString().slice(0, 10)};
  writeFileSync(SIGNS_FILE, JSON.stringify(signs, null, 1) + '\n');
  console.log(siteIds.length, 'stores read');
}

// Half of the stores or more: 1 point. Each time a sign is half as common: 1 point more.
function getPoints(share, storeCount) {
  return Math.max(1, Math.ceil(Math.log2(1 / Math.max(share, 1 / storeCount))));
}

main();
