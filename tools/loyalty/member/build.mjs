// The page with the three blocks only a member uses: My rewards, activity history, account dashboard.
// Fonts, colours, header and footer come from the store's more-blocks page, so build that page first.
// The blocks are drawn in the browser by member.js, because one page shows every state, count and language.
import {readFileSync} from 'node:fs';
import {openKit} from '../../page-kit.mjs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');

export function buildMember(id, store) {
  const kit = openKit(id, 'member-blocks');
  const base = readFileSync(new URL(`../../../products/${id}/more-blocks/index.html`, import.meta.url), 'utf8');
  const rewards = store.rewards.map(({pic, ...reward}) => ({...reward, pic: pic ? kit.image(pic, {width: 640, quality: 5, alpha: /\.png$/.test(pic) && !store.flatPng}) : ''}));
  kit.write({
    title: `${store.name}: member blocks`,
    css: `${base.match(/<style>([\s\S]*?)<\/style>/)[1]}${read('member.css')}${store.css || ''}`,
    body: `${previewBar(store)}<div class="frame" data-part="header"></div><main>${Object.entries(store.use).map(([block, [layout, tone]]) => `<section id="${block}" data-joy-block="${block}" data-layout="${layout}"${tone ? ` data-tone="${tone}"` : ''}></section>`).join('')}</main><div class="frame" data-part="footer"></div>${base.match(/<template id="frame-css">[\s\S]*<\/template>/)[0]}`,
    script: `const STORE=${JSON.stringify({...store, rewards, css: undefined}).replaceAll('</', '<\\/')};\n${read('words.js')}\n${read('member.js')}`
  });
}

function previewBar({use}) {
  const pick = (name, label, options) => `<label class="pick-goal">${label} <select data-pick="${name}">${options.map(([value, text]) => `<option value="${value}">${text}</option>`).join('')}</select></label>`;
  return `<div class="preview">${pick('state', 'Show', [['member', 'Member'], ['empty', 'Member, nothing yet'], ['loading', 'Loading'], ['guest', 'Guest']])}${use.myRewards || use.accountDashboard ? pick('count', 'Rewards', [['3', '3'], ['1', '1'], ['12', '12'], ['states', 'Every state']]) : ''}${pick('pictures', 'Pictures', [['on', 'Yes'], ['off', 'No']])}${pick('lang', 'Text', [['en', 'English'], ['de', 'Long German']])}${use.accountDashboard ? pick('parts', 'Dashboard', [['all', 'Everything'], ['rewards', 'No history'], ['history', 'No rewards'], ['none', 'Neither'], ['flat', 'No levels']]) : ''}<a href="loyalty-page">Loyalty page</a><em>Dates, codes and the member are examples.</em></div>`;
}
