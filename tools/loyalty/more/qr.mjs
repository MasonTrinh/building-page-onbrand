// QR codes that really scan, made once with macOS (Core Image) and kept in products/qr.json. Each one opens the store's real site.
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';

const FILE = new URL('../../../products/qr.json', import.meta.url);

export function readQr(id) {
  if (!existsSync(FILE)) makeAll();
  const rows = JSON.parse(readFileSync(FILE, 'utf8'))[id];
  const path = rows.flatMap((row, y) => [...row.matchAll(/1+/g)].map(({0: run, index}) => `M${index} ${y}h${run.length}v1h-${run.length}z`)).join('');
  return `<svg viewBox="-2 -2 ${rows.length + 4} ${rows.length + 4}" shape-rendering="crispEdges" role="img" aria-label="QR code"><path fill="#fff" d="M-2-2h${rows.length + 4}v${rows.length + 4}h-${rows.length + 4}z"/><path d="${path}"/></svg>`;
}

function makeAll() {
  const stores = JSON.parse(readFileSync(new URL('../../../products/products.json', import.meta.url), 'utf8')).map(({id, url}) => ({id, url}));
  const jxa = `ObjC.import('AppKit'); ObjC.import('CoreImage');
const out = {};
for (const {id, url} of ${JSON.stringify(stores)}) {
  const filter = $.CIFilter.filterWithName('CIQRCodeGenerator');
  filter.setValueForKey($(url).dataUsingEncoding(4), 'inputMessage'); filter.setValueForKey($('M'), 'inputCorrectionLevel');
  const bitmap = $.NSBitmapImageRep.alloc.initWithCIImage(filter.valueForKey('outputImage')), size = Number(bitmap.pixelsWide);
  out[id] = Array.from({length: size - 2}, (_, y) => Array.from({length: size - 2}, (_, x) => bitmap.colorAtXY(x + 1, y + 1).redComponent < .5 ? '1' : '0').join(''));
}
JSON.stringify(out);`;
  writeFileSync(FILE, execFileSync('osascript', ['-l', 'JavaScript', '-e', jxa]));
}
