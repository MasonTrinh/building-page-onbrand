// Picks a store, a whole page or one layout per block. The choice is kept in the address, so a link opens the same page.
const nav = document.querySelector('nav');
const frame = document.querySelector('iframe');
const LABEL = id => BLOCKS.find(block => block.id === id);
let view = readAddress();
start();

function start() {
  frame.addEventListener('load', () => frame.contentWindow.draw(view));
  loadStore();
  drawNav();
  nav.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const {store, page, block, layout, set} = button.dataset;
    if (store) { view.store = store; loadStore(); }
    if (page) view.blocks = {...PAGES.find(({id}) => id === page).blocks};
    if (block) view.blocks[block] = layout;
    if (set) view[set] = button.dataset.on === 'true';
    if (block && LABEL(block).member) view.member = true;
    drawNav(block);
    if (!store) frame.contentWindow.draw(view);
    if (block) frame.contentDocument.getElementById(block)?.scrollIntoView({behavior: 'instant'});
    if (page) frame.contentWindow.scrollTo(0, 0);
    saveAddress();
  });
  nav.addEventListener('toggle', event => {
    if (event.target.open && event.target.dataset.user) frame.contentDocument.getElementById(event.target.dataset.block)?.scrollIntoView({behavior: 'instant'});
  }, true);
}

function loadStore() {
  const {css, skin, shop} = STORES.find(({id}) => id === view.store);
  frame.srcdoc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><style id="blocks">${BLOCK_CSS}${skin}</style></head><body><div class="bar"><div class="logo">${shop.logo}</div></div><main></main><footer>Unofficial concept — not affiliated with ${shop.name}</footer><dialog></dialog><script>const SHOP = ${JSON.stringify(shop).replaceAll('</', '<\\/')};\n${BLOCK_JS}<\/script></body></html>`;
}

function drawNav(openBlock) {
  const pressed = on => `aria-pressed="${on}"`;
  const same = page => JSON.stringify(page.blocks) === JSON.stringify(view.blocks);
  const top = nav.scrollTop;
  const opened = [openBlock, ...[...nav.querySelectorAll('details[open]')].map(item => item.dataset.block)];
  nav.innerHTML = `<h1>Bộ bố cục trang loyalty</h1>
<h2>Store</h2>${STORES.map(({id, shop}) => `<button data-store="${id}" ${pressed(id === view.store)}>${shop.name}</button>`).join('')}
<h2>Kiểu cả trang</h2>${PAGES.map(page => `<button data-page="${page.id}" ${pressed(same(page))}>${page.name}<small>${page.why}</small></button>`).join('')}
<h2>Xem ở dạng</h2><div class="two"><button data-set="member" data-on="false" ${pressed(!view.member)}>Khách lạ</button><button data-set="member" data-on="true" ${pressed(view.member)}>Đã đăng nhập</button><button data-set="phone" data-on="false" ${pressed(!view.phone)}>Máy tính</button><button data-set="phone" data-on="true" ${pressed(view.phone)}>Điện thoại</button><button data-set="few" data-on="false" ${pressed(!view.few)}>Đủ dữ liệu</button><button data-set="few" data-on="true" ${pressed(view.few)}>Ít dữ liệu</button></div>
<h2>Đổi từng khối</h2>${Object.entries(view.blocks).map(([id, chosen]) => `<details data-block="${id}" ${opened.includes(id) ? 'open' : ''}><summary>${LABEL(id).name}<span>${LABEL(id).layouts.find(([key]) => key === chosen)[1]}</span></summary>${LABEL(id).layouts.map(([key, name, when]) => `<button data-block="${id}" data-layout="${key}" ${pressed(key === chosen)}>${name}<small>${when}</small></button>`).join('')}</details>`).join('')}`;
  nav.scrollTop = top;
  nav.querySelectorAll('summary').forEach(summary => summary.addEventListener('click', () => { summary.parentElement.dataset.user = 1; }));
  document.body.toggleAttribute('data-phone', view.phone);
}

function readAddress() {
  const saved = new URLSearchParams(location.hash.slice(1));
  const store = STORES.find(({id}) => id === saved.get('store')) || STORES[0];
  const page = PAGES.find(({id}) => id === (saved.get('page') || store.page));
  const blocks = {...(page || PAGES[0]).blocks};
  for (const {id, layouts} of BLOCKS) if (layouts.some(([key]) => key === saved.get(id))) blocks[id] = saved.get(id);
  return {store: store.id, blocks, member: saved.has('member'), phone: saved.has('phone'), few: saved.has('few')};
}

function saveAddress() {
  const page = PAGES.find(({blocks}) => Object.keys(blocks).join() === Object.keys(view.blocks).join());
  const saved = new URLSearchParams({store: view.store, page: page.id});
  for (const [id, layout] of Object.entries(view.blocks)) if (page.blocks[id] !== layout) saved.set(id, layout);
  for (const key of ['member', 'phone', 'few']) if (view[key]) saved.set(key, 1);
  history.replaceState(null, '', `#${saved}`);
}
