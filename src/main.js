import { $, $$, el, icon, pick, toast, store, BUILD } from './util.js';
import { hero } from './hero.js';
import * as ed from './editor.js';
import * as cv from './convert.js';

/* Every view has its own address: #enhance, #background, #crop ... #convert, #convert-compress */
const TOOL = Object.fromEntries(Object.entries(ed.HASH).map(([k, h]) => [h, k]));
function route() {
  const h = decodeURIComponent(location.hash.slice(1)), conv = h === 'convert' || h.startsWith('convert-'), tool = TOOL[h], app = conv || !!tool;
  $$('dialog[open]').forEach(d => d.close()); closePops();
  $$('#tabbar a').forEach((a, i) => a.toggleAttribute('aria-current', i === (conv ? 2 : app ? 1 : 0))); if (app) used(h);
  $('#home').hidden = app; $('#app').hidden = !app; scrollTo(0, 0); if (!app) return;
  $('#ed').hidden = conv; $('#cv').hidden = !conv; $('#acts').hidden = $('#info').hidden = conv; $('#tab-ed').toggleAttribute('aria-current', !conv); $('#tab-cv').toggleAttribute('aria-current', conv);
  if (conv) h.length > 8 ? cv.choose(h.slice(8)) : cv.draw(); else { ed.setTool(tool); $('#tab-ed').hash = h; }
}
addEventListener('hashchange', route);
const to = h => { if (location.hash.slice(1) !== h) location.hash = h; route(); };
async function openIn(file, tool = 'enhance', wall) { to(ed.HASH[tool]); await ed.open(file, { tool, wall }); }

/* menus */
const CV = cv.CONV.map(c => [c.ic, c.t, '#convert-' + c.id]);
const link = ([i, t, h]) => { const a = el('a', { href: h, innerHTML: icon(i) }); a.append(t); return a; };
const EDIT = [['sliders', 'Adjust', '#adjust'], ['filter', 'Filters', '#filters'], ['crop', 'Crop and rotate', '#crop'], ['text', 'Text and draw', '#text']], AI = [['up', 'Enhance', '#enhance'], ['bg', 'Remove background', '#background'], ['erase', 'Erase objects', '#erase']];
const closePops = () => $$('#nav .pop').forEach(p => { p.hidden = true; p.previousSibling.setAttribute('aria-expanded', false); });
const pop = (name, items, two) => { const b = el('button', { innerHTML: name + icon('down') }), p = el('div', { className: 'pop' + (two ? ' two' : ''), hidden: true }, ...items.map(link)); b.setAttribute('aria-expanded', false); b.onclick = () => { const o = p.hidden; closePops(); p.hidden = !o; b.setAttribute('aria-expanded', o); }; return el('div', {}, b, p); };
$('#nav').append(...AI.map(([, t, h]) => el('a', { href: h, textContent: t.replace('Remove background', 'Background').replace('Erase objects', 'Erase') })), pop('Edit', EDIT), pop('Convert', CV, true));
addEventListener('pointerdown', e => { if (!e.target.closest('#nav')) closePops(); }); addEventListener('keydown', e => { if (e.key === 'Escape') closePops(); });
{
  const m = $('#menu'), x = el('button', { className: 'ic', innerHTML: icon('x'), onclick: () => m.close() }); x.ariaLabel = 'Close';
  m.append(el('div', { style: 'display:flex' }, x), el('h3', { textContent: 'AI' }), ...AI.map(link), el('h3', { textContent: 'Edit' }), ...EDIT.map(link), el('h3', { textContent: 'Convert' }), ...CV.map(link));
  m.onclick = e => { if (e.target === m || e.target.closest('a')) m.close(); }; $$('[data-menu]').forEach(b => b.onclick = () => m.showModal());
  const c = $('#credits'); $('#b-credits').onclick = () => c.showModal(); c.onclick = e => { if (e.target === c) c.close(); };
}
// Android's Back button: close what is open first.
window.limpedeBack = () => { const d = $('dialog[open]'); if (d) { d.close(); return true; } return false; };
ed.start();

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-open],[data-sample]'); if (!t) return; const now = $('#app').hidden ? 'enhance' : TOOL[location.hash.slice(1)] || 'enhance';
  if (t.dataset.sample) { to(ed.HASH[now]); return ed.sample(t.dataset.sample, { tool: now }).catch(() => toast('The sample did not load. Try again.', true)); }
  const [f] = await pick(); if (f) openIn(f, t.dataset.open || now, t.dataset.wall);
});
const inConv = () => !$('#app').hidden && $('#ed').hidden, isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
function take(files) { files = [...files]; if (!files.length) return; if (inConv()) cv.add(files); else if (files.length > 1 || isPdf(files[0])) { to(isPdf(files[0]) ? 'convert-pdf-to-images' : 'convert-format'); cv.add(files); } else openIn(files[0], $('#app').hidden ? 'enhance' : TOOL[location.hash.slice(1)]); }
let depth = 0; const has = e => e.dataTransfer?.types?.includes('Files');
addEventListener('dragenter', e => { if (has(e)) { depth++; $('#over').classList.add('on'); } }); addEventListener('dragleave', e => { if (has(e) && --depth <= 0) { depth = 0; $('#over').classList.remove('on'); } });
addEventListener('dragover', e => { if (has(e)) e.preventDefault(); }); addEventListener('drop', e => { if (!has(e)) return; e.preventDefault(); depth = 0; $('#over').classList.remove('on'); take(e.dataTransfer.files); });
addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); take(f); } });
if (!/desktop|android/.test(BUILD)) addEventListener('beforeunload', e => { if (ed.isDirty()) e.preventDefault(); });

/* phone front page: search, cards, categories */
const ALL = [...AI, ...EDIT, ...CV], WORDS = { '#enhance': 'upscale enlarge bigger sharpen unblur wallpaper 4k hd quality resolution denoise', '#background': 'transparent cut out remove png', '#erase': 'delete object watermark date wire blur pixelate hide face', '#adjust': 'brightness contrast color light saturation auto', '#filters': 'look effect black white', '#crop': 'flip straighten resize size', '#text': 'write draw brush caption', '#convert-format': 'heic jpg png webp tiff', '#convert-compress': 'smaller kb mb size', '#convert-image-to-text': 'ocr scan read copy', '#convert-favicon': 'favicon logo ico' };
function used(h) { const k = '#' + h; if (ALL.some(a => a[2] === k)) store.set('recent', [k, ...store.get('recent', []).filter(x => x !== k)].slice(0, 4)); }
{
  const f = $('#find'), box = $('#found'), show = () => {
    const q = f.value.trim().toLowerCase(), rec = store.get('recent', []).map(k => ALL.find(a => a[2] === k)).filter(Boolean);
    const l = q ? ALL.filter(a => q.split(/\s+/).every(w => (a[1] + ' ' + (WORDS[a[2]] || '')).toLowerCase().includes(w))) : rec.length ? rec : ALL.slice(0, 4);
    box.replaceChildren(el('p', { textContent: q ? l.length ? 'Tools' : 'Nothing matches. Try “bigger”, “pdf” or “background”.' : rec.length ? 'Recent' : 'Popular' }), ...l.map(link)); box.hidden = false;
  };
  f.onfocus = f.oninput = show; f.onkeydown = e => { if (e.key === 'Enter') $('a', box)?.click(); if (e.key === 'Escape') f.blur(); };
  addEventListener('pointerdown', e => { if (!e.target.closest('.row1')) { box.hidden = true; f.blur(); } }); box.onclick = () => { box.hidden = true; f.value = ''; f.blur(); };
  $('#cats').append(...[...AI, ...EDIT].map(([i, t, h]) => { const a = el('a', { className: 'cat', href: h, innerHTML: `<span>${icon(i)}</span>` }); a.append({ 'Remove background': 'Background', 'Erase objects': 'Erase', 'Crop and rotate': 'Crop', 'Text and draw': 'Text' }[t] || t); return a; }));
  $('#cards').append(...[['cat', 'Cat', '225 × 150 px'], ['flower', 'Flower', '320 × 213 px'], ['china', 'Pagoda', '320 × 213 px'], ['coffee', 'Coffee', '300 × 200 px']].map(([k, n, d]) => { const b = el('button', { className: 'card', innerHTML: `<img src="img/${k}-mic.png" alt=""><b>${n}</b><small>${d}</small><i>${icon('star')}</i>` }); b.dataset.sample = k; b.ariaLabel = `${n}, ${d}, open the sample`; return b; }));
  $('#duo').append(...['#convert-images-to-pdf', '#convert-pdf-to-images', '#convert-compress', '#convert-image-to-text'].map(h => link(CV.find(c => c[2] === h))));
  const s = $('#slides'), n = s.children.length, dots = $('#dotsx'); dots.append(...[...s.children].map((c, i) => { const b = el('button', { onclick: () => s.scrollTo({ left: i * (s.scrollWidth / n), behavior: 'smooth' }) }); b.ariaLabel = `Card ${i + 1} of ${n}`; b.setAttribute('aria-current', !i); return b; }));
  s.onscroll = () => { const i = Math.round(s.scrollLeft / (s.scrollWidth / n)); [...dots.children].forEach((d, j) => d.setAttribute('aria-current', i === j)); };
  const [, w, h] = ed.WALLS.mine; $('#sw').textContent = Math.min(w, h); $('#sh').textContent = Math.max(w, h);
}
const small = matchMedia('(max-width:760px)'), ringOn = {}, rings = () => { const k = small.matches ? '#ring2' : '#ring'; if (!ringOn[k]) { ringOn[k] = 1; hero($(k)); } }; rings(); small.addEventListener('change', rings);
route();

/* a picture shared to the Android app from the gallery */
window.limpedeShared = async () => { const u = window.LimpedeAndroid?.shared(); if (!u) return; try { const b = await (await fetch(u)).blob(); openIn(new File([b], 'shared.' + (b.type.split('/')[1] || 'jpg'), { type: b.type })); } catch { toast('The shared picture could not be opened.', true); } };
window.limpedeShared();

/* installing: from the browser on a hosted site, or from the Claude app */
if (BUILD === 'site' && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); const b = $('#install'); b.hidden = false; b.onclick = () => { b.hidden = true; e.prompt(); }; });
(async () => {
  const d = await window.claude?.use?.('desktop').catch(() => null); if (!d) return;
  if (d.app?.dock) { const im = new Image(); im.src = 'img/icon-192.png'; await im.decode(); const c = Object.assign(document.createElement('canvas'), { width: 192, height: 192 }); c.getContext('2d').drawImage(im, 0, 0); d.app.dock.setIcon(c.toDataURL('image/png')).catch(() => { }); return; }
  const s = await d.install?.state().catch(() => ''); if (s !== 'available' && s !== 'installed') return; const b = $('#install'); b.hidden = false; if (s === 'installed') b.textContent = 'Open installed app'; b.onclick = () => d.install[s === 'installed' ? 'open' : 'request']().catch(() => toast('The install did not start. Try again.', true));
})();
