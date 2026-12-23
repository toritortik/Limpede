import { canvas, ctx } from './util.js';
export const ZERO = { ev: 0, con: 0, hi: 0, sh: 0, sat: 0, vib: 0, temp: 0, tint: 0, cla: 0, sharp: 0, nr: 0, fade: 0, vig: 0, grain: 0, split: 0, bw: 0 };
const KEYS = Object.keys(ZERO);
export const FILTERS = [
  ['None', {}], ['Vivid', { con: 14, vib: 45, cla: 18, sat: 6 }], ['Sunset', { temp: 34, split: 55, con: 8, vib: 18, ev: 4 }], ['Neon', { con: 24, sat: 28, tint: 26, temp: -22, cla: 22, sh: -12 }],
  ['Film', { fade: 34, split: 38, sat: -14, grain: 26, con: 6 }], ['Cool', { temp: -36, con: 10, sat: -8, hi: 10 }], ['Matte', { fade: 46, con: -10, sat: -20, sh: 16 }], ['Dramatic', { con: 34, cla: 48, hi: -30, sh: -8, sat: -16, vig: 34 }],
  ['Pastel', { ev: 14, con: -20, sat: -10, fade: 28, tint: 10, sh: 22 }], ['Night', { ev: -16, temp: -30, tint: 14, con: 20, vig: 40, sh: 10 }], ['Mono', { bw: 100, con: 18, cla: 16 }], ['Noir', { bw: 100, con: 46, vig: 44, grain: 30, cla: 26 }]
];
export function merged(adj, filter, k = 1) { const f = FILTERS[filter || 0][1], o = {}; for (const n of KEYS) o[n] = (adj[n] || 0) + (f[n] || 0) * k; o.bw = Math.min(100, o.bw); return o; }

const VS = 'attribute vec2 a;varying vec2 u;void main(){u=a;gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0.,1.);}';
const FS = `precision highp float;varying vec2 u;uniform sampler2D T;uniform vec2 px,o,z,wide,gn;
uniform float ${KEYS.join(',')};
float L(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float R(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec4 s=texture2D(T,u);vec3 c=s.rgb;
 if(nr>0.){vec3 a=vec3(0.);float w=0.,k=mix(900.,45.,nr);for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){vec3 t=texture2D(T,u+vec2(float(i),float(j))*px).rgb;vec3 d=t-c;float g=exp(-dot(d,d)*k-float(i*i+j*j)*.12);a+=t*g;w+=g;}c=mix(c,a/w,min(1.,nr*1.6));}
 if(sharp>0.){vec3 b=(texture2D(T,u+vec2(px.x,0.)).rgb+texture2D(T,u-vec2(px.x,0.)).rgb+texture2D(T,u+vec2(0.,px.y)).rgb+texture2D(T,u-vec2(0.,px.y)).rgb)*.25;c+=clamp((s.rgb-b)*sharp*2.6,-.22,.22);}
 if(cla!=0.||hi!=0.||sh!=0.){float b=0.;for(int i=0;i<12;i++){float a=float(i)*2.399;float r=sqrt((float(i)+.5)/12.);b+=L(texture2D(T,u+vec2(cos(a),sin(a))*r*wide).rgb);}b/=12.;
  float l=L(c);c+=(l-b)*cla*1.1*(1.-abs(2.*l-1.)*.6);float m=mix(l,b,.6);
  c*=1.+sh*.9*pow(1.-m,3.)*1.6;c+=sh*.06*pow(1.-m,4.);
  float e=smoothstep(.45,1.,m);c=hi>0.?c+(1.-c)*hi*.45*e:c*(1.+hi*.42*e);}
 c*=pow(2.,ev*1.6);
 c*=vec3(1.+temp*.20,1.+temp*.03-tint*.13,1.-temp*.22+tint*.05);c.r*=1.+tint*.05;
 c=clamp(c,0.,1.);
 if(con>0.){vec3 k=c*c*(3.-2.*c);c=mix(c,k,min(con*1.15,1.));}else c=mix(vec3(.46),c,1.+con*.6);
 float l=L(c),mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b));
 c=mix(vec3(l),c,max(0.,1.+sat)*(1.+vib*(1.-(mx-mn))*.9));
 c=mix(c,vec3(dot(clamp(c,0.,1.),vec3(.34,.54,.12))),bw);
 l=clamp(L(c),0.,1.);c+=split*(mix(vec3(-.05,.0,.09),vec3(.11,.03,-.09),smoothstep(.15,.8,l)))*.9;
 c=mix(c,c*.80+vec3(.10,.095,.12),fade);
 vec2 f=o+u*z;if(vig!=0.){float d=length((f-.5)*vec2(1.25,1.25));c*=1.-vig*smoothstep(.28,.95,d)*1.05;}
 if(grain>0.)c+=(R(floor(f*gn))-.5)*grain*.22;
 gl_FragColor=vec4(clamp(c,0.,1.)*s.a,s.a);}`;

let G;
function gpu() {
  if (G !== undefined) return G;
  const cv = canvas(4, 4), gl = cv.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, alpha: true });
  if (!gl) return G = null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a');
  const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  cv.addEventListener('webglcontextlost', () => { G = undefined; });
  const loc = {}; for (const k of [...KEYS, 'px', 'o', 'z', 'wide', 'gn']) loc[k] = gl.getUniformLocation(p, k);
  return G = { cv, gl, loc };
}
// Colour-adjust `src`, which shows part (ox,oy,zx,zy as 0..1) of a picture of W x H pixels.
export function adjust(src, a, [ox, oy, zx, zy] = [0, 0, 1, 1], W = src.width, H = src.height) {
  const g = gpu(); if (!g || !KEYS.some(k => a[k])) return src;
  const { cv, gl, loc } = g, w = src.width, h = src.height;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  gl.viewport(0, 0, w, h); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  const sx = w / (zx * W), r = .007 * Math.max(W, H);                      // sx: shown pixels per picture pixel
  const st = Math.max(1, sx); gl.uniform2f(loc.px, st / w, st / h); gl.uniform2f(loc.o, ox, oy); gl.uniform2f(loc.z, zx, zy);
  gl.uniform2f(loc.wide, r / (zx * W), r / (zy * H));
  gl.uniform2f(loc.gn, W / Math.max(W, H) * 1100, H / Math.max(W, H) * 1100);
  for (const k of KEYS) gl.uniform1f(loc[k], a[k] / 100);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return cv;
}

const FONT = { Onest: 700, Geologica: 800, Caveat: 700, 'Playfair Display': 700, Oswald: 700, Anton: 400 };
export const FONTS = Object.keys(FONT);
export const fontOf = l => `${FONT[l.font] || 700} ${l.size}px "${l.font}", sans-serif`;
export function drawLayer(x, l) {
  x.save(); x.transform(...l.m);
  if (l.type === 'text') {
    x.font = fontOf(l); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const rows = l.text.split('\n'), lh = l.size * 1.24;
    rows.forEach((t, i) => {
      const y = (i - (rows.length - 1) / 2) * lh;
      if (l.style === 'box') { const w = x.measureText(t).width; x.fillStyle = l.color; const p = l.size * .22; x.beginPath(); x.roundRect(-w / 2 - p, y - lh / 2, w + 2 * p, lh, l.size * .14); x.fill(); x.fillStyle = light(l.color) ? '#0b0910' : '#fff'; x.fillText(t, 0, y); }
      else { if (l.style === 'line') { x.strokeStyle = light(l.color) ? '#0b0910' : '#fff'; x.lineWidth = l.size * .13; x.strokeText(t, 0, y); } if (l.style === 'shadow') { x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = l.size * .25; x.shadowOffsetY = l.size * .05; } x.fillStyle = l.color; x.fillText(t, 0, y); x.shadowColor = 'transparent'; }
    });
  } else {
    x.globalAlpha = l.alpha ?? 1; x.strokeStyle = l.color; stroke(x, l.pts, l.size);
  }
  x.restore();
}
const light = c => { const n = parseInt(c.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 140; };
export function stroke(x, p, size) {
  x.lineCap = x.lineJoin = 'round'; x.lineWidth = size; x.beginPath(); x.moveTo(p[0], p[1]);
  if (p.length === 2) x.lineTo(p[0] + .01, p[1]);
  for (let i = 2; i < p.length - 2; i += 2) x.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
  if (p.length > 2) x.lineTo(p[p.length - 2], p[p.length - 1]); x.stroke();
}

export const GRADS = [['#ff7a59', '#ffd36b', '#6aa8ff'], ['#2b0a4d', '#8b3dff', '#ff62d0'], ['#0e2a3f', '#1c7c8c', '#9be7d6'], ['#f6f1ff', '#d9c8ff', '#b79aff'], ['#1b1b1f', '#4a4654', '#1b1b1f']];
const blurs = new WeakMap();
function blurred(src, mask, amt) {
  const c = blurs.get(mask); if (c?.amt === amt && c.src === src) return c.cv;
  // Fill the subject's place from its surroundings first, so its colours don't glow around the cut-out.
  const z = Math.min(1, 900 / Math.max(src.width, src.height)), base = canvas(src.width * z, src.height * z), rest = canvas(base.width, base.height), f = ctx(base), e = ctx(rest);
  e.drawImage(src, 0, 0, rest.width, rest.height); e.globalCompositeOperation = 'destination-out'; for (const g of [0, 4, -4]) { e.drawImage(mask, g, 0, rest.width, rest.height); e.drawImage(mask, 0, g, rest.width, rest.height); }
  const lv = [rest]; while (Math.max(lv[0].width, lv[0].height) > 6) { const p = lv[0], n = canvas(Math.ceil(p.width / 2), Math.ceil(p.height / 2)); ctx(n).drawImage(p, 0, 0, n.width, n.height); lv.unshift(n); }
  for (const l of lv) for (let i = 0; i < 2; i++) f.drawImage(l, 0, 0, base.width, base.height);
  const k = Math.min(1, 900 / Math.max(base.width, base.height)), a = canvas(base.width * k, base.height * k), r = 2 + amt / 100 * 34, x = ctx(a);
  x.filter = `blur(${r}px)`; { const m = r * 2.6; x.drawImage(base, -m, -m, a.width + 2 * m, a.height + 2 * m); }
  if (!('filter' in CanvasRenderingContext2D.prototype)) { let s = a; for (let i = 0; i < 2 + amt / 25; i++) { const n = canvas(Math.max(4, s.width / 2), Math.max(4, s.height / 2)); ctx(n).drawImage(i ? s : base, 0, 0, n.width, n.height); s = n; } x.drawImage(s, 0, 0, a.width, a.height); }
  blurs.set(mask, { amt, src, cv: a }); return a;
}
/* Draw part of a document (source rectangle in picture pixels) into x at size w x h.
   d: {base, mask, bg, adj, filter, fk, layers} */
export function region(d, x, sx, sy, sw, sh, w, h) {
  const { base } = d, W = base.width, H = base.height, uv = [sx / W, sy / H, sw / W, sh / H], a = merged(d.adj, d.filter, d.fk);
  const part = src => { const c = canvas(w, h), t = ctx(c); t.imageSmoothingEnabled = w / sw < 3; t.drawImage(src, sx * src.width / W, sy * src.height / H, sw * src.width / W, sh * src.height / H, 0, 0, w, h); return c; };
  if (d.mask) {
    const b = d.bg;
    if (b.type === 'color') { x.fillStyle = b.color; x.fillRect(0, 0, w, h); }
    else if (b.type === 'blur') x.drawImage(adjust(part(blurred(base, d.mask, b.amt ?? 45)), a, uv, W, H), 0, 0);
    else if (b.type === 'grad') { const k = w / sw, X = -sx * k, Y = -sy * k, g = x.createLinearGradient(X, Y, X + W * k * .5, Y + H * k); GRADS[b.i].forEach((c, i, l) => g.addColorStop(i / (l.length - 1), c)); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    else if (b.type === 'img' && b.img) { const s = Math.max(W / b.img.width, H / b.img.height), k = w / sw; x.drawImage(b.img, ((W - b.img.width * s) / 2 - sx) * k, ((H - b.img.height * s) / 2 - sy) * k, b.img.width * s * k, b.img.height * s * k); }
    const s = canvas(w, h), t = ctx(s); t.drawImage(adjust(part(base), a, uv, W, H), 0, 0); t.globalCompositeOperation = 'destination-in';
    t.imageSmoothingEnabled = true; t.drawImage(d.mask, sx * d.mask.width / W, sy * d.mask.height / H, sw * d.mask.width / W, sh * d.mask.height / H, 0, 0, w, h); x.drawImage(s, 0, 0);
  } else x.drawImage(adjust(part(base), a, uv, W, H), 0, 0);
  if (d.layers.length) { x.save(); x.scale(w / sw, h / sh); x.translate(-sx, -sy); for (const l of d.layers) drawLayer(x, l); x.restore(); }
}
export function full(d) {
  const { width: W, height: H } = d.base, out = canvas(W, H), o = ctx(out), T = 2048, P = Math.ceil(.007 * Math.max(W, H)) + 4;
  for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) {
    const x0 = Math.max(0, x - P), y0 = Math.max(0, y - P), x1 = Math.min(W, x + T + P), y1 = Math.min(H, y + T + P), c = canvas(x1 - x0, y1 - y0);
    region(d, ctx(c), x0, y0, x1 - x0, y1 - y0, x1 - x0, y1 - y0);
    const w = Math.min(T, W - x), h = Math.min(T, H - y); o.drawImage(c, x - x0, y - y0, w, h, x, y, w, h);
  }
  return out;
}
export function auto(base) {
  const c = canvas(160, 160), x = ctx(c, { willReadFrequently: true }); x.drawImage(base, 0, 0, 160, 160); const p = x.getImageData(0, 0, 160, 160).data;
  const l = []; let r = 0, g = 0, b = 0, s = 0; for (let i = 0; i < p.length; i += 4) { l.push((p[i] * .2126 + p[i + 1] * .7152 + p[i + 2] * .0722) / 255); r += p[i]; g += p[i + 1]; b += p[i + 2]; s += (Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2])) / 255; }
  l.sort((a, b) => a - b); const n = l.length, q = f => l[Math.floor(f * (n - 1))], mid = q(.5), lo = q(.02), hi = q(.98), lim = (v, a, b) => Math.round(Math.min(b, Math.max(a, v)));
  return { ...ZERO, ev: lim(Math.log2(.40 / Math.max(.1, mid)) * 13, -14, 20), con: lim((1 - (hi - lo)) * 60, 0, 28), sh: lim((.12 - q(.1)) * 130, 0, 26), hi: lim((.93 - q(.95)) * -60, -24, 0) || 0, vib: lim((.34 - s / n) * 90, 0, 32), temp: lim((b - r) / (r + g + b) * 110, -16, 16), cla: 12 };
}
