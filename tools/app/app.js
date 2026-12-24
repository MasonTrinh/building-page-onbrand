const {styles, waiting, signs, sites, projects} = DATA;
const styleById = Object.fromEntries(styles.map(style => [style.id, style]));
const projectById = Object.fromEntries(projects.map(project => [project.id, project]));
const LEVEL = {clear: 'Khớp rõ', leaning: 'Nghiêng về', none: 'Không rõ'};
const main = document.getElementById('main');
const store = {read: () => JSON.parse(localStorage.getItem('style-choices') || '{}'), write: value => localStorage.setItem('style-choices', JSON.stringify(value))};

function route() {
  const [view, id] = location.hash.slice(2).split('/');
  if (view === 'du-an' && projectById[id]) showProject(projectById[id]);
  else if (view === 'style' && styleById[id]) showStyle(styleById[id]);
  else if (view === 'thu-vien') showLibrary();
  else if (view === 'cach-cham') showMethod();
  else showProjects();
  showSide(view || 'du-an', id);
  scrollTo(0, 0);
}

function showProjects() {
  const rows = list => list.map(project => `<tr><td class="shot"><a href="#/du-an/${project.id}"><img src="img/${project.id}.jpg" alt=""></a></td>
<td><a href="#/du-an/${project.id}">${sites[project.id].name}</a></td><td>${project.verdict ? styleById[project.verdict.style].name : `Không có style rõ <span class="soft">(gần nhất: ${styleById[project.results[0].style].name})</span>`}</td>
<td class="num">${(project.verdict || project.results[0]).percent}%</td><td class="wide">${tag(project.verdict?.level || 'none')}</td></tr>`).join('');
  const table = list => `<table><thead><tr><th>Ảnh</th><th>Store</th><th>Style</th><th>Khớp</th><th class="wide">Kết luận</th></tr></thead><tbody>${rows(list)}</tbody></table>`;
  main.innerHTML = `<div class="head"><div><h1>Dự án</h1><p class="soft">Mỗi store được chấm riêng với từng style trong ${styles.length} style. Mở một store để xem ảnh và lý do.</p></div></div>
<h2>Store chấm mới</h2>${table(projects.filter(project => project.kind === 'new'))}
<section><h2>Store mẫu, dùng để thử cách chấm</h2><p class="soft">Em đã xếp style cho các web này từ trước. Nếu máy ra kết quả khác thì cách chấm có vấn đề.</p>${table(projects.filter(project => project.kind === 'known'))}</section>`;
}

function showProject(project) {
  const site = sites[project.id];
  const best = project.verdict || project.results[0];
  const style = styleById[best.style];
  main.innerHTML = `<div class="head"><div><h1>${site.name}</h1><p class="soft">Trang chủ, chụp ngày ${site.day}</p></div><a class="btn" href="${site.url}" target="_blank" rel="noopener noreferrer">Mở web thật</a></div>
<div class="verdict"><div class="big ${best.level === 'clear' ? '' : 'weak'}">${best.percent}%</div><div><h2>${getVerdictTitle(project, style)}</h2>${getReasons(project, best, style)}${getHigherNote(project, best)}</div></div>
<div class="work"><div class="viewer"><div class="bar"><button aria-pressed="true" data-shot="full">Máy tính</button><button aria-pressed="false" data-shot="mobile">Điện thoại</button><output></output></div><div class="page" tabindex="0" aria-label="Ảnh chụp store"><div><img src="img/${project.id}-full.jpg" alt="Trang chủ ${site.name}"></div></div></div>
<div><h2>Khớp với từng style</h2><p class="soft">Mỗi style chấm riêng, nên cộng lại không ra 100%. Bấm một dấu hiệu để xem chỗ đó trên ảnh.</p>
<div class="rank">${project.results.map(result => renderResult(project, result, result.style === best.style)).join('')}</div></div></div>
<section><h2>Đặt cạnh web mẫu của style ${style.name}</h2><div class="shots"><figure class="mine"><img src="img/${project.id}.jpg" alt=""><figcaption><strong>${site.name}</strong></figcaption></figure>${style.pages.filter(id => id !== project.id).slice(0, 3).map(figure).join('')}</div></section>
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
    page.classList.toggle('phone', kind === 'mobile');
    page.innerHTML = `<div><img src="img/${project.id}-${kind}.jpg" alt="Ảnh chụp ${sites[project.id].name}"></div>`;
    output.textContent = kind === 'mobile' ? 'Bản điện thoại chưa được chấm' : '';
    main.querySelectorAll('[data-shot]').forEach(button => button.setAttribute('aria-pressed', button.dataset.shot === kind));
  };
  main.querySelectorAll('[data-shot]').forEach(button => button.onclick = () => showShot(button.dataset.shot));
  main.querySelectorAll('[data-sign]').forEach(button => button.onclick = async () => {
    showShot('full');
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
  main.innerHTML = `<div class="head"><div><h1>Thư viện style</h1><p class="soft">${styles.length} style đang dùng để chấm. Mở một style để xem dấu hiệu, web mẫu và chọn giữ hay bỏ.</p></div><button class="btn" id="copy">Sao chép lựa chọn của tôi</button></div>
<div class="lib">${styles.map(style => `<a href="#/style/${style.id}"><img src="img/${style.pages[0]}.jpg" alt="Web mẫu ${sites[style.pages[0]].name}"><h2>${style.name}</h2><p>${style.feel}</p></a>`).join('')}</div>
<section><h2>Chờ thêm web mẫu</h2><p class="soft">Chưa dùng để chấm.</p><table><tbody>${waiting.map(style => `<tr><td class="shot"><img src="img/${style.pages[0]}.jpg" alt=""></td><td><strong>${style.name}</strong><br><span class="soft">${style.why}</span></td></tr>`).join('')}</tbody></table></section>`;
  document.getElementById('copy').onclick = async event => {
    const choices = store.read();
    await navigator.clipboard.writeText(styles.map(({id, name}) => `- ${name}: ${choices[id]?.choice || 'chưa chọn'}${choices[id]?.why ? ` (${choices[id].why})` : ''}`).join('\n'));
    event.target.textContent = 'Đã sao chép';
  };
}

function showStyle(style) {
  const near = styleById[style.near];
  const list = names => `<ul>${names.map(sign => `<li>${signName(sign)}</li>`).join('')}</ul>`;
  const matches = projects.filter(project => project.verdict?.style === style.id);
  main.innerHTML = `<div class="head"><div><h1>${style.name}</h1><p class="soft">${style.en}. ${style.feel}</p></div><a class="btn" href="#/thu-vien">Về thư viện</a></div>
<div class="shots">${style.pages.map(id => figure(id, style.partial?.includes(id))).join('')}</div>
<section class="cols"><div><h2>Phải có, 2 điểm mỗi dấu hiệu</h2>${list(style.mandatory)}<h2 style="margin-top:24px">Hay gặp, 1 điểm mỗi dấu hiệu</h2>${list(style.common)}${style.blockers.length ? `<h2 style="margin-top:24px">Nếu có thì không phải style này</h2>${list(style.blockers)}` : ''}</div>
<div><h2>Dễ nhầm với <a href="#/style/${near.id}">${near.name}</a></h2><p>${style.diff}</p><div class="shots" style="grid-template-columns:1fr 1fr">${[[style, style.pages[0]], [near, near.pages[0]]].map(([item, id]) => `<figure><img src="img/${id}.jpg" alt=""><figcaption>${item.name}: ${sites[id].name}</figcaption></figure>`).join('')}</div>${style.doubt ? `<h2 style="margin-top:24px">Chỗ còn yếu</h2><p>${style.doubt}</p>` : ''}</div></section>
${matches.length ? `<section><h2>Store được chấm vào style này</h2><p>${matches.map(project => `<a href="#/du-an/${project.id}">${sites[project.id].name}</a> ${project.verdict.percent}%`).join(', ')}</p></section>` : ''}
<div class="pick"><strong>Anh chọn</strong>${['Giữ', 'Bỏ', 'Chưa chắc'].map(choice => `<label><input type="radio" name="choice" value="${choice}"><span>${choice}</span></label>`).join('')}<input type="text" placeholder="Lý do, nếu có" aria-label="Lý do"></div>`;
  const saved = store.read()[style.id] || {};
  const why = main.querySelector('.pick input[type=text]');
  why.value = saved.why || '';
  main.querySelectorAll('.pick input[type=radio]').forEach(input => input.checked = input.value === saved.choice);
  main.querySelector('.pick').oninput = () => store.write({...store.read(), [style.id]: {choice: main.querySelector('.pick input:checked')?.value || '', why: why.value.trim()}});
}

function showMethod() {
  const known = projects.filter(project => project.expected);
  const right = known.filter(project => project.verdict?.style === project.expected);
  const answers = projects.flatMap(project => Object.values(project.seen).filter(item => item.answers).map(item => item.answers));
  const total = answers.length;
  const same = answers.filter(([first, second]) => first.answer === second.answer).length;
  main.innerHTML = `<div class="head"><h1>Cách chấm</h1></div>
<p>Giống chấm bài theo đáp án: nhìn từng dấu hiệu trên ảnh trước, rồi mới cộng điểm cho từng style.</p>
<section><h2>Từ ảnh ra điểm</h2><ol><li>Hai người chấm độc lập xem ảnh và trả lời ${Object.keys(signs.eye).length} câu hỏi giống nhau, ví dụ “có dãy biểu tượng lợi ích không”. Họ không được biết em đoán web đó thuộc style nào.</li><li>Có được đủ điểm, một phần được nửa điểm, không thì 0. Hai người khác nhau thì lấy trung bình. Trong ${total} câu, họ trả lời giống nhau ${same} câu. Cả hai đều là AI cùng loại, nên giống nhau chưa chắc là đúng.</li><li>${Object.keys(signs.measured).length} dấu hiệu nữa do máy đo.</li><li>% khớp = điểm đạt được chia tổng điểm của những dấu hiệu kiểm được. Dấu hiệu không kiểm được thì bỏ ra ngoài, không tính là sai.</li></ol>
<p>Dấu hiệu bắt buộc tính 2 điểm, hay gặp tính 1 điểm. Lý do: thiếu dấu hiệu bắt buộc thì không còn ra style đó, nên phải kéo điểm xuống mạnh hơn. Con số 2 là lựa chọn của em, chưa có nghiên cứu nào đứng sau.</p></section>
<section><h2>Từ điểm ra kết luận</h2><ul><li><strong>Khớp rõ:</strong> có đủ dấu hiệu bắt buộc, ít nhất nửa số điểm hay gặp, và không có dấu hiệu trái.</li><li><strong>Nghiêng về:</strong> dấu hiệu bắt buộc nào cũng có, dù chỉ một phần, đạt từ 50%, không có dấu hiệu trái, và là style điểm cao nhất của store đó.</li><li><strong>Không có style rõ:</strong> không style nào đạt hai mức trên.</li></ul></section>
<section><h2>Mốc máy đo</h2><table><thead><tr><th>Dấu hiệu</th><th>Vì sao chọn mốc này</th></tr></thead><tbody>${Object.values(signs.measured).map(({vi, why}) => `<tr><td>${vi}</td><td>${why}</td></tr>`).join('')}</tbody></table></section>
<section><h2>Thử trên web đã biết style: đúng ${right.length}/${known.length}</h2><p class="soft">Bài thử này dễ hơn thực tế, vì các web này cũng là mẫu dùng để viết dấu hiệu. Sau lần chấm đầu, em còn sửa quy tắc của ba style: Gọn sạch, Phá cách và Tạp chí.</p><table><thead><tr><th>Web</th><th>Em đã xếp</th><th>Máy kết luận</th><th>Khớp</th></tr></thead><tbody>${known.map(project => `<tr><td><a href="#/du-an/${project.id}">${sites[project.id].name}</a></td><td>${styleById[project.expected].name}</td><td>${project.verdict ? styleById[project.verdict.style].name : 'Không có style rõ'}</td><td class="num">${(project.verdict || project.results[0]).percent}%</td></tr>`).join('')}</tbody></table></section>
<section><h2>Chưa làm được</h2><ul><li>Mới chấm trang chủ trên máy tính. Bản điện thoại có ảnh nhưng chưa chấm, trang sản phẩm chưa chụp.</li><li>Ảnh chụp ngày 24/12, nhiều store đang chạy sale lễ nên màu đầu trang có thể khác ngày thường.</li><li>Điểm cao nghĩa là giống style, không có nghĩa là đẹp.</li></ul></section>
<section><h2>Thêm một store</h2><p>Trang này chưa tự chụp web được. Anh gửi link cho em trong Claude Code, em chụp, chấm rồi dựng lại trang.</p></section>`;
}

function showSide(view, id) {
  const link = (href, text, isOn, extra = '') => `<a href="${href}" ${isOn ? 'aria-current="page"' : ''}>${text}${extra}</a>`;
  document.getElementById('side').innerHTML = `<strong>Đọc style của store</strong><nav>${link('#/du-an', 'Dự án', view === 'du-an' && !id)}${link('#/thu-vien', 'Thư viện style', view === 'thu-vien' || view === 'style')}${link('#/cach-cham', 'Cách chấm', view === 'cach-cham')}</nav>
<nav class="projects"><span>Store</span>${projects.map(project => link(`#/du-an/${project.id}`, sites[project.id].name, id === project.id, `<i>${(project.verdict || project.results[0]).percent}%</i>`)).join('')}</nav>`;
}

function figure(id, isPartial) {
  return `<figure><img src="img/${id}.jpg" alt="Trang chủ ${sites[id].name}"><figcaption><a href="${sites[id].url}" target="_blank" rel="noopener noreferrer">${sites[id].name}</a> <span class="soft">${isPartial === true ? 'khớp một phần, ' : ''}xem ${sites[id].day}</span></figcaption></figure>`;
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

addEventListener('hashchange', route);
route();
