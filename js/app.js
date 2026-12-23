(() => {
  // ../../tmp/sb/js/util.js
  var $ = (s, r = document) => r.querySelector(s);
  var $$ = (s, r = document) => [...r.querySelectorAll(s)];
  var clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  var nice = (n2) => String(Math.round(n2));
  var size = (b) => b < 1024 * 1e3 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`;
  var secs = (s) => s < 1.5 ? "a second" : s < 90 ? `${Math.round(s)} seconds` : `${Math.round(s / 60)} minutes`;
  var stem = (n2) => n2.replace(/\.[^.]+$/, "") || "image";
  var UserError = class extends Error {
  };
  var BUILD = document.documentElement.dataset.build || "";
  var el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  };
  var icon = (n2) => `<svg class="i" aria-hidden="true"><use href="#i-${n2}"/></svg>`;
  var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  var MAXPX = ios ? 167e5 : navigator.maxTouchPoints > 1 && innerWidth < 900 ? 34e6 : 68e6;
  function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  function ctx(c, o) {
    const x = c.getContext("2d", o);
    x.imageSmoothingQuality = "high";
    return x;
  }
  function resized(src, w, h) {
    let c = src;
    w = Math.round(w);
    h = Math.round(h);
    while (c.width > w * 2.2 && c.height > h * 2.2) {
      const n2 = canvas(c.width / 2, c.height / 2);
      ctx(n2).drawImage(c, 0, 0, n2.width, n2.height);
      c = n2;
    }
    const o = canvas(w, h);
    ctx(o).drawImage(c, 0, 0, w, h);
    return o;
  }
  function fitPx(src, max = MAXPX) {
    const p2 = src.width * src.height;
    if (p2 <= max) return src;
    const k = Math.sqrt(max / p2);
    return resized(src, src.width * k, src.height * k);
  }
  var toBlob = (c, type, q) => new Promise((r, j) => c.toBlob((b) => b ? r(b) : j(new UserError("The browser could not save this image. Try a smaller size.")), type, q));
  var pause = () => new Promise((r) => setTimeout(r));
  var libs = {};
  var lib = (src, name2) => libs[src] ??= new Promise((r, j) => {
    const s = el("script", { src, onload: () => r(window[name2]), onerror: () => {
      delete libs[src];
      j(new UserError("A part of the app did not load. Check your connection and try again."));
    } });
    document.head.append(s);
  });
  var LOCAL = window.LimpedeLocal;
  var mod = (src, name2) => {
    const path = "../" + src;
    return LOCAL ? lib(src, name2) : import(path);
  };
  async function decode(file) {
    let blob = file;
    const n2 = (file.name || "").toLowerCase();
    if (/hei[cf]$/.test(n2) || /hei[cf]/.test(file.type)) {
      try {
        return paint(await createImageBitmap(file));
      } catch {
      }
      try {
        const { heicTo } = await mod("lib/heic-to.js", "LimpedeHeic");
        blob = await heicTo({ blob: file, type: "image/png" });
      } catch (e) {
        console.error(e);
        throw new UserError(`“${file.name}” could not be read as HEIC.`);
      }
    }
    if (!/svg/.test(blob.type) && !/\.svg$/.test(n2)) {
      try {
        return paint(await createImageBitmap(blob));
      } catch {
      }
    }
    const url = URL.createObjectURL(blob);
    try {
      const im = new Image();
      im.src = url;
      await im.decode();
      let w = im.naturalWidth || 1024, h = im.naturalHeight || 1024;
      if (/svg/.test(blob.type)) {
        const k = Math.max(1, 1600 / Math.max(w, h));
        w *= k;
        h *= k;
      }
      const c = canvas(w, h);
      ctx(c).drawImage(im, 0, 0, c.width, c.height);
      return c;
    } catch {
      throw new UserError(`“${file.name || "This file"}” can't be opened. Use JPG, PNG, WebP, AVIF, GIF, BMP, SVG or HEIC.`);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  function paint(bmp) {
    const c = canvas(bmp.width, bmp.height);
    ctx(c).drawImage(bmp, 0, 0);
    bmp.close?.();
    return fitPx(c);
  }
  var dl;
  if (window.claude?.use) dl = window.claude.use("downloads").catch(() => null);
  async function toPhone(blob, name2, wall) {
    const A = window.LimpedeAndroid, N = 768 * 1024;
    try {
      A.begin(name2, blob.type || "application/octet-stream");
      for (let i = 0; i < blob.size; i += N) {
        const b = new Uint8Array(await blob.slice(i, i + N).arrayBuffer());
        let s = "";
        for (let k = 0; k < b.length; k += 8192) s += String.fromCharCode(...b.subarray(k, k + 8192));
        A.write(btoa(s));
      }
      return wall ? A.wallpaper() : A.save();
    } catch (e) {
      console.error(e);
      return "";
    }
  }
  async function save(blob, filename) {
    filename = filename.replace(/[^\p{L}\p{N} ._()-]/gu, "-");
    const A = window.LimpedeAndroid;
    if (A) {
      const where = await toPhone(blob, filename, false);
      toast(where ? `Saved to ${where}` : "Saving did not work. Check the free space on your phone.", !where);
      return !!where;
    }
    const d = dl && await Promise.race([dl, new Promise((r) => setTimeout(r, 4e3, null))]);
    if (d) {
      try {
        await d.save({ filename, data: blob });
        toast(`Saved ${filename}`);
        return true;
      } catch (e) {
        if (e?.code === "declined") return false;
        toast({ rate_limited: "A save is already open. Wait a moment and try again.", too_large: "This file is too large here. Choose JPG or a smaller size.", host_unavailable: "This app cannot save files. Open the page in a browser." }[e?.code] || "Saving did not work. Try again.", true);
        return false;
      }
    }
    if (window.claude?.use) {
      if (!/^image\/(png|jpe?g|webp)/.test(blob.type)) {
        toast("This shared page can only save pictures. Use the website version for other files.", true);
        return false;
      }
      const g2 = $("#dlg"), im = el("img", { src: URL.createObjectURL(blob), alt: filename, style: "width:100%;max-height:60dvh;object-fit:contain;border-radius:12px" });
      g2.replaceChildren(el("form", { method: "dialog" }, el("h2", { textContent: "Save your picture" }), im, el("p", { textContent: matchMedia("(hover:none)").matches ? "Press and hold the picture, then choose Save image." : "Right-click the picture, then choose Save image as." }), el("button", { className: "btn", textContent: "Close" })));
      if (!g2.open) g2.showModal();
      return false;
    }
    const a = el("a", { href: URL.createObjectURL(blob), download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
    toast(`Downloaded ${filename}`);
    return true;
  }
  var tt;
  function toast(msg, bad) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.toggle("bad", !!bad);
    t.classList.add("on");
    clearTimeout(tt);
    tt = setTimeout(() => t.classList.remove("on"), bad ? 6500 : 3200);
  }
  function pick({ accept = "image/*,.heic,.heif", multiple = false } = {}) {
    return new Promise((r) => {
      const i = el("input", { type: "file", accept, multiple });
      i.style.display = "none";
      i.onchange = () => {
        r([...i.files]);
        i.remove();
      };
      i.oncancel = () => {
        r([]);
        i.remove();
      };
      document.body.append(i);
      i.click();
    });
  }
  var store = { get(k, d) {
    try {
      return JSON.parse(localStorage.getItem("limpede." + k)) ?? d;
    } catch {
      return d;
    }
  }, set(k, v) {
    try {
      localStorage.setItem("limpede." + k, JSON.stringify(v));
    } catch {
    }
  } };

  // ../../tmp/sb/js/hero.js
  var VS = `#version 300 es
in vec3 p,n;uniform mat4 M,P;out vec3 N,V;void main(){vec4 q=M*vec4(p,1.);V=q.xyz;N=mat3(M)*n;gl_Position=P*q;}`;
  var ENV = `
float box(vec3 d,vec3 c,vec3 u,vec2 s,float e){vec3 f=normalize(c),r=normalize(cross(f,u)),t=cross(r,f);float z=dot(d,f);if(z<=0.)return 0.;
 vec2 q=abs(vec2(dot(d,r),dot(d,t))/z)-s;return smoothstep(e,-e,max(q.x,q.y));}
vec3 env(vec3 d){
 vec3 c=mix(vec3(.012,.006,.03),vec3(.10,.03,.20),smoothstep(-.6,1.,d.y));
 c+=vec3(1.,.97,1.)*3.4*box(d,vec3(-.7,.9,.45),vec3(.4,1.,0.),vec2(.16,.95),.07);
 c+=vec3(.46,.20,1.)*1.35*box(d,vec3(1.,.25,.35),vec3(0.,1.,.2),vec2(.42,1.1),.35);
 c+=vec3(1.,.18,.78)*1.5*box(d,vec3(.15,-1.,.35),vec3(1.,0.,.3),vec2(.42,1.3),.4);
 c+=vec3(.55,.72,1.)*2.8*box(d,vec3(-1.,-.25,-.2),vec3(.2,1.,0.),vec2(.10,.9),.08);
 c+=vec3(.80,.60,1.)*2.4*box(d,vec3(.35,.5,-1.),vec3(1.,.6,0.),vec2(.10,1.4),.10);
 c+=vec3(.95,.55,1.)*1.1*box(d,vec3(.6,-.35,-1.),vec3(1.,-.4,0.),vec2(.22,1.),.2);
 return c;}`;
  var FS = `#version 300 es
precision highp float;in vec3 N,V;out vec4 o;uniform sampler2D B;uniform vec2 S;uniform int pass;${ENV}
void main(){vec3 n=normalize(N),v=normalize(V);if(dot(n,v)>0.)n=-n;
 float f=.05+.95*pow(1.-max(dot(n,-v),0.),4.);
 vec3 R=env(reflect(v,n));
 vec3 T=vec3(env(refract(v,n,.695)).r,env(refract(v,n,.685)).g,env(refract(v,n,.675)).b);
 if(pass==0){o=vec4(mix(T*vec3(.62,.42,.95),R,f)*.9,1.);return;}
 vec2 uv=gl_FragCoord.xy/S,k=n.xy*.085;
 vec4 b0=texture(B,uv-k),b1=texture(B,uv-k*1.18),b2=texture(B,uv-k*1.36);
 vec3 back=vec3(b0.r,b1.g,b2.b);
 vec3 body=mix(T*vec3(.42,.26,.8)*.42,back*vec3(.80,.66,1.),.60);body*=.35+.65*smoothstep(0.,1.6,length(body)*2.2);
 float rim=pow(1.-max(dot(n,-v),0.),2.2);
 vec3 c=mix(body,R,clamp(f+.13,0.,1.))+vec3(.42,.16,.75)*rim*.42;
 c=c/(1.+c*.22);o=vec4(pow(c,vec3(1.02)),1.);}`;
  function ring(K = 3, W = 2, R = 1, r = 0.44, a = 0.3, b = 0.19, U = 260, Q = 30) {
    const pos = [], nor = [], idx = [], T = Math.PI * 2;
    const C = (k, t) => {
      const h = W * t + T * k / K, q = R + r * Math.cos(h);
      return [q * Math.cos(t), q * Math.sin(t), r * Math.sin(h)];
    };
    const sub = (x, y) => x.map((v, i) => v - y[i]), nrm = (x) => {
      const l = Math.hypot(...x);
      return x.map((v) => v / l);
    };
    const cr = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    for (let k = 0; k < K; k++) {
      const base = pos.length / 3;
      for (let i = 0; i <= U; i++) {
        const t = T * i / U, c = C(k, t), tg = nrm(sub(C(k, t + 1e-3), C(k, t - 1e-3)));
        const mid = [R * Math.cos(t), R * Math.sin(t), 0], out2 = nrm(sub(c, mid));
        const s = nrm(cr(tg, out2)), u = cr(s, tg);
        for (let j = 0; j <= Q; j++) {
          const g2 = T * j / Q, x = Math.cos(g2), y = Math.sin(g2);
          pos.push(...c.map((v, q) => v + s[q] * x * a + u[q] * y * b));
          nor.push(...nrm(s.map((v, q) => v * x * b + u[q] * y * a)));
          if (i < U && j < Q) {
            const m = base + i * (Q + 1) + j;
            idx.push(m, m + 1, m + Q + 1, m + 1, m + Q + 2, m + Q + 1);
          }
        }
      }
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) };
  }
  function hero(cv) {
    const gl = cv.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" });
    if (!gl) return;
    const sh = (t, s) => {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      return x;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    const g2 = ring(), u = (n3) => gl.getUniformLocation(pr, n3);
    for (const [n3, d] of [["p", g2.pos], ["n", g2.nor]]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      const l = gl.getAttribLocation(pr, n3);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g2.idx, gl.STATIC_DRAW);
    const tex = gl.createTexture(), fb = gl.createFramebuffer(), rb = gl.createRenderbuffer();
    gl.enable(gl.DEPTH_TEST);
    let w = 0, h = 0, mx = 0, my = 0, tx = 0, ty = 0;
    function size2() {
      const d = Math.min(devicePixelRatio || 1, 1.75), W = Math.round(cv.clientWidth * d), H = Math.round(cv.clientHeight * d);
      if (!W || W === w && H === h) return;
      w = cv.width = W;
      h = cv.height = H;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const p2 of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p2, gl.LINEAR);
      for (const p2 of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p2, gl.CLAMP_TO_EDGE);
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function draw3(t) {
      size2();
      if (!w) return;
      tx += (mx - tx) * 0.05;
      ty += (my - ty) * 0.05;
      const ax = -0.62 + ty * 0.22, ay = 0.5 + tx * 0.32 + Math.sin(t * 0.23) * 0.12, az = t * 0.16;
      const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
      const M = [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, 0, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, 0, sy * cx, -sx, cy * cx, 0, 0, 0, -5.6, 1];
      const f = 2.85, asp = w / h, P2 = [f / Math.max(asp, 1), 0, 0, 0, 0, f * Math.min(asp, 1), 0, 0, 0, 0, -1.2, -1, 0, 0, -2.4, 0];
      gl.uniformMatrix4fv(u("M"), false, M);
      gl.uniformMatrix4fv(u("P"), false, P2);
      gl.uniform2f(u("S"), w, h);
      gl.viewport(0, 0, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.clearColor(0.03, 0.015, 0.06, 0);
      gl.clearDepth(0);
      gl.depthFunc(gl.GREATER);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(u("pass"), 0);
      gl.drawElements(gl.TRIANGLES, g2.idx.length, gl.UNSIGNED_INT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.clearColor(0, 0, 0, 0);
      gl.clearDepth(1);
      gl.depthFunc(gl.LESS);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(u("pass"), 1);
      gl.drawElements(gl.TRIANGLES, g2.idx.length, gl.UNSIGNED_INT, 0);
    }
    const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
    let on = false, last = 0, slow = 0, n2 = 0, clock = 2.2;
    const tick = (now) => {
      if (!on) return;
      const dt = last ? now - last : 16;
      last = now;
      clock += Math.min(dt, 60) / 1e3;
      draw3(clock);
      if (n2 === 0) cv.classList.add("on");
      n2++;
      if (dt > 70 && n2 > 3) slow++;
      if (slow > 25 || still) {
        on = false;
        return;
      }
      requestAnimationFrame(tick);
    };
    addEventListener("pointermove", (e) => {
      mx = e.clientX / innerWidth * 2 - 1;
      my = e.clientY / innerHeight * 2 - 1;
    }, { passive: true });
    const io = new IntersectionObserver(([e]) => {
      const v = e.isIntersecting && slow <= 25;
      if (v && !on) {
        on = true;
        last = 0;
        requestAnimationFrame(tick);
      } else if (!v) on = false;
    });
    io.observe(cv);
    const ro = new ResizeObserver(() => {
      if (!on && n2) draw3(clock);
    });
    ro.observe(cv);
    cv.drawAt = (t) => draw3(t);
  }

  // ../../tmp/sb/js/ai.js
  var FILES = { "gen": [["models/gen.js", 3009389]], "wdn": [["models/wdn.js", 3017453]], "anime": [["models/anime.js", 1574727]], "plus": [["models/plus-1.js", 12670592], ["models/plus-2.js", 5414672]], "migan": [["models/migan.js", 8052139]], "isnet": [["models/isnet-1.js", 12344897], ["models/isnet-2.js", 14212253], ["models/isnet-3.js", 14168073], ["models/isnet-4.js", 11454889]], "ocr-ron": [["models/ocr-ron.js", 2253277]], "ocr-eng": [["models/ocr-eng.js", 3932893]], "ocr-rus": [["models/ocr-rus.js", 3568677]] };
  var WASM = { "gpu": [["lib/ort-gpu.wasm-1.js", 4057101], ["lib/ort-gpu.wasm-2.js", 3370269]], "cpu": [["lib/ort-cpu.wasm.js", 4104403]] };
  var Cancelled = class extends Error {
  };
  var NET = "The AI model did not download. Check your connection and try again.";
  var mode;
  var pool = [];
  var wasm;
  var n = 0;
  var parts = {};
  async function detect() {
    if (mode) return mode;
    let gpu2 = false;
    try {
      const a = navigator.gpu && await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
      gpu2 = !!a && !(a.isFallbackAdapter || a.info?.isFallbackAdapter) && a.limits.maxStorageBufferBindingSize >= 128e6;
    } catch {
    }
    if (/cpu/.test(location.hash) || store.get("gpuBad")) gpu2 = false;
    return mode ??= gpu2 ? "gpu" : "cpu";
  }
  var isGPU = () => mode === "gpu";
  var decodeText = (t) => {
    const l = JSON.parse(t), n2 = l.reduce((s, x) => s + x.length / 4 * 3 - (x.endsWith("==") ? 2 : x.endsWith("=") ? 1 : 0), 0), out2 = new Uint8Array(n2);
    let o = 0;
    for (const x of l) {
      const b = atob(x);
      for (let i = 0; i < b.length; i++) out2[o++] = b.charCodeAt(i);
    }
    return out2;
  };
  async function grab(list, tick) {
    if (LOCAL) return LOCAL.grab(list, tick).catch(() => {
      throw new UserError(NET);
    });
    const total = list.reduce((s, f) => s + f[1], 0);
    let got = 0;
    const bufs = [];
    let box2;
    if (!/desktop|android/.test(BUILD)) try {
      box2 = await caches.open("limpede-1");
    } catch {
    }
    for (const [url, len] of list) {
      let hit;
      try {
        hit = await box2?.match(url);
      } catch {
      }
      if (hit) {
        bufs.push(new Uint8Array(await hit.arrayBuffer()));
        got += len;
        tick?.(got / total);
        continue;
      }
      let r;
      try {
        r = await fetch(url);
      } catch {
        throw new UserError(NET);
      }
      if (!r.ok) throw new UserError(NET);
      let raw = new Uint8Array(len), o2 = 0;
      const rd = r.body.getReader();
      try {
        for (; ; ) {
          const { done, value } = await rd.read();
          if (done) break;
          raw.set(value, o2);
          o2 += value.length;
          got += value.length;
          tick?.(got / total);
        }
      } catch {
        throw new UserError(NET);
      }
      if (o2 !== len) throw new UserError(NET);
      if (url.endsWith(".json")) raw = decodeText(new TextDecoder().decode(raw));
      bufs.push(raw);
      try {
        await box2?.put(url, new Response(raw));
      } catch {
      }
    }
    if (bufs.length === 1) return bufs[0].buffer;
    const all = new Uint8Array(bufs.reduce((s, b) => s + b.length, 0));
    let o = 0;
    for (const b of bufs) {
      all.set(b, o);
      o += b.length;
    }
    return all.buffer;
  }
  var asset = (name2, tick) => grab(FILES[name2], tick);
  var script;
  function worker() {
    const w = LOCAL ? new Worker(script) : new Worker("js/ai-worker.js", { type: "module" }), wait = {};
    w.onmessage = ({ data }) => {
      const p2 = wait[data.id];
      delete wait[data.id];
      data.ok ? p2.r(data) : p2.j(new Error(data.error));
    };
    w.onerror = (e) => {
      for (const k in wait) {
        wait[k].j(new Error(e.message || "worker"));
        delete wait[k];
      }
    };
    return { key: null, call: (m, tr) => new Promise((r, j) => {
      m.id = ++n;
      wait[m.id] = { r, j };
      w.postMessage(m, tr || []);
    }), kill: () => {
      w.terminate();
      for (const k in wait) {
        wait[k].j(new Cancelled());
        delete wait[k];
      }
    } };
  }
  function stop() {
    pool.forEach((w) => w.kill());
    pool = [];
  }
  async function ready(name2, dn, want, say) {
    await detect();
    const need = [name2, ...name2 === "gen" && dn < 1 ? ["wdn"] : []];
    const list = need.filter((k) => !parts[k]).flatMap((k) => FILES[k]);
    if (!wasm) list.push(...WASM[mode]);
    if (list.length) {
      const sum = list.reduce((s, f) => s + f[1], 0);
      let base = 0;
      const step = async (files2) => {
        const len = files2.reduce((s, f) => s + f[1], 0);
        const b = await grab(files2, (f) => say(/desktop|android/.test(BUILD) ? "Getting the AI ready" : `Getting the AI ready (${Math.round(sum / 1e6)} MB, first time only)`, (base + f * len) / sum));
        base += len;
        return b;
      };
      for (const k of need) if (!parts[k]) parts[k] = await step(FILES[k]);
      if (!wasm) wasm = await step(WASM[mode]);
    }
    say("Starting the model", null);
    if (LOCAL) script = await LOCAL.script("ai-" + mode);
    const count = mode === "gpu" ? 1 : Math.min(want, clamp((navigator.hardwareConcurrency || 4) - 1, 1, 6));
    while (pool.length < count) {
      const w = worker();
      pool.push(w);
      w.up = w.call({ cmd: "init", gpu: mode === "gpu", wasm });
    }
    const key = name2 + (name2 === "gen" ? ":" + dn : "");
    const p2 = {};
    for (const k of need) p2[k] = parts[k];
    await Promise.all(pool.slice(0, count).map(async (w) => {
      await w.up;
      if (w.key !== key) {
        w.key = null;
        await w.call({ cmd: "load", key, name: name2, parts: p2, dn });
        w.key = key;
      }
    }));
    return { key, workers: pool.slice(0, count) };
  }
  async function guarded(job2) {
    try {
      return await job2();
    } catch (e) {
      if (e instanceof Cancelled || e.message === NET || mode !== "gpu") throw e;
      console.warn("GPU:", e.message);
      stop();
      mode = "cpu";
      wasm = null;
      script = null;
      store.set("gpuBad", 1);
      return job2();
    }
  }
  function estimate(px, model) {
    const v = store.get("speed", {})[(mode || "cpu") + model];
    const guess = mode === "gpu" ? { gen: 4e5, anime: 7e5, plus: 5e4 } : { gen: 9e3, anime: 17e3, plus: 500 };
    const k = mode === "gpu" ? 1 : clamp((navigator.hardwareConcurrency || 4) - 1, 1, 6);
    return px / (v || guess[model] * k);
  }
  async function pass(src, W, H, { model, dn }, say, live2, dead) {
    const gpu2 = mode === "gpu", T = gpu2 ? model === "plus" ? 192 : 256 : 160, P2 = gpu2 ? 16 : 12, C = T - 2 * P2;
    const w = src.width, h = src.height, nx = Math.ceil(w / C), ny = Math.ceil(h / C), sx = W / w, sy = H / h;
    const { key, workers } = await ready(model, dn, nx * ny, say);
    const px = ctx(src, { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    let alpha = false;
    for (let i = 3; i < px.length; i += 4 * 7) if (px[i] < 255) {
      alpha = true;
      break;
    }
    const out2 = canvas(W, H), o = ctx(out2);
    live2?.(out2);
    const jobs = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) jobs.push([i, j]);
    jobs.sort((a, b) => Math.hypot((a[0] + 0.5) / nx - 0.5, (a[1] + 0.5) / ny - 0.5) - Math.hypot((b[0] + 0.5) / nx - 0.5, (b[1] + 0.5) / ny - 0.5));
    const total = jobs.length;
    let done = 0, t0 = 0, first = true;
    say("Rebuilding detail", 0);
    const run2 = async (wk) => {
      while (jobs.length) {
        if (dead()) throw new Cancelled();
        const [i, j] = jobs.shift(), x0 = i * C - P2, y0 = j * C - P2, N = T * T, d = new Float32Array(3 * N);
        let m0 = 0;
        for (let y = 0, k = 0; y < T; y++) {
          const r2 = clamp(y0 + y, 0, h - 1) * w;
          for (let x = 0; x < T; x++, k++) {
            const q = (r2 + clamp(x0 + x, 0, w - 1)) * 4;
            m0 += (d[k] = px[q] / 255) + (d[k + N] = px[q + 1] / 255) + (d[k + 2 * N] = px[q + 2] / 255);
          }
        }
        const { data: r } = await wk.call({ cmd: "run", key, data: d, dims: [1, 3, T, T] }, [d.buffer]);
        if (dead()) throw new Cancelled();
        const S = T * 4, M = S * S, im = new ImageData(S, S), b = im.data;
        let m1 = 0;
        for (let k = 0, q = 0; k < M; k++, q += 4) {
          b[q] = r[k] * 255;
          b[q + 1] = r[k + M] * 255;
          b[q + 2] = r[k + 2 * M] * 255;
          b[q + 3] = 255;
          if (first) m1 += r[k] + r[k + M] + r[k + 2 * M];
        }
        if (first) {
          first = false;
          if (!(Math.abs(m1 / M - m0 / N) < 0.35)) throw new Error("bad output");
          t0 = performance.now();
        }
        const t = canvas(S, S);
        ctx(t).putImageData(im, 0, 0);
        const X0 = Math.round(i * C * sx), Y0 = Math.round(j * C * sy), X1 = Math.min(W, Math.round((i + 1) * C * sx)), Y1 = Math.min(H, Math.round((j + 1) * C * sy));
        o.save();
        o.beginPath();
        o.rect(X0, Y0, X1 - X0, Y1 - Y0);
        o.clip();
        o.drawImage(t, x0 * sx, y0 * sy, T * sx, T * sy);
        o.restore();
        done++;
        const left = done > 1 ? (performance.now() - t0) / (done - 1) * (total - done) / 1e3 : null;
        say("Rebuilding detail", done / total, left);
        live2?.(out2);
      }
    };
    await Promise.all(workers.map(run2));
    if (total > 3) {
      const s = store.get("speed", {});
      s[mode + model] = (total - 1) * C * C / ((performance.now() - t0) / 1e3);
      store.set("speed", s);
    }
    if (alpha) {
      o.globalCompositeOperation = "destination-in";
      o.drawImage(src, 0, 0, W, H);
    }
    return out2;
  }
  async function enhance(src, W, H, opt, { say = () => {
  }, live: live2, signal } = {}) {
    const dead = () => signal?.aborted;
    W = Math.round(W);
    H = Math.round(H);
    signal?.addEventListener("abort", stop, { once: true });
    await detect();
    const o = { model: opt.model === "plus" && mode !== "gpu" ? "gen" : opt.model, dn: Math.round((opt.dn ?? 0.5) * 10) / 10 };
    return guarded(async () => {
      const s = W / src.width;
      if (s <= 4.02) return pass(src, W, H, o, say, live2, dead);
      const w = Math.min(W / 4, src.width * 4), h = w * H / W;
      const mid = await pass(src, w, h, o, (t, f, l) => say(t + ", step 1 of 2", f, l), live2, dead);
      return pass(mid, W, H, { ...o, dn: o.model === "gen" ? 1 : o.dn }, (t, f, l) => say(t + ", step 2 of 2", f, l), live2, dead);
    });
  }
  async function matte(src, { say = () => {
  }, signal } = {}) {
    signal?.addEventListener("abort", stop, { once: true });
    await detect();
    return guarded(async () => {
      const { key, workers: [w] } = await ready("isnet", 0, 1, say);
      if (signal?.aborted) throw new Cancelled();
      const N = 1024, s = canvas(N, N), x = ctx(s, { willReadFrequently: true });
      x.fillStyle = "#fff";
      x.fillRect(0, 0, N, N);
      x.drawImage(resized(src, Math.min(N, src.width), Math.min(N, src.height)), 0, 0, N, N);
      const p2 = x.getImageData(0, 0, N, N).data, d = new Float32Array(3 * N * N);
      for (let i = 0, q = 0; i < N * N; i++, q += 4) {
        d[i] = p2[q] / 255 - 0.5;
        d[i + N * N] = p2[q + 1] / 255 - 0.5;
        d[i + 2 * N * N] = p2[q + 2] / 255 - 0.5;
      }
      say("Finding the subject", null);
      const { data: r } = await w.call({ cmd: "run", key, data: d, dims: [1, 3, N, N] }, [d.buffer]);
      let a = 1, b = 0;
      for (const v of r) {
        if (v < a) a = v;
        if (v > b) b = v;
      }
      if (!(b > a)) throw new Error("bad output");
      const im = new ImageData(N, N);
      for (let i = 0; i < N * N; i++) {
        const v = (r[i] - a) / (b - a);
        im.data[i * 4 + 3] = 255 * clamp((v - 0.06) / 0.88, 0, 1);
      }
      const m = canvas(N, N);
      ctx(m).putImageData(im, 0, 0);
      return m;
    });
  }
  async function erase(src, hole, boxes2, { say = () => {
  }, signal } = {}) {
    signal?.addEventListener("abort", stop, { once: true });
    await detect();
    return guarded(async () => {
      const { key, workers: [w] } = await ready("migan", 0, 1, say);
      const out2 = canvas(src.width, src.height), o = ctx(out2);
      o.drawImage(src, 0, 0);
      let k = 0;
      for (const [bx, by, bw, bh] of boxes2) {
        if (signal?.aborted) throw new Cancelled();
        say("Filling the erased area", k++ / boxes2.length);
        const want = Math.max(bw, bh) * 1.9, S = Math.round(Math.max(want, 512));
        const cw = Math.min(S, src.width), ch = Math.min(S, src.height), X2 = Math.round(clamp(bx + bw / 2 - cw / 2, 0, src.width - cw)), Y = Math.round(clamp(by + bh / 2 - ch / 2, 0, src.height - ch));
        const N = 512, a = canvas(N, N), ac = ctx(a, { willReadFrequently: true }), m = canvas(N, N), mc = ctx(m, { willReadFrequently: true });
        ac.drawImage(out2, X2, Y, cw, ch, 0, 0, N, N);
        mc.drawImage(hole, X2, Y, cw, ch, 0, 0, N, N);
        const p2 = ac.getImageData(0, 0, N, N).data, q = mc.getImageData(0, 0, N, N).data, M = N * N, d = new Float32Array(4 * M);
        for (let i = 0; i < M; i++) {
          const z = q[i * 4 + 3] > 20 ? 1 : 0;
          d[i] = 0.5 - z;
          for (let c = 0; c < 3; c++) d[i + (c + 1) * M] = z ? 0 : p2[i * 4 + c] / 127.5 - 1;
        }
        const { data: r } = await w.call({ cmd: "run", key, data: d, dims: [1, 4, N, N] }, [d.buffer]);
        const im = new ImageData(N, N);
        for (let i = 0; i < M; i++) {
          for (let c = 0; c < 3; c++) im.data[i * 4 + c] = r[i + c * M] * 127.5 + 127.5;
          im.data[i * 4 + 3] = 255;
        }
        const f = canvas(N, N);
        ctx(f).putImageData(im, 0, 0);
        const patch = canvas(cw, ch), pc = ctx(patch), soft2 = Math.max(1, S / 300);
        pc.filter = `blur(${soft2}px)`;
        pc.drawImage(hole, -X2, -Y);
        pc.filter = "none";
        pc.drawImage(hole, -X2, -Y);
        pc.globalCompositeOperation = "source-in";
        pc.drawImage(f, 0, 0, cw, ch);
        o.drawImage(patch, X2, Y);
        await pause();
      }
      return out2;
    });
  }

  // ../../tmp/sb/js/convert.js
  var pdfLib = () => lib("lib/pdf-lib.min.js", "PDFLib");
  var pj;
  var pdfjs = async () => {
    if (!pj) {
      pj = await mod("lib/pdf.min.js", "LimpedePdf");
      if (LOCAL) pj.GlobalWorkerOptions.workerPort = new Worker(await LOCAL.script("pdf-worker"));
      else pj.GlobalWorkerOptions.workerSrc = new URL("lib/pdf.worker.min.js", document.baseURI).href;
    }
    return pj;
  };
  var flat = (c) => {
    const o = canvas(c.width, c.height), x = ctx(o);
    x.fillStyle = "#fff";
    x.fillRect(0, 0, o.width, o.height);
    x.drawImage(c, 0, 0);
    return o;
  };
  async function imagesToPdf(list, { page = "a4", turn = "auto", margin = 0, q = 0.92 }, say) {
    const { PDFDocument } = await pdfLib(), doc = await PDFDocument.create(), M = margin * 72 / 25.4, A = { a4: [595.28, 841.89], letter: [612, 792] }[page];
    let i = 0;
    for (const it of list) {
      say?.(`Page ${i + 1} of ${list.length}`, i++ / list.length);
      const c = it instanceof HTMLCanvasElement ? it : await decode(it), im = await doc.embedJpg(await (await toBlob(flat(c), "image/jpeg", q)).arrayBuffer());
      let w, h;
      if (!A) {
        const k2 = Math.min(1, 1440 / Math.max(c.width, c.height));
        w = c.width * k2 * 0.75 + 2 * M;
        h = c.height * k2 * 0.75 + 2 * M;
      } else {
        [w, h] = A;
        if (turn === "land" || turn === "auto" && c.width > c.height) [w, h] = [h, w];
      }
      const p2 = doc.addPage([w, h]), k = Math.min((w - 2 * M) / c.width, (h - 2 * M) / c.height), iw = c.width * k, ih = c.height * k;
      p2.drawImage(im, { x: (w - iw) / 2, y: (h - ih) / 2, width: iw, height: ih });
      await pause();
    }
    return new Blob([await doc.save()], { type: "application/pdf" });
  }
  function tiff(c) {
    const { width: w, height: h } = c, p2 = ctx(c).getImageData(0, 0, w, h).data, n2 = 11, off = 8 + 2 + n2 * 12 + 4, ex = 8, b = new ArrayBuffer(off + ex + p2.length), v = new DataView(b);
    v.setUint16(0, 18761);
    v.setUint16(2, 42, true);
    v.setUint32(4, 8, true);
    v.setUint16(8, n2, true);
    [[256, 4, 1, w], [257, 4, 1, h], [258, 3, 4, off], [259, 3, 1, 1], [262, 3, 1, 2], [273, 4, 1, off + ex], [277, 3, 1, 4], [278, 4, 1, h], [279, 4, 1, p2.length], [284, 3, 1, 1], [338, 3, 1, 2]].forEach(([t, y, k, x], i) => {
      const o = 10 + i * 12;
      v.setUint16(o, t, true);
      v.setUint16(o + 2, y, true);
      v.setUint32(o + 4, k, true);
      v.setUint32(o + 8, x, true);
    });
    for (let i = 0; i < 4; i++) v.setUint16(off + i * 2, 8, true);
    new Uint8Array(b, off + ex).set(p2);
    return new Blob([b], { type: "image/tiff" });
  }
  var EXT = { jpg: "jpg", png: "png", webp: "webp", tiff: "tiff" };
  var enc = (c, t, q) => t === "tiff" ? tiff(c) : encode(c, t, q);
  async function ico(c) {
    const S = [16, 32, 48], P2 = [];
    for (const s of S) P2.push(new Uint8Array(await (await toBlob(square(c, s), "image/png")).arrayBuffer()));
    let o = 6 + 16 * S.length;
    const h = new DataView(new ArrayBuffer(o));
    h.setUint16(2, 1, true);
    h.setUint16(4, S.length, true);
    S.forEach((s, i) => {
      const q = 6 + 16 * i;
      h.setUint8(q, s);
      h.setUint8(q + 1, s);
      h.setUint16(q + 4, 1, true);
      h.setUint16(q + 6, 32, true);
      h.setUint32(q + 8, P2[i].length, true);
      h.setUint32(q + 12, o, true);
      o += P2[i].length;
    });
    return new Blob([h.buffer, ...P2]);
  }
  var square = (c, s) => {
    const o = canvas(s, s), k = s / Math.max(c.width, c.height), r = resized(c, Math.max(1, c.width * k), Math.max(1, c.height * k));
    ctx(o).drawImage(r, (s - r.width) / 2, (s - r.height) / 2);
    return o;
  };
  async function zip(files2, title) {
    const Z = await lib("lib/jszip.min.js", "JSZip"), z = new Z(), seen = {};
    for (const f of files2) {
      let n2 = f.name;
      seen[n2] ? n2 = n2.replace(/(\.[^.]+)$/, `-${++seen[n2]}$1`) : seen[n2] = 1;
      z.file(n2, f.blob);
    }
    return { name: title + ".zip", blob: await z.generateAsync({ type: "blob" }) };
  }
  function pagesOf(s, n2) {
    const r = [];
    for (const q of s.split(/[,; ]+/).filter(Boolean)) {
      const m = q.match(/^(\d+)(?:-(\d+))?$/);
      if (!m) throw new UserError("Write the pages like this: 1-3, 5, 8");
      const a = +m[1], b = +(m[2] || a);
      if (!a || a > n2 || b > n2 || b < a) throw new UserError(`This PDF has ${n2} pages. Check the numbers.`);
      for (let i = a; i <= b; i++) r.push(i - 1);
    }
    if (!r.length) throw new UserError("Write which pages you want, for example 1-3, 5");
    return r;
  }
  var loadPdf = async (f) => {
    const { PDFDocument } = await pdfLib();
    try {
      return await PDFDocument.load(await f.arrayBuffer());
    } catch (e) {
      throw new UserError(/encrypt/i.test(e.message) ? `“${f.name}” has a password. Remove it and try again.` : `“${f.name}” can't be read as a PDF.`);
    }
  };
  var each = (files2, say, fn, ctl) => (async () => {
    const out2 = [];
    for (let i = 0; i < files2.length; i++) {
      const f = files2[i];
      if (ctl?.signal.aborted) throw new Cancelled();
      const pre = files2.length > 1 ? `${i + 1} of ${files2.length}: ` : "";
      const s = (t, q, l) => say(pre + t, q == null ? null : (i + q) / files2.length, l);
      s(f.name, 0);
      const r = await fn(f, s);
      out2.push(...[].concat(r));
      await pause();
    }
    return out2;
  })();
  var IMG = "image/*,.heic,.heif";
  var PDF = "application/pdf,.pdf";
  var CONV = [
    {
      id: "images-to-pdf",
      ic: "pdf",
      t: "Images to PDF",
      d: "One or more pictures in a single PDF, in the order of the list.",
      acc: IMG,
      many: 1,
      order: 1,
      go: "Make PDF",
      o: [["page", "Page", [["a4", "A4"], ["letter", "Letter"], ["fit", "Same as picture"]]], ["turn", "Orientation", [["auto", "Auto"], ["port", "Portrait"], ["land", "Landscape"]], (v) => v.page !== "fit"], ["margin", "Margins", [[0, "None"], [10, "10 mm"], [20, "20 mm"]]]],
      run: async (f, o, say) => [{ name: (f.length === 1 ? stem(f[0].name) : "images") + ".pdf", blob: await imagesToPdf(f, o, say) }]
    },
    {
      id: "pdf-to-images",
      ic: "img",
      t: "PDF to images",
      d: "Every page becomes its own picture.",
      acc: PDF,
      many: 1,
      go: "Make images",
      o: [["type", "Format", [["jpg", "JPG"], ["png", "PNG"]]], ["dpi", "Quality", [[96, "Screen"], [150, "Good"], [300, "Print"]]]],
      def: { dpi: 150 },
      run: (f, o, say, c) => each(f, say, async (x, s) => {
        const L = await pdfjs();
        let d;
        try {
          d = await L.getDocument({ data: await x.arrayBuffer(), isEvalSupported: false }).promise;
        } catch (e) {
          throw new UserError(/password/i.test(e.name + e.message) ? `“${x.name}” has a password. Remove it and try again.` : `“${x.name}” can't be read as a PDF.`);
        }
        const r = [];
        for (let i = 1; i <= d.numPages; i++) {
          if (c.signal.aborted) throw new Cancelled();
          s(`page ${i} of ${d.numPages}`, (i - 1) / d.numPages);
          const p2 = await d.getPage(i), v0 = p2.getViewport({ scale: 1 }), v = p2.getViewport({ scale: Math.min(o.dpi / 72, Math.sqrt(MAXPX / 2 / (v0.width * v0.height))) }), q = canvas(v.width, v.height);
          await p2.render({ canvasContext: ctx(q), viewport: v, background: "#fff" }).promise;
          r.push({ name: `${stem(x.name)}-${String(i).padStart(String(d.numPages).length, "0")}.${o.type}`, blob: await enc(q, o.type, 0.9) });
        }
        return r;
      }, c)
    },
    {
      id: "format",
      ic: "swap",
      t: "Change format",
      d: "iPhone HEIC, WebP, AVIF, SVG, GIF or BMP, turned into what you need.",
      acc: IMG,
      many: 1,
      go: "Convert",
      o: [["type", "New format", [["jpg", "JPG"], ["png", "PNG"], ["webp", "WebP"], ["tiff", "TIFF"]]], ["q", "Quality", { min: 30, max: 100 }, (v) => /jpg|webp/.test(v.type)]],
      def: { q: 92 },
      run: (f, o, say, c) => each(f, say, async (x) => ({ name: `${stem(x.name)}.${EXT[o.type]}`, blob: await enc(await decode(x), o.type, o.q / 100) }), c)
    },
    {
      id: "compress",
      ic: "zip",
      t: "Compress",
      d: "For sites and forms that want a picture under a certain size.",
      acc: IMG,
      many: 1,
      go: "Compress",
      o: [["kb", "At most", [[100, "100 KB"], [200, "200 KB"], [500, "500 KB"], [1e3, "1 MB"], [2e3, "2 MB"]]], ["type", "Format", [["jpg", "JPG"], ["webp", "WebP"]]]],
      def: { kb: 500 },
      run: (f, o, say, c) => each(f, say, async (x, s) => {
        if (x.size <= o.kb * 1024 && /^image\/(jpe?g|png|webp)$/.test(x.type)) return { name: x.name, blob: x, note: "already under the limit, left as it was" };
        let k = await decode(x), best = null;
        for (let t = 0; t < 9 && !best; t++) {
          let a = 0.35, b = 0.95;
          for (let i = 0; i < 6; i++) {
            const q = i ? (a + b) / 2 : b, r = await enc(k, o.type, q);
            if (r.size <= o.kb * 1024) {
              best = r;
              a = q;
              if (!i) break;
            } else b = q;
          }
          s(x.name, 0.1 * (t + 1));
          if (!best) k = resized(k, k.width * 0.75, k.height * 0.75);
        }
        if (!best) throw new UserError(`“${x.name}” does not fit in ${o.kb} KB.`);
        return { name: `${stem(x.name)}.${o.type}`, blob: best, note: `was ${size(x.size)}, now ${nice(k.width)} × ${nice(k.height)} px` };
      }, c)
    },
    {
      id: "resize",
      ic: "crop",
      t: "Resize",
      d: "One size for all pictures at once. Proportions stay the same.",
      acc: IMG,
      many: 1,
      go: "Resize",
      o: [["side", "Long side", [[800, "800 px"], [1200, "1200 px"], [1920, "1920 px"], [2560, "2560 px"], [3840, "3840 px"]]], ["type", "Format", [["jpg", "JPG"], ["png", "PNG"], ["webp", "WebP"]]]],
      def: { side: 1920 },
      run: (f, o, say, c) => each(f, say, async (x) => {
        const a = await decode(x), k = o.side / Math.max(a.width, a.height), r = resized(a, a.width * k, a.height * k);
        return { name: `${stem(x.name)}-${o.side}.${o.type}`, blob: await enc(r, o.type, 0.92), note: `${nice(r.width)} × ${nice(r.height)} px` + (k > 1.2 ? ", enlarged without AI" : "") };
      }, c)
    },
    {
      id: "enhance-many",
      ic: "star",
      t: "Enhance many",
      d: "The AI enlarges every picture in the list, one after another.",
      acc: IMG,
      many: 1,
      go: "Enhance",
      o: [["s", "Size", [[2, "2×"], [4, "4×"], ["4k", "Up to 4K"]]], ["model", "Type of pictures", [["gen", "Photos"], ["anime", "Drawings, anime"]]], ["type", "Format", [["jpg", "JPG"], ["png", "PNG"], ["webp", "WebP"]]]],
      run: (f, o, say, c) => each(f, say, async (x, s) => {
        const a = await decode(x), k = Math.min(o.s === "4k" ? Math.max(1, 3840 / Math.max(a.width, a.height)) : o.s, Math.sqrt(MAXPX / (a.width * a.height))), r = await enhance(a, a.width * k, a.height * k, { model: o.model, dn: 0.5 }, { say: (t, q, l) => s(t, q, l), signal: c.signal });
        return { name: `${stem(x.name)}-limpede.${o.type}`, blob: await enc(r, o.type, 0.94), note: `${nice(a.width)} × ${nice(a.height)}, now ${nice(r.width)} × ${nice(r.height)} px` };
      }, c)
    },
    {
      id: "cut-out-many",
      ic: "bg",
      t: "Cut out many",
      d: "Good for product photos. You get PNGs, transparent or on white.",
      acc: IMG,
      many: 1,
      go: "Remove backgrounds",
      o: [["b", "Behind it", [["none", "Transparent"], ["white", "White"]]]],
      run: (f, o, say, c) => each(f, say, async (x, s) => {
        const a = await decode(x), m = await matte(a, { say: (t, q) => s(t, q), signal: c.signal }), r = canvas(a.width, a.height), k = ctx(r);
        k.drawImage(a, 0, 0);
        k.globalCompositeOperation = "destination-in";
        k.drawImage(m, 0, 0, r.width, r.height);
        return { name: `${stem(x.name)}-cutout.png`, blob: await enc(o.b === "white" ? flat(r) : r, "png") };
      }, c)
    },
    {
      id: "image-to-text",
      ic: "text",
      t: "Image to text",
      d: "Copy the text out of a screenshot, a scanned page or a receipt.",
      acc: IMG,
      many: 1,
      go: "Read the text",
      o: [["lang", "Language", [["eng+ron", "English and Romanian"], ["eng", "English only"], ["rus", "Russian"]]]],
      run: async (f, o, say, c) => {
        const T = await lib("lib/tesseract.min.js", "Tesseract"), here = (s2) => new URL(s2, document.baseURI).href;
        say("Loading the language", null);
        const langs = [];
        for (const code of o.lang.split("+")) langs.push({ code, data: new Uint8Array(await asset("ocr-" + code, (q) => say("Loading the language", q))) });
        let s = say;
        const w = await T.createWorker(langs, 1, { workerPath: LOCAL ? await LOCAL.script("ocr") : here("lib/tesseract-worker.min.js"), corePath: here("lib/tesseract-core-simd-lstm.wasm.js"), workerBlobURL: false, cacheMethod: "none", logger: (m) => m.status === "recognizing text" && s("Reading the text", m.progress), errorHandler: (e) => console.error(e) });
        try {
          return await each(f, say, async (x, q) => {
            s = q;
            let a = await decode(x);
            if (Math.max(a.width, a.height) < 1400) a = resized(a, a.width * 2, a.height * 2);
            const { data } = await w.recognize(flat(a));
            const t = data.text.trim();
            return { name: `${stem(x.name)}.txt`, blob: new Blob([t || " "], { type: "text/plain" }), text: t || "No text was found in this picture." };
          }, c);
        } finally {
          w.terminate();
        }
      }
    },
    {
      id: "merge-pdf",
      ic: "pages",
      t: "Merge PDFs",
      d: "Several PDF files in one, in the order of the list.",
      acc: PDF,
      many: 1,
      order: 1,
      min: 2,
      go: "Merge",
      o: [],
      run: async (f, o, say) => {
        const { PDFDocument } = await pdfLib(), d = await PDFDocument.create();
        for (let i = 0; i < f.length; i++) {
          say(f[i].name, i / f.length);
          const s = await loadPdf(f[i]);
          (await d.copyPages(s, s.getPageIndices())).forEach((p2) => d.addPage(p2));
          await pause();
        }
        return [{ name: "merged.pdf", blob: new Blob([await d.save()], { type: "application/pdf" }), note: `${d.getPageCount()} pages` }];
      }
    },
    {
      id: "extract-pages",
      ic: "pages",
      t: "Extract PDF pages",
      d: "Keep only the pages you need, in the order you write them.",
      acc: PDF,
      go: "Extract",
      o: [["p", "Pages", { text: "1-3, 5" }]],
      def: { p: "1" },
      run: async ([f], o) => {
        const { PDFDocument } = await pdfLib(), s = await loadPdf(f), d = await PDFDocument.create(), n2 = pagesOf(o.p, s.getPageCount());
        (await d.copyPages(s, n2)).forEach((p2) => d.addPage(p2));
        return [{ name: `${stem(f.name)}-pages.pdf`, blob: new Blob([await d.save()], { type: "application/pdf" }), note: `${n2.length} of ${s.getPageCount()} pages` }];
      }
    },
    {
      id: "favicon",
      ic: "star",
      t: "Site icons",
      d: "Turn a logo into favicon.ico and the PNGs phones ask for, in one ZIP.",
      acc: IMG,
      go: "Make icons",
      o: [],
      run: async ([f]) => {
        const c = await decode(f), r = [{ name: "favicon.ico", blob: await ico(c) }];
        for (const [n2, s] of [["apple-touch-icon", 180], ["icon-192", 192], ["icon-512", 512]]) r.push({ name: n2 + ".png", blob: await toBlob(square(c, s), "image/png") });
        return [{ ...await zip(r, "favicon"), note: "favicon.ico and 3 PNGs" }];
      }
    }
  ];
  var cur = CONV[0];
  var files = [];
  var out = [];
  var busy = null;
  var vals = {};
  var val = (t) => vals[t.id] ??= Object.assign(Object.fromEntries(t.o.filter((o) => Array.isArray(o[2])).map((o) => [o[0], o[2][0][0]])), t.def || {});
  var isPdf = (f) => /pdf$/i.test(f.type || f.name);
  var okFor = (t, f) => t.acc === PDF ? isPdf(f) : !isPdf(f) && (/^image\//.test(f.type) || /\.(hei[cf]|avif|svg|webp|jpe?g|png|gif|bmp)$/i.test(f.name));
  var thumbs = /* @__PURE__ */ new WeakMap();
  var kill = (l) => l.forEach((o) => o.url && URL.revokeObjectURL(o.url));
  function add(list) {
    if (busy) return toast("Wait for the conversion to finish, or press Stop.", true);
    list = [...list];
    if (list.length && !list.some((f) => okFor(cur, f))) {
      const pdf = isPdf(list[0]);
      if (pdf || /^image/.test(list[0].type)) choose(pdf ? "pdf-to-images" : "format");
    }
    const ok = list.filter((f) => okFor(cur, f));
    if (ok.length < list.length) toast(cur.acc === PDF ? "Only PDF files work here." : "Only images work here.", true);
    if (!ok.length) return;
    files = cur.many ? [...files, ...ok] : ok.slice(0, 1);
    kill(out);
    out = [];
    draw();
  }
  function choose(id) {
    if (busy) return;
    const n2 = CONV.find((c) => c.id === id) || CONV[0];
    if (n2.acc !== cur.acc) files = [];
    if (!n2.many) files = files.slice(0, 1);
    cur = n2;
    kill(out);
    out = [];
    draw();
  }
  async function run() {
    const ab = new AbortController();
    busy = ab;
    kill(out);
    out = [];
    draw();
    const t = $("#c-t"), b = $("#c-b"), say = (x, q, l) => {
      t.textContent = x + (l > 2 ? `, ${secs(l)} left` : "");
      b.parentElement.classList.toggle("any", q == null);
      b.style.width = q == null ? "" : q * 100 + "%";
    };
    say("Starting", null);
    try {
      await pause();
      const r = await Promise.race([cur.run(files, val(cur), say, ab), new Promise((_, j) => ab.signal.addEventListener("abort", () => j(new Cancelled())))]);
      out = r.map((o) => ({ ...o, url: /^image\/(png|jpe?g|webp)/.test(o.blob.type) ? URL.createObjectURL(o.blob) : null }));
    } catch (e) {
      if (!(e instanceof Cancelled)) {
        console.error(e);
        toast(e instanceof UserError ? e.message : "That did not work on this file. Try another one.", true);
      }
    }
    busy = null;
    draw();
    $(".out", host)?.scrollIntoView({ block: "nearest" });
  }
  var host;
  function draw() {
    host ??= $("#cv");
    const v = val(cur), nav = el("nav", { className: "cvn" }, ...CONV.map((c) => {
      const b = el("button", { innerHTML: icon(c.ic), onclick: () => {
        location.hash = "convert-" + c.id;
      }, disabled: !!busy });
      b.append(c.t);
      b.setAttribute("aria-pressed", c === cur);
      return b;
    }));
    nav.ariaLabel = "Converters";
    const old = $(".cvn", host), sc = old ? [old.scrollLeft, old.scrollTop] : null, body = el("div");
    body.append(el("div", {}, el("h2", { textContent: cur.t }), el("p", { className: "d", textContent: cur.d })));
    const dz = el("button", { className: "dz" + (files.length ? " sm" : ""), disabled: !!busy, innerHTML: icon(files.length ? "plus" : cur.acc === PDF ? "pdf" : "img"), onclick: async () => add(await pick({ accept: cur.acc, multiple: !!cur.many })) });
    dz.append(el("b", { textContent: files.length ? cur.many ? "Add more" : "Choose another" : cur.acc === PDF ? "Choose PDF files" : cur.many ? "Choose images" : "Choose an image" }), el("span", { textContent: "or drop them here" }));
    if (files.length) body.append(el("ul", { className: "files" }, ...files.map((f, i) => {
      let th;
      if (isPdf(f)) th = el("span", { className: "th", innerHTML: icon("pdf") });
      else {
        if (!thumbs.has(f)) thumbs.set(f, URL.createObjectURL(f));
        th = el("img", { className: "th", src: thumbs.get(f), alt: "", onerror: () => th.replaceWith(el("span", { className: "th", innerHTML: icon("img") })) });
      }
      const B = (ic, t, fn, off) => {
        const b = el("button", { className: "ic", innerHTML: icon(ic), title: t, onclick: fn, disabled: !!busy || off });
        b.ariaLabel = t;
        return b;
      }, li = el("li", {}, th, el("div", {}, el("b", { textContent: f.name }), el("small", { textContent: size(f.size) })));
      if (cur.order && files.length > 1) {
        const m = (d) => () => {
          [files[i], files[i + d]] = [files[i + d], files[i]];
          draw();
        }, u = B("back", "Move up", m(-1), i === 0), w = B("back", "Move down", m(1), i === files.length - 1);
        u.firstChild.style.rotate = "90deg";
        w.firstChild.style.rotate = "-90deg";
        li.append(u, w);
      }
      li.append(B("x", "Remove from the list", () => {
        files.splice(i, 1);
        draw();
      }));
      return li;
    })));
    body.append(dz);
    if (files.length) {
      const op = el("div", { className: "opts" });
      for (const [k, t, c, when] of cur.o) {
        if (when && !when(v)) continue;
        if (Array.isArray(c)) op.append(el("div", {}, el("h3", { textContent: t }), el("div", { className: "chips" }, ...c.map(([x, n2]) => {
          const b = el("button", { className: "chip", textContent: n2, disabled: !!busy, onclick: () => {
            v[k] = x;
            draw();
          } });
          b.setAttribute("aria-pressed", v[k] === x);
          return b;
        }))));
        else if (c.text) {
          const i = el("input", { className: "fld", id: "c-" + k, value: v[k], placeholder: c.text, oninput: () => {
            v[k] = i.value;
          } });
          op.append(el("div", {}, el("h3", {}, el("label", { htmlFor: i.id, textContent: `${t}, for example ${c.text}` })), i));
        } else op.append(slider(t, v[k], c.min, c.max, (x) => {
          v[k] = x;
        }, { fmt: (x) => x + "%" }));
      }
      body.append(op);
      if (busy) body.append(el("div", { className: "runp" }, el("span", { id: "c-t", role: "status" }), el("div", { className: "pb", innerHTML: '<i id="c-b"></i>' }), el("div", {}, el("button", { className: "btn ghost", textContent: "Stop", onclick: () => {
        busy?.abort();
      } }))));
      else {
        const few = files.length < (cur.min || 1);
        body.append(el("div", {}, el("button", { className: "btn big " + (out.length ? "" : "sun"), textContent: cur.go, onclick: run, disabled: few }), few ? el("p", { className: "d", textContent: `Add at least ${cur.min} files.` }) : ""));
      }
    }
    if (out.length) {
      const o = el("div", { className: "out" }, el("h3", { textContent: out.length === 1 ? "Done, 1 file" : `Done, ${out.length} files` }));
      const total = out.reduce((s, x) => s + x.blob.size, 0);
      o.append(el("ul", { className: "files" }, ...out.map((x) => {
        const li = el("li", {}, x.url ? el("img", { className: "th", src: x.url, alt: "" }) : el("span", { className: "th", innerHTML: icon(/pdf$/.test(x.name) ? "pdf" : /zip$/.test(x.name) ? "zip" : "text") }), el("div", {}, el("b", { textContent: x.name }), el("small", { textContent: size(x.blob.size) + (x.note ? `, ${x.note}` : "") }))), b = el("button", { className: "btn " + (out.length === 1 ? "sun" : ""), textContent: "Save", onclick: () => save(x.blob, x.name) });
        if (x.text) li.append(el("button", { className: "btn", textContent: "Copy", onclick: async (e) => {
          try {
            await navigator.clipboard.writeText(x.text);
            e.target.textContent = "Copied";
          } catch {
            toast("Copying is not allowed here. Select the text below.", true);
          }
        } }));
        li.append(b);
        return li;
      })));
      for (const x of out) if (x.text) o.append(el("pre", { textContent: x.text }));
      if (out.length > 1) o.append(el("div", { style: "margin-top:14px" }, el("button", { className: "btn sun", textContent: `Save all in a ZIP (${size(total)})`, onclick: async (e) => {
        e.target.disabled = true;
        const z = await zip(out, "limpede-" + cur.id);
        await save(z.blob, z.name);
        e.target.disabled = false;
      } })));
      body.append(o);
    }
    host.replaceChildren(nav, el("main", { className: "cvm" }, body));
    if (sc) {
      nav.scrollLeft = sc[0];
      nav.scrollTop = sc[1];
    }
  }

  // ../../tmp/sb/js/render.js
  var ZERO = { ev: 0, con: 0, hi: 0, sh: 0, sat: 0, vib: 0, temp: 0, tint: 0, cla: 0, sharp: 0, nr: 0, fade: 0, vig: 0, grain: 0, split: 0, bw: 0 };
  var KEYS = Object.keys(ZERO);
  var FILTERS = [
    ["None", {}],
    ["Vivid", { con: 14, vib: 45, cla: 18, sat: 6 }],
    ["Sunset", { temp: 34, split: 55, con: 8, vib: 18, ev: 4 }],
    ["Neon", { con: 24, sat: 28, tint: 26, temp: -22, cla: 22, sh: -12 }],
    ["Film", { fade: 34, split: 38, sat: -14, grain: 26, con: 6 }],
    ["Cool", { temp: -36, con: 10, sat: -8, hi: 10 }],
    ["Matte", { fade: 46, con: -10, sat: -20, sh: 16 }],
    ["Dramatic", { con: 34, cla: 48, hi: -30, sh: -8, sat: -16, vig: 34 }],
    ["Pastel", { ev: 14, con: -20, sat: -10, fade: 28, tint: 10, sh: 22 }],
    ["Night", { ev: -16, temp: -30, tint: 14, con: 20, vig: 40, sh: 10 }],
    ["Mono", { bw: 100, con: 18, cla: 16 }],
    ["Noir", { bw: 100, con: 46, vig: 44, grain: 30, cla: 26 }]
  ];
  function merged(adj, filter, k = 1) {
    const f = FILTERS[filter || 0][1], o = {};
    for (const n2 of KEYS) o[n2] = (adj[n2] || 0) + (f[n2] || 0) * k;
    o.bw = Math.min(100, o.bw);
    return o;
  }
  var VS2 = "attribute vec2 a;varying vec2 u;void main(){u=a;gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0.,1.);}";
  var FS2 = `precision highp float;varying vec2 u;uniform sampler2D T;uniform vec2 px,o,z,wide,gn;
uniform float ${KEYS.join(",")};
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
  var G;
  function gpu() {
    if (G !== void 0) return G;
    const cv = canvas(4, 4), gl = cv.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true, alpha: true });
    if (!gl) return G = null;
    const sh = (t, s) => {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x));
      return x;
    };
    const p2 = gl.createProgram();
    gl.attachShader(p2, sh(gl.VERTEX_SHADER, VS2));
    gl.attachShader(p2, sh(gl.FRAGMENT_SHADER, FS2));
    gl.linkProgram(p2);
    gl.useProgram(p2);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(p2, 0, "a");
    const a = gl.getAttribLocation(p2, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    cv.addEventListener("webglcontextlost", () => {
      G = void 0;
    });
    const loc = {};
    for (const k of [...KEYS, "px", "o", "z", "wide", "gn"]) loc[k] = gl.getUniformLocation(p2, k);
    return G = { cv, gl, loc };
  }
  function adjust(src, a, [ox, oy, zx, zy] = [0, 0, 1, 1], W = src.width, H = src.height) {
    const g2 = gpu();
    if (!g2 || !KEYS.some((k) => a[k])) return src;
    const { cv, gl, loc } = g2, w = src.width, h = src.height;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const sx = w / (zx * W), r = 7e-3 * Math.max(W, H);
    const st = Math.max(1, sx);
    gl.uniform2f(loc.px, st / w, st / h);
    gl.uniform2f(loc.o, ox, oy);
    gl.uniform2f(loc.z, zx, zy);
    gl.uniform2f(loc.wide, r / (zx * W), r / (zy * H));
    gl.uniform2f(loc.gn, W / Math.max(W, H) * 1100, H / Math.max(W, H) * 1100);
    for (const k of KEYS) gl.uniform1f(loc[k], a[k] / 100);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return cv;
  }
  var FONT = { Onest: 700, Geologica: 800, Caveat: 700, "Playfair Display": 700, Oswald: 700, Anton: 400 };
  var FONTS = Object.keys(FONT);
  var fontOf = (l) => `${FONT[l.font] || 700} ${l.size}px "${l.font}", sans-serif`;
  function drawLayer(x, l) {
    x.save();
    x.transform(...l.m);
    if (l.type === "text") {
      x.font = fontOf(l);
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.lineJoin = "round";
      const rows = l.text.split("\n"), lh = l.size * 1.24;
      rows.forEach((t, i) => {
        const y = (i - (rows.length - 1) / 2) * lh;
        if (l.style === "box") {
          const w = x.measureText(t).width;
          x.fillStyle = l.color;
          const p2 = l.size * 0.22;
          x.beginPath();
          x.roundRect(-w / 2 - p2, y - lh / 2, w + 2 * p2, lh, l.size * 0.14);
          x.fill();
          x.fillStyle = light(l.color) ? "#0b0910" : "#fff";
          x.fillText(t, 0, y);
        } else {
          if (l.style === "line") {
            x.strokeStyle = light(l.color) ? "#0b0910" : "#fff";
            x.lineWidth = l.size * 0.13;
            x.strokeText(t, 0, y);
          }
          if (l.style === "shadow") {
            x.shadowColor = "rgba(0,0,0,.65)";
            x.shadowBlur = l.size * 0.25;
            x.shadowOffsetY = l.size * 0.05;
          }
          x.fillStyle = l.color;
          x.fillText(t, 0, y);
          x.shadowColor = "transparent";
        }
      });
    } else {
      x.globalAlpha = l.alpha ?? 1;
      x.strokeStyle = l.color;
      stroke(x, l.pts, l.size);
    }
    x.restore();
  }
  var light = (c) => {
    const n2 = parseInt(c.slice(1), 16);
    return (n2 >> 16) * 0.3 + (n2 >> 8 & 255) * 0.59 + (n2 & 255) * 0.11 > 140;
  };
  function stroke(x, p2, size2) {
    x.lineCap = x.lineJoin = "round";
    x.lineWidth = size2;
    x.beginPath();
    x.moveTo(p2[0], p2[1]);
    if (p2.length === 2) x.lineTo(p2[0] + 0.01, p2[1]);
    for (let i = 2; i < p2.length - 2; i += 2) x.quadraticCurveTo(p2[i], p2[i + 1], (p2[i] + p2[i + 2]) / 2, (p2[i + 1] + p2[i + 3]) / 2);
    if (p2.length > 2) x.lineTo(p2[p2.length - 2], p2[p2.length - 1]);
    x.stroke();
  }
  var GRADS = [["#ff7a59", "#ffd36b", "#6aa8ff"], ["#2b0a4d", "#8b3dff", "#ff62d0"], ["#0e2a3f", "#1c7c8c", "#9be7d6"], ["#f6f1ff", "#d9c8ff", "#b79aff"], ["#1b1b1f", "#4a4654", "#1b1b1f"]];
  var blurs = /* @__PURE__ */ new WeakMap();
  function blurred(src, mask, amt) {
    const c = blurs.get(mask);
    if (c?.amt === amt && c.src === src) return c.cv;
    const z = Math.min(1, 900 / Math.max(src.width, src.height)), base = canvas(src.width * z, src.height * z), rest = canvas(base.width, base.height), f = ctx(base), e = ctx(rest);
    e.drawImage(src, 0, 0, rest.width, rest.height);
    e.globalCompositeOperation = "destination-out";
    for (const g2 of [0, 4, -4]) {
      e.drawImage(mask, g2, 0, rest.width, rest.height);
      e.drawImage(mask, 0, g2, rest.width, rest.height);
    }
    const lv = [rest];
    while (Math.max(lv[0].width, lv[0].height) > 6) {
      const p2 = lv[0], n2 = canvas(Math.ceil(p2.width / 2), Math.ceil(p2.height / 2));
      ctx(n2).drawImage(p2, 0, 0, n2.width, n2.height);
      lv.unshift(n2);
    }
    for (const l of lv) for (let i = 0; i < 2; i++) f.drawImage(l, 0, 0, base.width, base.height);
    const k = Math.min(1, 900 / Math.max(base.width, base.height)), a = canvas(base.width * k, base.height * k), r = 2 + amt / 100 * 34, x = ctx(a);
    x.filter = `blur(${r}px)`;
    {
      const m = r * 2.6;
      x.drawImage(base, -m, -m, a.width + 2 * m, a.height + 2 * m);
    }
    if (!("filter" in CanvasRenderingContext2D.prototype)) {
      let s = a;
      for (let i = 0; i < 2 + amt / 25; i++) {
        const n2 = canvas(Math.max(4, s.width / 2), Math.max(4, s.height / 2));
        ctx(n2).drawImage(i ? s : base, 0, 0, n2.width, n2.height);
        s = n2;
      }
      x.drawImage(s, 0, 0, a.width, a.height);
    }
    blurs.set(mask, { amt, src, cv: a });
    return a;
  }
  function region(d, x, sx, sy, sw, sh, w, h) {
    const { base } = d, W = base.width, H = base.height, uv = [sx / W, sy / H, sw / W, sh / H], a = merged(d.adj, d.filter, d.fk);
    const part = (src) => {
      const c = canvas(w, h), t = ctx(c);
      t.imageSmoothingEnabled = w / sw < 3;
      t.drawImage(src, sx * src.width / W, sy * src.height / H, sw * src.width / W, sh * src.height / H, 0, 0, w, h);
      return c;
    };
    if (d.mask) {
      const b = d.bg;
      if (b.type === "color") {
        x.fillStyle = b.color;
        x.fillRect(0, 0, w, h);
      } else if (b.type === "blur") x.drawImage(adjust(part(blurred(base, d.mask, b.amt ?? 45)), a, uv, W, H), 0, 0);
      else if (b.type === "grad") {
        const k = w / sw, X2 = -sx * k, Y = -sy * k, g2 = x.createLinearGradient(X2, Y, X2 + W * k * 0.5, Y + H * k);
        GRADS[b.i].forEach((c, i, l) => g2.addColorStop(i / (l.length - 1), c));
        x.fillStyle = g2;
        x.fillRect(0, 0, w, h);
      } else if (b.type === "img" && b.img) {
        const s2 = Math.max(W / b.img.width, H / b.img.height), k = w / sw;
        x.drawImage(b.img, ((W - b.img.width * s2) / 2 - sx) * k, ((H - b.img.height * s2) / 2 - sy) * k, b.img.width * s2 * k, b.img.height * s2 * k);
      }
      const s = canvas(w, h), t = ctx(s);
      t.drawImage(adjust(part(base), a, uv, W, H), 0, 0);
      t.globalCompositeOperation = "destination-in";
      t.imageSmoothingEnabled = true;
      t.drawImage(d.mask, sx * d.mask.width / W, sy * d.mask.height / H, sw * d.mask.width / W, sh * d.mask.height / H, 0, 0, w, h);
      x.drawImage(s, 0, 0);
    } else x.drawImage(adjust(part(base), a, uv, W, H), 0, 0);
    if (d.layers.length) {
      x.save();
      x.scale(w / sw, h / sh);
      x.translate(-sx, -sy);
      for (const l of d.layers) drawLayer(x, l);
      x.restore();
    }
  }
  function full(d) {
    const { width: W, height: H } = d.base, out2 = canvas(W, H), o = ctx(out2), T = 2048, P2 = Math.ceil(7e-3 * Math.max(W, H)) + 4;
    for (let y = 0; y < H; y += T) for (let x = 0; x < W; x += T) {
      const x0 = Math.max(0, x - P2), y0 = Math.max(0, y - P2), x1 = Math.min(W, x + T + P2), y1 = Math.min(H, y + T + P2), c = canvas(x1 - x0, y1 - y0);
      region(d, ctx(c), x0, y0, x1 - x0, y1 - y0, x1 - x0, y1 - y0);
      const w = Math.min(T, W - x), h = Math.min(T, H - y);
      o.drawImage(c, x - x0, y - y0, w, h, x, y, w, h);
    }
    return out2;
  }
  function auto(base) {
    const c = canvas(160, 160), x = ctx(c, { willReadFrequently: true });
    x.drawImage(base, 0, 0, 160, 160);
    const p2 = x.getImageData(0, 0, 160, 160).data;
    const l = [];
    let r = 0, g2 = 0, b = 0, s = 0;
    for (let i = 0; i < p2.length; i += 4) {
      l.push((p2[i] * 0.2126 + p2[i + 1] * 0.7152 + p2[i + 2] * 0.0722) / 255);
      r += p2[i];
      g2 += p2[i + 1];
      b += p2[i + 2];
      s += (Math.max(p2[i], p2[i + 1], p2[i + 2]) - Math.min(p2[i], p2[i + 1], p2[i + 2])) / 255;
    }
    l.sort((a, b2) => a - b2);
    const n2 = l.length, q = (f) => l[Math.floor(f * (n2 - 1))], mid = q(0.5), lo = q(0.02), hi = q(0.98), lim = (v, a, b2) => Math.round(Math.min(b2, Math.max(a, v)));
    return { ...ZERO, ev: lim(Math.log2(0.4 / Math.max(0.1, mid)) * 13, -14, 20), con: lim((1 - (hi - lo)) * 60, 0, 28), sh: lim((0.12 - q(0.1)) * 130, 0, 26), hi: lim((0.93 - q(0.95)) * -60, -24, 0) || 0, vib: lim((0.34 - s / n2) * 90, 0, 32), temp: lim((b - r) / (r + g2 + b) * 110, -16, 16), cla: 12 };
  }

  // ../../tmp/sb/js/editor.js
  var stage = $("#stage");
  var view = $("#view");
  var panel = $("#panel");
  var WALLS = {
    mine: ["My screen", Math.round(screen.width * devicePixelRatio), Math.round(screen.height * devicePixelRatio)],
    hd: ["Full HD", 1920, 1080],
    "2k": ["2K", 2560, 1440],
    "4k": ["4K", 3840, 2160],
    wide: ["Ultrawide", 3440, 1440],
    phone: ["Phone", 1080, 2400],
    phonehd: ["Large phone", 1440, 3120],
    tab: ["Tablet", 2048, 2732]
  };
  var D = null;
  var hist = [];
  var at = -1;
  var tool = "enhance";
  var name = "image";
  var live = null;
  var cmp = false;
  var split = 0.5;
  var tilt = 0;
  var job = null;
  var V = { k: 1, x: 0, y: 0, fit: true };
  var O = { goal: "x4", model: "gen", dn: 0.5, brush: 60, mode: "ai", strokes: [], cur: null, refine: 0, draw: false, pen: "#ffd23c", penSize: 14, sel: null, crop: null, ratio: null, wall: innerWidth < 760 ? "mine" : "4k", openers: { Light: true, Color: true } };
  var TOOLS = [["enhance", "up", "Enhance"], ["bg", "bg", "Background"], ["erase", "erase", "Erase"], ["adjust", "sliders", "Adjust"], ["filter", "filter", "Filters"], ["crop", "crop", "Crop"], ["text", "text", "Text and draw"]];
  var HASH = { enhance: "enhance", bg: "background", erase: "erase", adjust: "adjust", filter: "filters", crop: "crop", text: "text" };
  var EMPTY = {
    enhance: ["Enhance a picture", "Make a small or blurry picture bigger and sharper."],
    bg: ["Remove a background", "Cut out a person or an object, then put anything behind it."],
    erase: ["Erase objects", "Paint over something and it disappears."],
    adjust: ["Adjust a picture", "Light, color and detail, with a one-tap Auto."],
    filter: ["Add a filter", "Eleven looks, each as strong as you like."],
    crop: ["Crop and rotate", "Crop, straighten, flip or resize."],
    text: ["Text and drawing", "Write or draw right on the picture."]
  };
  var dims = () => live ? live.out : D.base;
  var dirtyDoc = () => D && at > 0;
  var isDirty = dirtyDoc;
  function push(p2) {
    D = { ...D, ...p2 };
    hist = hist.slice(0, at + 1);
    hist.push(D);
    at++;
    const cost = () => {
      const s = /* @__PURE__ */ new Set();
      for (const d of hist) for (const c of [d.base, d.before, d.mask]) if (c) s.add(c);
      let n2 = 0;
      for (const c of s) n2 += c.width * c.height;
      return n2;
    };
    while (hist.length > 2 && (hist.length > 40 || cost() > MAXPX * 4)) {
      hist.splice(1, 1);
      at--;
    }
    sync();
  }
  function go(i) {
    if (job || i < 0 || i >= hist.length) return;
    const a = D.base;
    at = i;
    D = hist[i];
    O.sel = null;
    O.strokes = [];
    if (a.width !== D.base.width || a.height !== D.base.height) fit();
    setTool(tool);
    sync();
  }
  function sync() {
    $("#empty").hidden = !!D;
    $("#zoom").hidden = !D;
    $("#acts").style.visibility = D ? "" : "hidden";
    $("#b-undo").disabled = at <= 0 || !!job;
    $("#b-redo").disabled = at >= hist.length - 1 || !!job;
    $("#b-save").disabled = $("#b-new").disabled = !!job;
    if (D) {
      const i = $("#info");
      i.replaceChildren(el("b", { textContent: name }), `  ${nice(dims().width)} × ${nice(dims().height)} px`);
    }
    paint2();
  }
  async function open(file, then) {
    if (job) return toast("Wait for the AI to finish, or press Stop.", true);
    try {
      const c = await decode(file);
      name = stem(file.name || "pasted image.png");
      D = { base: c, before: c, mask: null, bg: { type: "none" }, adj: { ...ZERO }, filter: 0, fk: 1, layers: [] };
      hist = [D];
      at = 0;
      cmp = false;
      O.strokes = [];
      O.sel = null;
      O.crop = null;
      O.goal = Math.max(c.width, c.height) * 4 > 9e3 ? "x2" : "x4";
      if (c.width * c.height * 16 > MAXPX) O.goal = "x2";
      if (c.width * c.height * 4 > MAXPX) O.goal = "x1";
      fit();
      setTool(then?.tool || tool);
      if (then?.wall) {
        O.goal = "wall";
        O.wall = then.wall;
        setTool("enhance");
      }
      sync();
    } catch (e) {
      toast(e.message, true);
    }
  }
  async function sample(k, then) {
    const b = LOCAL ? new Blob([await LOCAL.grab([[`models/sample-${k}.js`, 0]])], { type: "image/png" }) : await (await fetch(`img/${k}-mic.png`)).blob();
    return open(new File([b], { flower: "flower", cat: "cat", china: "pagoda", coffee: "coffee" }[k] + ".png", { type: "image/png" }), then);
  }
  async function choose2() {
    const [f] = await pick();
    if (f) open(f);
  }
  function fit() {
    if (!D) return;
    const w = stage.clientWidth, h = stage.clientHeight, pad = w < 600 ? 14 : 36, { width: W, height: H } = dims();
    if (!w) return;
    V.k = Math.min((w - pad * 2) / W, (h - pad * 2) / H);
    V.x = (w - W * V.k) / 2;
    V.y = (h - H * V.k) / 2;
    V.fit = true;
    paint2();
  }
  function zoom(f, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2) {
    const k = clamp(V.k * f, Math.min(0.02, V.k), 16), r = k / V.k;
    V.x = cx - (cx - V.x) * r;
    V.y = cy - (cy - V.y) * r;
    V.k = k;
    V.fit = false;
    keep();
    paint2();
  }
  function keep() {
    const w = stage.clientWidth, h = stage.clientHeight, W = dims().width * V.k, H = dims().height * V.k, m = 60;
    V.x = clamp(V.x, Math.min(m - W, w - m), w - m);
    V.y = clamp(V.y, Math.min(m - H, h - m), h - m);
  }
  var raf = 0;
  function paint2() {
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      draw2();
    });
  }
  var checker;
  function draw2() {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = stage.clientWidth, h = stage.clientHeight;
    if (!w) return;
    if (view.width !== Math.round(w * dpr) || view.height !== Math.round(h * dpr)) {
      view.width = Math.round(w * dpr);
      view.height = Math.round(h * dpr);
    }
    const x = ctx(view);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, view.width, view.height);
    if (!D) return;
    const { width: W, height: H } = dims(), k = V.k;
    const sx = clamp(-V.x / k, 0, W), sy = clamp(-V.y / k, 0, H), ex = clamp((w - V.x) / k, 0, W), ey = clamp((h - V.y) / k, 0, H), sw = ex - sx, sh = ey - sy;
    if (sw <= 0 || sh <= 0) return;
    const pw = Math.max(1, Math.round(sw * k * dpr)), ph = Math.max(1, Math.round(sh * k * dpr)), px = (V.x + sx * k) * dpr, py = (V.y + sy * k) * dpr;
    $("#z-val").textContent = Math.round(k * dpr * 100) + "%";
    x.save();
    x.beginPath();
    x.rect(px, py, pw, ph);
    x.clip();
    if (!checker) {
      checker = canvas(24, 24);
      const c = ctx(checker);
      c.fillStyle = "#e9e4f2";
      c.fillRect(0, 0, 24, 24);
      c.fillStyle = "#fff";
      c.fillRect(0, 0, 12, 12);
      c.fillRect(12, 12, 12, 12);
    }
    x.fillStyle = x.createPattern(checker, "repeat");
    x.fillRect(px, py, pw, ph);
    x.imageSmoothingEnabled = k * dpr < 3;
    const put = (c) => x.drawImage(c, sx * c.width / W, sy * c.height / H, sw * c.width / W, sh * c.height / H, px, py, pw, ph);
    if (live) {
      x.imageSmoothingEnabled = true;
      put(live.under);
      put(live.out);
    } else {
      if (tilt) {
        const r = tilt * Math.PI / 180, cx = (V.x + W * k / 2) * dpr, cy = (V.y + H * k / 2) * dpr, z = cover(W, H, r);
        x.translate(cx, cy);
        x.rotate(r);
        x.scale(z, z);
        x.translate(-cx, -cy);
      }
      const c = canvas(pw, ph);
      region(D, ctx(c), sx, sy, sw, sh, pw, ph);
      x.drawImage(c, px, py);
      if (cmp) {
        x.save();
        x.beginPath();
        x.rect(0, 0, splitX() * dpr, view.height);
        x.clip();
        x.fillStyle = x.createPattern(checker, "repeat");
        x.fillRect(px, py, pw, ph);
        x.imageSmoothingEnabled = true;
        put(D.before);
        x.restore();
      }
    }
    x.restore();
    if (!live) {
      const toView = () => x.setTransform(k * dpr, 0, 0, k * dpr, V.x * dpr, V.y * dpr);
      const S = [...O.strokes, ...O.cur && tool !== "text" ? [O.cur] : []];
      if (S.length && !job) {
        const m = canvas(view.width, view.height), c = ctx(m);
        c.setTransform(k * dpr, 0, 0, k * dpr, V.x * dpr, V.y * dpr);
        c.strokeStyle = tool === "bg" ? O.refine < 0 ? "#ff4d6d" : "#3ddc97" : "#b14bff";
        for (const s2 of S) stroke(c, s2.pts, s2.size);
        x.globalAlpha = 0.58;
        x.drawImage(m, 0, 0);
        x.globalAlpha = 1;
      }
      if (O.cur && tool === "text") {
        toView();
        x.strokeStyle = O.pen;
        stroke(x, O.cur.pts, O.cur.size);
        x.setTransform(1, 0, 0, 1, 0, 0);
      }
      const l = tool === "text" && O.sel != null && D.layers[O.sel];
      if (l) {
        const [a, b] = bounds(l);
        toView();
        x.transform(...l.m);
        const z = Math.hypot(l.m[0], l.m[1]) * k;
        x.lineWidth = 1.5 / z;
        x.strokeStyle = "#fff";
        x.setLineDash([6 / z, 5 / z]);
        x.strokeRect(-a, -b, 2 * a, 2 * b);
        x.setLineDash([]);
        x.setTransform(1, 0, 0, 1, 0, 0);
      }
    }
    const s = $("#split");
    s.hidden = !(cmp && !live);
    if (!s.hidden) {
      s.style.left = splitX() + "px";
      s.setAttribute("aria-valuenow", Math.round(split * 100));
    }
    placeCrop();
  }
  var splitX = () => {
    const W = dims().width * V.k, a = Math.max(0, V.x), b = Math.min(stage.clientWidth, V.x + W);
    return a + (b - a) * split;
  };
  var cover = (W, H, r) => {
    const c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
    return Math.max((W * c + H * s) / W, (W * s + H * c) / H);
  };
  var toImg = (e) => {
    const r = stage.getBoundingClientRect();
    return [(e.clientX - r.left - V.x) / V.k, (e.clientY - r.top - V.y) / V.k];
  };
  var P = /* @__PURE__ */ new Map();
  var g = null;
  var brushing = () => D && !job && (tool === "erase" || tool === "bg" && D.mask && O.refine || tool === "text" && O.draw);
  var brushSize = () => (tool === "text" ? O.penSize : O.brush) / V.k;
  stage.addEventListener("pointerdown", (e) => {
    if (!D || e.target.closest("button,#work,#split,#crop")) return;
    stage.setPointerCapture(e.pointerId);
    P.set(e.pointerId, [e.clientX, e.clientY]);
    if (P.size === 2) {
      O.cur = null;
      const [a, b] = [...P.values()];
      g = { t: "pinch", d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
      return paint2();
    }
    const p2 = toImg(e);
    if (e.button === 0 && brushing()) {
      g = { t: "brush" };
      O.cur = { pts: p2, size: brushSize() };
      return paint2();
    }
    if (tool === "text" && !job) {
      let hit = null;
      D.layers.forEach((l, i) => {
        if (l.type === "text") {
          const q = inv(l.m, p2), [a, b] = bounds(l);
          if (Math.abs(q[0]) <= a && Math.abs(q[1]) <= b) hit = i;
        }
      });
      if (hit !== O.sel) {
        O.sel = hit;
        show();
      }
      if (hit != null) {
        g = { t: "move", p: p2, m: D.layers[hit].m, moved: false };
        return paint2();
      }
    }
    g = { t: "pan", x: e.clientX - V.x, y: e.clientY - V.y };
    paint2();
  });
  stage.addEventListener("pointermove", (e) => {
    const b = $("#brush"), on = brushing() && e.pointerType === "mouse" && !e.target.closest("button,#work");
    b.hidden = !on;
    view.style.cursor = on ? "none" : "grab";
    if (on) {
      const r = stage.getBoundingClientRect(), s = brushSize() * V.k;
      Object.assign(b.style, { left: e.clientX - r.left + "px", top: e.clientY - r.top + "px", width: s + "px", height: s + "px" });
    }
    if (!P.has(e.pointerId) || !g) return;
    P.set(e.pointerId, [e.clientX, e.clientY]);
    if (g.t === "pinch" && P.size === 2) {
      const [a, c] = [...P.values()], d = Math.hypot(a[0] - c[0], a[1] - c[1]), m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], r = stage.getBoundingClientRect();
      V.x += m[0] - g.m[0];
      V.y += m[1] - g.m[1];
      zoom(d / g.d, m[0] - r.left, m[1] - r.top);
      g.d = d;
      g.m = m;
    } else if (g.t === "brush" && O.cur) {
      for (const q of e.getCoalescedEvents?.() || [e]) O.cur.pts.push(...toImg(q));
      paint2();
    } else if (g.t === "pan") {
      V.x = e.clientX - g.x;
      V.y = e.clientY - g.y;
      V.fit = false;
      keep();
      paint2();
    } else if (g.t === "move") {
      const p2 = toImg(e), m = [...g.m];
      m[4] += p2[0] - g.p[0];
      m[5] += p2[1] - g.p[1];
      g.moved = true;
      setLayer(O.sel, { m });
    }
  });
  var up = (e) => {
    if (!P.delete(e.pointerId)) return;
    const s = O.cur;
    O.cur = null;
    if (g?.t === "brush" && s) {
      if (tool === "erase") {
        O.strokes.push(s);
        show();
      } else if (tool === "text") push({ layers: [...D.layers, { type: "stroke", color: O.pen, m: [1, 0, 0, 1, 0, 0], ...s }] });
      else {
        const m = canvas(D.mask.width, D.mask.height), c = ctx(m);
        c.drawImage(D.mask, 0, 0);
        c.scale(m.width / D.base.width, m.height / D.base.height);
        c.globalCompositeOperation = O.refine < 0 ? "destination-out" : "source-over";
        c.strokeStyle = "#000";
        stroke(c, s.pts, s.size);
        push({ mask: m });
      }
    }
    if (g?.t === "move" && g.moved) commit();
    if (P.size === 0) g = null;
    else if (P.size === 1) {
      const [q] = P.values();
      g = { t: "pan", x: q[0] - V.x, y: q[1] - V.y };
    }
    paint2();
  };
  stage.addEventListener("pointerup", up);
  stage.addEventListener("pointercancel", up);
  stage.addEventListener("pointerleave", () => {
    $("#brush").hidden = true;
  });
  stage.addEventListener("wheel", (e) => {
    if (!D) return;
    e.preventDefault();
    const r = stage.getBoundingClientRect();
    zoom(Math.exp(-clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.01 : 2e-3)), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  stage.addEventListener("dblclick", (e) => {
    if (D && !brushing() && !e.target.closest("button")) fit();
  });
  {
    const s = $("#split");
    const mv = (e) => {
      const r = stage.getBoundingClientRect(), a = Math.max(0, V.x), b = Math.min(stage.clientWidth, V.x + dims().width * V.k);
      split = clamp((e.clientX - r.left - a) / (b - a), 0, 1);
      paint2();
    };
    s.onpointerdown = (e) => {
      s.setPointerCapture(e.pointerId);
      s.onpointermove = mv;
    };
    s.onpointerup = s.onpointercancel = () => {
      s.onpointermove = null;
    };
    s.onkeydown = (e) => {
      const d = { ArrowLeft: -0.03, ArrowRight: 0.03 }[e.key];
      if (d) {
        split = clamp(split + d, 0, 1);
        paint2();
        e.preventDefault();
      }
    };
  }
  var base0 = null;
  function soft(p2) {
    base0 ??= D;
    D = { ...D, ...p2 };
    paint2();
  }
  function commit() {
    if (!base0) return;
    const n2 = D;
    D = base0;
    base0 = null;
    push(n2);
  }
  function setLayer(i, p2) {
    soft({ layers: D.layers.map((l, j) => j === i ? { ...l, ...p2 } : l) });
  }
  var mctx = ctx(canvas(2, 2));
  function bounds(l) {
    mctx.font = fontOf(l);
    const r = l.text.split("\n"), w = Math.max(20, ...r.map((t) => mctx.measureText(t).width));
    return [w / 2 + l.size * 0.25, r.length * l.size * 0.56 + l.size * 0.12];
  }
  var inv = ([a, b, c, d, e, f], [x, y]) => {
    const q = a * d - b * c;
    x -= e;
    y -= f;
    return [(d * x - c * y) / q, (a * y - b * x) / q];
  };
  var mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
  function geo(d, op) {
    const { width: W, height: H } = d.base;
    let M, nw, nh;
    if (op.crop) {
      const [x, y, w, h] = op.crop;
      nw = Math.max(1, Math.round(w));
      nh = Math.max(1, Math.round(h));
      M = [nw / w, 0, 0, nh / h, -x * nw / w, -y * nh / h];
    }
    if (op.rot) {
      nw = H;
      nh = W;
      M = [0, 1, -1, 0, H, 0];
    }
    if (op.fh) {
      nw = W;
      nh = H;
      M = [-1, 0, 0, 1, W, 0];
    }
    if (op.fv) {
      nw = W;
      nh = H;
      M = [1, 0, 0, -1, 0, H];
    }
    if (op.tilt) {
      nw = W;
      nh = H;
      const r = op.tilt * Math.PI / 180, z = cover(W, H, r), c = Math.cos(r) * z, s = Math.sin(r) * z;
      M = [c, s, -s, c, W / 2 - c * W / 2 + s * H / 2, H / 2 - s * W / 2 - c * H / 2];
    }
    const memo = /* @__PURE__ */ new Map();
    const t = (c) => {
      if (!c) return c;
      if (memo.has(c)) return memo.get(c);
      const kx = c.width / W, ky = c.height / H, flip = !!op.rot, o = canvas(nw * (flip ? ky : kx), nh * (flip ? kx : ky)), x = ctx(o);
      x.scale(o.width / nw, o.height / nh);
      x.transform(...M);
      x.drawImage(c, 0, 0, W, H);
      memo.set(c, o);
      return o;
    };
    return { base: t(d.base), before: t(d.before), mask: t(d.mask), layers: d.layers.map((l) => ({ ...l, m: mul(M, l.m) })) };
  }
  var scaled = (d, W, H) => d.layers.map((l) => ({ ...l, m: mul([W / d.base.width, 0, 0, H / d.base.height, 0, 0], l.m) }));
  var cropOn = () => D && !job && !live && !cmp && (tool === "crop" || tool === "enhance" && O.goal === "wall");
  function resetCrop(r) {
    O.ratio = r;
    const { width: W, height: H } = D.base;
    let w = W, h = H;
    if (r) {
      if (W / H > r) w = H * r;
      else h = W / r;
    }
    O.crop = [(W - w) / 2, (H - h) / 2, w, h];
    paint2();
  }
  function placeCrop() {
    const c = $("#crop");
    c.hidden = !(cropOn() && O.crop);
    if (c.hidden) return;
    const [x, y, w, h] = O.crop;
    Object.assign(c.style, { left: V.x + x * V.k + "px", top: V.y + y * V.k + "px", width: w * V.k + "px", height: h * V.k + "px" });
    c.classList.toggle("lock", !!O.ratio);
    const r = $("#cropsize");
    if (r) r.textContent = `${nice(w)} × ${nice(h)} px`;
  }
  {
    const c = $("#crop");
    let s = null;
    c.onpointerdown = (e) => {
      e.stopPropagation();
      c.setPointerCapture(e.pointerId);
      s = { h: e.target.dataset.h || "", p: toImg(e), r: [...O.crop] };
    };
    c.onpointermove = (e) => {
      if (!s) return;
      const p2 = toImg(e), dx = p2[0] - s.p[0], dy = p2[1] - s.p[1], { width: W, height: H } = D.base, m = Math.min(24 / V.k, W, H);
      let [x, y, w, h] = s.r;
      if (!s.h) {
        x = clamp(x + dx, 0, W - w);
        y = clamp(y + dy, 0, H - h);
      } else {
        let l = x, t = y, r = x + w, b = y + h;
        if (s.h.includes("w")) l = clamp(l + dx, 0, r - m);
        if (s.h.includes("e")) r = clamp(r + dx, l + m, W);
        if (s.h.includes("n")) t = clamp(t + dy, 0, b - m);
        if (s.h.includes("s")) b = clamp(b + dy, t + m, H);
        if (O.ratio) {
          const maxW = s.h.includes("w") ? r : W - l, maxH = s.h.includes("n") ? b : H - t;
          let nw = Math.min(Math.max(r - l, (b - t) * O.ratio), maxW, maxH * O.ratio), nh = nw / O.ratio;
          if (s.h.includes("w")) l = r - nw;
          else r = l + nw;
          if (s.h.includes("n")) t = b - nh;
          else b = t + nh;
        }
        x = l;
        y = t;
        w = r - l;
        h = b - t;
      }
      O.crop = [x, y, w, h];
      placeCrop();
      if (tool === "enhance") target();
    };
    c.onpointerup = c.onpointercancel = () => {
      s = null;
    };
  }
  async function work(fn, title) {
    const ab = new AbortController();
    job = ab;
    const w = $("#work");
    w.hidden = false;
    panel.inert = $("#rail").inert = true;
    const say = (t, f, left) => {
      $("#w-t").textContent = t;
      $("#w-l").textContent = left != null && left > 1 ? `About ${secs(left)} left` : f != null ? `${Math.round(f * 100)}%` : "This can take a few seconds";
      $(".pb").classList.toggle("any", f == null);
      $("#w-b").style.width = f != null ? f * 100 + "%" : "";
    };
    say(title, null);
    $("#w-x").onclick = () => ab.abort();
    sync();
    try {
      await pause();
      const r = await Promise.race([fn({ say, signal: ab.signal }), new Promise((_, j) => ab.signal.addEventListener("abort", () => j(new Cancelled())))]);
      return r;
    } catch (e) {
      if (!(e instanceof Cancelled)) {
        console.error(e);
        toast(e instanceof UserError ? e.message : "The AI stopped on this image. Try a smaller size.", true);
      }
      return null;
    } finally {
      job = null;
      w.hidden = true;
      panel.inert = $("#rail").inert = false;
    }
  }
  function plan() {
    const { width: W, height: H } = D.base, s = { x1: 1, x2: 2, x4: 4, x8: 8 }[O.goal];
    if (s) {
      const k = Math.min(1, Math.sqrt(MAXPX / (W * s * H * s)));
      return { w: Math.round(W * s * k), h: Math.round(H * s * k), px: s > 4 ? W * H * (1 + s * s * k * k / 16) : W * H, cut: k < 1 };
    }
    const [, w, h] = WALLS[O.wall], cw = O.crop?.[2] || W, z = w / cw;
    return { w, h, wall: true, small: z <= 1, px: z > 4 ? cw * cw * h / w + w * h / 16 : cw * cw * h / w };
  }
  async function runEnhance() {
    const p2 = plan(), d0 = D;
    let g0 = D;
    if (p2.wall) g0 = { ...D, ...geo(D, { crop: O.crop }) };
    if (p2.small) {
      push({ ...g0, base: resized(g0.base, p2.w, p2.h), layers: scaled(g0, p2.w, p2.h) });
      O.goal = "x2";
      setTool("enhance");
      fit();
      return toast(`This picture was already large. It is now cropped to ${nice(p2.w)} × ${nice(p2.h)} px.`);
    }
    cmp = false;
    const out2 = await work((o) => enhance(g0.base, p2.w, p2.h, { model: O.model, dn: O.dn }, { ...o, live: (c) => {
      if (!job || o.signal.aborted) return;
      if (live?.out !== c) {
        live = { out: c, under: g0.base };
        fit();
        sync();
      } else paint2();
    } }), "Starting");
    live = null;
    D = d0;
    if (!out2) {
      fit();
      sync();
      return;
    }
    O.crop = null;
    O.done = [out2.width, out2.height];
    push({ base: out2, before: g0.before, mask: g0.mask, layers: scaled(g0, out2.width, out2.height) });
    O.wasWall = p2.wall;
    O.goal = "done";
    cmp = true;
    split = 0.5;
    fit();
    show();
    sync();
    toast(`Done: ${nice(out2.width)} × ${nice(out2.height)} px`);
  }
  async function runMatte() {
    const m = await work((o) => matte(D.base, o), "Starting");
    if (!m) return sync();
    const { width: W, height: H } = D.base, k = Math.min(1, 1600 / Math.max(W, H));
    cmp = false;
    push({ mask: resized(m, W * k, H * k), bg: D.bg.type === "none" ? { type: "none" } : D.bg });
    show();
  }
  function strokeMask(grow = 1) {
    const h = canvas(D.base.width, D.base.height), c = ctx(h);
    c.strokeStyle = "#000";
    for (const s of O.strokes) stroke(c, s.pts, s.size * grow);
    return h;
  }
  function boxes() {
    let b = O.strokes.map((s) => {
      let a = 1e9, c = 1e9, d = -1e9, e = -1e9;
      for (let i = 0; i < s.pts.length; i += 2) {
        a = Math.min(a, s.pts[i]);
        d = Math.max(d, s.pts[i]);
        c = Math.min(c, s.pts[i + 1]);
        e = Math.max(e, s.pts[i + 1]);
      }
      const r = s.size / 2 + 2;
      return [a - r, c - r, d + r, e + r];
    });
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
      const p2 = b[i], q = b[j], m = 0.25 * Math.max(p2[2] - p2[0], p2[3] - p2[1], q[2] - q[0], q[3] - q[1]);
      if (p2[0] < q[2] + m && q[0] < p2[2] + m && p2[1] < q[3] + m && q[1] < p2[3] + m) {
        b[i] = [Math.min(p2[0], q[0]), Math.min(p2[1], q[1]), Math.max(p2[2], q[2]), Math.max(p2[3], q[3])];
        b.splice(j, 1);
        i = -1;
        break;
      }
    }
    const { width: W, height: H } = D.base;
    return b.map(([a, c, d, e]) => {
      a = clamp(a, 0, W);
      c = clamp(c, 0, H);
      return [a, c, clamp(d, 0, W) - a, clamp(e, 0, H) - c];
    }).filter((q) => q[2] > 0 && q[3] > 0);
  }
  async function runErase() {
    const bx = boxes();
    if (!bx.length) return;
    let out2;
    if (O.mode === "ai") {
      const h = strokeMask(1.12);
      out2 = await work((o) => erase(D.base, h, bx, o), "Starting");
      if (!out2) return sync();
    } else {
      const b = D.base, h = strokeMask(), t = canvas(b.width, b.height), c = ctx(t);
      c.drawImage(h, 0, 0);
      c.globalCompositeOperation = "source-in";
      const n2 = O.mode === "px" ? 46 : 70, k = n2 / Math.max(b.width, b.height), s = resized(b, Math.max(2, b.width * k), Math.max(2, b.height * k));
      c.imageSmoothingEnabled = O.mode !== "px";
      c.drawImage(s, 0, 0, b.width, b.height);
      out2 = canvas(b.width, b.height);
      const o = ctx(out2);
      o.drawImage(b, 0, 0);
      o.drawImage(t, 0, 0);
    }
    O.strokes = [];
    push({ base: out2 });
    show();
  }
  var chip = (label, on, fn, small2, dis) => {
    const b = el("button", { className: "chip", onclick: fn, disabled: !!dis });
    b.setAttribute("aria-pressed", !!on);
    b.append(label);
    if (small2) b.append(el("small", { textContent: small2 }));
    return b;
  };
  var box = (title, ...k) => {
    const d = el("div");
    if (title) d.append(el("h3", { textContent: title }));
    d.append(...k.filter(Boolean));
    return d;
  };
  var chips = (eq, ...k) => el("div", { className: "chips" + (eq ? " eq" : "") }, ...k);
  var wide = (...k) => {
    const d = chips(true, ...k);
    d.classList.add("wide");
    return d;
  };
  var four = (...k) => el("div", { className: "chips four" }, ...k);
  var p = (t) => el("p", { textContent: t });
  function slider(label, v, a, b, on, { done, fmt = (x) => x, step = 1, zero } = {}) {
    const i = el("input", { type: "range", min: a, max: b, step, value: v, id: "s-" + label.replace(/\W+/g, "-") }), o = el("output", { textContent: fmt(v) }), l = el("label", { textContent: label, htmlFor: i.id });
    const f = () => {
      const z = a < 0 ? -a / (b - a) * 100 : 0, w = (i.value - a) / (b - a) * 100;
      i.style.setProperty("--s", Math.min(z, w) + "%");
      i.style.setProperty("--f", Math.max(z, w) + "%");
    };
    f();
    i.oninput = () => {
      f();
      o.textContent = fmt(+i.value);
      on(+i.value);
    };
    i.onchange = () => done?.(+i.value);
    if (zero != null) i.ondblclick = () => {
      i.value = zero;
      i.oninput();
      i.onchange();
    };
    return el("div", { className: "sl" }, l, o, i);
  }
  var btn = (label, cls, fn, ic) => {
    const b = el("button", { className: "btn " + cls, onclick: fn });
    if (ic) b.innerHTML = icon(ic);
    b.append(label);
    return b;
  };
  function colors(cur2, list, fn) {
    const d = el("div", { className: "sw" });
    for (const c of list) {
      const b = el("button", { onclick: () => {
        fn(c, true);
        $$("button", d).forEach((x) => x.setAttribute("aria-pressed", x === b));
      } });
      b.style.setProperty("--c", c);
      b.ariaLabel = "Color " + c;
      b.setAttribute("aria-pressed", c === cur2);
      d.append(b);
    }
    const i = el("input", { type: "color", value: /^#/.test(cur2 || "") ? cur2 : "#ffffff", oninput: () => fn(i.value, false), onchange: () => fn(i.value, true) });
    i.ariaLabel = "Another color";
    d.append(el("label", { title: "Another color" }, i));
    return d;
  }
  var COL = ["#ffffff", "#0b0910", "#ffd23c", "#ff5a4f", "#b57bff", "#2f7bff", "#17b890"];
  function target() {
    const t = $("#goal");
    if (!t) return;
    const q = plan();
    if (O.goal === "done") return;
    const s = q.small ? 0 : estimate(q.px, O.model);
    t.textContent = `Result: ${nice(q.w)} × ${nice(q.h)} px. ` + (q.small ? "The picture is already large enough, so it will only be cropped." : `Takes about ${secs(s)}.`) + (q.cut ? " Limited to the largest size this device can hold." : "");
    $("#slow").hidden = !(s > 150);
  }
  var PANELS = {
    enhance() {
      if (O.goal === "done") {
        const [w, h] = O.done;
        return [el("h2", { textContent: O.wasWall ? "Wallpaper ready" : "Done" }), p(`It is ${nice(w)} × ${nice(h)} px. Drag the line on the picture to compare it with the original.`), btn("Save", "sun", () => exportDlg(), "save"), btn("Enhance again", "", () => {
          O.goal = "x2";
          show();
          sync();
        })];
      }
      const set = (k, v) => () => {
        O[k] = v;
        if (k === "goal" || k === "wall") {
          cmp = false;
          if (O.goal === "wall") {
            const [, w, h] = WALLS[O.wall];
            resetCrop(w / h);
          }
        }
        show();
        sync();
      };
      const can = (s) => D.base.width * D.base.height * s * s <= MAXPX * 1.35, gpu2 = isGPU();
      if (O.goal === "wall" && !O.crop) {
        const [, w, h] = WALLS[O.wall];
        resetCrop(w / h);
      }
      return [
        el("h2", { textContent: "Enhance with AI" }),
        box("Size", four(chip("1×", O.goal === "x1", set("goal", "x1")), chip("2×", O.goal === "x2", set("goal", "x2"), null, !can(2)), chip("4×", O.goal === "x4", set("goal", "x4"), null, !can(4)), chip("8×", O.goal === "x8", set("goal", "x8"), null, !can(8)), chip("Wallpaper", O.goal === "wall", set("goal", "wall"), "exactly the size of a screen"))),
        O.goal === "wall" && box("For which screen", wide(...Object.entries(WALLS).map(([k, [n2, w, h]]) => chip(n2, O.wall === k, set("wall", k), `${w} × ${h}`))), Object.assign(p("Drag the frame over the part you want to keep."), { style: "margin-top:10px" })),
        box("Type of picture", chips(true, chip("Photo", O.model !== "anime", set("model", "gen")), chip("Drawing, anime", O.model === "anime", set("model", "anime")))),
        O.model !== "anime" && box("Quality", chips(true, chip("Fast", O.model === "gen", set("model", "gen")), chip("Best", O.model === "plus", set("model", "plus"), gpu2 ? "slower" : "needs a GPU", !gpu2))),
        O.model === "gen" && slider("Reduce noise", Math.round(O.dn * 100), 0, 100, (v) => {
          O.dn = v / 100;
        }, { fmt: (v) => v + "%", step: 10 }),
        el("div", { style: "display:grid;gap:10px" }, btn(O.goal === "wall" ? "Make wallpaper" : "Enhance", "ai", runEnhance, "star"), el("p", { id: "goal" }), el("p", { id: "slow", className: "note", hidden: true, textContent: gpu2 ? "This size takes a while. Choose Fast or a smaller size to speed it up." : "The graphics chip is not available here, so the processor does the work. Choose a smaller size to speed it up." }))
      ];
    },
    adjust() {
      const G2 = { Light: [["ev", "Exposure"], ["con", "Contrast"], ["hi", "Highlights"], ["sh", "Shadows"]], Color: [["temp", "Warmth"], ["tint", "Tint"], ["sat", "Saturation"], ["vib", "Vibrance"]], Detail: [["cla", "Clarity"], ["sharp", "Sharpness", 0], ["nr", "Noise reduction", 0]], Effects: [["fade", "Fade", 0], ["vig", "Vignette", 0], ["grain", "Grain", 0]] };
      return [
        el("h2", { textContent: "Adjust" }),
        el("div", { className: "row" }, btn("Auto", "", () => {
          push({ adj: auto(D.base) });
          show();
        }, "star"), btn("Reset", "", () => {
          push({ adj: { ...ZERO } });
          show();
        })),
        el("div", {}, ...Object.entries(G2).map(([n2, l]) => {
          const d = el("details", { open: !!O.openers[n2] }, el("summary", { textContent: n2 }), ...l.map(([k, t, a = -100]) => slider(t, D.adj[k], a, 100, (v) => soft({ adj: { ...D.adj, [k]: v } }), { done: commit, zero: 0 })));
          d.ontoggle = () => {
            O.openers[n2] = d.open;
          };
          return d;
        })),
        p("Double-click a slider to set it back to zero.")
      ];
    },
    filter() {
      const k = 150 / Math.min(D.base.width, D.base.height), th = resized(D.base, Math.max(150, D.base.width * k), Math.max(150, D.base.height * k)), sq = canvas(150, 150);
      ctx(sq).drawImage(th, (150 - th.width) / 2, (150 - th.height) / 2);
      const f = el("div", { className: "filters" }, ...FILTERS.map(([n2], i) => {
        const c = canvas(150, 150);
        ctx(c).drawImage(adjust(sq, merged(D.adj, i)), 0, 0);
        const b = el("button", { onclick: () => {
          push({ filter: i, fk: i ? D.fk : 1 });
          show();
        } }, c, n2);
        b.setAttribute("aria-pressed", D.filter === i);
        return b;
      }));
      return [el("h2", { textContent: "Filters" }), D.filter ? slider("Strength", Math.round(D.fk * 100), 0, 150, (v) => soft({ fk: v / 100 }), { done: commit, fmt: (v) => v + "%" }) : p("Pick one, then set how strong it is."), f];
    },
    crop() {
      const { width: W, height: H } = D.base, R = [["Free", null], ["Original", W / H], ["1:1", 1], ["4:5", 0.8], ["9:16", 9 / 16], ["16:9", 16 / 9], ["3:2", 1.5], ["4:3", 4 / 3], ["A4", 210 / 297]];
      if (!O.crop) resetCrop(null);
      const ap = (o) => () => {
        push(geo(D, o));
        O.crop = null;
        O.rn = null;
        fit();
        show();
      };
      const w = el("input", { className: "fld", type: "number", min: 1, max: 12e3, value: W, id: "rs-w" }), h = el("input", { className: "fld", type: "number", min: 1, max: 12e3, value: H, id: "rs-h" });
      w.ariaLabel = "Width in pixels";
      h.ariaLabel = "Height in pixels";
      w.oninput = () => {
        h.value = Math.round(w.value * H / W) || "";
      };
      h.oninput = () => {
        w.value = Math.round(h.value * W / H) || "";
      };
      return [
        el("h2", { textContent: "Crop and rotate" }),
        box("Shape", chips(true, ...R.map(([n2, r]) => chip(n2, O.rn === n2 || !O.rn && n2 === "Free", () => {
          O.rn = n2;
          resetCrop(r);
          show();
        })))),
        el("div", { style: "display:grid;gap:8px" }, btn("Crop", "sun", () => ap({ crop: O.crop })(), "crop"), el("p", { id: "cropsize" })),
        box("Turn", el("div", { className: "row" }, btn("90°", "", ap({ rot: 1 }), "rot"), btn("", "", ap({ fh: 1 }), "fliph"), btn("", "", ap({ fv: 1 }), "flipv"))),
        slider("Straighten", 0, -20, 20, (v) => {
          tilt = v;
          paint2();
        }, { step: 0.5, fmt: (v) => v + "°", done: (v) => {
          tilt = 0;
          if (v) ap({ tilt: v })();
        } }),
        box("Resize", el("div", { className: "row", style: "align-items:center;flex-wrap:nowrap" }, w, "×", h, btn("Apply", "", () => {
          let a = clamp(Math.round(+w.value) || W, 1, 12e3), b = clamp(Math.round(+h.value) || H, 1, 12e3);
          if (a * b > MAXPX) return toast("That is too large for this device. Choose a smaller size.", true);
          push({ base: resized(D.base, a, b), layers: scaled(D, a, b) });
          O.crop = null;
          fit();
          show();
        })), Object.assign(p("To make a picture bigger without blur, use Enhance."), { style: "margin-top:9px" }))
      ];
    },
    bg() {
      if (!D.mask) return [el("h2", { textContent: "Remove the background" }), p("The AI finds the subject and cuts it out. Then you choose what goes behind it."), btn("Remove background", "ai", runMatte, "star"), .../desktop|android/.test(BUILD) ? [] : [p("The first time, this downloads a 52 MB model.")]];
      const b = D.bg, set = (o, c = true) => {
        if (c) {
          soft({ bg: { ...o } });
          commit();
          show();
        } else soft({ bg: { ...o } });
      };
      const gr = el("div", { className: "sw" }, ...GRADS.map((c, i) => {
        const x = el("button", { onclick: () => set({ type: "grad", i }) });
        x.style.setProperty("--c", `linear-gradient(150deg,${c})`);
        x.ariaLabel = "Gradient " + (i + 1);
        x.setAttribute("aria-pressed", b.type === "grad" && b.i === i);
        return x;
      }));
      return [
        el("h2", { textContent: "Background" }),
        chips(true, chip("Transparent", b.type === "none", () => set({ type: "none" })), chip("Blurred", b.type === "blur", () => set({ type: "blur", amt: 45 })), chip("My picture", b.type === "img", async () => {
          const [f] = await pick();
          if (f) try {
            set({ type: "img", img: fitPx(await decode(f), 9e6) });
          } catch (e) {
            toast(e.message, true);
          }
        })),
        b.type === "blur" && slider("Blur", b.amt, 5, 100, (v) => set({ type: "blur", amt: v }, false), { done: commit }),
        box("Color", colors(b.type === "color" ? b.color : null, COL, (c, d) => {
          set({ type: "color", color: c }, false);
          if (d) commit();
        })),
        box("Gradient", gr),
        box("Fix the edges with a brush", chips(true, chip("Off", !O.refine, () => {
          O.refine = 0;
          show();
        }), chip("Add", O.refine > 0, () => {
          O.refine = 1;
          show();
        }), chip("Remove", O.refine < 0, () => {
          O.refine = -1;
          show();
        }))),
        !!O.refine && slider("Brush size", O.brush, 8, 200, (v) => {
          O.brush = v;
        }),
        btn("Bring the background back", "", () => {
          O.refine = 0;
          push({ mask: null, bg: { type: "none" } });
          show();
        })
      ];
    },
    erase() {
      const n2 = O.strokes.length;
      return [
        el("h2", { textContent: "Erase" }),
        chips(true, ...[["ai", "Remove", "with AI"], ["px", "Pixelate", "hide it"], ["blur", "Blur", "hide it"]].map(([k, t, s]) => chip(t, O.mode === k, () => {
          O.mode = k;
          show();
        }, s))),
        p(O.mode === "ai" ? "Paint over what should disappear: an object, a wire, a date stamp. The AI fills in what was behind it." : "Paint over what you want to hide: a face, a number plate, an address."),
        slider("Brush size", O.brush, 8, 200, (v) => {
          O.brush = v;
        }),
        btn(O.mode === "ai" ? "Erase the painted area" : "Hide the painted area", "ai", runErase, "erase"),
        btn("Clear the paint", "", () => {
          O.strokes = [];
          show();
          paint2();
        })
      ].map((b, i) => {
        if (i > 3) b.disabled = !n2;
        return b;
      });
    },
    text() {
      const l = O.sel != null && D.layers[O.sel];
      const add2 = () => {
        const { width: W, height: H } = D.base;
        O.draw = false;
        push({ layers: [...D.layers, { type: "text", text: "Your text", font: "Geologica", size: Math.round(Math.min(W, H) / 8), color: "#ffffff", style: "shadow", m: [1, 0, 0, 1, W / 2, H / 2] }] });
        O.sel = D.layers.length - 1;
        show();
        $("#t-in")?.select();
      };
      const out2 = [el("h2", { textContent: "Text and draw" }), chips(true, chip("Text", !O.draw, () => {
        O.draw = false;
        show();
      }), chip("Brush", O.draw, () => {
        O.draw = true;
        O.sel = null;
        show();
      }))];
      if (O.draw) return [...out2, p("Draw right on the picture. Undo removes the last line."), box("Color", colors(O.pen, COL, (c) => {
        O.pen = c;
      })), slider("Thickness", O.penSize, 2, 80, (v) => {
        O.penSize = v;
      })];
      out2.push(btn("Add text", "sun", add2, "plus"));
      if (!l) return [...out2, p(D.layers.some((x) => x.type === "text") ? "Tap a text on the picture to change it, or drag it to move it." : "Your text appears in the middle. Drag it where you want it.")];
      const i = O.sel, t = el("textarea", { className: "fld", id: "t-in", value: l.text, rows: 2, oninput: () => setLayer(i, { text: t.value }), onchange: commit });
      t.ariaLabel = "Your text";
      const f = el("select", { className: "fld", id: "t-font", onchange: async () => {
        await document.fonts.load(fontOf({ ...l, font: f.value }), "ăĂ aA").catch(() => {
        });
        setLayer(i, { font: f.value });
        commit();
      } }, ...FONTS.map((n2) => el("option", { value: n2, textContent: n2, selected: n2 === l.font })));
      f.ariaLabel = "Font";
      const ang = Math.round(Math.atan2(l.m[1], l.m[0]) * 180 / Math.PI), m = Math.min(D.base.width, D.base.height), z = Math.hypot(l.m[0], l.m[1]);
      return [
        ...out2,
        t,
        f,
        slider("Size", Math.round(l.size * z / m * 100), 2, 60, (v) => setLayer(i, { size: v / 100 * m / z }), { done: commit, fmt: (v) => v + "%" }),
        slider("Angle", ang, -180, 180, (v) => {
          const q = D.layers[i].m, r = v * Math.PI / 180;
          setLayer(i, { m: [Math.cos(r) * z, Math.sin(r) * z, -Math.sin(r) * z, Math.cos(r) * z, q[4], q[5]] });
        }, { done: commit, fmt: (v) => v + "°", zero: 0 }),
        box("Color", colors(l.color, COL, (c, d) => {
          setLayer(i, { color: c });
          if (d) commit();
        })),
        box("Style", chips(true, ...[["plain", "Plain"], ["shadow", "Shadow"], ["line", "Outline"], ["box", "Label"]].map(([k, n2]) => chip(n2, l.style === k, () => {
          setLayer(i, { style: k });
          commit();
          show();
        })))),
        btn("Delete text", "", () => {
          O.sel = null;
          push({ layers: D.layers.filter((_, j) => j !== i) });
          show();
        }, "trash")
      ];
    }
  };
  function show() {
    const y = panel.scrollTop, same = panel.dataset.t === tool;
    panel.dataset.t = tool;
    if (!D) {
      const [a, b] = EMPTY[tool];
      $("#e-t").textContent = a;
      $("#e-d").textContent = b;
      panel.replaceChildren();
      return;
    }
    panel.replaceChildren(...PANELS[tool]().filter(Boolean));
    if (same) panel.scrollTop = y;
    else panel.scrollTop = 0;
    if (tool === "enhance") target();
    placeCrop();
    if (tool === "crop") {
      const [a, b] = $$(".row .btn", panel).slice(1, 3);
      a.ariaLabel = a.title = "Flip left to right";
      b.ariaLabel = b.title = "Flip top to bottom";
    }
  }
  function setTool(t) {
    if (job) return;
    if (base0) commit();
    if (t !== tool) {
      O.strokes = [];
      O.refine = 0;
      O.crop = null;
      O.rn = null;
      O.sel = null;
      if (t === "crop" || t === "erase" || t === "text") cmp = false;
      if (O.goal === "done") O.goal = "x2";
    }
    if (t === "enhance" && tool !== "enhance") O.crop = null;
    tool = t;
    $$("#rail button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.t === t));
    $("#b-cmp").setAttribute("aria-pressed", cmp);
    show();
    paint2();
  }
  function toggleCmp() {
    cmp = !cmp;
    $("#b-cmp").setAttribute("aria-pressed", cmp);
    paint2();
  }
  var X = { type: "png", q: 92, w: 0 };
  async function exportDlg() {
    if (!D || job) return;
    if (base0) commit();
    O.sel = null;
    await document.fonts.ready;
    const d = $("#dlg"), clear = D.mask && D.bg.type === "none";
    let img = full(D), blob = null, n2 = 0;
    X.w = img.width;
    if (clear && X.type === "jpg") X.type = "png";
    if (!clear && X.type === "png" && img.width * img.height > 3e6) X.type = "jpg";
    const nm = el("input", { className: "fld", value: name + (at ? "-limpede" : ""), id: "x-name" });
    nm.ariaLabel = "File name";
    const info = p("Working out the file size"), okb = btn("Save", "sun big", async () => {
      okb.disabled = true;
      const b = await blob;
      if (b && await save(b, `${nm.value.trim() || "image"}.${X.type}`)) d.close();
      okb.disabled = false;
    }, "save");
    okb.setAttribute("autofocus", "");
    const wb = window.LimpedeAndroid && btn("Set as wallpaper", "big", async () => {
      wb.disabled = true;
      const ok = await toPhone(await encode(img, "jpg", 0.95), "wallpaper.jpg", true);
      wb.disabled = false;
      toast(ok ? "Wallpaper set" : "The wallpaper could not be set. Save the picture and set it from your gallery.", !ok);
      if (ok) d.close();
    }, "wall");
    const make = () => {
      const k = ++n2;
      info.textContent = "Working out the file size";
      const c = X.w < img.width ? resized(img, X.w, img.height * X.w / img.width) : img;
      blob = encode(c, X.type, X.q / 100);
      blob.then((b) => {
        if (k === n2) info.textContent = `${nice(c.width)} × ${nice(c.height)} px, ${size(b.size)}`;
      }, (e) => {
        if (k === n2) info.textContent = e.message;
      });
    };
    const body = () => {
      const F = [["jpg", "JPG", "small"], ["png", "PNG", "lossless"], ["webp", "WebP", "for the web"], ["pdf", "PDF", "document"]], S = [["Full", img.width], ["4K", 3840], ["Full HD", 1920], ["Web", 1200]].filter(([, w], i) => !i || w < img.width);
      d.replaceChildren(el("form", { method: "dialog", onsubmit: (e) => e.preventDefault() }, el("h2", { textContent: "Save image" }), nm, box("Format", chips(true, ...F.map(([k, t, s]) => chip(t, X.type === k, () => {
        X.type = k;
        body();
        make();
      }, s)))), clear && ["jpg", "pdf"].includes(X.type) ? Object.assign(p("This format has no transparency, so the background turns white."), { className: "note" }) : "", X.type !== "png" ? slider("Quality", X.q, 30, 100, (v) => {
        X.q = v;
      }, { fmt: (v) => v + "%", done: make }) : "", S.length > 1 ? box("Size", chips(true, ...S.map(([t, w]) => chip(t, X.w === w, () => {
        X.w = w;
        body();
        make();
      }, `${nice(w)} px`)))) : "", info, wb || "", el("div", { className: "row" }, btn("Cancel", "big", () => d.close()), okb)));
    };
    body();
    make();
    d.showModal();
  }
  async function encode(c, type, q = 0.92) {
    if (type === "png") return toBlob(c, "image/png");
    if (type === "webp") {
      const b = await toBlob(c, "image/webp", q);
      if (b.type !== "image/webp") throw new UserError("This browser cannot save WebP. Choose JPG or PNG.");
      return b;
    }
    const o = canvas(c.width, c.height), x = ctx(o);
    x.fillStyle = "#fff";
    x.fillRect(0, 0, o.width, o.height);
    x.drawImage(c, 0, 0);
    const j = await toBlob(o, "image/jpeg", q);
    if (type === "jpg") return j;
    return imagesToPdf([o], { page: "fit", q });
  }
  function start() {
    $("#rail").append(...TOOLS.map(([k, i, t]) => {
      const b = el("button", { innerHTML: icon(i) + `<span>${t}</span>`, onclick: () => {
        location.hash = HASH[k];
      } });
      b.dataset.t = k;
      return b;
    }));
    $("#b-undo").onclick = () => go(at - 1);
    $("#b-redo").onclick = () => go(at + 1);
    $("#b-cmp").onclick = toggleCmp;
    $("#b-new").onclick = choose2;
    $("#b-save").onclick = exportDlg;
    $("#e-b").onclick = choose2;
    $("#z-in").onclick = () => zoom(1.4);
    $("#z-out").onclick = () => zoom(1 / 1.4);
    $("#z-val").onclick = fit;
    $("#dlg").onclick = (e) => {
      if (e.target.id === "dlg") e.target.close();
    };
    const ro = new ResizeObserver(() => V.fit ? fit() : paint2());
    ro.observe(stage);
    addEventListener("keydown", (e) => {
      if ($("#app").hidden || $("#ed").hidden || !D || /TEXTAREA|SELECT/.test(e.target.tagName) || e.target.tagName === "INPUT" && e.target.type !== "range" || $("#dlg").open) return;
      const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
      if (c && k === "z") {
        e.preventDefault();
        go(at + (e.shiftKey ? 1 : -1));
      } else if (c && k === "y") {
        e.preventDefault();
        go(at + 1);
      } else if (c && k === "s") {
        e.preventDefault();
        exportDlg();
      } else if (c) return;
      else if (k === "+" || k === "=") zoom(1.25);
      else if (k === "-") zoom(0.8);
      else if (k === "0") fit();
      else if (k === "[") {
        O.brush = Math.max(8, O.brush - 8);
        show();
      } else if (k === "]") {
        O.brush = Math.min(200, O.brush + 8);
        show();
      } else if ((k === "delete" || k === "backspace") && O.sel != null) {
        const i = O.sel;
        O.sel = null;
        push({ layers: D.layers.filter((_, j) => j !== i) });
        show();
      }
    });
    detect().then(() => D && show());
    setTool("enhance");
    sync();
  }

  // ../../tmp/sb/js/main.js
  var TOOL = Object.fromEntries(Object.entries(HASH).map(([k, h]) => [h, k]));
  function route() {
    const h = decodeURIComponent(location.hash.slice(1)), conv = h === "convert" || h.startsWith("convert-"), tool2 = TOOL[h], app = conv || !!tool2;
    $$("dialog[open]").forEach((d) => d.close());
    closePops();
    $$("#tabbar a").forEach((a, i) => a.toggleAttribute("aria-current", i === (conv ? 2 : app ? 1 : 0)));
    if (app) used(h);
    $("#home").hidden = app;
    $("#app").hidden = !app;
    scrollTo(0, 0);
    if (!app) return;
    $("#ed").hidden = conv;
    $("#cv").hidden = !conv;
    $("#acts").hidden = $("#info").hidden = conv;
    $("#tab-ed").toggleAttribute("aria-current", !conv);
    $("#tab-cv").toggleAttribute("aria-current", conv);
    if (conv) h.length > 8 ? choose(h.slice(8)) : draw();
    else {
      setTool(tool2);
      $("#tab-ed").hash = h;
    }
  }
  addEventListener("hashchange", route);
  var to = (h) => {
    if (location.hash.slice(1) !== h) location.hash = h;
    route();
  };
  async function openIn(file, tool2 = "enhance", wall) {
    to(HASH[tool2]);
    await open(file, { tool: tool2, wall });
  }
  var CV = CONV.map((c) => [c.ic, c.t, "#convert-" + c.id]);
  var link = ([i, t, h]) => {
    const a = el("a", { href: h, innerHTML: icon(i) });
    a.append(t);
    return a;
  };
  var EDIT = [["sliders", "Adjust", "#adjust"], ["filter", "Filters", "#filters"], ["crop", "Crop and rotate", "#crop"], ["text", "Text and draw", "#text"]];
  var AI = [["up", "Enhance", "#enhance"], ["bg", "Remove background", "#background"], ["erase", "Erase objects", "#erase"]];
  var closePops = () => $$("#nav .pop").forEach((p2) => {
    p2.hidden = true;
    p2.previousSibling.setAttribute("aria-expanded", false);
  });
  var pop = (name2, items, two) => {
    const b = el("button", { innerHTML: name2 + icon("down") }), p2 = el("div", { className: "pop" + (two ? " two" : ""), hidden: true }, ...items.map(link));
    b.setAttribute("aria-expanded", false);
    b.onclick = () => {
      const o = p2.hidden;
      closePops();
      p2.hidden = !o;
      b.setAttribute("aria-expanded", o);
    };
    return el("div", {}, b, p2);
  };
  $("#nav").append(...AI.map(([, t, h]) => el("a", { href: h, textContent: t.replace("Remove background", "Background").replace("Erase objects", "Erase") })), pop("Edit", EDIT), pop("Convert", CV, true));
  addEventListener("pointerdown", (e) => {
    if (!e.target.closest("#nav")) closePops();
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePops();
  });
  {
    const m = $("#menu"), x = el("button", { className: "ic", innerHTML: icon("x"), onclick: () => m.close() });
    x.ariaLabel = "Close";
    m.append(el("div", { style: "display:flex" }, x), el("h3", { textContent: "AI" }), ...AI.map(link), el("h3", { textContent: "Edit" }), ...EDIT.map(link), el("h3", { textContent: "Convert" }), ...CV.map(link));
    m.onclick = (e) => {
      if (e.target === m || e.target.closest("a")) m.close();
    };
    $$("[data-menu]").forEach((b) => b.onclick = () => m.showModal());
    const c = $("#credits");
    $("#b-credits").onclick = () => c.showModal();
    c.onclick = (e) => {
      if (e.target === c) c.close();
    };
  }
  window.limpedeBack = () => {
    const d = $("dialog[open]");
    if (d) {
      d.close();
      return true;
    }
    return false;
  };
  start();
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-open],[data-sample]");
    if (!t) return;
    const now = $("#app").hidden ? "enhance" : TOOL[location.hash.slice(1)] || "enhance";
    if (t.dataset.sample) {
      to(HASH[now]);
      return sample(t.dataset.sample, { tool: now }).catch(() => toast("The sample did not load. Try again.", true));
    }
    const [f] = await pick();
    if (f) openIn(f, t.dataset.open || now, t.dataset.wall);
  });
  var inConv = () => !$("#app").hidden && $("#ed").hidden;
  var isPdf2 = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
  function take(files2) {
    files2 = [...files2];
    if (!files2.length) return;
    if (inConv()) add(files2);
    else if (files2.length > 1 || isPdf2(files2[0])) {
      to(isPdf2(files2[0]) ? "convert-pdf-to-images" : "convert-format");
      add(files2);
    } else openIn(files2[0], $("#app").hidden ? "enhance" : TOOL[location.hash.slice(1)]);
  }
  var depth = 0;
  var has = (e) => e.dataTransfer?.types?.includes("Files");
  addEventListener("dragenter", (e) => {
    if (has(e)) {
      depth++;
      $("#over").classList.add("on");
    }
  });
  addEventListener("dragleave", (e) => {
    if (has(e) && --depth <= 0) {
      depth = 0;
      $("#over").classList.remove("on");
    }
  });
  addEventListener("dragover", (e) => {
    if (has(e)) e.preventDefault();
  });
  addEventListener("drop", (e) => {
    if (!has(e)) return;
    e.preventDefault();
    depth = 0;
    $("#over").classList.remove("on");
    take(e.dataTransfer.files);
  });
  addEventListener("paste", (e) => {
    const f = [...e.clipboardData?.files || []];
    if (f.length) {
      e.preventDefault();
      take(f);
    }
  });
  if (!/desktop|android/.test(BUILD)) addEventListener("beforeunload", (e) => {
    if (isDirty()) e.preventDefault();
  });
  var ALL = [...AI, ...EDIT, ...CV];
  var WORDS = { "#enhance": "upscale enlarge bigger sharpen unblur wallpaper 4k hd quality resolution denoise", "#background": "transparent cut out remove png", "#erase": "delete object watermark date wire blur pixelate hide face", "#adjust": "brightness contrast color light saturation auto", "#filters": "look effect black white", "#crop": "flip straighten resize size", "#text": "write draw brush caption", "#convert-format": "heic jpg png webp tiff", "#convert-compress": "smaller kb mb size", "#convert-image-to-text": "ocr scan read copy", "#convert-favicon": "favicon logo ico" };
  function used(h) {
    const k = "#" + h;
    if (ALL.some((a) => a[2] === k)) store.set("recent", [k, ...store.get("recent", []).filter((x) => x !== k)].slice(0, 4));
  }
  {
    const f = $("#find"), box2 = $("#found"), show2 = () => {
      const q = f.value.trim().toLowerCase(), rec = store.get("recent", []).map((k) => ALL.find((a) => a[2] === k)).filter(Boolean);
      const l = q ? ALL.filter((a) => q.split(/\s+/).every((w2) => (a[1] + " " + (WORDS[a[2]] || "")).toLowerCase().includes(w2))) : rec.length ? rec : ALL.slice(0, 4);
      box2.replaceChildren(el("p", { textContent: q ? l.length ? "Tools" : "Nothing matches. Try “bigger”, “pdf” or “background”." : rec.length ? "Recent" : "Popular" }), ...l.map(link));
      box2.hidden = false;
    };
    f.onfocus = f.oninput = show2;
    f.onkeydown = (e) => {
      if (e.key === "Enter") $("a", box2)?.click();
      if (e.key === "Escape") f.blur();
    };
    addEventListener("pointerdown", (e) => {
      if (!e.target.closest(".row1")) {
        box2.hidden = true;
        f.blur();
      }
    });
    box2.onclick = () => {
      box2.hidden = true;
      f.value = "";
      f.blur();
    };
    $("#cats").append(...[...AI, ...EDIT].map(([i, t, h2]) => {
      const a = el("a", { className: "cat", href: h2, innerHTML: `<span>${icon(i)}</span>` });
      a.append({ "Remove background": "Background", "Erase objects": "Erase", "Crop and rotate": "Crop", "Text and draw": "Text" }[t] || t);
      return a;
    }));
    $("#cards").append(...[["cat", "Cat", "225 × 150 px"], ["flower", "Flower", "320 × 213 px"], ["china", "Pagoda", "320 × 213 px"], ["coffee", "Coffee", "300 × 200 px"]].map(([k, n3, d]) => {
      const b = el("button", { className: "card", innerHTML: `<img src="img/${k}-mic.png" alt=""><b>${n3}</b><small>${d}</small><i>${icon("star")}</i>` });
      b.dataset.sample = k;
      b.ariaLabel = `${n3}, ${d}, open the sample`;
      return b;
    }));
    $("#duo").append(...["#convert-images-to-pdf", "#convert-pdf-to-images", "#convert-compress", "#convert-image-to-text"].map((h2) => link(CV.find((c) => c[2] === h2))));
    const s = $("#slides"), n2 = s.children.length, dots = $("#dotsx");
    dots.append(...[...s.children].map((c, i) => {
      const b = el("button", { onclick: () => s.scrollTo({ left: i * (s.scrollWidth / n2), behavior: "smooth" }) });
      b.ariaLabel = `Card ${i + 1} of ${n2}`;
      b.setAttribute("aria-current", !i);
      return b;
    }));
    s.onscroll = () => {
      const i = Math.round(s.scrollLeft / (s.scrollWidth / n2));
      [...dots.children].forEach((d, j) => d.setAttribute("aria-current", i === j));
    };
    const [, w, h] = WALLS.mine;
    $("#sw").textContent = Math.min(w, h);
    $("#sh").textContent = Math.max(w, h);
  }
  var small = matchMedia("(max-width:760px)");
  var ringOn = {};
  var rings = () => {
    const k = small.matches ? "#ring2" : "#ring";
    if (!ringOn[k]) {
      ringOn[k] = 1;
      hero($(k));
    }
  };
  rings();
  small.addEventListener("change", rings);
  route();
  window.limpedeShared = async () => {
    const u = window.LimpedeAndroid?.shared();
    if (!u) return;
    try {
      const b = await (await fetch(u)).blob();
      openIn(new File([b], "shared." + (b.type.split("/")[1] || "jpg"), { type: b.type }));
    } catch {
      toast("The shared picture could not be opened.", true);
    }
  };
  window.limpedeShared();
  if (BUILD === "site" && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {
  });
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    const b = $("#install");
    b.hidden = false;
    b.onclick = () => {
      b.hidden = true;
      e.prompt();
    };
  });
  (async () => {
    const d = await window.claude?.use?.("desktop").catch(() => null);
    if (!d) return;
    if (d.app?.dock) {
      const im = new Image();
      im.src = "img/icon-192.png";
      await im.decode();
      const c = Object.assign(document.createElement("canvas"), { width: 192, height: 192 });
      c.getContext("2d").drawImage(im, 0, 0);
      d.app.dock.setIcon(c.toDataURL("image/png")).catch(() => {
      });
      return;
    }
    const s = await d.install?.state().catch(() => "");
    if (s !== "available" && s !== "installed") return;
    const b = $("#install");
    b.hidden = false;
    if (s === "installed") b.textContent = "Open installed app";
    b.onclick = () => d.install[s === "installed" ? "open" : "request"]().catch(() => toast("The install did not start. Try again.", true));
  })();
})();
