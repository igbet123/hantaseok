// 후처리(블룸, 비네트, 색보정)와 3D 입자(불꽃, 흙먼지, 스파크)
import * as T from 'three';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function makePost(R) {
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene(); sc.add(q); q.frustumCulled = false; let main, a, b, c, d;
  const M = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false }), t = v => ({ value: v });
  const bright = M('uniform sampler2D t;varying vec2 v;void main(){vec3 c=min(texture2D(t,v).rgb,vec3(6.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.95,1.9,l),1.);}', { t: t(null) });
  const blur = M('uniform sampler2D t;uniform vec2 d;varying vec2 v;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.23).rgb+texture2D(t,v-d*3.23).rgb)*.0702;gl_FragColor=vec4(c,1.);}', { t: t(null), d: t(new T.Vector2()) });
  const comp = M(`uniform sampler2D t,b1,b2;uniform float k,vg,fl,tm;uniform vec2 rb;varying vec2 v;
    void main(){vec2 p=v-.5;float r=dot(p,p);vec3 c;c.r=texture2D(t,v+p*rb.x).r;c.g=texture2D(t,v).g;c.b=texture2D(t,v-p*rb.x).b;
      if(rb.y>.001){vec3 s=c;for(int i=1;i<7;i++)s+=texture2D(t,v-p*rb.y*float(i)/6.).rgb;c=mix(c,s/7.,smoothstep(.02,.22,r));}
      c+=(texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*.75)*k;c*=1.-vg*smoothstep(.10,.62,r);float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.12);c=mix(c,c*vec3(.93,1.02,1.08),smoothstep(.35,.0,l)*.6);c+=fl;
      c+=(fract(sin(dot(v*vec2(913.,717.)+tm,vec2(12.9898,78.233)))*43758.5)-.5)*.012;gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, { t: t(null), b1: t(null), b2: t(null), k: t(.8), vg: t(.55), fl: t(0), tm: t(0), rb: t(new T.Vector2()) });
  const draw = (m, to) => { q.material = m; R.setRenderTarget(to); R.render(sc, cam); };
  return { tick(dt) { this.flash *= Math.exp(-dt * 11); this.zoom *= Math.exp(-dt * 7); }, on: 1, flash: 0, zoom: 0, size(w, h, ms) { for (const x of [main, a, b, c, d]) x?.dispose(); const o = { type: T.HalfFloatType }; main = new T.WebGLRenderTarget(w, h, { ...o, samples: ms }); const s = (k) => new T.WebGLRenderTarget(Math.max(2, w / k | 0), Math.max(2, h / k | 0), { ...o, depthBuffer: false }); a = s(4); b = s(4); c = s(12); d = s(12); },
    render(scene, cam3, dt, to = null) {
      if (!this.on) { R.setRenderTarget(to); R.render(scene, cam3); return; } R.setRenderTarget(main); R.render(scene, cam3);
      const u = blur.uniforms, go = (i, o, x, y) => { u.t.value = i.texture; u.d.value.set(x / o.width, y / o.height); draw(blur, o); }; bright.uniforms.t.value = main.texture; draw(bright, a); go(a, b, 1, 0); go(b, a, 0, 1); go(a, c, 1, 0); go(c, d, 0, 1); go(d, c, 1.6, 0); go(c, d, 0, 1.6);
      const w = comp.uniforms; w.t.value = main.texture; w.b1.value = a.texture; w.b2.value = d.texture; w.fl.value = this.flash; w.rb.value.set(.004 + this.zoom * .02, this.zoom * .12); w.tm.value = Math.random(); draw(comp, to);
    } };
}
const N = 1800;
export function makeParts(scene) {
  const P = [], pos = new Float32Array(N * 3), col = new Float32Array(N * 4), sz = new Float32Array(N), ge = new T.BufferGeometry(); let n = 0; for (const [k, a, s] of [['position', pos, 3], ['aC', col, 4], ['aS', sz, 1]]) ge.setAttribute(k, new T.BufferAttribute(a, s).setUsage(T.DynamicDrawUsage));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { h: { value: 700 } }, vertexShader: 'attribute vec4 aC;attribute float aS;uniform float h;varying vec4 c;void main(){c=aC;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(aS*h*projectionMatrix[1][1]/max(.1,-p.z)*.5,180.);}', fragmentShader: 'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.15,r);gl_FragColor=vec4(c.rgb*a,a*c.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new T.Points(ge, m); o.frustumCulled = false; o.renderOrder = 6; scene.add(o); const cc = new T.Color(), r = (a = 1) => (Math.random() - .5) * 2 * a;
  // add: 0이면 빛(더하기), 1이면 먼지(덮기)
  const put = (x, y, z, u, v, w, c, s, l, grav, drag, add, grow = 0) => { if (P.length >= N) P.shift(); cc.set(c); P.push({ x, y, z, u, v, w, r: cc.r, g: cc.g, b: cc.b, s, l, t: 0, gr: grav, d: drag, a: add, gw: grow }); };
  return { mat: m, n: () => P.length,
    spark(p, k = 1) { for (let i = 0; i < 26 + 46 * k; i++) { const v = 2 + Math.random() * 8 * k; const a = Math.random() * 6.28, e = Math.random() * 1.6 - .5; put(p.x, p.y, p.z, Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + 1, Math.sin(a) * Math.cos(e) * v, ['#ffe7a0', '#ffb14a', '#ffffff'][i % 3], .018 + Math.random() * .03, .25 + Math.random() * .4, -9, 2, 0); } for (let i = 0; i < 3; i++) put(p.x, p.y, p.z, 0, 0, 0, '#fff2c8', .26 * k, .10, 0, 0, 0, 3); },
    dust(p, k = 1, dir) { for (let i = 0; i < 16 * k; i++) put(p.x + r(.2), .06, p.z + r(.2), r(1.1) + (dir?.x || 0), .4 + Math.random() * 1.1, r(1.1) + (dir?.z || 0), ['#a9774f', '#8d6040', '#c0926a'][i % 3], .22 + Math.random() * .3, .5 + Math.random() * .7, .2, 2.4, .5, 1.3); },
    /** 잔디 조각: 가볍게 튀어 올라 팔랑이며 떨어진다 */
    grass(p, k = 1, dir) { for (let i = 0; i < 14 * k; i++) put(p.x + r(.12), .05, p.z + r(.12), r(1.2) + (dir?.x || 0) * .4, .9 + Math.random() * 1.9, r(1.2) + (dir?.z || 0) * .4, ['#5f9a3a', '#3f7a2a', '#87b24e', '#6b5a35'][i % 4], .025 + Math.random() * .035, .45 + Math.random() * .5, -6.5, 1.8, 1); },
    /** 땅에 붙어 퍼지는 먼지 고리 */
    ring(p, k = 1) { for (let i = 0; i < 22 * k; i++) { const a = i / (22 * k) * 6.283, v = 2.4 + Math.random() * 1.4; put(p.x, .07, p.z, Math.cos(a) * v, .18, Math.sin(a) * v, i % 2 ? '#a9774f' : '#c0926a', .16 + Math.random() * .16, .45 + Math.random() * .3, 0, 4.2, .4, 1.6); } },
    /** 미트에 꽂힐 때 가죽에서 터지는 먼지 */
    pop(p, k = 1) { for (let i = 0; i < 10 + 14 * k; i++) { const a = Math.random() * 6.283, v = (1 + Math.random() * 2) * (.6 + k * .7); put(p.x, p.y, p.z, Math.cos(a) * v, Math.sin(a) * v, -.4 + r(.5), i % 3 ? '#e6d6bf' : '#b98e65', .05 + Math.random() * .08, .22 + Math.random() * .25, .4, 4, .45, 1.8); } if (k > .85) put(p.x, p.y, p.z, 0, 0, 0, '#ffe9b0', .34, .09, 0, 0, 0, 2.5); },
    /** 완벽한 타구의 불꼬리 */
    ember(p) { for (let i = 0; i < 3; i++) put(p.x + r(.06), p.y + r(.06), p.z + r(.06), r(.5), r(.4) + .3, r(.5), ['#ffb14a', '#ff6a2a', '#ffe7a0'][i], .10 + Math.random() * .14, .3 + Math.random() * .45, -.8, 1.2, 0); },
    /** 하늘에서 팔랑이며 내려오는 종이 꽃가루 */
    paper(x, y, z, w = 10, n = 12, c) { const C = c || ['#f3c033', '#c8202c', '#ffffff', '#6fb8ff']; for (let i = 0; i < n; i++) put(x + r(w), y + r(1.5), z + r(w), r(1.4), -.4 - Math.random(), r(1.4), C[i % C.length], .10 + Math.random() * .07, 3 + Math.random() * 1.6, -1.1, .9, 1); },
    chalk(p) { for (let i = 0; i < 9; i++) put(p.x, p.y, p.z, r(.6), .2 + Math.random() * .5, r(.6), '#f3ece0', .02 + Math.random() * .05, .3 + Math.random() * .25, .1, 3, .4, .8); },
    fire(x, y, z, c) { const c2 = c || ['#ff5a4a', '#ffd84a', '#6fe0ff', '#ffffff', '#7fe08a'][(Math.random() * 5) | 0]; for (let i = 0; i < 120; i++) { const a = Math.random() * 6.28, e = Math.acos(r()), v = 13 + Math.random() * 5; put(x, y, z, Math.sin(e) * Math.cos(a) * v, Math.cos(e) * v, Math.sin(e) * Math.sin(a) * v, i % 5 ? c2 : '#fff', .55 + Math.random() * .4, 1.1 + Math.random() * .8, -5, 1.5, 0); } },
    clear() { P.length = 0; },
    tick(dt) { n = 0; for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t > p.l) P.splice(i, 1); } for (const p of P) { const k = Math.exp(-p.d * dt); p.u *= k; p.w *= k; p.v = p.v * k + p.gr * dt; p.x += p.u * dt; p.y = Math.max(.02, p.y + p.v * dt); p.z += p.w * dt; const f = 1 - p.t / p.l, br = p.a ? f * .55 : f * 3.2; pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z; col[n * 4] = p.r * br; col[n * 4 + 1] = p.g * br; col[n * 4 + 2] = p.b * br; col[n * 4 + 3] = p.a ? f * .55 : 0; sz[n] = p.s * (1 + p.gw * p.t / p.l); n++; } ge.setDrawRange(0, n); for (const k in ge.attributes) ge.attributes[k].needsUpdate = true; }
  };
}
