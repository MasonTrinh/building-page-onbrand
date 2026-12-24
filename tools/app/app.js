const LEVEL = {clear: 'Khớp rõ', leaning: 'Nghiêng về', none: 'Không rõ'};
const LEVEL_ICON = {
  clear: '<circle class="yes" cx="7" cy="7" r="7"/><path class="tick" d="M4 7.2 6.2 9.4 10.2 5" fill="none" stroke-width="1.6"/>',
  leaning: '<circle class="part" cx="7" cy="7" r="6" fill="none" stroke-width="1.6"/><path class="half" d="M7 3.4a3.6 3.6 0 0 1 0 7.2z"/>',
  none: '<circle class="none" cx="7" cy="7" r="6" fill="none" stroke-width="1.6" stroke-dasharray="2 1.77"/>'
};
const PRODUCT_TYPES = {'loyalty-page': 'Loyalty page'};
const REFRESH_MS = 3000;
const TILE_HEIGHT = 1400; // rules and answers point to a place as tile + position
const FIRST_SCREEN_HEIGHT = 900;
const CROP_HEIGHT = 900; // a 1440 x 900 window onto the page
const main = document.getElementById('main');
let products, families, styles, dropped, signs, sites, projects, styleById, projectById, version;
const openMenus = new Set();
let appVersion = null;
let sortBy = null;
let onlyLevel = null;
let changedCells = new Set();

async function start() {
  document.documentElement.dataset.theme = localStorage.getItem('theme') || 'light';
  await loadData();
  addEventListener('hashchange', () => { openCurrentMenu(); route(); scrollTo(0, 0); });
  addEventListener('keydown', focusSearch);
  setInterval(refresh, REFRESH_MS);
  openCurrentMenu();
  route();
}

async function loadData() {
  ({products, families, styles, dropped, signs, sites, projects, version} = await callApi('/api/data'));
  styleById = Object.fromEntries(styles.map(style => [style.id, style]));
  projectById = Object.fromEntries(projects.map(project => [project.id, project]));
}

// Keeps the one open tab current, so a report never needs a new tab.
async function refresh() {
  if (document.hidden) return;
  const latest = await callApi('/api/version').catch(() => null);
  document.body.classList.toggle('offline', !latest);
  if (!latest) return;
  appVersion ??= latest.appVersion;
  if (latest.appVersion !== appVersion) return location.reload();
  if (latest.version !== version) {
    const before = getAllPercents();
    const isLoaded = await loadData().then(() => true, () => false);
    if (!isLoaded) return; // a file was being written; the next round tries again
    changedCells = new Set([...getAllPercents()].filter(([cell, percent]) => before.get(cell) !== percent).map(([cell]) => cell));
    route();
    changedCells = new Set();
  }
  showClock();
}

function route() {
  const [view, id, styleId] = location.hash.slice(2).split('/');
  const project = projectById[id];
  if (view === 'store' && project?.state === 'ready') showProject(project, styleId);
  else if (view === 'style' && styleById[id]) showStyle(styleById[id]);
  else if (view === 'styles') showLibrary();
  else if (view === 'scoring') showMethod();
  else if (view === 'match') showTable();
  else if (view === 'products') showProducts();
  else showStores();
  showTop(view, id);
}

function showProducts() {
  const made = products.filter(({isMade}) => isMade);
  const waiting = products.filter(({isMade}) => !isMade);
  main.innerHTML = `${renderHead('Products', `${made.length} sản phẩm đã làm xong${waiting.length ? `, ${waiting.length} đang chờ làm` : ''}. Bấm vào ảnh để mở trang thật.`)}
<div class="wall three">${made.map(product => `<a href="${productUrl(product)}" target="_blank"><div class="shot"><img src="${productUrl(product)}/picture" alt="" loading="lazy"></div><div class="cap"><h2>${escapeHtml(product.name)}</h2><span class="level">${PRODUCT_TYPES[product.type]}</span></div></a>`).join('')}</div>
${waiting.length ? `<section class="split"><h2>Đang chờ làm</h2><p class="lead">${waiting.map(({name}) => escapeHtml(name)).join(', ')}</p></section>` : ''}`;
}

function showStores() {
  const ready = projects.filter(project => project.state === 'ready').sort((a, b) => getRank(b) - getRank(a));
  const pending = projects.filter(project => project.state !== 'ready');
  main.innerHTML = `${renderHead('Stores', `${projects.length} store, mỗi store giống style nào và giống bao nhiêu. Khớp nhất đứng đầu.`)}
<div class="wall">${pending.map(renderPendingCard).join('')}${ready.map((project, index) => renderStoreCard(project, !index && !pending.length)).join('')}</div>`;
}

function renderStoreCard(project, isWide) {
  const {verdict, results} = project;
  const main = getBest(project);
  const others = results.filter(result => result.style !== main.style && !result.blockedBy.length).slice(0, 2);
  const match = ({style, percent}) => `${styleById[style].name} ${percent}%`;
  return `<a href="#/store/${project.id}" class="${isWide ? 'wide' : ''}">${renderShot(project.id)}<div class="cap"><h2>${escapeHtml(sites[project.id].name)}</h2><span class="level">${icon(getLevel(project))}${LEVEL[getLevel(project)]}</span><p><span class="top">${verdict ? '' : 'Gần nhất: '}<b>${match(main)}</b></span>, sau đó là ${others.map(match).join(', ')}.</p></div></a>`;
}

function renderPendingCard(project) {
  const status = getPendingStatus(project);
  const shot = project.state === 'waiting' ? `<div class="shot empty">Chưa có ảnh</div>` : renderShot(project.id);
  return `<div>${shot}<div class="cap"><h2>${escapeHtml(sites[project.id].name)}</h2><p><span class="pulse"></span>${status}</p></div></div>`;
}

function renderShot(id, alt = '') {
  return `<div class="shot"><img src="${shotUrl(id)}" alt="${alt}"></div>`;
}

function renderHead(title, text) {
  return `<header class="head"><h1>${title}</h1><p>${text}</p></header>`;
}

function showTable() {
  const ready = projects.filter(project => project.state === 'ready');
  const pending = projects.filter(project => project.state !== 'ready');
  const shown = ready.filter(project => !onlyLevel || getLevel(project) === onlyLevel);
  if (sortBy) shown.sort((a, b) => getPercent(b, sortBy) - getPercent(a, sortBy));
  const tab = (level, text, count) => `<button data-level="${level || ''}" aria-pressed="${onlyLevel === level}">${level ? icon(level) : ''}${text} <i>${count}</i></button>`;
  main.innerHTML = `${renderHead('Match table', `Mỗi hàng là một store, mỗi cột là một style. Bấm một ô để xem lý do.`)}
<div class="bar"><div class="tabs">${tab(null, 'Tất cả', projects.length)}${Object.keys(LEVEL).map(level => tab(level, LEVEL[level], ready.filter(project => getLevel(project) === level).length)).join('')}</div><p>Số là % khớp. <b>89</b> là style được kết luận.</p></div>
<div class="panel"><div class="scroll" tabindex="0" aria-label="Bảng khớp giữa store và style"><table class="matrix"><thead><tr class="families"><td></td>${families.map(({id, name}) => `<th scope="colgroup" colspan="${styles.filter(style => style.family === id).length}">${name}</th>`).join('')}</tr><tr><th>Store</th>${styles.map((style, index) => `<th class="${isFamilyStart(index) ? 'start' : ''}" aria-sort="${sortBy === style.id ? 'descending' : 'none'}"><button data-sort="${style.id}" title="Xếp store theo ${style.name}">${style.name}</button></th>`).join('')}</tr></thead>
<tbody>${onlyLevel ? '' : pending.map(renderPendingRow).join('')}${shown.map(renderRow).join('')}</tbody></table></div></div>`;
  setUpTable();
}

function renderRow(project) {
  const cells = styles.map(({id, name}, index) => {
    const percent = getPercent(project, id);
    const isVerdict = project.verdict?.style === id;
    const classes = `${isFamilyStart(index) ? 'start' : ''} ${isVerdict ? 'on' : ''} ${changedCells.has(`${project.id}/${id}`) ? 'changed' : ''}`;
    return `<td class="${classes}"><a href="#/store/${project.id}/${id}" style="--heat:${getHeat(percent)}" aria-label="${escapeHtml(sites[project.id].name)}, ${name}: ${percent}%${isVerdict ? `, ${LEVEL[project.verdict.level]}` : ''}">${percent}</a></td>`;
  }).join('');
  const level = getLevel(project);
  return `<tr><th scope="row"><a href="#/store/${project.id}"><img src="${shotUrl(project.id)}" alt=""><span>${escapeHtml(sites[project.id].name)}</span><span class="status" title="${LEVEL[level]}">${icon(level)}</span></a></th>${cells}</tr>`;
}

function renderPendingRow(project) {
  const shot = project.state === 'waiting' ? '<i class="noshot"></i>' : `<img src="${shotUrl(project.id)}" alt="">`;
  return `<tr><th scope="row"><div>${shot}<span>${escapeHtml(sites[project.id].name)}</span></div></th><td class="wait" colspan="${styles.length}"><span class="pulse"></span>${getPendingStatus(project)}</td></tr>`;
}

function setUpTable() {
  const redraw = change => {
    const left = main.querySelector('.scroll').scrollLeft;
    change();
    showTable();
    main.querySelector('.scroll').scrollLeft = left;
  };
  main.querySelectorAll('[data-sort]').forEach(button => button.onclick = () => redraw(() => { sortBy = sortBy === button.dataset.sort ? null : button.dataset.sort; }));
  main.querySelectorAll('[data-level]').forEach(button => button.onclick = () => redraw(() => { onlyLevel = button.dataset.level || null; }));
  const heads = main.querySelectorAll('.matrix thead tr:last-child th');
  main.querySelector('.matrix').onmouseover = event => {
    const column = event.target.closest('tbody td:not(.wait), thead tr:last-child th')?.cellIndex;
    heads.forEach((head, index) => head.classList.toggle('lit', index > 0 && index === column));
  };
}

function showProject(project, styleId) {
  const site = sites[project.id];
  const best = getBest(project);
  const style = styleById[best.style];
  const opened = styleById[styleId] ? styleId : best.style;
  main.innerHTML = `${renderHead(escapeHtml(site.name), getVerdictText(project, best, style))}
<div class="bar"><div class="tabs"><button aria-pressed="true" data-shot="desktop-full">Máy tính</button><button aria-pressed="false" data-shot="mobile-top">Điện thoại</button></div><output class="soft"></output><p><a href="${site.url}" target="_blank" rel="noopener noreferrer">Mở web thật</a></p></div>
<div class="panes"><div class="page" tabindex="0" aria-label="Ảnh chụp store"><div><img src="${shotUrl(project.id, 'desktop-full')}" alt="Trang chủ ${escapeHtml(site.name)}"></div></div>
<div class="results">${project.results.map(result => renderResult(project, result, result.style === opened)).join('')}</div></div>
<section class="split"><div><h2>Vì sao ra kết luận này.</h2><p class="lead">Dựa trên ảnh trang chủ ngày ${site.day}.</p></div><div>${getReasons(project, best, style)}${getHigherNote(project, best)}${style.knowledge?.stands === 'yes' ? '' : `<p><strong>Style ${style.name} còn ít web mẫu</strong>, nên kết luận này yếu hơn các style khác.</p>`}</div></section>
<section><h2>Đặt cạnh web mẫu.</h2><p class="lead">Style ${style.name}.</p><div class="wall ${style.pages.length > 2 ? 'four' : 'three'}"><figure>${renderShot(project.id)}<figcaption class="cap"><h2>${escapeHtml(site.name)}</h2></figcaption></figure>${style.pages.filter(id => id !== project.id).slice(0, 3).map(id => figure(id)).join('')}</div></section>
<section><h2>Số đo trên trang.</h2>${renderFacts(project)}</section>${renderDisagreements(project)}`;
  setUpViewer(project);
}

function getVerdictText(project, best, style) {
  if (!project.verdict) return `Không có style rõ. Gần nhất là ${style.name}, ${best.percent}%.`;
  return `${LEVEL[project.verdict.level]}${project.verdict.level === 'clear' ? ' với' : ''} ${style.name}, ${best.percent}%.`;
}

function renderResult(project, result, isOpen) {
  const style = styleById[result.style];
  const group = (title, list) => (list.length ? `<h3>${title}</h3>${list.map(sign => renderSign(project, sign)).join('')}` : '');
  return `<details ${isOpen ? 'open' : ''}><summary><span>${style.name}</span><span class="meter"><i style="width:${result.percent}%"></i></span><span class="num">${result.percent}%</span></summary>
<div class="signs"><p>${format(result.earned)}/${result.total} điểm${result.unchecked ? `, ${result.unchecked} dấu hiệu không kiểm được` : ''}. <a href="#/style/${style.id}">Xem style</a></p>
${group('Bắt buộc, 2 điểm', style.mandatory)}${group('Hay gặp, 1 điểm', style.common)}${group('Trái với style này', result.blockedBy)}</div></details>`;
}

function renderSign(project, sign) {
  const {value, note, number, y} = project.seen[sign];
  const state = getState(value);
  const label = {yes: 'Có', partial: 'Một phần', no: 'Không', unknown: 'Chưa rõ'}[state];
  const detail = signs.measured[sign] ? getMeasuredNote(sign, number) : note;
  const body = `<span class="state ${state}">${label}</span><span>${signName(sign)}<small>${escapeHtml(detail || '')}</small></span>`;
  return y === null || state === 'no' ? `<div class="sign">${body}</div>` : `<button class="sign" data-sign="${sign}">${body}<span class="see">Xem</span></button>`;
}

function getMeasuredNote(sign, number) {
  if (number === null) return 'Không đo được trên trang này.';
  const {format: unit, min} = signs.measured[sign];
  const show = value => (unit === 'percent' ? `${Math.round(value * 100)}%` : `${Math.round(value)} ${unit}`);
  return `Đo được ${show(number)}, mốc cần đạt ${show(min)}.`;
}

function getReasons(project, best, style) {
  const all = [...style.mandatory, ...style.common];
  const names = list => list.map(sign => signName(sign).toLowerCase()).join('; ');
  const has = all.filter(sign => getState(project.seen[sign].value) === 'yes');
  const lacks = all.filter(sign => getState(project.seen[sign].value) === 'no');
  return `${has.length ? `<p><strong>Có:</strong> ${names(has)}.</p>` : ''}${lacks.length ? `<p><strong>Không có:</strong> ${names(lacks)}.</p>` : ''}${best.blockedBy.length ? `<p><strong>Trái với style này:</strong> ${names(best.blockedBy)}.</p>` : ''}`;
}

function getHigherNote(project, best) {
  const higher = project.results.filter(result => result.percent > best.percent);
  return higher.map(result => {
    const style = styleById[result.style];
    const weak = style.mandatory.filter(sign => getState(project.seen[sign].value) !== 'yes').map(sign => signName(sign).toLowerCase());
    const reason = result.blockedBy.length ? `có dấu hiệu trái: ${result.blockedBy.map(sign => signName(sign).toLowerCase()).join('; ')}` : `dấu hiệu bắt buộc chưa đủ rõ: ${weak.join('; ')}`;
    return `<p><strong>${style.name} được ${result.percent}%, cao hơn, nhưng không chọn</strong> vì ${reason}.</p>`;
  }).join('');
}

function renderFacts({facts}) {
  return `<div class="facts"><div><h3>Màu chiếm nhiều nhất</h3><div class="swatches">${facts.colors.map(({color, share}) => `<i style="flex:${share};background:rgb(${color})" title="${Math.round(share * 100)}%"></i>`).join('')}</div><p class="soft">Tính cả màu trong ảnh, nên chưa phải màu thương hiệu.</p></div>
<div><h3>Phông chữ</h3><p>${facts.fonts.map(({name, share}) => `${escapeHtml(name)} ${Math.round(share * 100)}%`).join('<br>')}</p></div>
<div><h3>Độ dày và độ rực</h3><p>${facts.wordsPerScreen} từ mỗi màn hình<br>${Math.round(facts.saturated * 100)}% trang là màu rực</p></div></div>`;
}

function renderDisagreements({seen}) {
  const VALUE = {yes: 'có', partial: 'một phần', no: 'không', unknown: 'không rõ'};
  const list = Object.entries(seen).filter(([, item]) => item.answers && item.answers[0].answer !== item.answers[1].answer);
  if (!list.length) return '';
  return `<section><h2>Chỗ hai người đọc ảnh nhìn khác nhau.</h2><p class="lead">Điểm lấy trung bình hai người.</p><table><thead><tr><th>Dấu hiệu</th><th>Người thứ nhất</th><th>Người thứ hai</th></tr></thead><tbody>${list.map(([sign, item]) => `<tr><td>${signName(sign)}</td>${item.answers.map(({answer, note}) => `<td><strong>${VALUE[answer]}</strong> <span class="soft">${escapeHtml(note || '')}</span></td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
}

function setUpViewer(project) {
  const page = main.querySelector('.page');
  const output = main.querySelector('output');
  const showShot = kind => {
    page.classList.toggle('phone', kind === 'mobile-top');
    page.innerHTML = `<div><img src="${shotUrl(project.id, kind)}" alt="Ảnh chụp ${escapeHtml(sites[project.id].name)}"></div>`;
    output.textContent = kind === 'mobile-top' ? 'Bản điện thoại chưa tính vào %' : '';
    main.querySelectorAll('[data-shot]').forEach(button => button.setAttribute('aria-pressed', button.dataset.shot === kind));
  };
  main.querySelectorAll('[data-shot]').forEach(button => button.onclick = () => showShot(button.dataset.shot));
  main.querySelectorAll('[data-sign]').forEach(button => button.onclick = async () => {
    showShot('desktop-full');
    main.querySelectorAll('[data-sign]').forEach(other => other.setAttribute('aria-pressed', other === button));
    const image = page.querySelector('img');
    await image.decode().catch(() => null);
    const {y, note} = project.seen[button.dataset.sign];
    const top = y * image.clientHeight;
    image.insertAdjacentHTML('afterend', `<div class="spot" style="top:${top}px"><b>${escapeHtml(note)}</b></div>`);
    page.scrollTo({top: top - page.clientHeight / 3});
    if (matchMedia('(max-width:1240px)').matches) page.scrollIntoView({block: 'center'});
  });
}

function showLibrary() {
  const card = style => `<a href="#/style/${style.id}">${renderShot(style.pages[0], `Sample site ${sites[style.pages[0]].name}`)}<div class="cap"><h2>${style.name}</h2>${style.knowledge?.stands === 'yes' ? '' : '<span class="tag">Few samples</span>'}<p>${style.feel}</p></div></a>`;
  main.innerHTML = `${renderHead('Styles', `${styles.length} styles in ${families.length} families. Open one for its background and design rules.`)}
${families.map(family => `<section class="family"><h2>${family.name}.</h2><p class="lead">${family.about}</p><div class="wall ${styles.filter(style => style.family === family.id).length === 3 ? 'three' : ''}">${styles.filter(style => style.family === family.id).map(card).join('')}</div></section>`).join('')}
${dropped.length ? `<section class="split"><h2>Considered, not included.</h2><ul>${dropped.map(style => `<li><strong>${style.name}.</strong> ${style.why}</li>`).join('')}</ul></section>` : ''}`;
}

function showStyle(style) {
  const near = styleById[style.near];
  const {knowledge} = style;
  const matches = projects.filter(project => project.state === 'ready').sort((a, b) => getPercent(b, style.id) - getPercent(a, style.id)).slice(0, 5);
  main.innerHTML = `${renderHead(style.name, style.feel)}
<div class="wall">${style.pages.map((id, index) => figure(id, index, style.pages)).join('')}</div>
${knowledge ? renderKnowledge(knowledge, style) : ''}
<section class="split"><div><h2>Easily confused with <a href="#/style/${near.id}">${near.name}</a>.</h2><p class="lead">${style.diff}</p></div><div class="wall pair">${[[style, style.pages[0]], [near, near.pages[0]]].map(([item, id]) => `<figure>${renderShot(id)}<figcaption class="cap"><h2>${item.name}</h2><span class="level">${sites[id].name}</span></figcaption></figure>`).join('')}</div></section>
<section class="split"><h2>Signs used for the match.</h2><div class="lists">${renderList('Must have, 2 points', style.mandatory.map(signName))}${renderList('Common, 1 point', style.common.map(signName))}${renderList('Rules this style out', style.blockers.map(signName))}</div></section>
<section class="split"><h2>Closest stores.</h2><div class="panel results">${matches.map(project => `<a class="row" href="#/store/${project.id}/${style.id}"><span>${escapeHtml(sites[project.id].name)}</span><span class="meter"><i style="width:${getPercent(project, style.id)}%"></i></span><span class="num">${getPercent(project, style.id)}%</span></a>`).join('')}</div></section>
${knowledge ? renderSources(knowledge) : ''}`;
}

function renderKnowledge(knowledge, {checkedOn}) {
  return `<section class="split"><div><h2>What it is.</h2><p class="lead">${escapeHtml(knowledge.intro)}</p></div><div><h3>Where it comes from</h3><p>${linkCitations(knowledge.origin, knowledge)}</p>
<div class="lists two">${renderList('Fits', knowledge.fits)}${renderList('Avoid for', knowledge.avoid)}</div>${knowledge.stands === 'yes' ? '' : `<h3>Weak points</h3><p>${escapeHtml(knowledge.standsWhy)}</p>`}</div></section>
<section><h2>Design rules.</h2><p class="lead">Most rules come with a picture from a real site. Counts such as 2 of 3 samples refer to ${checkedOn.map(id => sites[id].name).join(', ')}.</p><div class="wall rules">${knowledge.rules.map(rule => renderRule(rule, knowledge)).join('')}</div></section>
<section class="split"><h2>Common mistakes.</h2>${renderList('', knowledge.mistakes)}</section>
<section class="split"><h2>The lazy AI version.</h2><p>${escapeHtml(knowledge.slop)}</p></section>`;
}

function renderRule({part, rule, why, example, basis, sources}, knowledge) {
  const from = {source: 'From sources', samples: 'Seen on samples', both: 'From sources and samples'}[basis];
  const cites = (sources || []).map(n => `[${n}]`).join(' ');
  return `<article>${example ? renderCrop(example) : ''}<div class="text"><h3>${part}</h3><p><strong>${escapeHtml(rule)}</strong></p><p>${escapeHtml(why)}</p><p class="basis">${from} ${linkCitations(cites, knowledge)}</p></div></article>`;
}

// Shows the part of the page the rule talks about, centred in the picture.
function renderCrop({site, tile, at, note}) {
  const {shotHeight, name} = sites[site];
  const top = Number(tile) ? (tile - 1) * TILE_HEIGHT : 0;
  const spot = top + at * (Number(tile) ? Math.min(TILE_HEIGHT, shotHeight - top) : FIRST_SCREEN_HEIGHT);
  const hidden = shotHeight - CROP_HEIGHT;
  const position = hidden > 0 ? Math.min(1, Math.max(0, (spot - CROP_HEIGHT / 2) / hidden)) * 100 : 0;
  return `<figure><div class="shot"><img src="${shotUrl(site, 'desktop-full')}" style="object-position:0 ${position.toFixed(2)}%" alt="${escapeHtml(note)}" loading="lazy"></div><figcaption>${name}: ${escapeHtml(note)}</figcaption></figure>`;
}

function renderSources({sources}) {
  return `<section class="split"><div><h2>Sources.</h2><p class="lead">Open them to check.</p></div><ol class="sources">${sources.map(({n, title, url, viewed, says}) => `<li id="source-${n}" value="${n}"><a href="${safeUrl(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a> <span class="soft">viewed ${viewed.split('-').reverse().join('/')}</span><br>${escapeHtml(says)}</li>`).join('')}</ol></section>`;
}

function renderList(title, items) {
  return items?.length ? `<div>${title ? `<h3>${title}</h3>` : ''}<ul>${items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div>` : '';
}

function linkCitations(text, {sources}) {
  return escapeHtml(text).replace(/\[(\d+)\]/g, (match, n) => {
    const source = sources.find(item => item.n === Number(n));
    return source ? `<a class="cite" href="${safeUrl(source.url)}" title="${escapeHtml(source.title)}" target="_blank" rel="noopener noreferrer">${n}</a>` : '';
  });
}

function safeUrl(url) {
  return /^https?:\/\//.test(url) ? escapeHtml(url) : '#';
}

function showMethod() {
  const known = projects.filter(project => project.expected && project.state === 'ready');
  const right = known.filter(project => project.verdict?.style === project.expected);
  const answers = projects.filter(project => project.state === 'ready').flatMap(project => Object.values(project.seen).filter(item => item.answers).map(item => item.answers));
  const total = answers.length;
  const same = answers.filter(([first, second]) => first.answer === second.answer).length;
  main.innerHTML = `${renderHead('Scoring', 'Nhìn từng dấu hiệu trên ảnh trước, cộng điểm sau.')}
<section class="split"><h2>Từ ảnh ra điểm</h2><div><ol><li>Hai người chấm độc lập xem ảnh và trả lời ${Object.keys(signs.eye).length} câu hỏi giống nhau, ví dụ “có dãy biểu tượng lợi ích không”. Họ không được biết em đoán web đó thuộc style nào.</li><li>Có được đủ điểm, một phần được nửa điểm, không thì 0. Hai người khác nhau thì lấy trung bình. Trong ${total} câu, họ trả lời giống nhau ${same} câu. Cả hai đều là AI cùng loại, nên giống nhau chưa chắc là đúng.</li><li>${Object.keys(signs.measured).length} dấu hiệu nữa do máy đo.</li><li>% khớp = điểm đạt được chia tổng điểm của những dấu hiệu kiểm được. Dấu hiệu không kiểm được thì bỏ ra ngoài, không tính là sai.</li></ol>
<p>Dấu hiệu bắt buộc tính 2 điểm, hay gặp tính 1 điểm. Lý do: thiếu dấu hiệu bắt buộc thì không còn ra style đó, nên phải kéo điểm xuống mạnh hơn. Con số 2 là lựa chọn của em, chưa có nghiên cứu nào đứng sau.</p></div></section>
<section class="split"><h2>Từ điểm ra kết luận</h2><div><ul><li><strong>Khớp rõ:</strong> có đủ dấu hiệu bắt buộc, ít nhất nửa số điểm hay gặp, không có dấu hiệu trái, và không style nào khác cao điểm hơn (trừ style có dấu hiệu trái).</li><li><strong>Nghiêng về:</strong> dấu hiệu bắt buộc nào cũng có, dù chỉ một phần, đạt từ 50%, không có dấu hiệu trái, và là style điểm cao nhất của store đó. Hoặc đủ mức khớp rõ nhưng còn một style khác cao điểm hơn.</li><li><strong>Không có style rõ:</strong> không style nào đạt hai mức trên.</li></ul></div></section>
<section class="split"><h2>Mốc máy đo</h2><div><table><thead><tr><th>Dấu hiệu</th><th>Vì sao chọn mốc này</th></tr></thead><tbody>${Object.values(signs.measured).map(({label, why}) => `<tr><td>${label}</td><td>${why}</td></tr>`).join('')}</tbody></table></div></section>
<section class="split"><h2>Thử trên web đã biết style: đúng ${right.length}/${known.length}</h2><div><p class="soft">Bài thử này dễ hơn thực tế, vì các web này cũng là mẫu dùng để viết dấu hiệu. Sau lần chấm đầu, em còn sửa quy tắc của ba style: Clean DTC, Experimental và Editorial. Khi tăng từ 14 lên 21 style, hai người chấm trả lời thêm 12 câu hỏi mới.</p><table><thead><tr><th>Web</th><th>Em đã xếp</th><th>Máy kết luận</th><th>Khớp</th></tr></thead><tbody>${known.map(project => `<tr><td><a href="#/store/${project.id}">${sites[project.id].name}</a></td><td>${styleById[project.expected].name}</td><td>${project.verdict ? styleById[project.verdict.style].name : 'Không có style rõ'}</td><td class="num">${getBest(project).percent}%</td></tr>`).join('')}</tbody></table></div></section>
<section class="split"><h2>Chưa làm được</h2><div><ul><li>Mới tính trên trang chủ bản máy tính. Bản điện thoại có ảnh nhưng chưa tính, trang sản phẩm chưa chụp.</li><li>Ảnh chụp ngày 24/12, nhiều store đang chạy sale lễ nên màu đầu trang có thể khác ngày thường.</li><li>Điểm cao nghĩa là giống style, không có nghĩa là đẹp.</li></ul></div></section>
<section class="split"><h2>Thêm một store</h2><div><p>Anh gửi link cho em trong Claude Code. Em chụp và đọc ảnh, bảng tự hiện từng bước rồi ra số.</p></div></section>`;
}

function showTop(view, id) {
  const theme = document.documentElement.dataset.theme;
  const top = document.getElementById('top');
  const scrolled = top.querySelector('.menus')?.scrollTop || 0;
  top.innerHTML = `<a class="brand" href="#/"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1 1h8v8H1zM11 11h8v8h-8z"/><path d="M11 1h8v8h-8zM1 11h8v8H1z" opacity=".4"/></svg><span>Style Map<small>Which store fits which style</small></span></a>
<label class="search"><svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="6" cy="6" r="4.5"/><path d="m9.5 9.5 3 3"/></svg><input type="text" placeholder="Search" aria-label="Search products, stores and styles"><kbd>/</kbd></label>
<nav class="menus" aria-label="Products, stores and styles"></nav>
<nav class="pages" aria-label="Other pages">${renderPageLink('#/match', 'Match table', 'table', view === 'match')}${renderPageLink('#/scoring', 'Scoring', 'method', view === 'scoring')}</nav>
<div class="foot"><div class="switch">${[['light', 'Light'], ['dark', 'Dark']].map(([name, text]) => `<button data-theme-name="${name}" aria-pressed="${theme === name}">${text}</button>`).join('')}</div><p class="live"><i></i><span id="clock"></span></p></div>`;
  setUpMenu(view, id);
  top.querySelector('.menus').scrollTop = scrolled;
  showOpenedLink();
  showClock();
}

function setUpMenu(view, openedId) {
  const top = document.getElementById('top');
  const menus = top.querySelector('.menus');
  const input = top.querySelector('input');
  const showMenus = () => {
    const query = toPlain(input.value.trim());
    menus.innerHTML = query ? `<div class="list">${renderFound(query)}</div>` : renderMenus(view, openedId);
  };
  const toggle = name => {
    if (!openMenus.delete(name)) openMenus.add(name);
    showMenus();
    menus.querySelector(`[data-toggle=${name}]`).focus();
  };
  menus.onclick = event => {
    const button = event.target.closest('[data-toggle]');
    const row = event.target.closest('[data-menu]');
    if (button) toggle(button.dataset.toggle);
    // The page is already open, so a second click on its name folds the list.
    else if (row?.getAttribute('aria-current')) {
      event.preventDefault();
      toggle(row.dataset.menu);
    }
  };
  input.oninput = showMenus;
  input.onkeydown = event => {
    if (event.key === 'Enter') menus.querySelector('.list a')?.click();
    if (event.key === 'Escape') { input.value = ''; showMenus(); input.blur(); }
  };
  top.querySelectorAll('[data-theme-name]').forEach(button => button.onclick = () => setTheme(button.dataset.themeName));
  showMenus();
}

function renderMenus(view, openedId) {
  const menu = (name, href, text, count, isOn, links) => {
    const isOpen = openMenus.has(name);
    return `<div class="menu"><div class="row-link">${renderPageLink(href, text, name, isOn, count, `data-menu="${name}"`)}<button data-toggle="${name}" aria-expanded="${isOpen}" aria-label="${isOpen ? 'Close' : 'Open'} the ${text} list"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="m5 3 4 4-4 4"/></svg></button></div>${isOpen ? `<div class="list">${links}</div>` : ''}</div>`;
  };
  return menu('product', '#/products', 'Products', products.filter(({isMade}) => isMade).length, view === 'products', renderProductLinks(products))
    + menu('store', '#/', 'Stores', projects.length, !view, renderStoreLinks(projects, view === 'store' && openedId))
    + menu('style', '#/styles', 'Styles', styles.length, view === 'styles', renderStyleLinks(styles, view === 'style' && openedId));
}

function renderPageLink(href, text, iconName, isOn, count = '', attributes = '') {
  const paths = {
    store: '<path d="M2 6v6.5h10V6M1.5 5 3 1.5h8L12.5 5a1.8 1.8 0 0 1-3.6 0 1.9 1.9 0 0 1-3.8 0 1.8 1.8 0 0 1-3.6 0z"/>',
    style: '<circle cx="5" cy="5" r="3.5"/><path d="M10.5 6.5h2v6h-6v-2"/>',
    table: '<path d="M1.5 1.5h11v11h-11zM1.5 5.2h11M1.5 8.8h11M5.2 1.5v11M8.8 1.5v11"/>',
    product: '<path d="M7 1.2 12.5 4v6L7 12.8 1.500 10V4zM1.5 4 7 6.8 12.5 4M7 6.8v6"/>',
    method: '<path d="M1.5 3.5h5M9.5 3.5h3M1.5 10.5h3M7.5 10.5h5"/><circle cx="8" cy="3.5" r="1.5"/><circle cx="6" cy="10.5" r="1.5"/>'
  };
  return `<a class="page-link" href="${href}" ${isOn ? 'aria-current="page"' : ''} ${attributes}><svg viewBox="0 0 14 14" aria-hidden="true">${paths[iconName]}</svg>${text}<b>${count}</b></a>`;
}

// Opens the list that holds the current page. Lists the owner opened or closed stay as they are otherwise.
function openCurrentMenu() {
  const [view] = location.hash.slice(2).split('/');
  if (!view || view === 'store') openMenus.add('store');
  if (['styles', 'style'].includes(view)) openMenus.add('style');
  if (view === 'products') openMenus.add('product');
}

function renderFound(query) {
  const stores = projects.filter(({id}) => toPlain(sites[id].name).includes(query));
  const found = styles.filter(({name, aliases}) => toPlain(`${name} ${aliases}`).includes(query));
  const made = products.filter(({isMade, name}) => isMade && toPlain(name).includes(query));
  if (!stores.length && !found.length && !made.length) return '<p>Nothing found.</p>';
  return `${made.length ? `<h2>Products</h2>${renderProductLinks(made)}` : ''}${stores.length ? `<h2>Stores</h2>${renderStoreLinks(stores)}` : ''}${found.length ? `<h2>Styles</h2>${found.map(style => renderLink(`#/style/${style.id}`, style.name)).join('')}` : ''}`;
}

function renderProductLinks(list) {
  return list.filter(({isMade}) => isMade).map(product => `<a href="${productUrl(product)}" target="_blank">${escapeHtml(product.name)}<b>${PRODUCT_TYPES[product.type]}</b></a>`).join('');
}

function renderStoreLinks(list, openedId) {
  return list.filter(({state}) => state === 'ready').map(project => renderLink(`#/store/${project.id}`, `${escapeHtml(sites[project.id].name)}<b>${getBest(project).percent}%</b>`, project.id === openedId)).join('');
}

function renderStyleLinks(list, openedId) {
  return families.map(family => `<h2>${family.name}</h2>${list.filter(style => style.family === family.id).map(style => renderLink(`#/style/${style.id}`, style.name, style.id === openedId)).join('')}`).join('');
}

function renderLink(href, text, isOpened) {
  return `<a href="${href}" ${isOpened ? 'aria-current="page"' : ''}>${text}</a>`;
}

function setTheme(name) {
  localStorage.setItem('theme', name);
  document.documentElement.dataset.theme = name;
  document.querySelectorAll('[data-theme-name]').forEach(button => button.setAttribute('aria-pressed', button.dataset.themeName === name));
}

function focusSearch(event) {
  if (event.key !== '/' || event.target.matches('input')) return;
  event.preventDefault();
  document.querySelector('#top input').focus();
}

// The style list is longer than the screen, so bring the opened one into view.
function showOpenedLink() {
  const menus = document.querySelector('#top .menus');
  const opened = menus.querySelector('.list [aria-current]');
  if (!opened?.offsetParent) return;
  const top = opened.getBoundingClientRect().top - menus.getBoundingClientRect().top;
  if (top < 0 || top > menus.clientHeight - 40) menus.scrollTop += top - menus.clientHeight / 2;
}

function showClock() {
  document.getElementById('clock').textContent = document.body.classList.contains('offline')
    ? 'Disconnected, numbers may be old'
    : `Updated ${new Date().toLocaleTimeString('vi-VN')}`;
}

function getAllPercents() {
  return new Map(projects.filter(project => project.state === 'ready').flatMap(project => project.results.map(({style, percent}) => [`${project.id}/${style}`, percent])));
}

function isFamilyStart(index) {
  return styles[index].family !== styles[index - 1]?.family;
}

function getPendingStatus({state, readers}) {
  return state === 'waiting' ? 'Đang chờ chụp trang' : `Đã chụp, đang đọc ảnh: xong ${readers}/2 người`;
}

// The concluded style, or the closest one that no opposite sign rules out.
function getBest({verdict, results}) {
  return verdict || results.find(result => !result.blockedBy.length) || results[0];
}

// Clear matches first, then leaning ones, then stores without a style.
function getRank(project) {
  return ['leaning', 'clear'].indexOf(project.verdict?.level) * 1000 + getBest(project).percent;
}

// Search without Vietnamese accents: "cua hang" finds "Cửa hàng".
function toPlain(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

function getLevel(project) {
  return project.verdict?.level || 'none';
}

// Low matches fade out so the eye lands on the high ones.
function getHeat(percent) {
  return ((percent / 100) ** 1.7 * 0.34).toFixed(3);
}

function icon(level) {
  return `<svg class="icon" viewBox="0 0 14 14" aria-hidden="true">${LEVEL_ICON[level]}</svg>`;
}

async function callApi(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} ${response.status}`);
  return response.json();
}

function figure(id, index = 1, all = []) {
  const isWide = all.length % 2 === 1 && index === 0;
  return `<figure class="${isWide ? 'wide' : ''}">${renderShot(id, `Home page of ${sites[id].name}`)}<figcaption class="cap"><h2><a href="${sites[id].url}" target="_blank" rel="noopener noreferrer">${sites[id].name}</a></h2><span class="level">viewed ${sites[id].day}</span></figcaption></figure>`;
}

function signName(sign) {
  return (signs.eye[sign] || signs.measured[sign]).label;
}

function getState(value) {
  if (value === null) return 'unknown';
  if (value >= 0.75) return 'yes';
  return value > 0 ? 'partial' : 'no';
}

function format(number) {
  return String(Math.round(number * 100) / 100).replace('.', ',');
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[char]);
}

function productUrl({id, type}) {
  return `/product/${id}/${type}`;
}

function shotUrl(id, kind = 'desktop-top') {
  return `/img/${id}/${kind}.jpg`;
}

function getPercent(project, styleId) {
  return project.results.find(result => result.style === styleId).percent;
}

start();
