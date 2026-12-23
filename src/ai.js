import { canvas, ctx, resized, clamp, store, pause, UserError, BUILD, LOCAL } from './util.js';

// Model weights are kept as JSON lists of base64 strings; the number is each file's size in bytes.
const FILES = { gen: [["models/gen.json", 3301047]], wdn: [["models/wdn.json", 3301019]], anime: [["models/anime.json", 1692347]], plus: [["models/plus-1.json", 20972803], ["models/plus-2.json", 1796879]], migan: [["models/migan.json", 9388479]], "ocr-ron": [["models/ocr-ron.json", 2256359]], "ocr-eng": [["models/ocr-eng.json", 3937411]], "ocr-rus": [["models/ocr-rus.json", 3573023]], isnet: [["models/isnet-1.json", 20972803], ["models/isnet-2.json", 20972803], ["models/isnet-3.json", 19093011]] };
const WASM = { gpu: ['lib/ort-gpu.wasm', 23824254], cpu: ['lib/ort-cpu.wasm', 11905541] };
export class Cancelled extends Error { }
const NET = 'The AI model did not download. Check your connection and try again.';

let mode, pool = [], wasm, n = 0; const parts = {};
export async function detect() {
  if (mode) return mode;
  let gpu = false;
  try { const a = navigator.gpu && await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); gpu = !!a && !(a.isFallbackAdapter || a.info?.isFallbackAdapter) && a.limits.maxStorageBufferBindingSize >= 128e6; } catch { }
  if (/cpu/.test(location.hash) || store.get('gpuBad')) gpu = false;
  return mode ??= gpu ? 'gpu' : 'cpu';
}
export const isGPU = () => mode === 'gpu';

const decodeText = t => {
  const l = JSON.parse(t), n = l.reduce((s, x) => s + x.length / 4 * 3 - (x.endsWith('==') ? 2 : x.endsWith('=') ? 1 : 0), 0), out = new Uint8Array(n); let o = 0;
  for (const x of l) { const b = atob(x); for (let i = 0; i < b.length; i++) out[o++] = b.charCodeAt(i); }
  return out;
};
// Downloads once, then keeps the decoded bytes in the browser.
async function grab(list, tick) {
  if (LOCAL) return LOCAL.grab(list, tick).catch(() => { throw new UserError(NET); });
  const total = list.reduce((s, f) => s + f[1], 0); let got = 0; const bufs = [];
  let box; if (!/desktop|android/.test(BUILD)) try { box = await caches.open('limpede-1'); } catch { }
  for (const [url, len] of list) {
    let hit; try { hit = await box?.match(url); } catch { }
    if (hit) { bufs.push(new Uint8Array(await hit.arrayBuffer())); got += len; tick?.(got / total); continue; }
    let r; try { r = await fetch(url); } catch { throw new UserError(NET); } if (!r.ok) throw new UserError(NET);
    let raw = new Uint8Array(len), o = 0; const rd = r.body.getReader();
    try { for (; ;) { const { done, value } = await rd.read(); if (done) break; raw.set(value, o); o += value.length; got += value.length; tick?.(got / total); } } catch { throw new UserError(NET); }
    if (o !== len) throw new UserError(NET);
    if (url.endsWith('.json')) raw = decodeText(new TextDecoder().decode(raw));
    bufs.push(raw); try { await box?.put(url, new Response(raw)); } catch { }
  }
  if (bufs.length === 1) return bufs[0].buffer;
  const all = new Uint8Array(bufs.reduce((s, b) => s + b.length, 0)); let o = 0; for (const b of bufs) { all.set(b, o); o += b.length; } return all.buffer;
}
export const asset = (name, tick) => grab(FILES[name], tick);

let script;
function worker() {
  const w = LOCAL ? new Worker(script) : new Worker('js/ai-worker.js', { type: 'module' }), wait = {};
  w.onmessage = ({ data }) => { const p = wait[data.id]; delete wait[data.id]; data.ok ? p.r(data) : p.j(new Error(data.error)); };
  w.onerror = e => { for (const k in wait) { wait[k].j(new Error(e.message || 'worker')); delete wait[k]; } };
  return { key: null, call: (m, tr) => new Promise((r, j) => { m.id = ++n; wait[m.id] = { r, j }; w.postMessage(m, tr || []); }), kill: () => { w.terminate(); for (const k in wait) { wait[k].j(new Cancelled()); delete wait[k]; } } };
}
export function stop() { pool.forEach(w => w.kill()); pool = []; }

// say(text, fraction|null) reports real progress.
async function ready(name, dn, want, say) {
  await detect();
  const need = [name, ...(name === 'gen' && dn < 1 ? ['wdn'] : [])];
  const list = need.filter(k => !parts[k]).flatMap(k => FILES[k]);
  if (!wasm) list.push(WASM[mode]);
  if (list.length) {
    const sum = list.reduce((s, f) => s + f[1], 0); let base = 0;
    const step = async files => { const len = files.reduce((s, f) => s + f[1], 0); const b = await grab(files, f => say(/desktop|android/.test(BUILD) ? 'Getting the AI ready' : `Getting the AI ready (${Math.round(sum / 1e6)} MB, first time only)`, (base + f * len) / sum)); base += len; return b; };
    for (const k of need) if (!parts[k]) parts[k] = await step(FILES[k]);
    if (!wasm) wasm = await step([WASM[mode]]);
  }
  say('Starting the model', null); if (LOCAL) script = await LOCAL.script('ai-' + mode);
  const count = mode === 'gpu' ? 1 : Math.min(want, clamp((navigator.hardwareConcurrency || 4) - 1, 1, 6));
  while (pool.length < count) { const w = worker(); pool.push(w); w.up = w.call({ cmd: 'init', gpu: mode === 'gpu', wasm }); }
  const key = name + (name === 'gen' ? ':' + dn : '');
  const p = {}; for (const k of need) p[k] = parts[k];
  await Promise.all(pool.slice(0, count).map(async w => { await w.up; if (w.key !== key) { w.key = null; await w.call({ cmd: 'load', key, name, parts: p, dn }); w.key = key; } }));
  return { key, workers: pool.slice(0, count) };
}
async function guarded(job) {
  try { return await job(); }
  catch (e) {
    if (e instanceof Cancelled || e.message === NET || mode !== 'gpu') throw e;
    // The graphics card could not run it: carry on with the processor.
    console.warn('GPU:', e.message); stop(); mode = 'cpu'; wasm = null; script = null; store.set('gpuBad', 1); return job();
  }
}

export function estimate(px, model) {
  const v = store.get('speed', {})[(mode || 'cpu') + model];
  const guess = mode === 'gpu' ? { gen: 4e5, anime: 7e5, plus: 5e4 } : { gen: 9e3, anime: 17e3, plus: 500 };
  const k = mode === 'gpu' ? 1 : clamp((navigator.hardwareConcurrency || 4) - 1, 1, 6);
  return px / (v || guess[model] * k);
}

// One pass of the x4 network, tile by tile. Each tile is drawn straight at its final size, so nothing larger is kept.
async function pass(src, W, H, { model, dn }, say, live, dead) {
  const gpu = mode === 'gpu', T = gpu ? (model === 'plus' ? 192 : 256) : 160, P = gpu ? 16 : 12, C = T - 2 * P;
  const w = src.width, h = src.height, nx = Math.ceil(w / C), ny = Math.ceil(h / C), sx = W / w, sy = H / h;
  const { key, workers } = await ready(model, dn, nx * ny, say);
  const px = ctx(src, { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  let alpha = false; for (let i = 3; i < px.length; i += 4 * 7) if (px[i] < 255) { alpha = true; break; }
  const out = canvas(W, H), o = ctx(out); live?.(out);
  const jobs = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) jobs.push([i, j]);
  // from the middle outwards: the subject clears up first
  jobs.sort((a, b) => Math.hypot((a[0] + .5) / nx - .5, (a[1] + .5) / ny - .5) - Math.hypot((b[0] + .5) / nx - .5, (b[1] + .5) / ny - .5));
  const total = jobs.length; let done = 0, t0 = 0, first = true;
  say('Rebuilding detail', 0);
  const run = async wk => {
    while (jobs.length) {
      if (dead()) throw new Cancelled();
      const [i, j] = jobs.shift(), x0 = i * C - P, y0 = j * C - P, N = T * T, d = new Float32Array(3 * N); let m0 = 0;
      for (let y = 0, k = 0; y < T; y++) { const r = clamp(y0 + y, 0, h - 1) * w; for (let x = 0; x < T; x++, k++) { const q = (r + clamp(x0 + x, 0, w - 1)) * 4; m0 += (d[k] = px[q] / 255) + (d[k + N] = px[q + 1] / 255) + (d[k + 2 * N] = px[q + 2] / 255); } }
      const { data: r } = await wk.call({ cmd: 'run', key, data: d, dims: [1, 3, T, T] }, [d.buffer]);
      if (dead()) throw new Cancelled();
      const S = T * 4, M = S * S, im = new ImageData(S, S), b = im.data;
      let m1 = 0; for (let k = 0, q = 0; k < M; k++, q += 4) { b[q] = r[k] * 255; b[q + 1] = r[k + M] * 255; b[q + 2] = r[k + 2 * M] * 255; b[q + 3] = 255; if (first) m1 += r[k] + r[k + M] + r[k + 2 * M]; }
      if (first) { first = false; if (!(Math.abs(m1 / M - m0 / N) < .35)) throw new Error('bad output'); t0 = performance.now(); } // some drivers return garbage
      const t = canvas(S, S); ctx(t).putImageData(im, 0, 0);
      const X0 = Math.round(i * C * sx), Y0 = Math.round(j * C * sy), X1 = Math.min(W, Math.round((i + 1) * C * sx)), Y1 = Math.min(H, Math.round((j + 1) * C * sy));
      o.save(); o.beginPath(); o.rect(X0, Y0, X1 - X0, Y1 - Y0); o.clip(); o.drawImage(t, x0 * sx, y0 * sy, T * sx, T * sy); o.restore();
      done++; const left = done > 1 ? (performance.now() - t0) / (done - 1) * (total - done) / 1000 : null;
      say('Rebuilding detail', done / total, left); live?.(out);
    }
  };
  await Promise.all(workers.map(run));
  if (total > 3) { const s = store.get('speed', {}); s[mode + model] = (total - 1) * C * C / ((performance.now() - t0) / 1000); store.set('speed', s); }
  if (alpha) { o.globalCompositeOperation = 'destination-in'; o.drawImage(src, 0, 0, W, H); }
  return out;
}

export async function enhance(src, W, H, opt, { say = () => { }, live, signal } = {}) {
  const dead = () => signal?.aborted; W = Math.round(W); H = Math.round(H);
  signal?.addEventListener('abort', stop, { once: true });
  await detect();
  const o = { model: opt.model === 'plus' && mode !== 'gpu' ? 'gen' : opt.model, dn: Math.round((opt.dn ?? .5) * 10) / 10 };
  return guarded(async () => {
    const s = W / src.width;
    if (s <= 4.02) return pass(src, W, H, o, say, live, dead);
    const w = Math.min(W / 4, src.width * 4), h = w * H / W;           // very small pictures get a second pass
    const mid = await pass(src, w, h, o, (t, f, l) => say(t + ', step 1 of 2', f, l), live, dead);
    return pass(mid, W, H, { ...o, dn: o.model === 'gen' ? 1 : o.dn }, (t, f, l) => say(t + ', step 2 of 2', f, l), live, dead);
  });
}

// Subject mask (IS-Net). Returns a canvas whose alpha is the subject.
export async function matte(src, { say = () => { }, signal } = {}) {
  signal?.addEventListener('abort', stop, { once: true });
  await detect();
  return guarded(async () => {
    const { key, workers: [w] } = await ready('isnet', 0, 1, say);
    if (signal?.aborted) throw new Cancelled();
    const N = 1024, s = canvas(N, N), x = ctx(s, { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); x.drawImage(resized(src, Math.min(N, src.width), Math.min(N, src.height)), 0, 0, N, N);
    const p = x.getImageData(0, 0, N, N).data, d = new Float32Array(3 * N * N);
    for (let i = 0, q = 0; i < N * N; i++, q += 4) { d[i] = p[q] / 255 - .5; d[i + N * N] = p[q + 1] / 255 - .5; d[i + 2 * N * N] = p[q + 2] / 255 - .5; }
    say('Finding the subject', null);
    const { data: r } = await w.call({ cmd: 'run', key, data: d, dims: [1, 3, N, N] }, [d.buffer]);
    let a = 1, b = 0; for (const v of r) { if (v < a) a = v; if (v > b) b = v; } if (!(b > a)) throw new Error('bad output');
    const im = new ImageData(N, N); for (let i = 0; i < N * N; i++) { const v = (r[i] - a) / (b - a); im.data[i * 4 + 3] = 255 * clamp((v - .06) / .88, 0, 1); }
    const m = canvas(N, N); ctx(m).putImageData(im, 0, 0); return m;
  });
}

// Fill painted areas (MI-GAN). boxes: areas in image pixels; hole: canvas with painted alpha, same size as src.
export async function erase(src, hole, boxes, { say = () => { }, signal } = {}) {
  signal?.addEventListener('abort', stop, { once: true });
  await detect();
  return guarded(async () => {
    const { key, workers: [w] } = await ready('migan', 0, 1, say);
    const out = canvas(src.width, src.height), o = ctx(out); o.drawImage(src, 0, 0); let k = 0;
    for (const [bx, by, bw, bh] of boxes) {
      if (signal?.aborted) throw new Cancelled();
      say('Filling the erased area', k++ / boxes.length);
      const want = Math.max(bw, bh) * 1.9, S = Math.round(Math.max(want, 512));
      const cw = Math.min(S, src.width), ch = Math.min(S, src.height), X = Math.round(clamp(bx + bw / 2 - cw / 2, 0, src.width - cw)), Y = Math.round(clamp(by + bh / 2 - ch / 2, 0, src.height - ch));
      const N = 512, a = canvas(N, N), ac = ctx(a, { willReadFrequently: true }), m = canvas(N, N), mc = ctx(m, { willReadFrequently: true });
      ac.drawImage(out, X, Y, cw, ch, 0, 0, N, N); mc.drawImage(hole, X, Y, cw, ch, 0, 0, N, N);
      const p = ac.getImageData(0, 0, N, N).data, q = mc.getImageData(0, 0, N, N).data, M = N * N, d = new Float32Array(4 * M);
      for (let i = 0; i < M; i++) { const z = q[i * 4 + 3] > 20 ? 1 : 0; d[i] = .5 - z; for (let c = 0; c < 3; c++) d[i + (c + 1) * M] = z ? 0 : p[i * 4 + c] / 127.5 - 1; }
      const { data: r } = await w.call({ cmd: 'run', key, data: d, dims: [1, 4, N, N] }, [d.buffer]);
      const im = new ImageData(N, N); for (let i = 0; i < M; i++) { for (let c = 0; c < 3; c++) im.data[i * 4 + c] = r[i + c * M] * 127.5 + 127.5; im.data[i * 4 + 3] = 255; }
      const f = canvas(N, N); ctx(f).putImageData(im, 0, 0);
      const patch = canvas(cw, ch), pc = ctx(patch), soft = Math.max(1, S / 300);
      pc.filter = `blur(${soft}px)`; pc.drawImage(hole, -X, -Y); pc.filter = 'none'; pc.drawImage(hole, -X, -Y);
      pc.globalCompositeOperation = 'source-in'; pc.drawImage(f, 0, 0, cw, ch);
      o.drawImage(patch, X, Y); await pause();
    }
    return out;
  });
}
