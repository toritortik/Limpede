// Runs the neural networks off the main thread. One worker drives the GPU, or several share the CPU.
let ort, mode;
const sessions = {}, packs = {};

// Models are stored as integer weights plus per-channel scales (a quarter of the size). Rebuild the ONNX file here.
function unpack(buf) {
  const dv = new DataView(buf), n = dv.getUint32(4, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
  const out = new Uint8Array(h.size), bytes = h.bits / 8, base = 8 + n;
  let s = base, q = base + h.skel + (4 - h.skel % 4) % 4, o = 0;
  const spans = [];
  for (const [gap, count, scales] of h.segs) {
    out.set(new Uint8Array(buf, s, gap), o); s += gap; o += gap;
    const src = bytes === 1 ? new Int8Array(buf, q, count) : new Int16Array(buf.slice(q, q + count * 2));
    const f = new Float32Array(count), per = count / scales.length;
    for (let c = 0, i = 0; c < scales.length; c++) for (let k = 0, m = scales[c]; k < per; k++, i++) f[i] = src[i] * m;
    out.set(new Uint8Array(f.buffer), o); spans.push([o, count]);
    o += count * 4; q += count * bytes;
  }
  out.set(new Uint8Array(buf, s, base + h.skel - s), o);
  return { bytes: out, spans };
}

// Real-ESRGAN's own denoise control: mix the weights of its two "general" networks.
function mix(a, b, t) {
  const out = a.bytes.slice();
  for (const [o, n] of a.spans) {
    const x = new Float32Array(a.bytes.slice(o, o + n * 4).buffer), y = new Float32Array(b.bytes.slice(o, o + n * 4).buffer);
    for (let i = 0; i < n; i++) x[i] = x[i] * t + y[i] * (1 - t);
    out.set(new Uint8Array(x.buffer), o);
  }
  return out;
}

const cmds = {
  async init({ gpu, wasm }) {
    mode = gpu ? 'webgpu' : 'wasm';
    ort = await import(gpu ? '../lib/ort-gpu.js' : '../lib/ort-cpu.js');
    ort.env.wasm.wasmBinary = wasm;
    ort.env.wasm.numThreads = 1;
    ort.env.logLevel = 'error';
  },
  // key: session name; parts: {name: ArrayBuffer}; dn: 0..1 (1 = full denoise)
  async load({ key, name, parts, dn }) {
    if (sessions[key]) return;
    for (const k in parts) packs[k] ??= unpack(parts[k]);
    for (const k in sessions) { await sessions[k].release(); delete sessions[k]; }
    const bytes = name === 'gen' && dn < 1 ? mix(packs.gen, packs.wdn, dn) : packs[name].bytes;
    sessions[key] = await ort.InferenceSession.create(bytes, { executionProviders: [mode], graphOptimizationLevel: 'all' });
    if (name !== 'gen') for (const k in packs) if (k !== 'gen' && k !== 'wdn') delete packs[k];
  },
  async run({ key, data, dims }) {
    const s = sessions[key];
    const input = new ort.Tensor('float32', data, dims);
    const r = await s.run({ [s.inputNames[0]]: input });
    const t = r[s.outputNames[0]];
    const out = (await t.getData()).slice();
    t.dispose?.();
    return { data: out, dims: t.dims };
  }
};

let queue = Promise.resolve();
onmessage = ({ data: m }) => {
  queue = queue.then(async () => {
    try {
      const r = await cmds[m.cmd](m);
      postMessage({ id: m.id, ok: true, ...r }, r?.data ? [r.data.buffer] : []);
    } catch (e) { postMessage({ id: m.id, ok: false, error: String(e?.message || e) }); }
  });
};
