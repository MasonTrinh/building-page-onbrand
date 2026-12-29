// The report of one product, split into parts. Shares its helpers with app.js, which is loaded after it.
const PRODUCT_PARTS = {overview: 'Tổng quan', match: 'Khớp style nào', design: 'Thiết kế của web', pictures: 'Ảnh đã chụp', page: 'Trang loyalty', review: 'Kiểm duyệt'};
const PROGRAM = {real: 'Hãng đã có chương trình thật', proposed: 'Chương trình do em đề xuất'};
const SITE_PAGES = {home: 'Ảnh trên trang chủ', collection: 'Ảnh ở trang danh sách sản phẩm', story: 'Ảnh ở trang câu chuyện hãng', loyalty: 'Ảnh ở trang loyalty hoặc giới thiệu bạn', membership: 'Ảnh ở trang thành viên'};

function showProducts() {
  const shown = products.filter(hasReport);
  const making = products.filter(product => !hasReport(product));
  const made = products.filter(({isMade}) => isMade);
  main.innerHTML = `${renderHead('Products', `${making.length ? `Đang làm ${getNumberedName(making.at(-1))}. ${making.length > 1 ? `Chờ làm ${making.length - 1} brand. ` : ''}` : ''}${shown.length} brand đã phân tích, ${made.length ? `${made.length} brand đã có trang loyalty` : 'chưa brand nào có trang loyalty'}.`)}
<div class="wall three">${shown.map(product => `<a href="${partUrl(product)}">${product.isMade ? `<div class="shot"><img src="${productUrl(product)}/picture" alt="" loading="lazy"></div>` : renderShot(product.id)}<div class="cap"><h2>${getNumberedName(product)}</h2><p>${getMatchText(product)}</p>${product.isMade ? getReviewTag(product) : ''}</div></a>`).join('')}</div>`;
}

// The analysis of a brand stands on its own; the loyalty page and its review only show once there is a page.
function hasReport({isMade, state}) {
  return isMade || state === 'ready';
}

function getParts({isMade}) {
  return Object.entries(PRODUCT_PARTS).filter(([key]) => isMade || !['page', 'review'].includes(key));
}

function showProduct(product, opened) {
  const part = getParts(product).some(([key]) => key === opened) ? opened : 'overview';
  const render = {overview: renderOverview, match: renderMatchPart, design: renderDesign, pictures: renderPictures, page: renderPagePart, review: renderReview}[part];
  main.innerHTML = `<header class="report"><h1><span class="number">${product.number}</span>${escapeHtml(product.name)}</h1><p class="links"><a class="open plain" href="${safeUrl(product.url)}" target="_blank" rel="noopener noreferrer">Mở store gốc</a>${product.isMade ? `<a class="open" href="${productUrl(product)}" target="_blank">Mở trang loyalty</a>` : ''}${product.hasMoreBlocks ? `<a class="open plain" href="/product/${product.id}/more-blocks" target="_blank">Mở 8 khối còn lại</a>` : ''}</p></header>
<nav class="parts" aria-label="Các phần của báo cáo">${getParts(product).map(([key, text]) => `<a href="${partUrl(product, key)}" ${key === part ? 'aria-current="page"' : ''}>${text}</a>`).join('')}</nav>
${render(product)}`;
  if (part === 'match' && product.state === 'ready') setUpViewer(product);
  if (part === 'pictures') setUpPictures();
}

function renderOverview(product) {
  const {report, design, pictures} = product;
  const row = (part, title, text) => `<a href="${partUrl(product, part)}"><h3>${title}</h3><p>${text}</p></a>`;
  return `<div class="wall overview"><figure>${renderShot(product.id, 'Trang chủ của hãng')}<figcaption>Web thật của hãng, chụp ngày ${sites[product.id].day}</figcaption></figure>
${product.isMade ? `<figure><div class="shot"><img src="${productUrl(product)}/picture" alt="Trang loyalty đã làm"></div><figcaption>Trang loyalty đã làm</figcaption></figure>` : `<figure><div class="shot"><img src="${shotUrl(product.id, 'mobile-top')}" alt="Trang chủ trên điện thoại"></div><figcaption>Bản điện thoại</figcaption></figure>`}</div>
<div class="findings">${row('match', 'Khớp style nào', getMatchText(product, 3))}
${design ? row('design', 'Thiết kế của web', escapeHtml(design.summary)) : ''}
${row('pictures', 'Ảnh đã chụp', `2 ảnh chụp trang chủ, ${pictures.length} ảnh lấy từ web.`)}
${report ? row('page', 'Trang loyalty', `${escapeHtml(report.idea)}<br><span class="soft">${PROGRAM[report.program]}.</span>`) : ''}
${product.isMade ? row('review', 'Kiểm duyệt', getReviewTag(product)) : ''}</div>`;
}

function renderMatchPart(product) {
  if (product.state !== 'ready') return `<p class="lead"><span class="pulse"></span>${getPendingStatus(product)}</p>`;
  const best = getBest(product);
  return `<p class="answer">${getVerdictText(product, best, styleById[best.style])}</p>${renderMatch(product)}${renderDisagreements(product)}`;
}

function renderDesign(product) {
  const {design, state} = product;
  if (!design) return '<p class="lead">Chưa đọc xong ảnh.</p>';
  return `<p class="answer">${escapeHtml(design.summary)}</p>
<div class="wall rules">${design.points.map(({part, text, tile, at, note}) => `<article>${renderCrop({site: product.id, tile, at, note}, false)}<div class="text"><h3>${escapeHtml(part)}</h3><p>${escapeHtml(text)}</p></div></article>`).join('')}</div>
${state === 'ready' ? `<section><h2>Màu và chữ đo được</h2>${renderFacts(product)}</section>` : ''}
<section class="split"><h2>Điều web này không làm</h2>${renderList('', design.never)}</section>`;
}

function renderPictures(product) {
  const groups = Object.keys(SITE_PAGES).map(page => [page, product.pictures.filter(picture => picture.page === page)]).filter(([, list]) => list.length);
  return `<section class="first"><h2>Ảnh chụp cả trang chủ</h2><div class="captures">${[['desktop-full', 'Máy tính'], ['mobile-full', 'Điện thoại']].map(([kind, text]) => `<figure class="${kind}"><div class="page" tabindex="0" aria-label="Trang chủ, ${text}"><img src="${shotUrl(product.id, kind)}" alt="Trang chủ trên ${text.toLowerCase()}"></div><figcaption>${text}, chụp ngày ${sites[product.id].day}. Cuộn trong khung để xem hết.</figcaption></figure>`).join('')}</div></section>
${groups.map(([page, list]) => `<section><h2>${SITE_PAGES[page]} <span class="soft">${list.length} ảnh</span></h2><div class="gallery">${list.map(({name}) => `<button data-picture="/source/${product.id}/${name}.jpg" aria-label="Phóng to ảnh ${name}"><img src="/source/${product.id}/${name}.jpg" alt="" loading="lazy"></button>`).join('')}</div></section>`).join('')}
<dialog class="viewer" aria-label="Ảnh phóng to"><img alt=""><button>Đóng</button></dialog>`;
}

function renderPagePart(product) {
  const {report} = product;
  const picture = (kind, text) => `<figure class="${kind === 'picture' ? 'desktop-full' : 'mobile-full'}"><div class="page" tabindex="0" aria-label="Trang loyalty, ${text}"><img src="${productUrl(product)}/${kind}" alt="Trang loyalty trên ${text.toLowerCase()}"></div><figcaption>${text}</figcaption></figure>`;
  return `${report ? `<p class="answer">${escapeHtml(report.idea)}</p>` : ''}
<div class="captures">${picture('picture', 'Máy tính')}${picture('picture-mobile', 'Điện thoại')}</div>
${report ? `${report.data.length ? `<section><h2>Dữ liệu quyết định thiết kế thế nào</h2><table class="reasons"><thead><tr><th>Dữ liệu của store</th><th>Nên trang làm thế này</th></tr></thead><tbody>${report.data.map(row => `<tr>${row.map(text => `<td>${escapeHtml(text)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>` : ''}
${report.interaction ? `<section class="split"><h2>Khách bấm được gì</h2><p>${escapeHtml(report.interaction)}</p></section>` : ''}
<section><h2>Thật và đề xuất</h2><p class="lead">${PROGRAM[report.program]}.</p><div class="lists">${renderList('Của hãng', report.real)}${renderList('Em đề xuất', report.proposed)}${renderList('Cần biết, chưa kiểm được', report.unverified)}</div></section>` : ''}`;
}

function setUpPictures() {
  const viewer = main.querySelector('.viewer');
  main.querySelectorAll('[data-picture]').forEach(button => button.onclick = () => {
    viewer.querySelector('img').src = button.dataset.picture;
    viewer.showModal();
  });
  viewer.onclick = () => viewer.close();
}

// One line per brand, newest first. A brand whose page is not finished says so. The opened brand shows the parts of its report below its name.
function renderProductLinks(list, openedId, part = 'overview') {
  const nextNumber = Math.min(...list.filter(product => !hasReport(product)).map(({number}) => number));
  return list.map(product => {
    const name = `<span class="number">${product.number}</span>${escapeHtml(product.name)}`;
    if (!hasReport(product)) return `<p class="making">${name}<b>${product.number === nextNumber ? 'đang làm' : 'chờ'}</b></p>`;
    const isOpened = product.id === openedId;
    const parts = isOpened ? `<div class="sub">${getParts(product).map(([key, text]) => renderLink(partUrl(product, key), text, key === part)).join('')}</div>` : '';
    return `<a href="${partUrl(product)}" class="${isOpened ? 'opened' : ''}">${name}</a>${parts}`;
  }).join('');
}

function getNumberedName({number, name}) {
  return `${number}. ${escapeHtml(name)}`;
}

function getMatchText(product, count = 1) {
  if (product.state !== 'ready') return getPendingStatus(product);
  const best = getBest(product);
  const others = product.results.filter(({style, blockedBy, points}) => style !== best.style && !blockedBy.length && points > 0).slice(0, count - 1);
  const text = ({style, points}) => `${styleById[style].name} ${showPoints(points)} điểm`;
  return `${product.verdict ? LEVEL[getLevel(product)] : 'Không rõ style, gần nhất là'} <b>${text(best)}</b>${others.length ? `. Sau đó là ${others.map(text).join(', ')}` : ''}`;
}

function partUrl({id}, part = 'overview') {
  return `#/product/${id}${part === 'overview' ? '' : `/${part}`}`;
}

function productUrl({id, type}) {
  return `/product/${id}/${type}`;
}
