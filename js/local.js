// Lets the site run straight from a folder (double-click index.html) as well as from any web host.
// Browsers do not let a page opened from a folder read files, but they do run scripts,
// so the AI models are stored as scripts that hand over their data as zipped text.
if (!window.CSS || !CSS.supports('selector(:has(a))') || !window.DecompressionStream) document.body.innerHTML = '<p class="old">Limpede needs a newer browser. Update Chrome, Edge, Firefox or Safari.</p>';
{
  const got = {}, urls = {};
  window.limpedeData = (name, text) => { got[name] = text; };
  const folder = location.protocol === 'file:';
  const bytes = async text => {   // text -> zipped bytes -> bytes
    const b = atob(text), z = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) z[i] = b.charCodeAt(i);
    return new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  };
  const run = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); s.addEventListener('load', () => s.remove()); });
  async function read(src, tick) {
    if (folder) { await run(src); const t = got[src]; delete got[src]; if (!t) throw new Error(src); return bytes(t); }
    let box; try { box = await caches.open('limpede-1'); const hit = await box.match(src); if (hit) return new Uint8Array(await hit.arrayBuffer()); } catch { }
    const r = await fetch(src); if (!r.ok) throw new Error(src);
    const rd = r.body.getReader(), dec = new TextDecoder(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(dec.decode(value, { stream: true })); n += value.length; tick?.(n); }
    const t = parts.join(''), data = await bytes(t.slice(t.indexOf(',"') + 2, t.lastIndexOf('"')));
    try { await box?.put(src, new Response(data)); } catch { }
    return data;
  }
  window.LimpedeLocal = {
    async grab(list, tick) {
      const total = list.reduce((s, f) => s + f[1], 0) || 1, all = []; let base = 0;
      for (const [src, len] of list) { all.push(await read(src, n => tick?.(Math.min(1, (base + n) / total)))); base += len; tick?.(base / total); }
      if (all.length === 1) return all[0].buffer;
      const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0)); let o = 0; for (const a of all) { out.set(a, o); o += a.length; } return out.buffer;
    },
    script: async name => urls[name] ??= URL.createObjectURL(new Blob([await window.LimpedeLocal.grab([[`lib/${name}.data.js`, 0]])], { type: 'text/javascript' }))
  };
}
