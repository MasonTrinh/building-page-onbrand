// Builds the local page the owner uses to approve the style list. Output is not committed: it holds screenshots.
// node tools/build-style-map.mjs
import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';

const OUT_DIR = 'output/style-map';
const {keep, waiting, none, names} = JSON.parse(readFileSync('knowledge/style-list.vi.json', 'utf8'));
const styleById = Object.fromEntries(keep.map(style => [style.id, style]));

function main() {
  mkdirSync(`${OUT_DIR}/img`, {recursive: true});
  writeFileSync(`${OUT_DIR}/index.html`, renderPage());
  console.log(`${keep.length} styles to approve, ${waiting.length} waiting -> ${OUT_DIR}/index.html`);
}

function renderPage() {
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Chốt danh sách style</title><style>${CSS}</style></head><body>
<main>
<h1>Chốt danh sách style</h1>
<p class="lead">Em đề xuất giữ ${keep.length} style. Anh nhìn ảnh rồi chọn Giữ, Bỏ hoặc Chưa chắc cho từng style. Bấm vào ảnh để xem cả trang. Chọn xong, bấm “Sao chép lựa chọn” ở thanh dưới cùng rồi dán lại cho em.</p>
<nav>${keep.map(style => `<a href="#${style.id}">${style.name}</a>`).join('')}</nav>

<section><h2>Ba từ hay bị dùng lẫn</h2>
<div class="words">
 <div><h3>Style</h3><p>Vẻ ngoài mà nhiều hãng không liên quan cùng dùng, nhìn là nhận ra. Giống kiểu nhà: nhiều chủ khác nhau cùng xây nhà kiểu Nhật.</p>${pair('frama', 'norseprojects')}<p class="note">Hai hãng khác nhau, cùng style tối giản.</p></div>
 <div><h3>Ngôn ngữ thiết kế</h3><p>Cách riêng của một hãng để mọi sản phẩm của họ trông cùng một nhà.</p>${pair('appleiphone', 'appleairpods')}<p class="note">Hai trang khác nhau, nhìn là biết cùng của Apple.</p></div>
 <div><h3>Design system</h3><p>Bộ quy tắc và linh kiện làm sẵn, gồm màu, chữ, nút, ô nhập, để nhiều người cùng làm mà vẫn đồng bộ.</p>${pair('govuk')}<p class="note">GOV.UK công bố bộ linh kiện của họ cho mọi dịch vụ công dùng chung.</p></div>
</div></section>

<section><h2>Em lọc thế nào</h2>
<p>Các nguồn chia rất khác nhau: Ecwid có 7 style, Tilda có 9, daisyUI hơn 100 cái tên. Nhiều danh sách trộn style với hiệu ứng lẻ như kính mờ, hoặc với hệ thống riêng của một hãng. Một cái tên chỉ được giữ khi trả lời được cả bốn câu:</p>
<ol><li>Nó tả cả trang, không phải một hiệu ứng?</li><li>Nhiều hãng khác nhau dùng được?</li><li>Phân biệt được với style gần nhất bằng thứ nhìn thấy hoặc đo được?</li><li>Có web thật đang dùng?</li></ol></section>

${keep.map(renderStyle).join('\n')}

<section><h2>Đang chờ thêm bằng chứng</h2><p>Em chưa đưa vào danh sách. Cái nào anh thấy cần thì đánh dấu để em tìm thêm web mẫu.</p>
${waiting.map(item => `<article class="wait" data-id="${item.id}" data-name="${item.name}"><div><h3>${item.name}</h3><p>${item.why}</p><label><input type="checkbox"> Tìm thêm giúp tôi</label></div><div class="shots">${item.pages.map(shot).join('')}</div></article>`).join('')}</section>

<section><h2>Có web không theo style nào</h2><p>Nike, Everlane, Red Wing đều là ảnh lớn, rồi các hàng sản phẩm lặp lại, giao diện trung tính. Đó là cách bày cửa hàng phổ biến chứ không phải style riêng. Khi chấm gặp web như vậy, máy sẽ nói thẳng “không có style rõ”.</p><div class="shots">${none.pages.map(shot).join('')}</div></section>

<section><h2>Giới hạn của bản này</h2><ul><li>Mới xem trang chủ, chưa xem trang sản phẩm.</li><li>Chụp ngày 24/12/2026 nên nhiều trang đang mặc áo sale lễ. Đừng lấy màu ở đầu trang làm màu thương hiệu.</li><li>Dấu hiệu ở đây để nhận mặt style, chưa phải tiêu chí chấm điểm.</li></ul>
<h3>Nguồn đã đọc</h3><p class="sources">${SOURCES.map(([name, url]) => `<a href="${url}">${name}</a>`).join(', ')}</p></section>
</main>
<footer><span id="count"></span><button id="copy">Sao chép lựa chọn</button></footer>
<dialog id="viewer"><button id="close">Đóng</button><img alt=""></dialog>
<script>${SCRIPT}</script></body></html>`;
}

function renderStyle(style, index) {
  const near = styleById[style.near];
  return `<section class="style" id="${style.id}" data-id="${style.id}" data-name="${style.name}">
<h2>${index + 1}. ${style.name} <small>${style.en}</small></h2><p class="feel">${style.feel}</p>
<div class="shots">${style.pages.map(id => shot(id, style.partial?.includes(id))).join('')}</div>
<div class="cols"><div><h3>Nhìn vào đâu để nhận ra</h3><ul>${style.signs.map(sign => `<li>${sign}</li>`).join('')}</ul>
${style.doubt ? `<h3>Chỗ còn yếu</h3><p>${style.doubt}</p>` : ''}</div>
<div><h3>Dễ nhầm với ${near.name}</h3><p>${style.diff}</p>${pair(style.pages[0], near.pages[0], [style.name, near.name])}</div></div>
<fieldset><legend>Anh chọn</legend>${['Giữ', 'Bỏ', 'Chưa chắc'].map(choice => `<label><input type="radio" name="${style.id}" value="${choice}"><span>${choice}</span></label>`).join('')}
<input class="why" type="text" placeholder="Lý do, nếu có" aria-label="Lý do cho ${style.name}"></fieldset></section>`;
}

function shot(id, isPartial = false) {
  const {finalUrl, viewedAt} = readCapture(id);
  const day = viewedAt.slice(0, 10).split('-').reverse().join('/');
  return `<figure><button class="open" data-full="img/${id}-full.jpg" aria-label="Xem cả trang ${names[id]}"><img src="img/${id}.jpg" alt="Trang chủ ${names[id]}" loading="lazy"></button>
<figcaption><a href="${finalUrl}">${names[id]}</a>${isPartial === true ? ' <em>khớp một phần</em>' : ''}<span>${day}</span></figcaption></figure>`;
}

function pair(first, second, labels = []) {
  return `<div class="pair">${[first, second].filter(Boolean).map((id, i) => {
    readCapture(id);
    return `<figure><img src="img/${id}.jpg" alt="${names[id]}" loading="lazy"><figcaption>${labels[i] ? `${labels[i]}: ` : ''}${names[id]}</figcaption></figure>`;
  }).join('')}</div>`;
}

function readCapture(id) {
  copyFileSync(`data/shots/${id}/desktop-top.jpg`, `${OUT_DIR}/img/${id}.jpg`);
  copyFileSync(`data/shots/${id}/desktop-full.jpg`, `${OUT_DIR}/img/${id}-full.jpg`);
  return JSON.parse(readFileSync(`data/shots/${id}/measure.json`, 'utf8'));
}

const SOURCES = [
  ['NN/g: đặc điểm của tối giản (112 web)', 'https://www.nngroup.com/articles/characteristics-minimalism/'],
  ['NN/g: brutalism', 'https://www.nngroup.com/articles/brutalism-antidesign/'],
  ['NN/g: neobrutalism', 'https://www.nngroup.com/articles/neobrutalism/'],
  ['NN/g: design system và style guide', 'https://www.nngroup.com/articles/design-systems-vs-style-guides/'],
  ['Wikipedia: design language', 'https://en.wikipedia.org/wiki/Design_language'],
  ['Ecwid Aesthetic Spectrum', 'https://docs.ecwid.com/site-themes/dev-launch-site-themes/resources/aesthetic-spectrum'],
  ['Tilda: web design styles', 'https://tilda.education/en/web-design-styles'],
  ['Siteinspire', 'https://www.siteinspire.com/websites'],
  ['daisyUI trends', 'https://trends.daisyui.com/'],
  ['LogRocket: linear design', 'https://blog.logrocket.com/ux-design/linear-design'],
  ['Retail Dive: DTC aesthetic', 'https://www.retaildive.com/news/is-the-dtc-brand-aesthetic-bad-for-business/588062'],
  ['Smashing Magazine: Swiss style', 'https://www.smashingmagazine.com/2009/07/lessons-from-swiss-style-graphic-design/']
];

const CSS = `
*{box-sizing:border-box}body{margin:0;font:17px/1.6 system-ui,sans-serif;color:#1c1c1a;background:#fff}
main{max-width:1180px;margin:0 auto;padding:48px 24px 120px}h1{font-size:40px;line-height:1.2;margin:0 0 12px}
h2{font-size:28px;line-height:1.3;margin:0 0 6px}h2 small{font-size:17px;font-weight:400;color:#62625c}h3{font-size:17px;margin:20px 0 4px}
p,li{max-width:68ch}p{margin:0 0 12px}ul,ol{margin:0 0 12px;padding-left:22px}.lead{font-size:19px}.feel{color:#4a4a45}
section{padding:48px 0;border-top:1px solid #d9d9d3;scroll-margin-top:8px}nav{display:flex;flex-wrap:wrap;gap:6px 20px;margin:20px 0 40px}a{color:#1746a2}
.words,.shots{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}.words h3{margin-top:8px}.note{font-size:15px;color:#4a4a45}
figure{margin:0}img{display:block;width:100%;border:1px solid #d9d9d3}.open{padding:0;border:0;background:none;width:100%;cursor:zoom-in}
figcaption{font-size:15px;margin-top:6px;display:flex;gap:8px;flex-wrap:wrap}figcaption span{margin-left:auto;color:#62625c}figcaption em{font-style:normal;color:#8a4b00}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:8px 0}.cols{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:8px}
fieldset{border:0;padding:0;margin:24px 0 0;display:flex;flex-wrap:wrap;gap:10px;align-items:center}legend{font-weight:600;padding:0;margin-bottom:8px}
fieldset label{cursor:pointer}fieldset label input{position:absolute;opacity:0}fieldset label span{display:block;padding:9px 18px;border:1px solid #76766f;border-radius:4px}
fieldset input:checked+span{background:#1746a2;border-color:#1746a2;color:#fff}input:focus-visible+span,button:focus-visible,a:focus-visible{outline:3px solid #f0a500;outline-offset:2px}
.why{flex:1;min-width:220px;font:inherit;padding:8px 12px;border:1px solid #76766f;border-radius:4px}
.wait{display:grid;grid-template-columns:1fr 2fr;gap:32px;padding:24px 0}.wait h3{margin-top:0}
footer{position:fixed;bottom:0;left:0;right:0;background:#1c1c1a;color:#fff;padding:12px 24px;display:flex;justify-content:center;gap:24px;align-items:center}
footer button,#close{font:inherit;padding:9px 18px;border:0;border-radius:4px;background:#fff;color:#1c1c1a;cursor:pointer}
dialog{width:min(1100px,94vw);height:92vh;padding:0;border:0}dialog::backdrop{background:rgba(0,0,0,.7)}#close{position:sticky;top:12px;left:12px;margin:12px;background:#1c1c1a;color:#fff}
@media(max-width:760px){main{padding:28px 16px 140px}h1{font-size:32px}h2{font-size:24px}.words,.shots,.cols,.wait{grid-template-columns:1fr;gap:20px}}`;

const SCRIPT = `
const key='style-list-choices';const styles=[...document.querySelectorAll('.style')];const waits=[...document.querySelectorAll('.wait')];
const saved=JSON.parse(localStorage.getItem(key)||'{}');
styles.forEach(s=>{const v=saved[s.dataset.id];if(!v)return;const r=[...s.querySelectorAll('input[type=radio]')].find(r=>r.value===v.choice);if(r)r.checked=true;s.querySelector('.why').value=v.why||''});
waits.forEach(w=>{w.querySelector('input').checked=!!saved[w.dataset.id]});
function read(){const out={};styles.forEach(s=>{out[s.dataset.id]={choice:s.querySelector('input:checked')?.value||'',why:s.querySelector('.why').value.trim()}});waits.forEach(w=>{out[w.dataset.id]=w.querySelector('input').checked});return out}
function update(){const now=read();localStorage.setItem(key,JSON.stringify(now));count.textContent='Đã chọn '+styles.filter(s=>now[s.dataset.id].choice).length+'/'+styles.length}
const count=document.getElementById('count');document.addEventListener('input',update);update();
document.getElementById('copy').onclick=async e=>{const now=read();const lines=styles.map(s=>{const v=now[s.dataset.id];return '- '+s.dataset.name+': '+(v.choice||'chưa chọn')+(v.why?' ('+v.why+')':'')});
const more=waits.filter(w=>now[w.dataset.id]).map(w=>w.dataset.name);await navigator.clipboard.writeText('Chốt danh sách style:\\n'+lines.join('\\n')+(more.length?'\\nTìm thêm: '+more.join(', '):''));e.target.textContent='Đã sao chép, dán cho em nhé';setTimeout(()=>e.target.textContent='Sao chép lựa chọn',2500)};
const viewer=document.getElementById('viewer');document.querySelectorAll('.open').forEach(b=>b.onclick=()=>{viewer.querySelector('img').src=b.dataset.full;viewer.querySelector('img').alt=b.getAttribute('aria-label');viewer.showModal();viewer.scrollTop=0});
document.getElementById('close').onclick=()=>viewer.close();viewer.onclick=e=>{if(e.target===viewer)viewer.close()};`;

main();
