// Two Joy blocks every page has: How it works (howItWorks) and My rewards (myRewards). Styles: guide.css. My rewards is filled by mine.js.
// Both hold only what a merchant can type or Joy knows. A step: number, icon or picture, title, text. A reward: picture, name, code, status.

// `look`: 'across' (columns), 'down' (rows beside the title) or 'split' (rows beside one photo). `mark` is the step's picture: markup, or nothing for its number.
export function howItWorks({title = 'How It Works', lead = '', look = 'across', photo = '', alt = '', steps}) {
  const items = steps.map(({mark, name, text}, index) => `<li><div class="hiw-mark">${mark || `<b class="hiw-figure">${index + 1}</b>`}</div><div><h3>${name}</h3><p>${text}</p></div></li>`).join('');
  return `<section class="hiw hiw-${look}" data-joy-block="howItWorks" id="how">${photo ? `<img class="hiw-photo" src="${photo}" alt="${alt}">` : ''}<div class="hiw-in"><div class="hiw-head"><h2>${title}</h2>${lead && `<p>${lead}</p>`}</div><ol style="--steps:${steps.length}">${items}</ol></div></section>`;
}

// The three steps of a shop where an account and orders give points. `first` says what the cheapest reward does.
export const pointSteps = ({join, first, marks = [], names = ['Join', 'Shop', 'Redeem']}) => [
  `Create an account and get ${join} points.`,
  'Every $1 you spend adds 1 point, on all products.',
  first
].map((text, index) => ({name: names[index], text, mark: marks[index]}));

export const myRewards = ({title = 'My Rewards', none = 'Nothing here yet. A reward you redeem is kept here with its code.', link = 'See rewards', states = 'member new empty', words = {}, css = 'on'} = {}) =>
  `<section class="mr ${css}" data-on="${states}" data-joy-block="myRewards" id="my-rewards"><h2>${title}</h2><ul class="mr-list" aria-live="polite" data-none="${none}" data-link="${link}"${Object.entries(words).map(([name, value]) => ` data-${name}="${value}"`).join('')}></ul></section>`;
