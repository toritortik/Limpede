import { $, $$, el, icon, canvas, ctx, clamp, nice, size, secs, stem, resized, toBlob, save, toast, UserError, decode, pick, pause, lib, mod, LOCAL, MAXPX } from './util.js';
import * as ai from './ai.js';
import { slider, encode, WALLS } from './editor.js';

const pdfLib = () => lib('lib/pdf-lib.min.js', 'PDFLib');
let pj; const pdfjs = async () => { if (!pj) { pj = await mod('lib/pdf.min.js', 'LimpedePdf'); if (LOCAL) pj.GlobalWorkerOptions.workerPort = new Worker(await LOCAL.script('pdf-worker')); else pj.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.js', document.baseURI).href; } return pj; };
const flat = c => { const o = canvas(c.width, c.height), x = ctx(o); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 0, 0); return o; };

export async function imagesToPdf(list, { page = 'a4', turn = 'auto', margin = 0, q = .92 }, say) {
  const { PDFDocument } = await pdfLib(), doc = await PDFDocument.create(), M = margin * 72 / 25.4, A = { a4: [595.28, 841.89], letter: [612, 792] }[page]; let i = 0;
  for (const it of list) {
    say?.(`Page ${i + 1} of ${list.length}`, i++ / list.length); const c = it instanceof HTMLCanvasElement ? it : await decode(it), im = await doc.embedJpg(await (await toBlob(flat(c), 'image/jpeg', q)).arrayBuffer());
    let w, h; if (!A) { const k = Math.min(1, 1440 / Math.max(c.width, c.height)); w = c.width * k * .75 + 2 * M; h = c.height * k * .75 + 2 * M; } else { [w, h] = A; if (turn === 'land' || (turn === 'auto' && c.width > c.height)) [w, h] = [h, w]; }
    const p = doc.addPage([w, h]), k = Math.min((w - 2 * M) / c.width, (h - 2 * M) / c.height), iw = c.width * k, ih = c.height * k; p.drawImage(im, { x: (w - iw) / 2, y: (h - ih) / 2, width: iw, height: ih }); await pause();
  }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
function tiff(c) {
  const { width: w, height: h } = c, p = ctx(c).getImageData(0, 0, w, h).data, n = 11, off = 8 + 2 + n * 12 + 4, ex = 8, b = new ArrayBuffer(off + ex + p.length), v = new DataView(b); v.setUint16(0, 0x4949); v.setUint16(2, 42, true); v.setUint32(4, 8, true); v.setUint16(8, n, true);
  [[256, 4, 1, w], [257, 4, 1, h], [258, 3, 4, off], [259, 3, 1, 1], [262, 3, 1, 2], [273, 4, 1, off + ex], [277, 3, 1, 4], [278, 4, 1, h], [279, 4, 1, p.length], [284, 3, 1, 1], [338, 3, 1, 2]].forEach(([t, y, k, x], i) => { const o = 10 + i * 12; v.setUint16(o, t, true); v.setUint16(o + 2, y, true); v.setUint32(o + 4, k, true); v.setUint32(o + 8, x, true); });
  for (let i = 0; i < 4; i++) v.setUint16(off + i * 2, 8, true); new Uint8Array(b, off + ex).set(p); return new Blob([b], { type: 'image/tiff' });
}
const EXT = { jpg: 'jpg', png: 'png', webp: 'webp', tiff: 'tiff' }, enc = (c, t, q) => t === 'tiff' ? tiff(c) : encode(c, t, q);
async function ico(c) {
  const S = [16, 32, 48], P = []; for (const s of S) P.push(new Uint8Array(await (await toBlob(square(c, s), 'image/png')).arrayBuffer()));
  let o = 6 + 16 * S.length; const h = new DataView(new ArrayBuffer(o)); h.setUint16(2, 1, true); h.setUint16(4, S.length, true); S.forEach((s, i) => { const q = 6 + 16 * i; h.setUint8(q, s); h.setUint8(q + 1, s); h.setUint16(q + 4, 1, true); h.setUint16(q + 6, 32, true); h.setUint32(q + 8, P[i].length, true); h.setUint32(q + 12, o, true); o += P[i].length; }); return new Blob([h.buffer, ...P]);
}
const square = (c, s) => { const o = canvas(s, s), k = s / Math.max(c.width, c.height), r = resized(c, Math.max(1, c.width * k), Math.max(1, c.height * k)); ctx(o).drawImage(r, (s - r.width) / 2, (s - r.height) / 2); return o; };
async function zip(files, title) { const Z = await lib('lib/jszip.min.js', 'JSZip'), z = new Z(), seen = {}; for (const f of files) { let n = f.name; seen[n] ? n = n.replace(/(\.[^.]+)$/, `-${++seen[n]}$1`) : seen[n] = 1; z.file(n, f.blob); } return { name: title + '.zip', blob: await z.generateAsync({ type: 'blob' }) }; }
function pagesOf(s, n) { const r = []; for (const q of s.split(/[,; ]+/).filter(Boolean)) { const m = q.match(/^(\d+)(?:-(\d+))?$/); if (!m) throw new UserError('Write the pages like this: 1-3, 5, 8'); const a = +m[1], b = +(m[2] || a); if (!a || a > n || b > n || b < a) throw new UserError(`This PDF has ${n} pages. Check the numbers.`); for (let i = a; i <= b; i++) r.push(i - 1); } if (!r.length) throw new UserError('Write which pages you want, for example 1-3, 5'); return r; }
const loadPdf = async f => { const { PDFDocument } = await pdfLib(); try { return await PDFDocument.load(await f.arrayBuffer()); } catch (e) { throw new UserError(/encrypt/i.test(e.message) ? `“${f.name}” has a password. Remove it and try again.` : `“${f.name}” can't be read as a PDF.`); } };
const each = (files, say, fn, ctl) => (async () => { const out = []; for (let i = 0; i < files.length; i++) { const f = files[i]; if (ctl?.signal.aborted) throw new ai.Cancelled(); const pre = files.length > 1 ? `${i + 1} of ${files.length}: ` : ''; const s = (t, q, l) => say(pre + t, q == null ? null : (i + q) / files.length, l); s(f.name, 0); const r = await fn(f, s); out.push(...[].concat(r)); await pause(); } return out; })();

const IMG = 'image/*,.heic,.heif', PDF = 'application/pdf,.pdf';
export const CONV = [
  { id: 'images-to-pdf', ic: 'pdf', t: 'Images to PDF', d: 'One or more pictures in a single PDF, in the order of the list.', acc: IMG, many: 1, order: 1, go: 'Make PDF', o: [['page', 'Page', [['a4', 'A4'], ['letter', 'Letter'], ['fit', 'Same as picture']]], ['turn', 'Orientation', [['auto', 'Auto'], ['port', 'Portrait'], ['land', 'Landscape']], v => v.page !== 'fit'], ['margin', 'Margins', [[0, 'None'], [10, '10 mm'], [20, '20 mm']]]],
    run: async (f, o, say) => [{ name: (f.length === 1 ? stem(f[0].name) : 'images') + '.pdf', blob: await imagesToPdf(f, o, say) }] },
  { id: 'pdf-to-images', ic: 'img', t: 'PDF to images', d: 'Every page becomes its own picture.', acc: PDF, many: 1, go: 'Make images', o: [['type', 'Format', [['jpg', 'JPG'], ['png', 'PNG']]], ['dpi', 'Quality', [[96, 'Screen'], [150, 'Good'], [300, 'Print']]]], def: { dpi: 150 },
    run: (f, o, say, c) => each(f, say, async (x, s) => { const L = await pdfjs(); let d; try { d = await L.getDocument({ data: await x.arrayBuffer(), isEvalSupported: false }).promise; } catch (e) { throw new UserError(/password/i.test(e.name + e.message) ? `“${x.name}” has a password. Remove it and try again.` : `“${x.name}” can't be read as a PDF.`); } const r = []; for (let i = 1; i <= d.numPages; i++) { if (c.signal.aborted) throw new ai.Cancelled(); s(`page ${i} of ${d.numPages}`, (i - 1) / d.numPages); const p = await d.getPage(i), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: Math.min(o.dpi / 72, Math.sqrt(MAXPX / 2 / (v0.width * v0.height))) }), q = canvas(v.width, v.height); await p.render({ canvasContext: ctx(q), viewport: v, background: '#fff' }).promise; r.push({ name: `${stem(x.name)}-${String(i).padStart(String(d.numPages).length, '0')}.${o.type}`, blob: await enc(q, o.type, .9) }); } return r; }, c) },
  { id: 'format', ic: 'swap', t: 'Change format', d: 'iPhone HEIC, WebP, AVIF, SVG, GIF or BMP, turned into what you need.', acc: IMG, many: 1, go: 'Convert', o: [['type', 'New format', [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP'], ['tiff', 'TIFF']]], ['q', 'Quality', { min: 30, max: 100 }, v => /jpg|webp/.test(v.type)]], def: { q: 92 },
    run: (f, o, say, c) => each(f, say, async x => ({ name: `${stem(x.name)}.${EXT[o.type]}`, blob: await enc(await decode(x), o.type, o.q / 100) }), c) },
  { id: 'compress', ic: 'zip', t: 'Compress', d: 'For sites and forms that want a picture under a certain size.', acc: IMG, many: 1, go: 'Compress', o: [['kb', 'At most', [[100, '100 KB'], [200, '200 KB'], [500, '500 KB'], [1000, '1 MB'], [2000, '2 MB']]], ['type', 'Format', [['jpg', 'JPG'], ['webp', 'WebP']]]], def: { kb: 500 },
    run: (f, o, say, c) => each(f, say, async (x, s) => { if (x.size <= o.kb * 1024 && /^image\/(jpe?g|png|webp)$/.test(x.type)) return { name: x.name, blob: x, note: 'already under the limit, left as it was' }; let k = await decode(x), best = null; for (let t = 0; t < 9 && !best; t++) { let a = .35, b = .95; for (let i = 0; i < 6; i++) { const q = i ? (a + b) / 2 : b, r = await enc(k, o.type, q); if (r.size <= o.kb * 1024) { best = r; a = q; if (!i) break; } else b = q; } s(x.name, .1 * (t + 1)); if (!best) k = resized(k, k.width * .75, k.height * .75); } if (!best) throw new UserError(`“${x.name}” does not fit in ${o.kb} KB.`); return { name: `${stem(x.name)}.${o.type}`, blob: best, note: `was ${size(x.size)}, now ${nice(k.width)} × ${nice(k.height)} px` }; }, c) },
  { id: 'resize', ic: 'crop', t: 'Resize', d: 'One size for all pictures at once. Proportions stay the same.', acc: IMG, many: 1, go: 'Resize', o: [['side', 'Long side', [[800, '800 px'], [1200, '1200 px'], [1920, '1920 px'], [2560, '2560 px'], [3840, '3840 px']]], ['type', 'Format', [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']]]], def: { side: 1920 },
    run: (f, o, say, c) => each(f, say, async x => { const a = await decode(x), k = o.side / Math.max(a.width, a.height), r = resized(a, a.width * k, a.height * k); return { name: `${stem(x.name)}-${o.side}.${o.type}`, blob: await enc(r, o.type, .92), note: `${nice(r.width)} × ${nice(r.height)} px` + (k > 1.2 ? ', enlarged without AI' : '') }; }, c) },
  { id: 'enhance-many', ic: 'star', t: 'Enhance many', d: 'The AI enlarges every picture in the list, one after another.', acc: IMG, many: 1, go: 'Enhance', o: [['s', 'Size', [[2, '2×'], [4, '4×'], ['4k', 'Up to 4K']]], ['model', 'Type of pictures', [['gen', 'Photos'], ['anime', 'Drawings, anime']]], ['type', 'Format', [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']]]],
    run: (f, o, say, c) => each(f, say, async (x, s) => { const a = await decode(x), k = Math.min(o.s === '4k' ? Math.max(1, 3840 / Math.max(a.width, a.height)) : o.s, Math.sqrt(MAXPX / (a.width * a.height))), r = await ai.enhance(a, a.width * k, a.height * k, { model: o.model, dn: .5 }, { say: (t, q, l) => s(t, q, l), signal: c.signal }); return { name: `${stem(x.name)}-limpede.${o.type}`, blob: await enc(r, o.type, .94), note: `${nice(a.width)} × ${nice(a.height)}, now ${nice(r.width)} × ${nice(r.height)} px` }; }, c) },
  { id: 'cut-out-many', ic: 'bg', t: 'Cut out many', d: 'Good for product photos. You get PNGs, transparent or on white.', acc: IMG, many: 1, go: 'Remove backgrounds', o: [['b', 'Behind it', [['none', 'Transparent'], ['white', 'White']]]],
    run: (f, o, say, c) => each(f, say, async (x, s) => { const a = await decode(x), m = await ai.matte(a, { say: (t, q) => s(t, q), signal: c.signal }), r = canvas(a.width, a.height), k = ctx(r); k.drawImage(a, 0, 0); k.globalCompositeOperation = 'destination-in'; k.drawImage(m, 0, 0, r.width, r.height); return { name: `${stem(x.name)}-cutout.png`, blob: await enc(o.b === 'white' ? flat(r) : r, 'png') }; }, c) },
  { id: 'image-to-text', ic: 'text', t: 'Image to text', d: 'Copy the text out of a screenshot, a scanned page or a receipt.', acc: IMG, many: 1, go: 'Read the text', o: [['lang', 'Language', [['eng+ron', 'English and Romanian'], ['eng', 'English only'], ['rus', 'Russian']]]],
    run: async (f, o, say, c) => {
      const T = await lib('lib/tesseract.min.js', 'Tesseract'), here = s => new URL(s, document.baseURI).href; say('Loading the language', null);
      const langs = []; for (const code of o.lang.split('+')) langs.push({ code, data: new Uint8Array(await ai.asset('ocr-' + code, q => say('Loading the language', q))) });
      let s = say; const w = await T.createWorker(langs, 1, { workerPath: LOCAL ? await LOCAL.script('ocr') : here('lib/tesseract-worker.min.js'), corePath: here('lib/tesseract-core-simd-lstm.wasm.js'), workerBlobURL: false, cacheMethod: 'none', logger: m => m.status === 'recognizing text' && s('Reading the text', m.progress), errorHandler: e => console.error(e) });
      try { return await each(f, say, async (x, q) => { s = q; let a = await decode(x); if (Math.max(a.width, a.height) < 1400) a = resized(a, a.width * 2, a.height * 2); const { data } = await w.recognize(flat(a)); const t = data.text.trim(); return { name: `${stem(x.name)}.txt`, blob: new Blob([t || ' '], { type: 'text/plain' }), text: t || 'No text was found in this picture.' }; }, c); } finally { w.terminate(); }
    } },
  { id: 'merge-pdf', ic: 'pages', t: 'Merge PDFs', d: 'Several PDF files in one, in the order of the list.', acc: PDF, many: 1, order: 1, min: 2, go: 'Merge', o: [],
    run: async (f, o, say) => { const { PDFDocument } = await pdfLib(), d = await PDFDocument.create(); for (let i = 0; i < f.length; i++) { say(f[i].name, i / f.length); const s = await loadPdf(f[i]); (await d.copyPages(s, s.getPageIndices())).forEach(p => d.addPage(p)); await pause(); } return [{ name: 'merged.pdf', blob: new Blob([await d.save()], { type: 'application/pdf' }), note: `${d.getPageCount()} pages` }]; } },
  { id: 'extract-pages', ic: 'pages', t: 'Extract PDF pages', d: 'Keep only the pages you need, in the order you write them.', acc: PDF, go: 'Extract', o: [['p', 'Pages', { text: '1-3, 5' }]], def: { p: '1' },
    run: async ([f], o) => { const { PDFDocument } = await pdfLib(), s = await loadPdf(f), d = await PDFDocument.create(), n = pagesOf(o.p, s.getPageCount()); (await d.copyPages(s, n)).forEach(p => d.addPage(p)); return [{ name: `${stem(f.name)}-pages.pdf`, blob: new Blob([await d.save()], { type: 'application/pdf' }), note: `${n.length} of ${s.getPageCount()} pages` }]; } },
  { id: 'favicon', ic: 'star', t: 'Site icons', d: 'Turn a logo into favicon.ico and the PNGs phones ask for, in one ZIP.', acc: IMG, go: 'Make icons', o: [],
    run: async ([f]) => { const c = await decode(f), r = [{ name: 'favicon.ico', blob: await ico(c) }]; for (const [n, s] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) r.push({ name: n + '.png', blob: await toBlob(square(c, s), 'image/png') }); return [{ ...await zip(r, 'favicon'), note: 'favicon.ico and 3 PNGs' }]; } }
];

let cur = CONV[0], files = [], out = [], busy = null; const vals = {};
const val = t => vals[t.id] ??= Object.assign(Object.fromEntries(t.o.filter(o => Array.isArray(o[2])).map(o => [o[0], o[2][0][0]])), t.def || {});
const isPdf = f => /pdf$/i.test(f.type || f.name), okFor = (t, f) => t.acc === PDF ? isPdf(f) : !isPdf(f) && (/^image\//.test(f.type) || /\.(hei[cf]|avif|svg|webp|jpe?g|png|gif|bmp)$/i.test(f.name));
const thumbs = new WeakMap(); const kill = l => l.forEach(o => o.url && URL.revokeObjectURL(o.url));
export function add(list) {
  if (busy) return toast('Wait for the conversion to finish, or press Stop.', true); list = [...list];
  if (list.length && !list.some(f => okFor(cur, f))) { const pdf = isPdf(list[0]); if (pdf || /^image/.test(list[0].type)) choose(pdf ? 'pdf-to-images' : 'format'); }
  const ok = list.filter(f => okFor(cur, f)); if (ok.length < list.length) toast(cur.acc === PDF ? 'Only PDF files work here.' : 'Only images work here.', true); if (!ok.length) return;
  files = cur.many ? [...files, ...ok] : ok.slice(0, 1); kill(out); out = []; draw();
}
export function choose(id) { if (busy) return; const n = CONV.find(c => c.id === id) || CONV[0]; if (n.acc !== cur.acc) files = []; if (!n.many) files = files.slice(0, 1); cur = n; kill(out); out = []; draw(); }
async function run() {
  const ab = new AbortController(); busy = ab; kill(out); out = []; draw(); const t = $('#c-t'), b = $('#c-b'), say = (x, q, l) => { t.textContent = x + (l > 2 ? `, ${secs(l)} left` : ''); b.parentElement.classList.toggle('any', q == null); b.style.width = q == null ? '' : q * 100 + '%'; }; say('Starting', null);
  try { await pause(); const r = await Promise.race([cur.run(files, val(cur), say, ab), new Promise((_, j) => ab.signal.addEventListener('abort', () => j(new ai.Cancelled())))]); out = r.map(o => ({ ...o, url: /^image\/(png|jpe?g|webp)/.test(o.blob.type) ? URL.createObjectURL(o.blob) : null })); }
  catch (e) { if (!(e instanceof ai.Cancelled)) { console.error(e); toast(e instanceof UserError ? e.message : 'That did not work on this file. Try another one.', true); } }
  busy = null; draw(); $('.out', host)?.scrollIntoView({ block: 'nearest' });
}
let host;
export function draw() {
  host ??= $('#cv'); const v = val(cur), nav = el('nav', { className: 'cvn' }, ...CONV.map(c => { const b = el('button', { innerHTML: icon(c.ic), onclick: () => { location.hash = 'convert-' + c.id; }, disabled: !!busy }); b.append(c.t); b.setAttribute('aria-pressed', c === cur); return b; })); nav.ariaLabel = 'Converters';
  const old = $('.cvn', host), sc = old ? [old.scrollLeft, old.scrollTop] : null, body = el('div'); body.append(el('div', {}, el('h2', { textContent: cur.t }), el('p', { className: 'd', textContent: cur.d })));
  const dz = el('button', { className: 'dz' + (files.length ? ' sm' : ''), disabled: !!busy, innerHTML: icon(files.length ? 'plus' : cur.acc === PDF ? 'pdf' : 'img'), onclick: async () => add(await pick({ accept: cur.acc, multiple: !!cur.many })) }); dz.append(el('b', { textContent: files.length ? (cur.many ? 'Add more' : 'Choose another') : cur.acc === PDF ? 'Choose PDF files' : cur.many ? 'Choose images' : 'Choose an image' }), el('span', { textContent: 'or drop them here' }));
  if (files.length) body.append(el('ul', { className: 'files' }, ...files.map((f, i) => {
    let th; if (isPdf(f)) th = el('span', { className: 'th', innerHTML: icon('pdf') }); else { if (!thumbs.has(f)) thumbs.set(f, URL.createObjectURL(f)); th = el('img', { className: 'th', src: thumbs.get(f), alt: '', onerror: () => th.replaceWith(el('span', { className: 'th', innerHTML: icon('img') })) }); }
    const B = (ic, t, fn, off) => { const b = el('button', { className: 'ic', innerHTML: icon(ic), title: t, onclick: fn, disabled: !!busy || off }); b.ariaLabel = t; return b; }, li = el('li', {}, th, el('div', {}, el('b', { textContent: f.name }), el('small', { textContent: size(f.size) })));
    if (cur.order && files.length > 1) { const m = d => () => { [files[i], files[i + d]] = [files[i + d], files[i]]; draw(); }, u = B('back', 'Move up', m(-1), i === 0), w = B('back', 'Move down', m(1), i === files.length - 1); u.firstChild.style.rotate = '90deg'; w.firstChild.style.rotate = '-90deg'; li.append(u, w); }
    li.append(B('x', 'Remove from the list', () => { files.splice(i, 1); draw(); })); return li;
  })));
  body.append(dz);
  if (files.length) {
    const op = el('div', { className: 'opts' }); for (const [k, t, c, when] of cur.o) { if (when && !when(v)) continue; if (Array.isArray(c)) op.append(el('div', {}, el('h3', { textContent: t }), el('div', { className: 'chips' }, ...c.map(([x, n]) => { const b = el('button', { className: 'chip', textContent: n, disabled: !!busy, onclick: () => { v[k] = x; draw(); } }); b.setAttribute('aria-pressed', v[k] === x); return b; })))); else if (c.text) { const i = el('input', { className: 'fld', id: 'c-' + k, value: v[k], placeholder: c.text, oninput: () => { v[k] = i.value; } }); op.append(el('div', {}, el('h3', {}, el('label', { htmlFor: i.id, textContent: `${t}, for example ${c.text}` })), i)); } else op.append(slider(t, v[k], c.min, c.max, x => { v[k] = x; }, { fmt: x => x + '%' })); }
    body.append(op);
    if (busy) body.append(el('div', { className: 'runp' }, el('span', { id: 'c-t', role: 'status' }), el('div', { className: 'pb', innerHTML: '<i id="c-b"></i>' }), el('div', {}, el('button', { className: 'btn ghost', textContent: 'Stop', onclick: () => { busy?.abort(); } }))));
    else { const few = files.length < (cur.min || 1); body.append(el('div', {}, el('button', { className: 'btn big ' + (out.length ? '' : 'sun'), textContent: cur.go, onclick: run, disabled: few }), few ? el('p', { className: 'd', textContent: `Add at least ${cur.min} files.` }) : '')); }
  }
  if (out.length) {
    const o = el('div', { className: 'out' }, el('h3', { textContent: out.length === 1 ? 'Done, 1 file' : `Done, ${out.length} files` })); const total = out.reduce((s, x) => s + x.blob.size, 0);
    o.append(el('ul', { className: 'files' }, ...out.map(x => { const li = el('li', {}, x.url ? el('img', { className: 'th', src: x.url, alt: '' }) : el('span', { className: 'th', innerHTML: icon(/pdf$/.test(x.name) ? 'pdf' : /zip$/.test(x.name) ? 'zip' : 'text') }), el('div', {}, el('b', { textContent: x.name }), el('small', { textContent: size(x.blob.size) + (x.note ? `, ${x.note}` : '') }))), b = el('button', { className: 'btn ' + (out.length === 1 ? 'sun' : ''), textContent: 'Save', onclick: () => save(x.blob, x.name) }); if (x.text) li.append(el('button', { className: 'btn', textContent: 'Copy', onclick: async e => { try { await navigator.clipboard.writeText(x.text); e.target.textContent = 'Copied'; } catch { toast('Copying is not allowed here. Select the text below.', true); } } })); li.append(b); return li; })));
    for (const x of out) if (x.text) o.append(el('pre', { textContent: x.text }));
    if (out.length > 1) o.append(el('div', { style: 'margin-top:14px' }, el('button', { className: 'btn sun', textContent: `Save all in a ZIP (${size(total)})`, onclick: async e => { e.target.disabled = true; const z = await zip(out, 'limpede-' + cur.id); await save(z.blob, z.name); e.target.disabled = false; } })));
    body.append(o);
  }
  host.replaceChildren(nav, el('main', { className: 'cvm' }, body)); if (sc) { nav.scrollLeft = sc[0]; nav.scrollTop = sc[1]; }
}
