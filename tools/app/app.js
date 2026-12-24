const LEVEL = {clear: 'Khớp rõ', leaning: 'Nghiêng về', none: 'Không rõ'};
const LEVEL_ICON = {
  clear: '<circle cx="7" cy="7" r="7" fill="#4cb782"/><path d="M4 7.2 6.2 9.4 10.2 5" fill="none" stroke="#08090a" stroke-width="1.6"/>',
  leaning: '<circle cx="7" cy="7" r="6" fill="none" stroke="#f2c94c" stroke-width="1.6"/><path d="M7 3.4a3.6 3.6 0 0 1 0 7.2z" fill="#f2c94c"/>',
  none: '<circle cx="7" cy="7" r="6" fill="none" stroke="#8a8f98" stroke-width="1.6" stroke-dasharray="2 1.77"/>'
};
const REFRESH_MS = 3000;
const TILE_HEIGHT = 1400; // rules and answers point to a place as tile + position
const FIRST_SCREEN_HEIGHT = 900;
const CROP_HEIGHT = 900; // a 1440 x 900 window onto the page
const main = document.getElementById('main');
let families, styles, waiting, signs, sites, projects, styleById, projectById, version;
let appVersion = null;
let sortBy = null;
let onlyLevel = null;
let changedCells = new Set();

async function start() {
  await loadData();
  addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
  setInterval(refresh, REFRESH_MS);
  route();
}

async function loadData() {
  ({families, styles, waiting, signs, sites, projects, version} = await callApi('/api/data'));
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
  else if (view === 'thu-vien') showLibrary();
  else if (view === 'cach-tinh') showMethod();
  else showTable();
  showTop(view, id);
}

function showTable() {
  const ready = projects.filter(project => project.state === 'ready');
  const pending = projects.filter(project => project.state !== 'ready');
  const shown = ready.filter(project => !onlyLevel || getLevel(project) === onlyLevel);
  if (sortBy) shown.sort((a, b) => getPercent(b, sortBy) - getPercent(a, sortBy));
  const tab = (level, text, count) => `<button data-level="${level || ''}" aria-pressed="${onlyLevel === level}">${level ? icon(level) : ''}${text} <i>${count}</i></button>`;
  main.innerHTML = `<h1>Store nào theo style nào.<span>${projects.length} store, so với ${styles.length} style.</span></h1>
<div class="window"><div class="toolbar"><div class="tabs">${tab(null, 'Tất cả', projects.length)}${Object.keys(LEVEL).map(level => tab(level, LEVEL[level], ready.filter(project => getLevel(project) === level).length)).join('')}</div><p class="legend">Số là % khớp. <b>89</b> là style được kết luận. Bấm một ô để xem lý do.</p></div>
<div class="scroll" tabindex="0" aria-label="Bảng khớp giữa store và style"><table class="matrix"><thead><tr class="families"><td></td>${families.map(({id, name}) => `<th scope="colgroup" colspan="${styles.filter(style => style.family === id).length}">${name}</th>`).join('')}</tr><tr><th>Store</th>${styles.map((style, index) => `<th class="${isFamilyStart(index) ? 'start' : ''}" aria-sort="${sortBy === style.id ? 'descending' : 'none'}"><button data-sort="${style.id}" title="Xếp store theo ${style.name}">${style.name}</button></th>`).join('')}</tr></thead>
<tbody>${onlyLevel ? '' : pending.map(renderPendingRow).join('')}${shown.map(renderRow).join('')}</tbody></table></div></div>${renderHighlights(ready)}`;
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
  const status = project.state === 'waiting' ? 'Đang chờ chụp trang' : `Đã chụp, đang đọc ảnh: xong ${project.readers}/2 người`;
  const shot = project.state === 'waiting' ? '<i class="noshot"></i>' : `<img src="${shotUrl(project.id)}" alt="">`;
  return `<tr><th scope="row"><div>${shot}<span>${escapeHtml(sites[project.id].name)}</span></div></th><td class="wait" colspan="${styles.length}"><span class="pulse"></span>${status}</td></tr>`;
}

function renderHighlights(ready) {
  if (!ready.length) return '';
  const best = [...ready].filter(project => project.verdict).sort((a, b) => b.verdict.percent - a.verdict.percent)[0];
  const unclear = ready.filter(project => !project.verdict);
  const counts = styles.map(style => [style, ready.filter(project => project.verdict?.style === style.id).length]).sort((a, b) => b[1] - a[1]);
  const card = (href, id, title, text) => `<a href="${href}"><img src="${shotUrl(id)}" alt=""><p><strong>${title}</strong> ${text}</p></a>`;
  return `<div class="cells three">${best ? card(`#/store/${best.id}`, best.id, `${escapeHtml(sites[best.id].name)} khớp nhất.`, `${best.verdict.percent}% ${styleById[best.verdict.style].name}.`) : ''}
${counts[0][1] ? card(`#/style/${counts[0][0].id}`, counts[0][0].pages[0], `${counts[0][0].name} gặp nhiều nhất.`, `${counts[0][1]} trên ${ready.length} store.`) : ''}
${unclear.length ? card(`#/store/${unclear[0].id}`, unclear[0].id, `${unclear.length} store không có style rõ.`, `${unclear.map(({id}) => escapeHtml(sites[id].name)).join(', ')}.`) : ''}</div>`;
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
  const best = project.verdict || project.results[0];
  const style = styleById[best.style];
  const opened = styleById[styleId] ? styleId : best.style;
  main.innerHTML = `<h1>${escapeHtml(site.name)} ${getVerdictTitle(project, style)}<span>Khớp ${best.percent}%${project.verdict ? '' : ', chưa đủ để kết luận'}.</span></h1>
<div class="window store"><div class="toolbar"><p class="crumb"><a href="#/">Bảng khớp</a><i>›</i>${escapeHtml(site.name)}</p><div class="tabs"><button aria-pressed="true" data-shot="desktop-full">Máy tính</button><button aria-pressed="false" data-shot="mobile-top">Điện thoại</button></div><output></output><a class="pill" href="${site.url}" target="_blank" rel="noopener noreferrer">Mở web thật</a></div>
<div class="panes"><div class="page" tabindex="0" aria-label="Ảnh chụp store"><div><img src="${shotUrl(project.id, 'desktop-full')}" alt="Trang chủ ${escapeHtml(site.name)}"></div></div>
<div class="results">${project.results.map(result => renderResult(project, result, result.style === opened)).join('')}</div></div></div>
<section class="split"><h2>Vì sao ra kết luận này.<span>Dựa trên ảnh trang chủ ngày ${site.day}.</span></h2><div>${getReasons(project, best, style)}${getHigherNote(project, best)}${style.knowledge?.stands === 'yes' ? '' : `<p><strong>Style ${style.name} còn ít web mẫu</strong>, nên kết luận này yếu hơn các style khác.</p>`}</div></section>
<section><h2>Đặt cạnh web mẫu.<span>Style ${style.name}.</span></h2><div class="cells four"><figure class="mine"><img src="${shotUrl(project.id)}" alt=""><figcaption><strong>${escapeHtml(site.name)}</strong></figcaption></figure>${style.pages.filter(id => id !== project.id).slice(0, 3).map(figure).join('')}</div></section>
<section><h2>Số đo trên trang.</h2>${renderFacts(project)}</section>${renderDisagreements(project)}`;
  setUpViewer(project);
}

function getVerdictTitle(project, style) {
  if (!project.verdict) return `không có style rõ, gần nhất là ${style.name}.`;
  return project.verdict.level === 'clear' ? `khớp rõ với ${style.name}.` : `nghiêng về ${style.name}.`;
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
  return `<section><h2>Chỗ hai người đọc ảnh nhìn khác nhau.<span>Điểm lấy trung bình hai người.</span></h2><table><thead><tr><th>Dấu hiệu</th><th>Người thứ nhất</th><th>Người thứ hai</th></tr></thead><tbody>${list.map(([sign, item]) => `<tr><td>${signName(sign)}</td>${item.answers.map(({answer, note}) => `<td><strong>${VALUE[answer]}</strong> <span class="soft">${escapeHtml(note || '')}</span></td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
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
    if (matchMedia('(max-width:1180px)').matches) page.scrollIntoView({block: 'center'});
  });
}

function showLibrary() {
  const card = style => `<a href="#/style/${style.id}"><img src="${shotUrl(style.pages[0])}" alt="Web mẫu ${sites[style.pages[0]].name}" loading="lazy"><p><strong>${style.name}.</strong> ${style.feel}${style.knowledge?.stands === 'yes' ? '' : ' <span class="tag">Còn ít mẫu</span>'}</p></a>`;
  main.innerHTML = `<h1>${styles.length} style, chia ${families.length} nhóm.<span>Mở một style để xem kiến thức và quy tắc thiết kế.</span></h1>
${families.map(family => `<section class="family"><h2>${family.name}.<span>${family.about}</span></h2><div class="cells four">${styles.filter(style => style.family === family.id).map(card).join('')}</div></section>`).join('')}
${waiting.length ? `<section class="split"><h2>Đã xét, chưa đưa vào.</h2><ul>${waiting.map(style => `<li><strong>${style.name}.</strong> ${style.why}</li>`).join('')}</ul></section>` : ''}`;
}

function showStyle(style) {
  const near = styleById[style.near];
  const {knowledge} = style;
  const matches = projects.filter(project => project.state === 'ready').sort((a, b) => getPercent(b, style.id) - getPercent(a, style.id)).slice(0, 5);
  main.innerHTML = `<h1>${style.name}.<span>${style.feel}</span></h1>
<div class="cells three">${style.pages.map(id => figure(id, style.partial?.includes(id))).join('')}</div>
${knowledge ? renderKnowledge(knowledge, style) : ''}
<section class="split"><h2>Dễ nhầm với <a href="#/style/${near.id}">${near.name}</a>.<span>${style.diff}</span></h2><div class="cells two">${[[style, style.pages[0]], [near, near.pages[0]]].map(([item, id]) => `<figure><img src="${shotUrl(id)}" alt=""><figcaption><strong>${item.name}</strong> <span class="soft">${sites[id].name}</span></figcaption></figure>`).join('')}</div></section>
<section class="split"><h2>Dấu hiệu dùng để tính %.</h2><div class="lists">${renderList('Phải có, 2 điểm', style.mandatory.map(signName))}${renderList('Hay gặp, 1 điểm', style.common.map(signName))}${renderList('Có thì không phải style này', style.blockers.map(signName))}</div></section>
<section class="split"><h2>Store khớp nhất.</h2><div class="window results">${matches.map(project => `<a class="row" href="#/store/${project.id}/${style.id}"><span>${escapeHtml(sites[project.id].name)}</span><span class="meter"><i style="width:${getPercent(project, style.id)}%"></i></span><span class="num">${getPercent(project, style.id)}%</span></a>`).join('')}</div></section>
${knowledge ? renderSources(knowledge) : ''}`;
}

function renderKnowledge(knowledge, {checkedOn}) {
  return `<section class="split"><h2>Style này là gì.<span>${escapeHtml(knowledge.intro)}</span></h2><div><h3>Từ đâu ra</h3><p>${linkCitations(knowledge.origin, knowledge)}</p>
<div class="lists two">${renderList('Hợp với', knowledge.fits)}${renderList('Không hợp với', knowledge.avoid)}</div>${knowledge.stands === 'yes' ? '' : `<h3>Chỗ còn yếu</h3><p>${escapeHtml(knowledge.standsWhy)}</p>`}</div></section>
<section><h2>Quy tắc thiết kế.<span>Mỗi quy tắc có ảnh từ web thật. Số kiểu 2/3 mẫu là đếm trên ${checkedOn.map(id => sites[id].name).join(', ')}.</span></h2><div class="cells two rules">${knowledge.rules.map(rule => renderRule(rule, knowledge)).join('')}</div></section>
<section class="split"><h2>Làm sai thường do.</h2>${renderList('', knowledge.mistakes)}</section>
<section class="split"><h2>Bản AI làm hời hợt.</h2><p>${escapeHtml(knowledge.slop)}</p></section>`;
}

function renderRule({part, rule, why, example, basis, sources}, knowledge) {
  const from = {source: 'Theo nguồn', samples: 'Thấy trên web mẫu', both: 'Theo nguồn và web mẫu'}[basis];
  const cites = (sources || []).map(n => `[${n}]`).join(' ');
  return `<article>${example ? renderCrop(example) : ''}<h3>${part}</h3><p><strong>${escapeHtml(rule)}</strong></p><p>${escapeHtml(why)}</p><p class="basis">${from} ${linkCitations(cites, knowledge)}</p></article>`;
}

// Shows the part of the page the rule talks about, centred in the picture.
function renderCrop({site, tile, at, note}) {
  const {shotHeight, name} = sites[site];
  const top = Number(tile) ? (tile - 1) * TILE_HEIGHT : 0;
  const spot = top + at * (Number(tile) ? Math.min(TILE_HEIGHT, shotHeight - top) : FIRST_SCREEN_HEIGHT);
  const hidden = shotHeight - CROP_HEIGHT;
  const position = hidden > 0 ? Math.min(1, Math.max(0, (spot - CROP_HEIGHT / 2) / hidden)) * 100 : 0;
  return `<figure><img src="${shotUrl(site, 'desktop-full')}" style="object-position:0 ${position.toFixed(2)}%" alt="${escapeHtml(note)}" loading="lazy"><figcaption>${name}: ${escapeHtml(note)}</figcaption></figure>`;
}

function renderSources({sources}) {
  return `<section class="split"><h2>Nguồn.<span>Bấm để tự kiểm.</span></h2><ol class="sources">${sources.map(({n, title, url, viewed, says}) => `<li id="nguon-${n}" value="${n}"><a href="${safeUrl(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(title)}</a> <span class="soft">xem ${viewed.split('-').reverse().join('/')}</span><br>${escapeHtml(says)}</li>`).join('')}</ol></section>`;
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
  main.innerHTML = `<h1>Cách tính % khớp.<span>Nhìn từng dấu hiệu trước, cộng điểm sau.</span></h1>
<section class="split"><h2>Từ ảnh ra điểm</h2><div><ol><li>Hai người chấm độc lập xem ảnh và trả lời ${Object.keys(signs.eye).length} câu hỏi giống nhau, ví dụ “có dãy biểu tượng lợi ích không”. Họ không được biết em đoán web đó thuộc style nào.</li><li>Có được đủ điểm, một phần được nửa điểm, không thì 0. Hai người khác nhau thì lấy trung bình. Trong ${total} câu, họ trả lời giống nhau ${same} câu. Cả hai đều là AI cùng loại, nên giống nhau chưa chắc là đúng.</li><li>${Object.keys(signs.measured).length} dấu hiệu nữa do máy đo.</li><li>% khớp = điểm đạt được chia tổng điểm của những dấu hiệu kiểm được. Dấu hiệu không kiểm được thì bỏ ra ngoài, không tính là sai.</li></ol>
<p>Dấu hiệu bắt buộc tính 2 điểm, hay gặp tính 1 điểm. Lý do: thiếu dấu hiệu bắt buộc thì không còn ra style đó, nên phải kéo điểm xuống mạnh hơn. Con số 2 là lựa chọn của em, chưa có nghiên cứu nào đứng sau.</p></div></section>
<section class="split"><h2>Từ điểm ra kết luận</h2><div><ul><li><strong>Khớp rõ:</strong> có đủ dấu hiệu bắt buộc, ít nhất nửa số điểm hay gặp, không có dấu hiệu trái, và không style nào khác cao điểm hơn (trừ style có dấu hiệu trái).</li><li><strong>Nghiêng về:</strong> dấu hiệu bắt buộc nào cũng có, dù chỉ một phần, đạt từ 50%, không có dấu hiệu trái, và là style điểm cao nhất của store đó. Hoặc đủ mức khớp rõ nhưng còn một style khác cao điểm hơn.</li><li><strong>Không có style rõ:</strong> không style nào đạt hai mức trên.</li></ul></div></section>
<section class="split"><h2>Mốc máy đo</h2><div><table><thead><tr><th>Dấu hiệu</th><th>Vì sao chọn mốc này</th></tr></thead><tbody>${Object.values(signs.measured).map(({vi, why}) => `<tr><td>${vi}</td><td>${why}</td></tr>`).join('')}</tbody></table></div></section>
<section class="split"><h2>Thử trên web đã biết style: đúng ${right.length}/${known.length}</h2><div><p class="soft">Bài thử này dễ hơn thực tế, vì các web này cũng là mẫu dùng để viết dấu hiệu. Sau lần chấm đầu, em còn sửa quy tắc của ba style: Gọn sạch, Phá cách và Tạp chí. Khi tăng từ 14 lên 21 style, hai người chấm trả lời thêm 12 câu hỏi mới.</p><table><thead><tr><th>Web</th><th>Em đã xếp</th><th>Máy kết luận</th><th>Khớp</th></tr></thead><tbody>${known.map(project => `<tr><td><a href="#/store/${project.id}">${sites[project.id].name}</a></td><td>${styleById[project.expected].name}</td><td>${project.verdict ? styleById[project.verdict.style].name : 'Không có style rõ'}</td><td class="num">${(project.verdict || project.results[0]).percent}%</td></tr>`).join('')}</tbody></table></div></section>
<section class="split"><h2>Chưa làm được</h2><div><ul><li>Mới tính trên trang chủ bản máy tính. Bản điện thoại có ảnh nhưng chưa tính, trang sản phẩm chưa chụp.</li><li>Ảnh chụp ngày 24/12, nhiều store đang chạy sale lễ nên màu đầu trang có thể khác ngày thường.</li><li>Điểm cao nghĩa là giống style, không có nghĩa là đẹp.</li></ul></div></section>
<section class="split"><h2>Thêm một store</h2><div><p>Anh gửi link cho em trong Claude Code. Em chụp và đọc ảnh, bảng tự hiện từng bước rồi ra số.</p></div></section>`;
}

function showTop(view, id) {
  const isLibrary = ['thu-vien', 'style'].includes(view);
  const link = (href, text, isOn) => `<a href="${href}" ${isOn ? 'aria-current="page"' : ''}>${text}</a>`;
  document.getElementById('top').innerHTML = `<a class="brand" href="#/"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1 1h8v8H1zM11 11h8v8h-8z"/><path d="M11 1h8v8h-8zM1 11h8v8H1z" opacity=".35"/></svg>Style Map</a>
<nav aria-label="Trang">${link('#/', 'Bảng khớp', !isLibrary && !['store', 'cach-tinh'].includes(view))}${link('#/thu-vien', 'Thư viện style', view === 'thu-vien')}${link('#/cach-tinh', 'Cách tính', view === 'cach-tinh')}</nav>
<nav class="list" aria-label="${isLibrary ? 'Style' : 'Store'}">${isLibrary ? renderStyleLinks(id, link) : renderStoreLinks(id, link)}</nav><p class="live"><i></i><span id="clock"></span></p>`;
  showOpenedLink();
  showClock();
}

// The style list is longer than the screen, so bring the opened one into view.
function showOpenedLink() {
  const menu = document.getElementById('top');
  const opened = menu.querySelector('.list [aria-current]');
  if (!opened?.offsetParent) return;
  const box = opened.getBoundingClientRect();
  if (box.top < 0 || box.bottom > menu.clientHeight - 60) menu.scrollTop += box.top - menu.clientHeight / 2;
}

function renderStoreLinks(openedId, link) {
  const ready = projects.filter(({state}) => state === 'ready');
  return `<h2>Store</h2>${ready.map(project => link(`#/store/${project.id}`, `${icon(getLevel(project))}<span>${escapeHtml(sites[project.id].name)}</span>`, project.id === openedId)).join('')}`;
}

function renderStyleLinks(openedId, link) {
  return families.map(family => `<h2>${family.name}</h2>${styles.filter(style => style.family === family.id).map(style => link(`#/style/${style.id}`, `<span>${style.name}</span>`, style.id === openedId)).join('')}`).join('');
}

function showClock() {
  document.getElementById('clock').textContent = document.body.classList.contains('offline')
    ? 'Mất kết nối, số có thể đã cũ'
    : `Cập nhật ${new Date().toLocaleTimeString('vi-VN')}`;
}

function getAllPercents() {
  return new Map(projects.filter(project => project.state === 'ready').flatMap(project => project.results.map(({style, percent}) => [`${project.id}/${style}`, percent])));
}

function isFamilyStart(index) {
  return styles[index].family !== styles[index - 1]?.family;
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

function figure(id, isPartial) {
  return `<figure><img src="${shotUrl(id)}" alt="Trang chủ ${sites[id].name}"><figcaption><a href="${sites[id].url}" target="_blank" rel="noopener noreferrer">${sites[id].name}</a> <span class="soft">${isPartial === true ? 'khớp một phần, ' : ''}xem ${sites[id].day}</span></figcaption></figure>`;
}

function signName(sign) {
  return (signs.eye[sign] || signs.measured[sign]).vi;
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

function shotUrl(id, kind = 'desktop-top') {
  return `/img/${id}/${kind}.jpg`;
}

function getPercent(project, styleId) {
  return project.results.find(result => result.style === styleId).percent;
}

start();
