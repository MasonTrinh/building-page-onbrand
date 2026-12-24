// Runs inside the page. Returns numbers only; judging them is done elsewhere.
export function measurePage() {
  const viewportArea = innerWidth * innerHeight;
  const visible = [...document.querySelectorAll('body *')].filter(isVisible);
  const texts = visible.map(readOwnText).filter(Boolean);
  const totalTextArea = sum(texts.map(text => text.area));
  const buttons = visible.filter(isButton).slice(0, 80);
  const media = visible.filter(el => /^(IMG|VIDEO|CANVAS|PICTURE)$/.test(el.tagName) || hasImageBackground(el))
    .map(el => el.getBoundingClientRect()).filter(box => box.width > 60 && box.height > 60);
  const boxes = visible.filter(isPanel);
  const sortedBySize = [...texts].sort((a, b) => b.size - a.size);

  return {
    wordCount: sum(texts.map(text => text.words)),
    wordsPerScreen: round(sum(texts.map(text => text.words)) / (document.documentElement.scrollHeight / innerHeight)),
    fonts: shareBy(texts, 'font', totalTextArea).slice(0, 5),
    largestText: sortedBySize[0] ? pick(sortedBySize[0]) : null,
    headings: sortedBySize.filter(text => text.words > 1).slice(0, 8).map(pick),
    bodySize: weightedMedian(texts.filter(text => text.words >= 8)) ?? weightedMedian(texts),
    uppercaseShare: round(sum(texts.filter(text => text.uppercase).map(text => text.words)) / (sum(texts.map(text => text.words)) || 1)),
    centeredTextShare: round(sum(texts.filter(text => text.align === 'center').map(text => text.area)) / (totalTextArea || 1)),
    fontSizesUsed: new Set(texts.map(text => text.size)).size,
    buttons: {
      count: buttons.length,
      radius: countValues(buttons.map(el => radiusOf(el))),
      borderWidth: countValues(buttons.map(el => getComputedStyle(el).borderTopWidth)),
      background: countValues(buttons.map(el => getComputedStyle(el).backgroundColor)),
      labels: [...new Set(buttons.map(el => el.innerText.trim()).filter(Boolean))].slice(0, 14)
    },
    panels: {
      count: boxes.length,
      radius: countValues(boxes.map(el => radiusOf(el))),
      withShadow: boxes.filter(el => getComputedStyle(el).boxShadow !== 'none').length,
      hardShadow: boxes.filter(el => hasHardShadow(getComputedStyle(el).boxShadow)).length,
      thickBorder: boxes.filter(el => parseFloat(getComputedStyle(el).borderTopWidth) >= 2).length,
      blurred: visible.filter(el => (getComputedStyle(el).backdropFilter || 'none') !== 'none').length
    },
    gradients: visible.filter(el => /gradient\(/.test(getComputedStyle(el).backgroundImage)).length,
    media: {
      count: media.length,
      fullWidthCount: media.filter(box => box.width >= innerWidth * 0.95 && box.height >= innerHeight * 0.4).length,
      areaPerScreen: round(sum(media.map(box => box.width * box.height)) / (viewportArea * document.documentElement.scrollHeight / innerHeight)),
      radius: countValues([...document.querySelectorAll('img')].filter(isVisible).map(el => radiusOf(el)))
    },
    linksOnFirstScreen: visible.filter(el => el.tagName === 'A' && inFirstScreen(el)).length,
    sections: readSections(),
    animatedElements: visible.filter(el => getComputedStyle(el).animationName !== 'none').length,
    marquee: visible.some(el => /marquee|ticker/i.test(`${el.className} ${el.tagName}`)),
    // A page with broken images is not valid evidence of a style; capture it again.
    brokenImages: [...document.images].filter(image => image.complete && !image.naturalWidth && isVisible(image)).length,
    horizontalOverflow: document.documentElement.scrollWidth - innerWidth
  };

  function readOwnText(el) {
    const own = [...el.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join(' ').trim();
    if (!own || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) return null;
    const style = getComputedStyle(el);
    const size = Math.round(parseFloat(style.fontSize));
    return {
      text: own.replace(/\s+/g, ' ').slice(0, 90), words: own.split(/\s+/).length, size,
      area: own.length * size * size * 0.5, font: firstAvailableFont(style.fontFamily), weight: style.fontWeight,
      uppercase: style.textTransform === 'uppercase' || (own.length > 3 && own === own.toUpperCase() && /[A-Z]{3}/.test(own)),
      align: style.textAlign, tracking: style.letterSpacing, lineHeight: style.lineHeight, color: style.color
    };
  }

  // The first name in the CSS list may not be installed or loaded, so ask the browser.
  function firstAvailableFont(family) {
    const names = family.split(',').map(name => name.trim().replace(/["']/g, ''));
    const loaded = new Set([...document.fonts].filter(font => font.status === 'loaded').map(font => font.family.replace(/["']/g, '')));
    return names.find(name => loaded.has(name)) || `${names[0]} (not loaded as web font)`;
  }

  function readSections() {
    let nodes = [...document.querySelectorAll('main > *, main section, body > section, .shopify-section')].filter(isVisible)
      .filter(el => el.getBoundingClientRect().width > innerWidth * 0.8 && el.getBoundingClientRect().height > 80);
    nodes = nodes.filter(el => !nodes.some(other => other !== el && el.contains(other)));
    return nodes.slice(0, 30).map(el => {
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {top: Math.round(box.top + scrollY), height: Math.round(box.height), background: style.backgroundColor,
        padding: `${style.paddingTop}/${style.paddingBottom}`, words: (el.innerText || '').trim().split(/\s+/).length,
        images: el.querySelectorAll('img,video').length};
    });
  }

  function isVisible(el) {
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return box.width > 1 && box.height > 1 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05;
  }

  function isButton(el) {
    if (!/^(BUTTON|A|INPUT)$/.test(el.tagName)) return false;
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    const filled = style.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(style.borderTopWidth) > 0;
    return filled && box.height >= 28 && box.height <= 90 && box.width >= 60 && box.width <= 700 && (el.innerText || el.value || '').trim().length > 1;
  }

  function isPanel(el) {
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    if (box.width < 140 || box.height < 100 || box.width > innerWidth * 0.92) return false;
    return style.boxShadow !== 'none' || parseFloat(style.borderTopWidth) > 0 || style.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(style.borderTopLeftRadius) > 0;
  }

  function hasImageBackground(el) {
    return /url\(/.test(getComputedStyle(el).backgroundImage);
  }

  function hasHardShadow(value) {
    const lengths = value.replace(/rgba?\([^)]*\)/g, '').match(/-?[\d.]+px/g);
    if (!lengths || lengths.length < 3) return false;
    const [x, y, blur] = lengths.map(parseFloat);
    return blur === 0 && (Math.abs(x) >= 2 || Math.abs(y) >= 2);
  }

  function radiusOf(el) {
    const box = el.getBoundingClientRect();
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    return radius >= box.height / 2 - 1 && radius > 0 ? 'pill' : `${Math.round(radius)}px`;
  }

  function inFirstScreen(el) {
    const box = el.getBoundingClientRect();
    return box.top < innerHeight && box.bottom > 0;
  }

  function pick({text, size, font, weight, uppercase, tracking, lineHeight, color}) {
    return {text, size, font, weight, uppercase, tracking, lineHeight, color};
  }

  function shareBy(items, key, total) {
    const totals = {};
    items.forEach(item => { totals[item[key]] = (totals[item[key]] || 0) + item.area; });
    return Object.entries(totals).sort((a, b) => b[1] - a[1]).map(([name, area]) => ({name, share: round(area / (total || 1))}));
  }

  function weightedMedian(items) {
    const sorted = [...items].sort((a, b) => a.size - b.size);
    const half = sum(sorted.map(item => item.words)) / 2;
    let seen = 0;
    return sorted.find(item => (seen += item.words) >= half)?.size ?? null;
  }

  function countValues(values) {
    const counts = {};
    values.forEach(value => { counts[value] = (counts[value] || 0) + 1; });
    return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5));
  }

  function sum(values) { return values.reduce((total, value) => total + value, 0); }
  function round(value) { return Math.round(value * 100) / 100; }
}
