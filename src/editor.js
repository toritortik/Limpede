import { $, $$, el, icon, BUILD, LOCAL, canvas, ctx, clamp, nice, size, secs, stem, resized, fitPx, toBlob, save, toPhone, toast, UserError, decode, pick, pause, MAXPX } from './util.js';
import * as ai from './ai.js';
import { imagesToPdf } from './convert.js';
import { ZERO, FILTERS, FONTS, GRADS, fontOf, merged, adjust, region, full, auto, stroke } from './render.js';

const stage = $('#stage'), view = $('#view'), panel = $('#panel');
export const WALLS = {
  mine: ['My screen', Math.round(screen.width * devicePixelRatio), Math.round(screen.height * devicePixelRatio)],
  hd: ['Full HD', 1920, 1080], '2k': ['2K', 2560, 1440], '4k': ['4K', 3840, 2160], wide: ['Ultrawide', 3440, 1440], phone: ['Phone', 1080, 2400], phonehd: ['Large phone', 1440, 3120], tab: ['Tablet', 2048, 2732]
};
/* A document is never changed in place: every edit makes a new one, and history keeps the list.
   base: the picture; before: the original, moved along with crops and turns; mask: subject; layers: text and brush. */
let D = null, hist = [], at = -1, tool = 'enhance', name = 'image', live = null, cmp = false, split = .5, tilt = 0, job = null;
const V = { k: 1, x: 0, y: 0, fit: true };
const O = { goal: 'x4', model: 'gen', dn: .5, brush: 60, mode: 'ai', strokes: [], cur: null, refine: 0, draw: false, pen: '#ffd23c', penSize: 14, sel: null, crop: null, ratio: null, wall: innerWidth < 760 ? 'mine' : '4k', openers: { Light: true, Color: true } };
const TOOLS = [['enhance', 'up', 'Enhance'], ['bg', 'bg', 'Background'], ['erase', 'erase', 'Erase'], ['adjust', 'sliders', 'Adjust'], ['filter', 'filter', 'Filters'], ['crop', 'crop', 'Crop'], ['text', 'text', 'Text and draw']];

export const HASH = { enhance: 'enhance', bg: 'background', erase: 'erase', adjust: 'adjust', filter: 'filters', crop: 'crop', text: 'text' };
const EMPTY = {
  enhance: ['Enhance a picture', 'Make a small or blurry picture bigger and sharper.'], bg: ['Remove a background', 'Cut out a person or an object, then put anything behind it.'], erase: ['Erase objects', 'Paint over something and it disappears.'],
  adjust: ['Adjust a picture', 'Light, color and detail, with a one-tap Auto.'], filter: ['Add a filter', 'Eleven looks, each as strong as you like.'], crop: ['Crop and rotate', 'Crop, straighten, flip or resize.'], text: ['Text and drawing', 'Write or draw right on the picture.']
};
const dims = () => live ? live.out : D.base;
const dirtyDoc = () => D && at > 0;
export const hasDoc = () => !!D;
export const isDirty = dirtyDoc;

function push(p) {
  D = { ...D, ...p }; hist = hist.slice(0, at + 1); hist.push(D); at++;
  const cost = () => { const s = new Set(); for (const d of hist) for (const c of [d.base, d.before, d.mask]) if (c) s.add(c); let n = 0; for (const c of s) n += c.width * c.height; return n; };
  while (hist.length > 2 && (hist.length > 40 || cost() > MAXPX * 4)) { hist.splice(1, 1); at--; }
  sync();
}
function go(i) { if (job || i < 0 || i >= hist.length) return; const a = D.base; at = i; D = hist[i]; O.sel = null; O.strokes = []; if (a.width !== D.base.width || a.height !== D.base.height) fit(); setTool(tool); sync(); }
function sync() {
  $('#empty').hidden = !!D; $('#zoom').hidden = !D; $('#acts').style.visibility = D ? '' : 'hidden';
  $('#b-undo').disabled = at <= 0 || !!job; $('#b-redo').disabled = at >= hist.length - 1 || !!job; $('#b-save').disabled = $('#b-new').disabled = !!job;
  if (D) { const i = $('#info'); i.replaceChildren(el('b', { textContent: name }), `  ${nice(dims().width)} × ${nice(dims().height)} px`); }
  paint();
}

/* ---------- opening ---------- */
export async function open(file, then) {
  if (job) return toast('Wait for the AI to finish, or press Stop.', true);
  try {
    const c = await decode(file); name = stem(file.name || 'pasted image.png');
    D = { base: c, before: c, mask: null, bg: { type: 'none' }, adj: { ...ZERO }, filter: 0, fk: 1, layers: [] };
    hist = [D]; at = 0; cmp = false; O.strokes = []; O.sel = null; O.crop = null; O.goal = Math.max(c.width, c.height) * 4 > 9000 ? 'x2' : 'x4';
    if (c.width * c.height * 16 > MAXPX) O.goal = 'x2'; if (c.width * c.height * 4 > MAXPX) O.goal = 'x1';
    fit(); setTool(then?.tool || tool); if (then?.wall) { O.goal = 'wall'; O.wall = then.wall; setTool('enhance'); } sync();
  } catch (e) { toast(e.message, true); }
}
export async function sample(k, then) { const b = LOCAL ? new Blob([await LOCAL.grab([[`models/sample-${k}.js`, 0]])], { type: 'image/png' }) : await (await fetch(`img/${k}-mic.png`)).blob(); return open(new File([b], { flower: 'flower', cat: 'cat', china: 'pagoda', coffee: 'coffee' }[k] + '.png', { type: 'image/png' }), then); }
async function choose() { const [f] = await pick(); if (f) open(f); }

/* ---------- view ---------- */
function fit() {
  if (!D) return; const w = stage.clientWidth, h = stage.clientHeight, pad = w < 600 ? 14 : 36, { width: W, height: H } = dims();
  if (!w) return; V.k = Math.min((w - pad * 2) / W, (h - pad * 2) / H); V.x = (w - W * V.k) / 2; V.y = (h - H * V.k) / 2; V.fit = true; paint();
}
function zoom(f, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2) {
  const k = clamp(V.k * f, Math.min(.02, V.k), 16), r = k / V.k; V.x = cx - (cx - V.x) * r; V.y = cy - (cy - V.y) * r; V.k = k; V.fit = false; keep(); paint();
}
function keep() { const w = stage.clientWidth, h = stage.clientHeight, W = dims().width * V.k, H = dims().height * V.k, m = 60; V.x = clamp(V.x, Math.min(m - W, w - m), w - m); V.y = clamp(V.y, Math.min(m - H, h - m), h - m); }
let raf = 0; function paint() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
let checker;
function draw() {
  const dpr = Math.min(devicePixelRatio || 1, 2), w = stage.clientWidth, h = stage.clientHeight; if (!w) return;
  if (view.width !== Math.round(w * dpr) || view.height !== Math.round(h * dpr)) { view.width = Math.round(w * dpr); view.height = Math.round(h * dpr); }
  const x = ctx(view); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, view.width, view.height); if (!D) return;
  const { width: W, height: H } = dims(), k = V.k;
  const sx = clamp(-V.x / k, 0, W), sy = clamp(-V.y / k, 0, H), ex = clamp((w - V.x) / k, 0, W), ey = clamp((h - V.y) / k, 0, H), sw = ex - sx, sh = ey - sy; if (sw <= 0 || sh <= 0) return;
  const pw = Math.max(1, Math.round(sw * k * dpr)), ph = Math.max(1, Math.round(sh * k * dpr)), px = (V.x + sx * k) * dpr, py = (V.y + sy * k) * dpr;
  $('#z-val').textContent = Math.round(k * dpr * 100) + '%';
  x.save(); x.beginPath(); x.rect(px, py, pw, ph); x.clip();
  if (!checker) { checker = canvas(24, 24); const c = ctx(checker); c.fillStyle = '#e9e4f2'; c.fillRect(0, 0, 24, 24); c.fillStyle = '#fff'; c.fillRect(0, 0, 12, 12); c.fillRect(12, 12, 12, 12); }
  x.fillStyle = x.createPattern(checker, 'repeat'); x.fillRect(px, py, pw, ph);
  x.imageSmoothingEnabled = k * dpr < 3;
  const put = c => x.drawImage(c, sx * c.width / W, sy * c.height / H, sw * c.width / W, sh * c.height / H, px, py, pw, ph);
  if (live) { x.imageSmoothingEnabled = true; put(live.under); put(live.out); }
  else {
    if (tilt) { const r = tilt * Math.PI / 180, cx = (V.x + W * k / 2) * dpr, cy = (V.y + H * k / 2) * dpr, z = cover(W, H, r); x.translate(cx, cy); x.rotate(r); x.scale(z, z); x.translate(-cx, -cy); }
    const c = canvas(pw, ph); region(D, ctx(c), sx, sy, sw, sh, pw, ph); x.drawImage(c, px, py);
    if (cmp) { x.save(); x.beginPath(); x.rect(0, 0, splitX() * dpr, view.height); x.clip(); x.fillStyle = x.createPattern(checker, 'repeat'); x.fillRect(px, py, pw, ph); x.imageSmoothingEnabled = true; put(D.before); x.restore(); }
  }
  x.restore();
  if (!live) {
    const toView = () => x.setTransform(k * dpr, 0, 0, k * dpr, V.x * dpr, V.y * dpr);
    const S = [...O.strokes, ...(O.cur && tool !== 'text' ? [O.cur] : [])];
    if (S.length && !job) { const m = canvas(view.width, view.height), c = ctx(m); c.setTransform(k * dpr, 0, 0, k * dpr, V.x * dpr, V.y * dpr); c.strokeStyle = tool === 'bg' ? (O.refine < 0 ? '#ff4d6d' : '#3ddc97') : '#b14bff'; for (const s of S) stroke(c, s.pts, s.size); x.globalAlpha = .58; x.drawImage(m, 0, 0); x.globalAlpha = 1; }
    if (O.cur && tool === 'text') { toView(); x.strokeStyle = O.pen; stroke(x, O.cur.pts, O.cur.size); x.setTransform(1, 0, 0, 1, 0, 0); }
    const l = tool === 'text' && O.sel != null && D.layers[O.sel]; if (l) { const [a, b] = bounds(l); toView(); x.transform(...l.m); const z = Math.hypot(l.m[0], l.m[1]) * k; x.lineWidth = 1.5 / z; x.strokeStyle = '#fff'; x.setLineDash([6 / z, 5 / z]); x.strokeRect(-a, -b, 2 * a, 2 * b); x.setLineDash([]); x.setTransform(1, 0, 0, 1, 0, 0); }
  }
  const s = $('#split'); s.hidden = !(cmp && !live); if (!s.hidden) { s.style.left = splitX() + 'px'; s.setAttribute('aria-valuenow', Math.round(split * 100)); }
  placeCrop();
}
const splitX = () => { const W = dims().width * V.k, a = Math.max(0, V.x), b = Math.min(stage.clientWidth, V.x + W); return a + (b - a) * split; };
const cover = (W, H, r) => { const c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)); return Math.max((W * c + H * s) / W, (W * s + H * c) / H); };
const toImg = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left - V.x) / V.k, (e.clientY - r.top - V.y) / V.k]; };

/* ---------- pointers: brush, move, pan, pinch ---------- */
const P = new Map(); let g = null;
const brushing = () => D && !job && ((tool === 'erase') || (tool === 'bg' && D.mask && O.refine) || (tool === 'text' && O.draw));
const brushSize = () => (tool === 'text' ? O.penSize : O.brush) / V.k;
stage.addEventListener('pointerdown', e => {
  if (!D || e.target.closest('button,#work,#split,#crop')) return; stage.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]);
  if (P.size === 2) { O.cur = null; const [a, b] = [...P.values()]; g = { t: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return paint(); }
  const p = toImg(e);
  if (e.button === 0 && brushing()) { g = { t: 'brush' }; O.cur = { pts: p, size: brushSize() }; return paint(); }
  if (tool === 'text' && !job) {
    let hit = null; D.layers.forEach((l, i) => { if (l.type === 'text') { const q = inv(l.m, p), [a, b] = bounds(l); if (Math.abs(q[0]) <= a && Math.abs(q[1]) <= b) hit = i; } });
    if (hit !== O.sel) { O.sel = hit; show(); } if (hit != null) { g = { t: 'move', p, m: D.layers[hit].m, moved: false }; return paint(); }
  }
  g = { t: 'pan', x: e.clientX - V.x, y: e.clientY - V.y }; paint();
});
stage.addEventListener('pointermove', e => {
  const b = $('#brush'), on = brushing() && e.pointerType === 'mouse' && !e.target.closest('button,#work'); b.hidden = !on; view.style.cursor = on ? 'none' : 'grab';
  if (on) { const r = stage.getBoundingClientRect(), s = brushSize() * V.k; Object.assign(b.style, { left: e.clientX - r.left + 'px', top: e.clientY - r.top + 'px', width: s + 'px', height: s + 'px' }); }
  if (!P.has(e.pointerId) || !g) return; P.set(e.pointerId, [e.clientX, e.clientY]);
  if (g.t === 'pinch' && P.size === 2) { const [a, c] = [...P.values()], d = Math.hypot(a[0] - c[0], a[1] - c[1]), m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], r = stage.getBoundingClientRect(); V.x += m[0] - g.m[0]; V.y += m[1] - g.m[1]; zoom(d / g.d, m[0] - r.left, m[1] - r.top); g.d = d; g.m = m; }
  else if (g.t === 'brush' && O.cur) { for (const q of e.getCoalescedEvents?.() || [e]) O.cur.pts.push(...toImg(q)); paint(); }
  else if (g.t === 'pan') { V.x = e.clientX - g.x; V.y = e.clientY - g.y; V.fit = false; keep(); paint(); }
  else if (g.t === 'move') { const p = toImg(e), m = [...g.m]; m[4] += p[0] - g.p[0]; m[5] += p[1] - g.p[1]; g.moved = true; setLayer(O.sel, { m }); }
});
const up = e => {
  if (!P.delete(e.pointerId)) return; const s = O.cur; O.cur = null;
  if (g?.t === 'brush' && s) {
    if (tool === 'erase') { O.strokes.push(s); show(); }
    else if (tool === 'text') push({ layers: [...D.layers, { type: 'stroke', color: O.pen, m: [1, 0, 0, 1, 0, 0], ...s }] });
    else { const m = canvas(D.mask.width, D.mask.height), c = ctx(m); c.drawImage(D.mask, 0, 0); c.scale(m.width / D.base.width, m.height / D.base.height); c.globalCompositeOperation = O.refine < 0 ? 'destination-out' : 'source-over'; c.strokeStyle = '#000'; stroke(c, s.pts, s.size); push({ mask: m }); }
  }
  if (g?.t === 'move' && g.moved) commit(); if (P.size === 0) g = null; else if (P.size === 1) { const [q] = P.values(); g = { t: 'pan', x: q[0] - V.x, y: q[1] - V.y }; } paint();
};
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('pointerleave', () => { $('#brush').hidden = true; });
stage.addEventListener('wheel', e => { if (!D) return; e.preventDefault(); const r = stage.getBoundingClientRect(); zoom(Math.exp(-clamp(e.deltaY, -120, 120) * (e.ctrlKey ? .01 : .002)), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
stage.addEventListener('dblclick', e => { if (D && !brushing() && !e.target.closest('button')) fit(); });
{
  const s = $('#split'); const mv = e => { const r = stage.getBoundingClientRect(), a = Math.max(0, V.x), b = Math.min(stage.clientWidth, V.x + dims().width * V.k); split = clamp((e.clientX - r.left - a) / (b - a), 0, 1); paint(); };
  s.onpointerdown = e => { s.setPointerCapture(e.pointerId); s.onpointermove = mv; }; s.onpointerup = s.onpointercancel = () => { s.onpointermove = null; };
  s.onkeydown = e => { const d = { ArrowLeft: -.03, ArrowRight: .03 }[e.key]; if (d) { split = clamp(split + d, 0, 1); paint(); e.preventDefault(); } };
}
// Live edits replace the current document without a history step; commit() then records one.
let base0 = null;
function soft(p) { base0 ??= D; D = { ...D, ...p }; paint(); }
function commit() { if (!base0) return; const n = D; D = base0; base0 = null; push(n); }
function setLayer(i, p) { soft({ layers: D.layers.map((l, j) => j === i ? { ...l, ...p } : l) }); }
const mctx = ctx(canvas(2, 2));
function bounds(l) { mctx.font = fontOf(l); const r = l.text.split('\n'), w = Math.max(20, ...r.map(t => mctx.measureText(t).width)); return [w / 2 + l.size * .25, r.length * l.size * .56 + l.size * .12]; }
const inv = ([a, b, c, d, e, f], [x, y]) => { const q = a * d - b * c; x -= e; y -= f; return [(d * x - c * y) / q, (a * y - b * x) / q]; };
const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];

/* ---------- geometry ---------- */
function geo(d, op) {
  const { width: W, height: H } = d.base; let M, nw, nh;
  if (op.crop) { const [x, y, w, h] = op.crop; nw = Math.max(1, Math.round(w)); nh = Math.max(1, Math.round(h)); M = [nw / w, 0, 0, nh / h, -x * nw / w, -y * nh / h]; }
  if (op.rot) { nw = H; nh = W; M = [0, 1, -1, 0, H, 0]; }
  if (op.fh) { nw = W; nh = H; M = [-1, 0, 0, 1, W, 0]; } if (op.fv) { nw = W; nh = H; M = [1, 0, 0, -1, 0, H]; }
  if (op.tilt) { nw = W; nh = H; const r = op.tilt * Math.PI / 180, z = cover(W, H, r), c = Math.cos(r) * z, s = Math.sin(r) * z; M = [c, s, -s, c, W / 2 - c * W / 2 + s * H / 2, H / 2 - s * W / 2 - c * H / 2]; }
  const memo = new Map();
  const t = c => { if (!c) return c; if (memo.has(c)) return memo.get(c); const kx = c.width / W, ky = c.height / H, flip = !!op.rot, o = canvas(nw * (flip ? ky : kx), nh * (flip ? kx : ky)), x = ctx(o); x.scale(o.width / nw, o.height / nh); x.transform(...M); x.drawImage(c, 0, 0, W, H); memo.set(c, o); return o; };
  return { base: t(d.base), before: t(d.before), mask: t(d.mask), layers: d.layers.map(l => ({ ...l, m: mul(M, l.m) })) };
}
const scaled = (d, W, H) => d.layers.map(l => ({ ...l, m: mul([W / d.base.width, 0, 0, H / d.base.height, 0, 0], l.m) }));

/* ---------- crop frame ---------- */
const cropOn = () => D && !job && !live && !cmp && (tool === 'crop' || (tool === 'enhance' && O.goal === 'wall'));
function resetCrop(r) {
  O.ratio = r; const { width: W, height: H } = D.base; let w = W, h = H; if (r) { if (W / H > r) w = H * r; else h = W / r; } O.crop = [(W - w) / 2, (H - h) / 2, w, h]; paint();
}
function placeCrop() {
  const c = $('#crop'); c.hidden = !(cropOn() && O.crop); if (c.hidden) return; const [x, y, w, h] = O.crop;
  Object.assign(c.style, { left: V.x + x * V.k + 'px', top: V.y + y * V.k + 'px', width: w * V.k + 'px', height: h * V.k + 'px' }); c.classList.toggle('lock', !!O.ratio); const r = $('#cropsize'); if (r) r.textContent = `${nice(w)} × ${nice(h)} px`;
}
{
  const c = $('#crop'); let s = null;
  c.onpointerdown = e => { e.stopPropagation(); c.setPointerCapture(e.pointerId); s = { h: e.target.dataset.h || '', p: toImg(e), r: [...O.crop] }; };
  c.onpointermove = e => {
    if (!s) return; const p = toImg(e), dx = p[0] - s.p[0], dy = p[1] - s.p[1], { width: W, height: H } = D.base, m = Math.min(24 / V.k, W, H); let [x, y, w, h] = s.r;
    if (!s.h) { x = clamp(x + dx, 0, W - w); y = clamp(y + dy, 0, H - h); }
    else {
      let l = x, t = y, r = x + w, b = y + h;
      if (s.h.includes('w')) l = clamp(l + dx, 0, r - m); if (s.h.includes('e')) r = clamp(r + dx, l + m, W); if (s.h.includes('n')) t = clamp(t + dy, 0, b - m); if (s.h.includes('s')) b = clamp(b + dy, t + m, H);
      if (O.ratio) { const maxW = s.h.includes('w') ? r : W - l, maxH = s.h.includes('n') ? b : H - t; let nw = Math.min(Math.max(r - l, (b - t) * O.ratio), maxW, maxH * O.ratio), nh = nw / O.ratio; if (s.h.includes('w')) l = r - nw; else r = l + nw; if (s.h.includes('n')) t = b - nh; else b = t + nh; }
      x = l; y = t; w = r - l; h = b - t;
    }
    O.crop = [x, y, w, h]; placeCrop(); if (tool === 'enhance') target();
  };
  c.onpointerup = c.onpointercancel = () => { s = null; };
}

/* ---------- jobs ---------- */
async function work(fn, title) {
  const ab = new AbortController(); job = ab; const w = $('#work'); w.hidden = false; panel.inert = $('#rail').inert = true;
  const say = (t, f, left) => { $('#w-t').textContent = t; $('#w-l').textContent = left != null && left > 1 ? `About ${secs(left)} left` : f != null ? `${Math.round(f * 100)}%` : 'This can take a few seconds'; $('.pb').classList.toggle('any', f == null); $('#w-b').style.width = f != null ? f * 100 + '%' : ''; };
  say(title, null); $('#w-x').onclick = () => ab.abort(); sync();
  try { await pause(); const r = await Promise.race([fn({ say, signal: ab.signal }), new Promise((_, j) => ab.signal.addEventListener('abort', () => j(new ai.Cancelled())))]); return r; }
  catch (e) { if (!(e instanceof ai.Cancelled)) { console.error(e); toast(e instanceof UserError ? e.message : 'The AI stopped on this image. Try a smaller size.', true); } return null; }
  finally { job = null; w.hidden = true; panel.inert = $('#rail').inert = false; }
}
function plan() {
  const { width: W, height: H } = D.base, s = { x1: 1, x2: 2, x4: 4, x8: 8 }[O.goal];
  if (s) { const k = Math.min(1, Math.sqrt(MAXPX / (W * s * H * s))); return { w: Math.round(W * s * k), h: Math.round(H * s * k), px: s > 4 ? W * H * (1 + s * s * k * k / 16) : W * H, cut: k < 1 }; }
  const [, w, h] = WALLS[O.wall], cw = O.crop?.[2] || W, z = w / cw; return { w, h, wall: true, small: z <= 1, px: z > 4 ? (cw * cw * h / w) + w * h / 16 : cw * cw * h / w };
}
async function runEnhance() {
  const p = plan(), d0 = D; let g0 = D; if (p.wall) g0 = { ...D, ...geo(D, { crop: O.crop }) };
  if (p.small) { push({ ...g0, base: resized(g0.base, p.w, p.h), layers: scaled(g0, p.w, p.h) }); O.goal = 'x2'; setTool('enhance'); fit(); return toast(`This picture was already large. It is now cropped to ${nice(p.w)} × ${nice(p.h)} px.`); }
  cmp = false;
  const out = await work(o => ai.enhance(g0.base, p.w, p.h, { model: O.model, dn: O.dn }, { ...o, live: c => { if (!job || o.signal.aborted) return; if (live?.out !== c) { live = { out: c, under: g0.base }; fit(); sync(); } else paint(); } }), 'Starting');
  live = null; D = d0;
  if (!out) { fit(); sync(); return; }
  O.crop = null; O.done = [out.width, out.height]; push({ base: out, before: g0.before, mask: g0.mask, layers: scaled(g0, out.width, out.height) }); O.wasWall = p.wall; O.goal = 'done'; cmp = true; split = .5; fit(); show(); sync(); toast(`Done: ${nice(out.width)} × ${nice(out.height)} px`);
}
async function runMatte() {
  const m = await work(o => ai.matte(D.base, o), 'Starting'); if (!m) return sync();
  const { width: W, height: H } = D.base, k = Math.min(1, 1600 / Math.max(W, H)); cmp = false; push({ mask: resized(m, W * k, H * k), bg: D.bg.type === 'none' ? { type: 'none' } : D.bg }); show();
}
function strokeMask(grow = 1) { const h = canvas(D.base.width, D.base.height), c = ctx(h); c.strokeStyle = '#000'; for (const s of O.strokes) stroke(c, s.pts, s.size * grow); return h; }
function boxes() {
  let b = O.strokes.map(s => { let a = 1e9, c = 1e9, d = -1e9, e = -1e9; for (let i = 0; i < s.pts.length; i += 2) { a = Math.min(a, s.pts[i]); d = Math.max(d, s.pts[i]); c = Math.min(c, s.pts[i + 1]); e = Math.max(e, s.pts[i + 1]); } const r = s.size / 2 + 2; return [a - r, c - r, d + r, e + r]; });
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const p = b[i], q = b[j], m = .25 * Math.max(p[2] - p[0], p[3] - p[1], q[2] - q[0], q[3] - q[1]); if (p[0] < q[2] + m && q[0] < p[2] + m && p[1] < q[3] + m && q[1] < p[3] + m) { b[i] = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])]; b.splice(j, 1); i = -1; break; } }
  const { width: W, height: H } = D.base; return b.map(([a, c, d, e]) => { a = clamp(a, 0, W); c = clamp(c, 0, H); return [a, c, clamp(d, 0, W) - a, clamp(e, 0, H) - c]; }).filter(q => q[2] > 0 && q[3] > 0);
}
async function runErase() {
  const bx = boxes(); if (!bx.length) return; let out;
  if (O.mode === 'ai') { const h = strokeMask(1.12); out = await work(o => ai.erase(D.base, h, bx, o), 'Starting'); if (!out) return sync(); }
  else {
    const b = D.base, h = strokeMask(), t = canvas(b.width, b.height), c = ctx(t); c.drawImage(h, 0, 0); c.globalCompositeOperation = 'source-in';
    const n = O.mode === 'px' ? 46 : 70, k = n / Math.max(b.width, b.height), s = resized(b, Math.max(2, b.width * k), Math.max(2, b.height * k)); c.imageSmoothingEnabled = O.mode !== 'px'; c.drawImage(s, 0, 0, b.width, b.height);
    out = canvas(b.width, b.height); const o = ctx(out); o.drawImage(b, 0, 0); o.drawImage(t, 0, 0);
  }
  O.strokes = []; push({ base: out }); show();
}

/* ---------- panels ---------- */
const chip = (label, on, fn, small, dis) => { const b = el('button', { className: 'chip', onclick: fn, disabled: !!dis }); b.setAttribute('aria-pressed', !!on); b.append(label); if (small) b.append(el('small', { textContent: small })); return b; };
const box = (title, ...k) => { const d = el('div'); if (title) d.append(el('h3', { textContent: title })); d.append(...k.filter(Boolean)); return d; };
const chips = (eq, ...k) => el('div', { className: 'chips' + (eq ? ' eq' : '') }, ...k);
const wide = (...k) => { const d = chips(true, ...k); d.classList.add('wide'); return d; };
const four = (...k) => el('div', { className: 'chips four' }, ...k);
const p = t => el('p', { textContent: t });
export function slider(label, v, a, b, on, { done, fmt = x => x, step = 1, zero } = {}) {
  const i = el('input', { type: 'range', min: a, max: b, step, value: v, id: 's-' + label.replace(/\W+/g, '-') }), o = el('output', { textContent: fmt(v) }), l = el('label', { textContent: label, htmlFor: i.id });
  const f = () => { const z = a < 0 ? -a / (b - a) * 100 : 0, w = (i.value - a) / (b - a) * 100; i.style.setProperty('--s', Math.min(z, w) + '%'); i.style.setProperty('--f', Math.max(z, w) + '%'); }; f(); i.oninput = () => { f(); o.textContent = fmt(+i.value); on(+i.value); }; i.onchange = () => done?.(+i.value);
  if (zero != null) i.ondblclick = () => { i.value = zero; i.oninput(); i.onchange(); };
  return el('div', { className: 'sl' }, l, o, i);
}
const btn = (label, cls, fn, ic) => { const b = el('button', { className: 'btn ' + cls, onclick: fn }); if (ic) b.innerHTML = icon(ic); b.append(label); return b; };
export function colors(cur, list, fn) {
  const d = el('div', { className: 'sw' }); for (const c of list) { const b = el('button', { onclick: () => { fn(c, true); $$('button', d).forEach(x => x.setAttribute('aria-pressed', x === b)); } }); b.style.setProperty('--c', c); b.ariaLabel = 'Color ' + c; b.setAttribute('aria-pressed', c === cur); d.append(b); }
  const i = el('input', { type: 'color', value: /^#/.test(cur || '') ? cur : '#ffffff', oninput: () => fn(i.value, false), onchange: () => fn(i.value, true) }); i.ariaLabel = 'Another color'; d.append(el('label', { title: 'Another color' }, i)); return d;
}
const COL = ['#ffffff', '#0b0910', '#ffd23c', '#ff5a4f', '#b57bff', '#2f7bff', '#17b890'];

function target() {
  const t = $('#goal'); if (!t) return; const q = plan(); if (O.goal === 'done') return;
  const s = q.small ? 0 : ai.estimate(q.px, O.model);
  t.textContent = `Result: ${nice(q.w)} × ${nice(q.h)} px. ` + (q.small ? 'The picture is already large enough, so it will only be cropped.' : `Takes about ${secs(s)}.`) + (q.cut ? ' Limited to the largest size this device can hold.' : '');
  $('#slow').hidden = !(s > 150);
}
const PANELS = {
  enhance() {
    if (O.goal === 'done') { const [w, h] = O.done; return [el('h2', { textContent: O.wasWall ? 'Wallpaper ready' : 'Done' }), p(`It is ${nice(w)} × ${nice(h)} px. Drag the line on the picture to compare it with the original.`), btn('Save', 'sun', () => exportDlg(), 'save'), btn('Enhance again', '', () => { O.goal = 'x2'; show(); sync(); })]; }
    const set = (k, v) => () => { O[k] = v; if (k === 'goal' || k === 'wall') { cmp = false; if (O.goal === 'wall') { const [, w, h] = WALLS[O.wall]; resetCrop(w / h); } } show(); sync(); };
    const can = s => D.base.width * D.base.height * s * s <= MAXPX * 1.35, gpu = ai.isGPU();
    if (O.goal === 'wall' && !O.crop) { const [, w, h] = WALLS[O.wall]; resetCrop(w / h); }
    return [el('h2', { textContent: 'Enhance with AI' }),
    box('Size', four(chip('1×', O.goal === 'x1', set('goal', 'x1')), chip('2×', O.goal === 'x2', set('goal', 'x2'), null, !can(2)), chip('4×', O.goal === 'x4', set('goal', 'x4'), null, !can(4)), chip('8×', O.goal === 'x8', set('goal', 'x8'), null, !can(8)), chip('Wallpaper', O.goal === 'wall', set('goal', 'wall'), 'exactly the size of a screen'))),
    O.goal === 'wall' && box('For which screen', wide(...Object.entries(WALLS).map(([k, [n, w, h]]) => chip(n, O.wall === k, set('wall', k), `${w} × ${h}`))), Object.assign(p('Drag the frame over the part you want to keep.'), { style: 'margin-top:10px' })),
    box('Type of picture', chips(true, chip('Photo', O.model !== 'anime', set('model', 'gen')), chip('Drawing, anime', O.model === 'anime', set('model', 'anime')))),
    O.model !== 'anime' && box('Quality', chips(true, chip('Fast', O.model === 'gen', set('model', 'gen')), chip('Best', O.model === 'plus', set('model', 'plus'), gpu ? 'slower' : 'needs a GPU', !gpu))),
    O.model === 'gen' && slider('Reduce noise', Math.round(O.dn * 100), 0, 100, v => { O.dn = v / 100; }, { fmt: v => v + '%', step: 10 }),
    el('div', { style: 'display:grid;gap:10px' }, btn(O.goal === 'wall' ? 'Make wallpaper' : 'Enhance', 'ai', runEnhance, 'star'), el('p', { id: 'goal' }), el('p', { id: 'slow', className: 'note', hidden: true, textContent: gpu ? 'This size takes a while. Choose Fast or a smaller size to speed it up.' : 'The graphics chip is not available here, so the processor does the work. Choose a smaller size to speed it up.' }))];
  },
  adjust() {
    const G = { Light: [['ev', 'Exposure'], ['con', 'Contrast'], ['hi', 'Highlights'], ['sh', 'Shadows']], Color: [['temp', 'Warmth'], ['tint', 'Tint'], ['sat', 'Saturation'], ['vib', 'Vibrance']], Detail: [['cla', 'Clarity'], ['sharp', 'Sharpness', 0], ['nr', 'Noise reduction', 0]], Effects: [['fade', 'Fade', 0], ['vig', 'Vignette', 0], ['grain', 'Grain', 0]] };
    return [el('h2', { textContent: 'Adjust' }), el('div', { className: 'row' }, btn('Auto', '', () => { push({ adj: auto(D.base) }); show(); }, 'star'), btn('Reset', '', () => { push({ adj: { ...ZERO } }); show(); })),
    el('div', {}, ...Object.entries(G).map(([n, l]) => { const d = el('details', { open: !!O.openers[n] }, el('summary', { textContent: n }), ...l.map(([k, t, a = -100]) => slider(t, D.adj[k], a, 100, v => soft({ adj: { ...D.adj, [k]: v } }), { done: commit, zero: 0 }))); d.ontoggle = () => { O.openers[n] = d.open; }; return d; })), p('Double-click a slider to set it back to zero.')];
  },
  filter() {
    const k = 150 / Math.min(D.base.width, D.base.height), th = resized(D.base, Math.max(150, D.base.width * k), Math.max(150, D.base.height * k)), sq = canvas(150, 150); ctx(sq).drawImage(th, (150 - th.width) / 2, (150 - th.height) / 2);
    const f = el('div', { className: 'filters' }, ...FILTERS.map(([n], i) => { const c = canvas(150, 150); ctx(c).drawImage(adjust(sq, merged(D.adj, i)), 0, 0); const b = el('button', { onclick: () => { push({ filter: i, fk: i ? D.fk : 1 }); show(); } }, c, n); b.setAttribute('aria-pressed', D.filter === i); return b; }));
    return [el('h2', { textContent: 'Filters' }), D.filter ? slider('Strength', Math.round(D.fk * 100), 0, 150, v => soft({ fk: v / 100 }), { done: commit, fmt: v => v + '%' }) : p('Pick one, then set how strong it is.'), f];
  },
  crop() {
    const { width: W, height: H } = D.base, R = [['Free', null], ['Original', W / H], ['1:1', 1], ['4:5', .8], ['9:16', 9 / 16], ['16:9', 16 / 9], ['3:2', 1.5], ['4:3', 4 / 3], ['A4', 210 / 297]];
    if (!O.crop) resetCrop(null); const ap = o => () => { push(geo(D, o)); O.crop = null; O.rn = null; fit(); show(); };
    const w = el('input', { className: 'fld', type: 'number', min: 1, max: 12000, value: W, id: 'rs-w' }), h = el('input', { className: 'fld', type: 'number', min: 1, max: 12000, value: H, id: 'rs-h' }); w.ariaLabel = 'Width in pixels'; h.ariaLabel = 'Height in pixels'; w.oninput = () => { h.value = Math.round(w.value * H / W) || ''; }; h.oninput = () => { w.value = Math.round(h.value * W / H) || ''; };
    return [el('h2', { textContent: 'Crop and rotate' }), box('Shape', chips(true, ...R.map(([n, r]) => chip(n, O.rn === n || (!O.rn && n === 'Free'), () => { O.rn = n; resetCrop(r); show(); })))),
    el('div', { style: 'display:grid;gap:8px' }, btn('Crop', 'sun', () => ap({ crop: O.crop })(), 'crop'), el('p', { id: 'cropsize' })),
    box('Turn', el('div', { className: 'row' }, btn('90°', '', ap({ rot: 1 }), 'rot'), btn('', '', ap({ fh: 1 }), 'fliph'), btn('', '', ap({ fv: 1 }), 'flipv'))),
    slider('Straighten', 0, -20, 20, v => { tilt = v; paint(); }, { step: .5, fmt: v => v + '°', done: v => { tilt = 0; if (v) ap({ tilt: v })(); } }),
    box('Resize', el('div', { className: 'row', style: 'align-items:center;flex-wrap:nowrap' }, w, '×', h, btn('Apply', '', () => { let a = clamp(Math.round(+w.value) || W, 1, 12000), b = clamp(Math.round(+h.value) || H, 1, 12000); if (a * b > MAXPX) return toast('That is too large for this device. Choose a smaller size.', true); push({ base: resized(D.base, a, b), layers: scaled(D, a, b) }); O.crop = null; fit(); show(); })), Object.assign(p('To make a picture bigger without blur, use Enhance.'), { style: 'margin-top:9px' }))];
  },
  bg() {
    if (!D.mask) return [el('h2', { textContent: 'Remove the background' }), p('The AI finds the subject and cuts it out. Then you choose what goes behind it.'), btn('Remove background', 'ai', runMatte, 'star'), ...(/desktop|android/.test(BUILD) ? [] : [p('The first time, this downloads a 61 MB model.')])];
    const b = D.bg, set = (o, c = true) => { if (c) { soft({ bg: { ...o } }); commit(); show(); } else soft({ bg: { ...o } }); };
    const gr = el('div', { className: 'sw' }, ...GRADS.map((c, i) => { const x = el('button', { onclick: () => set({ type: 'grad', i }) }); x.style.setProperty('--c', `linear-gradient(150deg,${c})`); x.ariaLabel = 'Gradient ' + (i + 1); x.setAttribute('aria-pressed', b.type === 'grad' && b.i === i); return x; }));
    return [el('h2', { textContent: 'Background' }), chips(true, chip('Transparent', b.type === 'none', () => set({ type: 'none' })), chip('Blurred', b.type === 'blur', () => set({ type: 'blur', amt: 45 })), chip('My picture', b.type === 'img', async () => { const [f] = await pick(); if (f) try { set({ type: 'img', img: fitPx(await decode(f), 9e6) }); } catch (e) { toast(e.message, true); } })),
    b.type === 'blur' && slider('Blur', b.amt, 5, 100, v => set({ type: 'blur', amt: v }, false), { done: commit }),
    box('Color', colors(b.type === 'color' ? b.color : null, COL, (c, d) => { set({ type: 'color', color: c }, false); if (d) commit(); })), box('Gradient', gr),
    box('Fix the edges with a brush', chips(true, chip('Off', !O.refine, () => { O.refine = 0; show(); }), chip('Add', O.refine > 0, () => { O.refine = 1; show(); }), chip('Remove', O.refine < 0, () => { O.refine = -1; show(); }))), !!O.refine && slider('Brush size', O.brush, 8, 200, v => { O.brush = v; }),
    btn('Bring the background back', '', () => { O.refine = 0; push({ mask: null, bg: { type: 'none' } }); show(); })];
  },
  erase() {
    const n = O.strokes.length;
    return [el('h2', { textContent: 'Erase' }), chips(true, ...[['ai', 'Remove', 'with AI'], ['px', 'Pixelate', 'hide it'], ['blur', 'Blur', 'hide it']].map(([k, t, s]) => chip(t, O.mode === k, () => { O.mode = k; show(); }, s))),
    p(O.mode === 'ai' ? 'Paint over what should disappear: an object, a wire, a date stamp. The AI fills in what was behind it.' : 'Paint over what you want to hide: a face, a number plate, an address.'), slider('Brush size', O.brush, 8, 200, v => { O.brush = v; }),
    btn(O.mode === 'ai' ? 'Erase the painted area' : 'Hide the painted area', 'ai', runErase, 'erase'), btn('Clear the paint', '', () => { O.strokes = []; show(); paint(); })].map((b, i) => { if (i > 3) b.disabled = !n; return b; });
  },
  text() {
    const l = O.sel != null && D.layers[O.sel]; const add = () => { const { width: W, height: H } = D.base; O.draw = false; push({ layers: [...D.layers, { type: 'text', text: 'Your text', font: 'Geologica', size: Math.round(Math.min(W, H) / 8), color: '#ffffff', style: 'shadow', m: [1, 0, 0, 1, W / 2, H / 2] }] }); O.sel = D.layers.length - 1; show(); $('#t-in')?.select(); };
    const out = [el('h2', { textContent: 'Text and draw' }), chips(true, chip('Text', !O.draw, () => { O.draw = false; show(); }), chip('Brush', O.draw, () => { O.draw = true; O.sel = null; show(); }))];
    if (O.draw) return [...out, p('Draw right on the picture. Undo removes the last line.'), box('Color', colors(O.pen, COL, c => { O.pen = c; })), slider('Thickness', O.penSize, 2, 80, v => { O.penSize = v; })];
    out.push(btn('Add text', 'sun', add, 'plus')); if (!l) return [...out, p(D.layers.some(x => x.type === 'text') ? 'Tap a text on the picture to change it, or drag it to move it.' : 'Your text appears in the middle. Drag it where you want it.')];
    const i = O.sel, t = el('textarea', { className: 'fld', id: 't-in', value: l.text, rows: 2, oninput: () => setLayer(i, { text: t.value }), onchange: commit }); t.ariaLabel = 'Your text';
    const f = el('select', { className: 'fld', id: 't-font', onchange: async () => { await document.fonts.load(fontOf({ ...l, font: f.value }), 'ăĂ aA').catch(() => { }); setLayer(i, { font: f.value }); commit(); } }, ...FONTS.map(n => el('option', { value: n, textContent: n, selected: n === l.font }))); f.ariaLabel = 'Font';
    const ang = Math.round(Math.atan2(l.m[1], l.m[0]) * 180 / Math.PI), m = Math.min(D.base.width, D.base.height), z = Math.hypot(l.m[0], l.m[1]);
    return [...out, t, f, slider('Size', Math.round(l.size * z / m * 100), 2, 60, v => setLayer(i, { size: v / 100 * m / z }), { done: commit, fmt: v => v + '%' }), slider('Angle', ang, -180, 180, v => { const q = D.layers[i].m, r = v * Math.PI / 180; setLayer(i, { m: [Math.cos(r) * z, Math.sin(r) * z, -Math.sin(r) * z, Math.cos(r) * z, q[4], q[5]] }); }, { done: commit, fmt: v => v + '°', zero: 0 }),
    box('Color', colors(l.color, COL, (c, d) => { setLayer(i, { color: c }); if (d) commit(); })), box('Style', chips(true, ...[['plain', 'Plain'], ['shadow', 'Shadow'], ['line', 'Outline'], ['box', 'Label']].map(([k, n]) => chip(n, l.style === k, () => { setLayer(i, { style: k }); commit(); show(); })))), btn('Delete text', '', () => { O.sel = null; push({ layers: D.layers.filter((_, j) => j !== i) }); show(); }, 'trash')];
  }
};
function show() {
  const y = panel.scrollTop, same = panel.dataset.t === tool; panel.dataset.t = tool;
  if (!D) { const [a, b] = EMPTY[tool]; $('#e-t').textContent = a; $('#e-d').textContent = b; panel.replaceChildren(); return; }
  panel.replaceChildren(...PANELS[tool]().filter(Boolean)); if (same) panel.scrollTop = y; else panel.scrollTop = 0; if (tool === 'enhance') target(); placeCrop();
  if (tool === 'crop') { const [a, b] = $$('.row .btn', panel).slice(1, 3); a.ariaLabel = a.title = 'Flip left to right'; b.ariaLabel = b.title = 'Flip top to bottom'; }
}
export function setTool(t) {
  if (job) return; if (base0) commit(); if (t !== tool) { O.strokes = []; O.refine = 0; O.crop = null; O.rn = null; O.sel = null; if (t === 'crop' || t === 'erase' || t === 'text') cmp = false; if (O.goal === 'done') O.goal = 'x2'; } if (t === 'enhance' && tool !== 'enhance') O.crop = null;
  tool = t; $$('#rail button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t)); $('#b-cmp').setAttribute('aria-pressed', cmp); show(); paint();
}
function toggleCmp() { cmp = !cmp; $('#b-cmp').setAttribute('aria-pressed', cmp); paint(); }

/* ---------- save ---------- */
const X = { type: 'png', q: 92, w: 0 };
async function exportDlg() {
  if (!D || job) return; if (base0) commit(); O.sel = null; await document.fonts.ready; const d = $('#dlg'), clear = D.mask && D.bg.type === 'none'; let img = full(D), blob = null, n = 0; X.w = img.width; if (clear && X.type === 'jpg') X.type = 'png'; if (!clear && X.type === 'png' && img.width * img.height > 3e6) X.type = 'jpg';
  const nm = el('input', { className: 'fld', value: name + (at ? '-limpede' : ''), id: 'x-name' }); nm.ariaLabel = 'File name'; const info = p('Working out the file size'), okb = btn('Save', 'sun big', async () => { okb.disabled = true; const b = await blob; if (b && await save(b, `${nm.value.trim() || 'image'}.${X.type}`)) d.close(); okb.disabled = false; }, 'save'); okb.setAttribute('autofocus', '');
  const wb = window.LimpedeAndroid && btn('Set as wallpaper', 'big', async () => { wb.disabled = true; const ok = await toPhone(await encode(img, 'jpg', .95), 'wallpaper.jpg', true); wb.disabled = false; toast(ok ? 'Wallpaper set' : 'The wallpaper could not be set. Save the picture and set it from your gallery.', !ok); if (ok) d.close(); }, 'wall');
  const make = () => { const k = ++n; info.textContent = 'Working out the file size'; const c = X.w < img.width ? resized(img, X.w, img.height * X.w / img.width) : img; blob = encode(c, X.type, X.q / 100); blob.then(b => { if (k === n) info.textContent = `${nice(c.width)} × ${nice(c.height)} px, ${size(b.size)}`; }, e => { if (k === n) info.textContent = e.message; }); };
  const body = () => {
    const F = [['jpg', 'JPG', 'small'], ['png', 'PNG', 'lossless'], ['webp', 'WebP', 'for the web'], ['pdf', 'PDF', 'document']], S = [['Full', img.width], ['4K', 3840], ['Full HD', 1920], ['Web', 1200]].filter(([, w], i) => !i || w < img.width);
    d.replaceChildren(el('form', { method: 'dialog', onsubmit: e => e.preventDefault() }, el('h2', { textContent: 'Save image' }), nm, box('Format', chips(true, ...F.map(([k, t, s]) => chip(t, X.type === k, () => { X.type = k; body(); make(); }, s)))), clear && ['jpg', 'pdf'].includes(X.type) ? Object.assign(p('This format has no transparency, so the background turns white.'), { className: 'note' }) : '', X.type !== 'png' ? slider('Quality', X.q, 30, 100, v => { X.q = v; }, { fmt: v => v + '%', done: make }) : '', S.length > 1 ? box('Size', chips(true, ...S.map(([t, w]) => chip(t, X.w === w, () => { X.w = w; body(); make(); }, `${nice(w)} px`)))) : '', info, wb || '', el('div', { className: 'row' }, btn('Cancel', 'big', () => d.close()), okb)));
  };
  body(); make(); d.showModal();
}
export async function encode(c, type, q = .92) {
  if (type === 'png') return toBlob(c, 'image/png'); if (type === 'webp') { const b = await toBlob(c, 'image/webp', q); if (b.type !== 'image/webp') throw new UserError('This browser cannot save WebP. Choose JPG or PNG.'); return b; }
  const o = canvas(c.width, c.height), x = ctx(o); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 0, 0); const j = await toBlob(o, 'image/jpeg', q); if (type === 'jpg') return j;
  return imagesToPdf([o], { page: 'fit', q });
}

export function start() {
  $('#rail').append(...TOOLS.map(([k, i, t]) => { const b = el('button', { innerHTML: icon(i) + `<span>${t}</span>`, onclick: () => { location.hash = HASH[k]; } }); b.dataset.t = k; return b; }));
  $('#b-undo').onclick = () => go(at - 1); $('#b-redo').onclick = () => go(at + 1); $('#b-cmp').onclick = toggleCmp; $('#b-new').onclick = choose; $('#b-save').onclick = exportDlg;
  $('#e-b').onclick = choose; $('#z-in').onclick = () => zoom(1.4); $('#z-out').onclick = () => zoom(1 / 1.4); $('#z-val').onclick = fit;
  $('#dlg').onclick = e => { if (e.target.id === 'dlg') e.target.close(); };
  const ro = new ResizeObserver(() => V.fit ? fit() : paint()); ro.observe(stage);
  addEventListener('keydown', e => {
    if ($('#app').hidden || $('#ed').hidden || !D || /TEXTAREA|SELECT/.test(e.target.tagName) || (e.target.tagName === 'INPUT' && e.target.type !== 'range') || $('#dlg').open) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
    if (c && k === 'z') { e.preventDefault(); go(at + (e.shiftKey ? 1 : -1)); } else if (c && k === 'y') { e.preventDefault(); go(at + 1); } else if (c && k === 's') { e.preventDefault(); exportDlg(); } else if (c) return;
    else if (k === '+' || k === '=') zoom(1.25); else if (k === '-') zoom(.8); else if (k === '0') fit(); else if (k === '[') { O.brush = Math.max(8, O.brush - 8); show(); } else if (k === ']') { O.brush = Math.min(200, O.brush + 8); show(); }
    else if ((k === 'delete' || k === 'backspace') && O.sel != null) { const i = O.sel; O.sel = null; push({ layers: D.layers.filter((_, j) => j !== i) }); show(); }
  });
  ai.detect().then(() => D && show()); setTool('enhance'); sync();
}
