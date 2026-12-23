// The glass ring on the front page: twisted glass strands, drawn with plain WebGL2.
const VS = `#version 300 es
in vec3 p,n;uniform mat4 M,P;out vec3 N,V;void main(){vec4 q=M*vec4(p,1.);V=q.xyz;N=mat3(M)*n;gl_Position=P*q;}`;
const ENV = `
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
const FS = `#version 300 es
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

function ring(K = 3, W = 2, R = 1, r = .44, a = .30, b = .19, U = 260, Q = 30) {
  const pos = [], nor = [], idx = [], T = Math.PI * 2;
  const C = (k, t) => { const h = W * t + T * k / K, q = R + r * Math.cos(h); return [q * Math.cos(t), q * Math.sin(t), r * Math.sin(h)]; };
  const sub = (x, y) => x.map((v, i) => v - y[i]), nrm = x => { const l = Math.hypot(...x); return x.map(v => v / l); };
  const cr = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  for (let k = 0; k < K; k++) {
    const base = pos.length / 3;
    for (let i = 0; i <= U; i++) {
      const t = T * i / U, c = C(k, t), tg = nrm(sub(C(k, t + 1e-3), C(k, t - 1e-3)));
      const mid = [R * Math.cos(t), R * Math.sin(t), 0], out = nrm(sub(c, mid));
      const s = nrm(cr(tg, out)), u = cr(s, tg);
      for (let j = 0; j <= Q; j++) {
        const g = T * j / Q, x = Math.cos(g), y = Math.sin(g);
        pos.push(...c.map((v, q) => v + s[q] * x * a + u[q] * y * b));
        nor.push(...nrm(s.map((v, q) => v * x * b + u[q] * y * a)));
        if (i < U && j < Q) { const m = base + i * (Q + 1) + j; idx.push(m, m + 1, m + Q + 1, m + 1, m + Q + 2, m + Q + 1); }
      }
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) };
}

export function hero(cv) {
  const gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  const g = ring(), u = n => gl.getUniformLocation(pr, n);
  for (const [n, d] of [['p', g.pos], ['n', g.nor]]) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    const l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW);
  const tex = gl.createTexture(), fb = gl.createFramebuffer(), rb = gl.createRenderbuffer();
  gl.enable(gl.DEPTH_TEST);
  let w = 0, h = 0, mx = 0, my = 0, tx = 0, ty = 0;
  function size() {
    const d = Math.min(devicePixelRatio || 1, 1.75), W = Math.round(cv.clientWidth * d), H = Math.round(cv.clientHeight * d);
    if (!W || (W === w && H === h)) return; w = cv.width = W; h = cv.height = H;
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function draw(t) {
    size(); if (!w) return;
    tx += (mx - tx) * .05; ty += (my - ty) * .05;
    const ax = -.62 + ty * .22, ay = .5 + tx * .32 + Math.sin(t * .23) * .12, az = t * .16;
    const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
    // Ry * Rx * Rz, then pushed back
    const M = [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, 0, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, 0, sy * cx, -sx, cy * cx, 0, 0, 0, -5.6, 1];
    const f = 2.85, asp = w / h, P = [f / Math.max(asp, 1), 0, 0, 0, 0, f * Math.min(asp, 1), 0, 0, 0, 0, -1.2, -1, 0, 0, -2.4, 0];
    gl.uniformMatrix4fv(u('M'), false, M); gl.uniformMatrix4fv(u('P'), false, P); gl.uniform2f(u('S'), w, h);
    gl.viewport(0, 0, w, h);
    // first the far side, into a texture; then the near side, bending that texture
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.bindTexture(gl.TEXTURE_2D, null); gl.clearColor(.03, .015, .06, 0); gl.clearDepth(0); gl.depthFunc(gl.GREATER);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1i(u('pass'), 0); gl.drawElements(gl.TRIANGLES, g.idx.length, gl.UNSIGNED_INT, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, tex); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthFunc(gl.LESS);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1i(u('pass'), 1); gl.drawElements(gl.TRIANGLES, g.idx.length, gl.UNSIGNED_INT, 0);
  }
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let on = false, last = 0, slow = 0, n = 0, clock = 2.2;
  const tick = now => {
    if (!on) return;
    const dt = last ? now - last : 16; last = now; clock += Math.min(dt, 60) / 1000;
    draw(clock); if (n === 0) cv.classList.add('on'); n++;
    if (dt > 70 && n > 3) slow++;
    if (slow > 25 || still) { on = false; return; }   // weak graphics: keep one good frame
    requestAnimationFrame(tick);
  };
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const io = new IntersectionObserver(([e]) => { const v = e.isIntersecting && slow <= 25; if (v && !on) { on = true; last = 0; requestAnimationFrame(tick); } else if (!v) on = false; });
  io.observe(cv);
  const ro = new ResizeObserver(() => { if (!on && n) draw(clock); }); ro.observe(cv);
  cv.drawAt = t => draw(t);
}
