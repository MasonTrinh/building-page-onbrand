const LEVEL = {clear: 'Khớp rõ', leaning: 'Nghiêng về', none: 'Không rõ'};
const REFRESH_MS = 3000;
const main = document.getElementById('main');
let styles, waiting, signs, sites, projects, styleById, projectById, version;
let sortBy = null;

async function start() {
  await loadData();
  addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
  setInterval(refresh, REFRESH_MS);
  route();
}

async function loadData() {
  ({styles, waiting, signs, sites, projects, version} = await callApi('/api/data'));
  styleById = Object.fromEntries(styles.map(style => [style.id, style]));
  projectById = Object.fromEntries(projects.map(project => [project.id, project]));
}

// Keeps the one open tab current, so a report never needs a new tab.
async function refresh() {
  if (document.hidden) return;
  const latest = await callApi('/api/version').catch(() => null);
  document.body.classList.toggle('offline', !latest);
  if (!latest) return;
  if (latest.version !== version) {
    const isLoaded = await loadData().then(() => true, () => false);
    if (!isLoaded) return; // a file was being written; the next round tries again
    route();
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
  showTop(view);
}

function showTable() {
  const ready = projects.filter(project => project.state === 'ready');
  const sorted = sortBy ? [...ready].sort((a, b) => getPercent(b, sortBy) - getPercent(a, sortBy)) : ready;
  const pending = projects.filter(project => project.state !== 'ready');
  main.innerHTML = `<div class="head"><div><h1>Store khớp style nào, bao nhiêu %</h1><p class="soft">Ô càng đậm càng khớp. Ô có viền là style được kết luận cho store đó. Bấm một ô để xem lý do, bấm tên style để xếp store theo style đó.</p></div></div>
<div class="scroll" tabindex="0" aria-label="Bảng khớp giữa store và style"><table class="matrix"><thead><tr><th>Store</th>${styles.map(({id, name}) => `<th aria-sort="${sortBy === id ? 'descending' : 'none'}"><button data-sort="${id}">${name}</button></th>`).join('')}</tr></thead>
<tbody>${pending.map(renderPendingRow).join('')}${sorted.map(renderRow).join('')}</tbody></table></div>`;
  setUpTable();
}

function renderRow(project) {
  const cells = styles.map(({id, name}) => {
    const {percent} = project.results.find(result => result.style === id);
    const isVerdict = project.verdict?.style === id;
    return `<td class="cell ${isVerdict ? 'on' : ''}"><a href="#/store/${project.id}/${id}" style="--p:${percent}" aria-label="${escapeHtml(sites[project.id].name)}, ${name}: ${percent}%${isVerdict ? `, ${LEVEL[project.verdict.level]}` : ''}">${percent}%</a></td>`;
  }).join('');
  const verdict = project.verdict ? LEVEL[project.verdict.level] : 'Không có style rõ';
  return `<tr>${renderStoreCell(project, `<a href="#/store/${project.id}">${escapeHtml(sites[project.id].name)}</a>`, verdict)}${cells}</tr>`;
}

function renderPendingRow(project) {
  const status = project.state === 'waiting' ? 'Đang chờ chụp trang' : `Đã chụp, đang đọc ảnh: xong ${project.readers}/2 người`;
  return `<tr>${renderStoreCell(project, `<strong>${escapeHtml(sites[project.id].name)}</strong>`, '')}<td class="wait" colspan="${styles.length}">${status}</td></tr>`;
}

function renderStoreCell({id, state}, title, note) {
  const hasShot = state !== 'waiting';
  return `<th scope="row"><div>${hasShot ? `<img src="${shotUrl(id)}" alt="">` : '<i></i>'}<span>${title}${note ? `<small>${note}</small>` : ''}</span></div></th>`;
}

function setUpTable() {
  main.querySelectorAll('[data-sort]').forEach(button => button.onclick = () => {
    sortBy = sortBy === button.dataset.sort ? null : button.dataset.sort;
    const left = main.querySelector('.scroll').scrollLeft;
    showTable();
    main.querySelector('.scroll').scrollLeft = left;
  });
}

async function callApi(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} ${response.status}`);
  return response.json();
}

function showClock() {
  document.getElementById('clock').textContent = `Cập nhật lúc ${new Date().toLocaleTimeString('vi-VN')}`;
}

function showProject(project, styleId) {
  const site = sites[project.id];
  const best = project.verdict || project.results[0];
  const style = styleById[best.style];
  main.innerHTML = `<div class="head"><div><h1>${escapeHtml(site.name)}</h1><p class="soft">Trang chủ, chụp ngày ${site.day}</p></div><div><a class="btn" href="#/">Về bảng</a> <a class="btn" href="${site.url}" target="_blank" rel="noopener noreferrer">Mở web thật</a></div></div>
<div class="verdict"><div class="big ${best.level === 'clear' ? '' : 'weak'}">${best.percent}%</div><div><h2>${getVerdictTitle(project, style)}</h2>${getReasons(project, best, style)}${getHigherNote(project, best)}</div></div>
<div class="work"><div class="viewer"><div class="bar"><button aria-pressed="true" data-shot="desktop-full">Máy tính</button><button aria-pressed="false" data-shot="mobile-top">Điện thoại</button><output></output></div><div class="page" tabindex="0" aria-label="Ảnh chụp store"><div><img src="${shotUrl(project.id, 'desktop-full')}" alt="Trang chủ ${escapeHtml(site.name)}"></div></div></div>
<div><h2>Khớp với từng style</h2><p class="soft">Mỗi style tính riêng, nên cộng lại không ra 100%. Bấm một dấu hiệu để xem chỗ đó trên ảnh.</p>
<div class="rank">${project.results.map(result => renderResult(project, result, result.style === (styleById[styleId] ? styleId : best.style))).join('')}</div></div></div>
<section><h2>Đặt cạnh web mẫu của style ${style.name}</h2><div class="shots"><figure class="mine"><img src="${shotUrl(project.id)}" alt=""><figcaption><strong>${escapeHtml(site.name)}</strong></figcaption></figure>${style.pages.filter(id => id !== project.id).slice(0, 3).map(figure).join('')}</div></section>
<section><h2>Số đo được trên trang</h2>${renderFacts(project)}</section>${renderDisagreements(project)}`;
  setUpViewer(project);
}

function getVerdictTitle(project, style) {
  if (!project.verdict) return `Không có style rõ. Gần nhất là ${style.name}`;
  return project.verdict.level === 'clear' ? `Khớp rõ với ${style.name}` : `Nghiêng về ${style.name}, chưa hẳn`;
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

function renderResult(project, result, isOpen) {
  const style = styleById[result.style];
  const group = (title, list) => (list.length ? `<h3>${title}</h3>${list.map(sign => renderSign(project, sign)).join('')}` : '');
  return `<details ${isOpen ? 'open' : ''}><summary><span>${style.name}</span><span class="meter"><i style="width:${result.percent}%"></i></span><span class="num">${result.percent}%</span>${result.level === 'none' ? '' : tag(result.level)}</summary>
<div class="signs"><p class="soft">Được ${format(result.earned)}/${result.total} điểm${result.unchecked ? `, ${result.unchecked} dấu hiệu không kiểm được` : ''}. <a href="#/style/${style.id}">Xem style này</a></p>
${group('Dấu hiệu bắt buộc, 2 điểm', style.mandatory)}${group('Dấu hiệu hay gặp, 1 điểm', style.common)}${group('Trái với style này', result.blockedBy)}</div></details>`;
}

function renderSign(project, sign) {
  const {value, note, number, y} = project.seen[sign];
  const state = getState(value);
  const label = {yes: 'Có', partial: 'Một phần', no: 'Không', unknown: 'Chưa rõ'}[state];
  const detail = signs.measured[sign] ? getMeasuredNote(sign, number) : note;
  const body = `<span class="state ${state}">${label}</span><span>${signName(sign)}<small>${escapeHtml(detail || '')}</small></span>`;
  return y === null || state === 'no' ? `<div class="sign">${body}</div>` : `<button class="sign" data-sign="${sign}">${body}<span class="see">Xem chỗ này</span></button>`;
}

function getMeasuredNote(sign, number) {
  if (number === null) return 'Không đo được trên trang này.';
  const {format: unit, min} = signs.measured[sign];
  const show = value => (unit === 'percent' ? `${Math.round(value * 100)}%` : `${Math.round(value)} ${unit}`);
  return `Đo được ${show(number)}, mốc cần đạt ${show(min)}.`;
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
  return `<section><h2>Chỗ hai người chấm nhìn khác nhau</h2><p class="soft">Điểm lấy trung bình hai người.</p><table><thead><tr><th>Dấu hiệu</th><th>Người thứ nhất</th><th>Người thứ hai</th></tr></thead><tbody>${list.map(([sign, item]) => `<tr><td>${signName(sign)}</td>${item.answers.map(({answer, note}) => `<td><strong>${VALUE[answer]}</strong> <span class="soft">${escapeHtml(note || '')}</span></td>`).join('')}</tr>`).join('')}</tbody></table></section>`;
}

function setUpViewer(project) {
  const page = main.querySelector('.page');
  const output = main.querySelector('output');
  const showShot = kind => {
    page.classList.toggle('phone', kind === 'mobile-top');
    page.innerHTML = `<div><img src="${shotUrl(project.id, kind)}" alt="Ảnh chụp ${sites[project.id].name}"></div>`;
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
    if (matchMedia('(max-width:1080px)').matches) main.querySelector('.viewer').scrollIntoView();
  });
}

function showLibrary() {
  main.innerHTML = `<div class="head"><div><h1>Thư viện style</h1><p class="soft">${styles.length} style đang dùng trong bảng. Mở một style để xem dấu hiệu, web mẫu và style dễ nhầm. Muốn bỏ hay thêm style nào, anh nhắn em.</p></div></div>
<div class="lib">${styles.map(style => `<a href="#/style/${style.id}"><img src="${shotUrl(style.pages[0])}" alt="Web mẫu ${sites[style.pages[0]].name}"><h2>${style.name}</h2><p>${style.feel}</p></a>`).join('')}</div>
<section><h2>Chờ thêm web mẫu</h2><p class="soft">Chưa có trong bảng.</p><table><tbody>${waiting.map(style => `<tr><td class="shot"><img src="${shotUrl(style.pages[0])}" alt=""></td><td><strong>${style.name}</strong><br><span class="soft">${style.why}</span></td></tr>`).join('')}</tbody></table></section>`;
}

function showStyle(style) {
  const near = styleById[style.near];
  const list = names => `<ul>${names.map(sign => `<li>${signName(sign)}</li>`).join('')}</ul>`;
  const matches = projects.filter(project => project.state === 'ready').sort((a, b) => getPercent(b, style.id) - getPercent(a, style.id)).slice(0, 5);
  main.innerHTML = `<div class="head"><div><h1>${style.name}</h1><p class="soft">${style.en}. ${style.feel}</p></div><a class="btn" href="#/thu-vien">Về thư viện</a></div>
<div class="shots">${style.pages.map(id => figure(id, style.partial?.includes(id))).join('')}</div>
<section class="cols"><div><h2>Phải có, 2 điểm mỗi dấu hiệu</h2>${list(style.mandatory)}<h2 style="margin-top:24px">Hay gặp, 1 điểm mỗi dấu hiệu</h2>${list(style.common)}${style.blockers.length ? `<h2 style="margin-top:24px">Nếu có thì không phải style này</h2>${list(style.blockers)}` : ''}</div>
<div><h2>Dễ nhầm với <a href="#/style/${near.id}">${near.name}</a></h2><p>${style.diff}</p><div class="shots" style="grid-template-columns:1fr 1fr">${[[style, style.pages[0]], [near, near.pages[0]]].map(([item, id]) => `<figure><img src="${shotUrl(id)}" alt=""><figcaption>${item.name}: ${sites[id].name}</figcaption></figure>`).join('')}</div>${style.doubt ? `<h2 style="margin-top:24px">Chỗ còn yếu</h2><p>${style.doubt}</p>` : ''}</div></section>
${matches.length ? `<section><h2>Năm store khớp nhất với style này</h2><p>${matches.map(project => `<a href="#/store/${project.id}/${style.id}">${escapeHtml(sites[project.id].name)}</a> ${getPercent(project, style.id)}%`).join(', ')}</p></section>` : ''}`;
}

function showMethod() {
  const known = projects.filter(project => project.expected && project.state === 'ready');
  const right = known.filter(project => project.verdict?.style === project.expected);
  const answers = projects.filter(project => project.state === 'ready').flatMap(project => Object.values(project.seen).filter(item => item.answers).map(item => item.answers));
  const total = answers.length;
  const same = answers.filter(([first, second]) => first.answer === second.answer).length;
  main.innerHTML = `<div class="head"><h1>Cách tính % khớp</h1></div>
<p>Giống chấm bài theo đáp án: nhìn từng dấu hiệu trên ảnh trước, rồi mới cộng điểm cho từng style.</p>
<section><h2>Từ ảnh ra điểm</h2><ol><li>Hai người chấm độc lập xem ảnh và trả lời ${Object.keys(signs.eye).length} câu hỏi giống nhau, ví dụ “có dãy biểu tượng lợi ích không”. Họ không được biết em đoán web đó thuộc style nào.</li><li>Có được đủ điểm, một phần được nửa điểm, không thì 0. Hai người khác nhau thì lấy trung bình. Trong ${total} câu, họ trả lời giống nhau ${same} câu. Cả hai đều là AI cùng loại, nên giống nhau chưa chắc là đúng.</li><li>${Object.keys(signs.measured).length} dấu hiệu nữa do máy đo.</li><li>% khớp = điểm đạt được chia tổng điểm của những dấu hiệu kiểm được. Dấu hiệu không kiểm được thì bỏ ra ngoài, không tính là sai.</li></ol>
<p>Dấu hiệu bắt buộc tính 2 điểm, hay gặp tính 1 điểm. Lý do: thiếu dấu hiệu bắt buộc thì không còn ra style đó, nên phải kéo điểm xuống mạnh hơn. Con số 2 là lựa chọn của em, chưa có nghiên cứu nào đứng sau.</p></section>
<section><h2>Từ điểm ra kết luận</h2><ul><li><strong>Khớp rõ:</strong> có đủ dấu hiệu bắt buộc, ít nhất nửa số điểm hay gặp, và không có dấu hiệu trái.</li><li><strong>Nghiêng về:</strong> dấu hiệu bắt buộc nào cũng có, dù chỉ một phần, đạt từ 50%, không có dấu hiệu trái, và là style điểm cao nhất của store đó.</li><li><strong>Không có style rõ:</strong> không style nào đạt hai mức trên.</li></ul></section>
<section><h2>Mốc máy đo</h2><table><thead><tr><th>Dấu hiệu</th><th>Vì sao chọn mốc này</th></tr></thead><tbody>${Object.values(signs.measured).map(({vi, why}) => `<tr><td>${vi}</td><td>${why}</td></tr>`).join('')}</tbody></table></section>
<section><h2>Thử trên web đã biết style: đúng ${right.length}/${known.length}</h2><p class="soft">Bài thử này dễ hơn thực tế, vì các web này cũng là mẫu dùng để viết dấu hiệu. Sau lần chấm đầu, em còn sửa quy tắc của ba style: Gọn sạch, Phá cách và Tạp chí.</p><table><thead><tr><th>Web</th><th>Em đã xếp</th><th>Máy kết luận</th><th>Khớp</th></tr></thead><tbody>${known.map(project => `<tr><td><a href="#/store/${project.id}">${sites[project.id].name}</a></td><td>${styleById[project.expected].name}</td><td>${project.verdict ? styleById[project.verdict.style].name : 'Không có style rõ'}</td><td class="num">${(project.verdict || project.results[0]).percent}%</td></tr>`).join('')}</tbody></table></section>
<section><h2>Chưa làm được</h2><ul><li>Mới tính trên trang chủ bản máy tính. Bản điện thoại có ảnh nhưng chưa tính, trang sản phẩm chưa chụp.</li><li>Ảnh chụp ngày 24/12, nhiều store đang chạy sale lễ nên màu đầu trang có thể khác ngày thường.</li><li>Điểm cao nghĩa là giống style, không có nghĩa là đẹp.</li></ul></section>
<section><h2>Thêm một store</h2><p>Anh gửi link cho em trong Claude Code. Em chụp và đọc ảnh, bảng tự hiện từng bước rồi ra số.</p></section>`;
}

function showTop(view) {
  const link = (href, text, isOn) => `<a href="${href}" ${isOn ? 'aria-current="page"' : ''}>${text}</a>`;
  document.getElementById('top').innerHTML = `<nav>${link('#/', 'Bảng khớp', !['thu-vien', 'style', 'cach-tinh'].includes(view))}${link('#/thu-vien', 'Thư viện style', ['thu-vien', 'style'].includes(view))}${link('#/cach-tinh', 'Cách tính', view === 'cach-tinh')}</nav><span class="live" id="clock"></span><span class="down">Mất kết nối, số có thể đã cũ</span>`;
  showClock();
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

function tag(level) {
  return `<span class="tag ${level}">${LEVEL[level]}</span>`;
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
