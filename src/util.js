export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const nice = n => String(Math.round(n));
export const size = b => b < 1024 * 1000 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`;
export const secs = s => s < 1.5 ? 'a second' : s < 90 ? `${Math.round(s)} seconds` : `${Math.round(s / 60)} minutes`;
export const stem = n => n.replace(/\.[^.]+$/, '') || 'image';
export class UserError extends Error { }
export const BUILD = document.documentElement.dataset.build || '';
export const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
export const icon = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;

const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const MAXPX = ios ? 16.7e6 : navigator.maxTouchPoints > 1 && innerWidth < 900 ? 34e6 : 68e6;
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
export function ctx(c, o) { const x = c.getContext('2d', o); x.imageSmoothingQuality = 'high'; return x; }
export function resized(src, w, h) {
  // halve step by step, so strong reductions stay smooth in every browser
  let c = src; w = Math.round(w); h = Math.round(h);
  while (c.width > w * 2.2 && c.height > h * 2.2) { const n = canvas(c.width / 2, c.height / 2); ctx(n).drawImage(c, 0, 0, n.width, n.height); c = n; }
  const o = canvas(w, h); ctx(o).drawImage(c, 0, 0, w, h); return o;
}
export function fitPx(src, max = MAXPX) { const p = src.width * src.height; if (p <= max) return src; const k = Math.sqrt(max / p); return resized(src, src.width * k, src.height * k); }
export const toBlob = (c, type, q) => new Promise((r, j) => c.toBlob(b => b ? r(b) : j(new UserError('The browser could not save this image. Try a smaller size.')), type, q));
export const pause = () => new Promise(r => setTimeout(r));

const libs = {};
export const lib = (src, name) => libs[src] ??= new Promise((r, j) => { const s = el('script', { src, onload: () => r(window[name]), onerror: () => { delete libs[src]; j(new UserError('A part of the app did not load. Check your connection and try again.')); } }); document.head.append(s); });

// Large libraries load when needed. In the folder version they are plain scripts, see js/local.js.
export const LOCAL = window.LimpedeLocal;
export const mod = (src, name) => { const path = '../' + src; return LOCAL ? lib(src, name) : import(path); };

export async function decode(file) {
  let blob = file; const n = (file.name || '').toLowerCase();
  if (/hei[cf]$/.test(n) || /hei[cf]/.test(file.type)) {
    try { return paint(await createImageBitmap(file)); } catch { }
    try { const { heicTo } = await mod('lib/heic-to.js', 'LimpedeHeic'); blob = await heicTo({ blob: file, type: 'image/png' }); } catch (e) { console.error(e); throw new UserError(`“${file.name}” could not be read as HEIC.`); }
  }
  if (!/svg/.test(blob.type) && !/\.svg$/.test(n)) { try { return paint(await createImageBitmap(blob)); } catch { } }
  const url = URL.createObjectURL(blob);
  try {
    const im = new Image(); im.src = url; await im.decode();
    let w = im.naturalWidth || 1024, h = im.naturalHeight || 1024;
    if (/svg/.test(blob.type)) { const k = Math.max(1, 1600 / Math.max(w, h)); w *= k; h *= k; }
    const c = canvas(w, h); ctx(c).drawImage(im, 0, 0, c.width, c.height); return c;
  } catch { throw new UserError(`“${file.name || 'This file'}” can't be opened. Use JPG, PNG, WebP, AVIF, GIF, BMP, SVG or HEIC.`); }
  finally { URL.revokeObjectURL(url); }
}
function paint(bmp) { const c = canvas(bmp.width, bmp.height); ctx(c).drawImage(bmp, 0, 0); bmp.close?.(); return fitPx(c); }

let dl; if (window.claude?.use) dl = window.claude.use('downloads').catch(() => null);
// Android app: hand the file over in pieces. wall: set it as the wallpaper instead of saving it.
export async function toPhone(blob, name, wall) {
  const A = window.LimpedeAndroid, N = 768 * 1024;
  try {
    A.begin(name, blob.type || 'application/octet-stream');
    for (let i = 0; i < blob.size; i += N) { const b = new Uint8Array(await blob.slice(i, i + N).arrayBuffer()); let s = ''; for (let k = 0; k < b.length; k += 8192) s += String.fromCharCode(...b.subarray(k, k + 8192)); A.write(btoa(s)); }
    return wall ? A.wallpaper() : A.save();
  } catch (e) { console.error(e); return ''; }
}
export async function save(blob, filename) {
  filename = filename.replace(/[^\p{L}\p{N} ._()-]/gu, '-');
  const A = window.LimpedeAndroid;
  if (A) { const where = await toPhone(blob, filename, false); toast(where ? `Saved to ${where}` : 'Saving did not work. Check the free space on your phone.', !where); return !!where; }
  const d = dl && await Promise.race([dl, new Promise(r => setTimeout(r, 4000, null))]);
  if (d) {
    try { await d.save({ filename, data: blob }); toast(`Saved ${filename}`); return true; }
    catch (e) {
      if (e?.code === 'declined') return false;
      toast({ rate_limited: 'A save is already open. Wait a moment and try again.', too_large: 'This file is too large here. Choose JPG or a smaller size.', host_unavailable: 'This app cannot save files. Open the page in a browser.' }[e?.code] || 'Saving did not work. Try again.', true); return false;
    }
  }
  if (window.claude?.use) {   // opened from a shared Claude link, where pages cannot start downloads
    if (!/^image\/(png|jpe?g|webp)/.test(blob.type)) { toast('This shared page can only save pictures. Use the website version for other files.', true); return false; }
    const g = $('#dlg'), im = el('img', { src: URL.createObjectURL(blob), alt: filename, style: 'width:100%;max-height:60dvh;object-fit:contain;border-radius:12px' });
    g.replaceChildren(el('form', { method: 'dialog' }, el('h2', { textContent: 'Save your picture' }), im, el('p', { textContent: matchMedia('(hover:none)').matches ? 'Press and hold the picture, then choose Save image.' : 'Right-click the picture, then choose Save image as.' }), el('button', { className: 'btn', textContent: 'Close' }))); if (!g.open) g.showModal(); return false;
  }
  const a = el('a', { href: URL.createObjectURL(blob), download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast(`Downloaded ${filename}`); return true;
}

let tt; export function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.classList.toggle('bad', !!bad); t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), bad ? 6500 : 3200); }
export function pick({ accept = 'image/*,.heic,.heif', multiple = false } = {}) {
  return new Promise(r => { const i = el('input', { type: 'file', accept, multiple }); i.style.display = 'none'; i.onchange = () => { r([...i.files]); i.remove(); }; i.oncancel = () => { r([]); i.remove(); }; document.body.append(i); i.click(); });
}
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('limpede.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('limpede.' + k, JSON.stringify(v)); } catch { } } };
