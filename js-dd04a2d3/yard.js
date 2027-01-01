// 파울 지역 살림: 불펜, 방수포, 중계 카메라, 볼보이 의자, 홈 뒤 광고 전광판, 그리고 더그아웃·코치석·불펜의 사람들
import * as T from 'three';
import { foulAt } from './world.js';
const RAD = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** 벽을 따라 잰 자리: a 각도, d 벽에서 안쪽으로 몇 m, y 높이. 돌아간 각도는 필드를 보는 쪽 */
const wall = (a, d, y = 0) => { const r = foulAt(a) - d, e = .5, p = q => { const R = foulAt(q) - d; return [Math.sin(q * RAD) * R, Math.cos(q * RAD) * R]; }, [x0, z0] = p(a - e), [x1, z1] = p(a + e); return { p: V(Math.sin(a * RAD) * r, y, Math.cos(a * RAD) * r), ry: Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2 }; };
/** 불펜 자리: s 쪽(1은 3루, -1은 1루), u 파울선을 따라, v 선에서 바깥으로 */
const PV = 5.5, pen = (s, u, v, y = 0) => V(s * (u + v + PV) * Math.SQRT1_2, y, (u - v - PV) * Math.SQRT1_2);

/** 색만 다른 작은 물건을 한 덩어리로 모은다 */
function heap() {
  const P = [], N = [], C = [], I = [], c = new T.Color(), m = new T.Matrix4(), nm = new T.Matrix3(), v = V(); let n = 0;
  return {
    add(g, col, pos, ry = 0, rx = 0, rz = 0) { m.makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(pos); nm.getNormalMatrix(m); c.set(col); const p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); } if (g.index) for (const k of g.index.array) I.push(k + n); else for (let i = 0; i < p.count; i++) I.push(i + n); n += p.count; g.dispose(); },
    /** 여러 조각으로 된 물건: 자기 자리 좌표로 놓은 뒤 통째로 옮긴다 */
    at(pos, ry, f) { const c_ = Math.cos(ry), s_ = Math.sin(ry); f((g, col, x, y, z, r = 0, rx = 0, rz = 0) => this.add(g, col, V(pos.x + x * c_ + z * s_, pos.y + y, pos.z - x * s_ + z * c_), ry + r, rx, rz)); },
    done(scene) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); const o = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: 2 })); o.receiveShadow = true; scene.add(o); return o; }
  };
}
const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, n = 12) => new T.CylinderGeometry(a, b, h, n);

export function dressYard(scene, W, { ring, fo }) {
  const H = heap(), rnd = rng(311), shade = []; // 발밑 그늘 [x, z, 반지름]
  for (const s of [1, -1]) {
    // 불펜: 투수판·홈, 벤치, 공 바구니, 물통, 낮은 펜스
    for (const k of [-1.7, 1.7]) { H.add(box(.61, .04, .15), '#efe9dc', pen(s, 66, 12 + k, .03), s * Math.PI / 4); H.add(box(.43, .03, .43), '#efe9dc', pen(s, 47.5, 12 + k, .02), s * Math.PI / 4); }
    H.at(pen(s, 57, 17.2), s * Math.PI / 4 - s * Math.PI / 2, b => { b(box(5.6, .07, .42), '#8a5f3a', 0, .46, 0); b(box(5.6, .36, .06), '#8a5f3a', 0, .80, -.24); for (const x of [-2.5, 0, 2.5]) b(box(.08, .46, .38), '#2a3331', x, .23, 0); b(box(6.6, 2.1, .1), '#173c37', 0, 1.05, -1.0); b(box(6.8, .1, 2.0), '#173c37', 0, 2.15, -.2); b(box(6.84, .2, .08), '#c4242b', 0, 2.1, .8); for (const x of [-3.3, 3.3]) b(cyl(.04, .04, 2.1, 8), '#d9d4c8', x, 1.05, .74); b(cyl(.24, .22, .5, 14), '#e06a1c', 3.0, .72, .1); b(cyl(.25, .25, .05, 14), '#f4efe2', 3.0, .99, .1); b(box(.5, .46, .5), '#3b3a3c', 3.0, .23, .1); });
    H.at(pen(s, 63.5, 14.6), 0, b => { b(cyl(.2, .16, .34, 12), '#c8202c', 0, .17, 0); for (let i = 0; i < 7; i++) b(new T.SphereGeometry(.037, 8, 6), '#f3ede0', (rnd() - .5) * .22, .35 + rnd() * .03, (rnd() - .5) * .22); });
    // 방수포 두루마리
    { const a = s * 76, w = wall(a, 1.15), L = 13; H.at(V(w.p.x, .66, w.p.z), w.ry, b => { b(cyl(.56, .56, L, 26), '#c9ced3', 0, 0, 0, 0, 0, Math.PI / 2); for (const x of [-L / 2, L / 2]) { b(cyl(.64, .64, .12, 26), '#1b2a44', x, 0, 0, 0, 0, Math.PI / 2); b(cyl(.14, .14, .2, 12), '#d9b545', x * 1.01, 0, 0, 0, 0, Math.PI / 2); } for (let x = -5; x <= 5; x += 2.5) b(cyl(.572, .572, .16, 26), '#1d3f7a', x, 0, 0, 0, 0, Math.PI / 2); }); for (let i = -6; i <= 6; i++) shade.push([w.p.x + Math.cos(w.ry) * i, w.p.z - Math.sin(w.ry) * i, .95]); }
    // 볼보이 의자와 공 바구니
    { const w = wall(s * 92, 2.0); H.at(w.p, w.ry, b => { b(cyl(.2, .2, .05, 16), '#2b3440', 0, .5, 0); for (const [x, z] of [[.14, .1], [-.14, .1], [0, -.16]]) b(cyl(.018, .018, .5, 6), '#c9ced3', x, .25, z); b(cyl(.17, .14, .3, 12), '#1d3f7a', .55, .15, .1); for (let i = 0; i < 5; i++) b(new T.SphereGeometry(.037, 8, 6), '#f3ede0', .55 + (rnd() - .5) * .18, .31, .1 + (rnd() - .5) * .18); }); shade.push([w.p.x, w.p.z, .5]); }
    // 사진 기자석: 더그아웃 양옆의 낮은 칸
    for (const a of [96.6, 129.2]) { const w = wall(s * a, .95); H.at(w.p, w.ry, b => { b(box(3.4, .9, .1), '#1d4a44', 0, .45, .62); b(box(3.5, .09, .2), '#d9b545', 0, .93, .62); for (const x of [-1.7, 1.7]) b(box(.1, .9, 1.2), '#1d4a44', x, .45, 0); }); }
    // 홈 뒤 중계 카메라
    { const w = wall(s * 146, 1.0); H.at(w.p, w.ry, b => { b(box(.42, .36, .7), '#22262c', 0, 1.5, .1); b(cyl(.13, .15, .5, 16), '#0f1114', 0, 1.5, .66, 0, Math.PI / 2); b(box(.3, .2, .1), '#3a4048', 0, 1.75, -.25); for (const r of [0, 2.1, 4.2]) b(cyl(.025, .025, 1.45, 6), '#9aa1a8', Math.sin(r) * .26, .68, Math.cos(r) * .26, r, .36); b(box(.34, .05, .06), '#c8202c', 0, 1.72, .38); }); shade.push([w.p.x, w.p.z, .6]); }
  }
  H.done(scene);
  // 낮은 파울 벽 위의 난간과 덮개
  ring(45, 158, 70, a => fo(a) - .04, 1.24, 1.38, new T.MeshStandardMaterial({ color: '#d9b545', roughness: .6, side: 2 })); ring(202, 315, 70, a => fo(a) - .04, 1.24, 1.38, new T.MeshStandardMaterial({ color: '#d9b545', roughness: .6, side: 2 }));
  // 홈 뒤 광고 전광판: 몇 초마다 다음 그림으로 밀려 넘어간다
  const AD = [[['한 타석', '#f3c033'], ['BLAZE BALLPARK', '#ffffff']], [['불꽃 국밥', '#ffe2c8'], ['9회말까지 뜨끈하게', '#ffb27a']], [['파도 음료', '#e6f6ff'], ['갈증은 삼진', '#8fd4ff']], [['다음 공이 온다', '#ffffff'], ['한 구 한 구', '#f3c033']]], BG = ['#14233f', '#7a1c16', '#0e4a78', '#1c1a22'];
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 256; const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.anisotropy = 8; tx.repeat.set(1, .25);
  const paint = () => { const g = cv.getContext('2d'); AD.forEach((l, i) => { const y = i * 64; g.fillStyle = BG[i]; g.fillRect(0, y, 2048, 64); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(0, y, 2048, 3); g.textAlign = 'center'; g.textBaseline = 'middle'; for (let k = 0; k < 4; k++) { const q = l[k % 2]; g.fillStyle = q[1]; g.font = '44px "BHS","Black Han Sans",sans-serif'; g.fillText(q[0], 256 + k * 512, y + 35, 470); } }); tx.needsUpdate = true; };
  paint(); const led = new T.MeshBasicMaterial({ map: tx, side: 2, fog: false }); ring(151, 209, 40, a => fo(a) - .10, .16, 1.22, led, null, 15.5); ring(151, 209, 40, a => fo(a) - .06, .08, 1.34, new T.MeshStandardMaterial({ color: '#101318', side: 2, roughness: .5 }));
  let page = 0, pt = 0, to = 0;
  // 발밑 그늘
  const fl = new Folk(scene, shade, rnd);
  return { folk: fl, paint, mood(n) { led.color.setScalar(.50 + .30 * n); }, tick(dt, t, hype) { pt += dt; if (pt > 9 && !this.hold) { pt = 0; to++; } if (page < to) { page = Math.min(to, page + dt * 1.9); } tx.offset.y = -(.25 + .25 * (Math.floor(page) + T.MathUtils.smoothstep(page % 1, 0, 1))) % 1; fl.tick(dt, t, hype); } };
}

/** 멀리 서 있는 사람들. 3D 선수를 경기 전에 한 번 찍어 둔 그림을 세운다: 앞·옆·뒤를 찍어 보는 방향에 맞는 것을 쓴다 */
const COL = 8, ROW = 4, CW = 144, CH = 240, MEN = { home: [[3, 12], [18, 27], [41, 8], [60, 34]], away: [[7, 21], [25, 5], [48, 33], [66, 14]] };
class Folk {
  constructor(scene, shade, rnd) {
    this.rt = new T.WebGLRenderTarget(COL * CW, ROW * CH, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, type: T.HalfFloatType }); this.rt.texture.anisotropy = 4; this.cam = new T.OrthographicCamera(-.63, .63, 2.06, -.04, .1, 20); this.q = []; this.a = null; this.ok = 0;
    const L = this.L = [], put = (p, yaw, team, man, pose, o = {}) => L.push([p.x, p.y, p.z, yaw, team, man, pose, rnd() * 6.28, o.dk ?? 1, o.hop ?? 0]); // team 0 홈, 1 원정, 2 공격 팀, 3 수비 팀
    for (const s of [1, -1]) {
      const T_ = s > 0 ? 1 : 0, face = p => Math.atan2(-p.x, 9 - p.z), a = 113 * RAD, r = foulAt(113) - 1.5, c = V(s * Math.sin(a) * r, 0, Math.cos(a) * r), d = V(0, 0, 6).sub(c).setY(0).normalize(), e = V(d.z, 0, -d.x), in_ = (x, z, y) => c.clone().addScaledVector(e, x).addScaledVector(d, z).setY(y), dy = Math.atan2(d.x, d.z);
      // 더그아웃: 난간에 기댄 사람들, 벤치에 앉은 사람들
      for (const [x, m, p] of [[-6.2, 0, 0], [-5.3, 1, 1], [-3.7, 2, 0], [-2.9, 3, 0], [-1.1, 1, 1], [.2, 0, 0], [1.9, 1, 1], [2.8, 2, 0], [4.4, 1, 0]]) put(in_(x, 1.02, .02), dy + (rnd() - .5) * .5, T_, m, p, { dk: .80, hop: 1 });
      for (const [x, m] of [[-4.6, 3], [-2.2, 1], [-.4, 2], [1.1, 0], [3.4, 3], [5.4, 2]]) put(in_(x, -.72, -.42), dy + (rnd() - .5) * .4, T_, m, 0, { dk: .46, hop: .6 });
      // 코치석
      const co = V(s * 21.0, 0, 12.9); put(co, Math.atan2(-co.x, 4 - co.z), 2, s > 0 ? 2 : 1, 1); shade.push([co.x, co.z, .55]);
      // 불펜: 벤치에 셋, 서서 이야기하는 둘, 앉아 받는 포수 자리
      const pd = s * -Math.PI / 4 - (s > 0 ? Math.PI / 4 : -Math.PI / 4); for (const [u, v, m, p, y] of [[55.2, 16.9, 0, 0, -.40], [56.4, 16.9, 2, 0, -.40], [58.6, 16.9, 3, 0, -.40], [62.0, 15.4, 1, 0, 0], [61.0, 14.9, 2, 0, 0]]) { const q = pen(s, u, v, y); put(q, face(q) + (y ? 0 : (u > 61.5 ? -.9 : 1.2)), T_, m, p, { dk: y ? .7 : 1, hop: .3 }); if (!y) shade.push([q.x, q.z, .5]); }
      { const q = pen(s, 65.9, 10.3, 0), c2 = pen(s, 46.9, 10.3, 0), y = Math.atan2(c2.x - q.x, c2.z - q.z); put(q, y, T_, 1, 0); put(c2, y + Math.PI, T_, 3, 1); shade.push([q.x, q.z, .5], [c2.x, c2.z, .55]); }
      // 볼보이
      const b = wall(s * 92, 2.0); put(b.p.clone().setY(-.34), face(b.p), 0, 3, 0);
    }
    const n = L.length, g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1.26, 2.1); q.translate(0, 1.01, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const at = (k, i, m) => g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(L.flatMap(l => l.slice(i, i + m))), m)); at('aP', 0, 4); at('aM', 4, 4); at('aK', 8, 2); g.instanceCount = n;
    const u = this.u = { m: { value: this.rt.texture }, uT: { value: 0 }, uB: { value: 0 }, uH: { value: new T.Vector2() }, /** 이 사람이 오면 비켜 준다 */ uE: { value: new T.Vector2(0, 900) }, fc: { value: scene.fog.color } };
    const mt = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 aP,aM;attribute vec2 aK;uniform float uT,uB;uniform vec2 uH,uE;varying vec2 vU;varying float vD,vK;
        void main(){vec2 to=normalize(cameraPosition.xz-aP.xz);float a=atan(to.x,to.y)-aP.w;a=mod(a+3.14159,6.28318)-3.14159;float side=a<0.?-1.:1.,ab=abs(a),v=ab<.62?0.:ab<2.1?1.:2.;if(aM.z>.5&&v<1.5)v=3.;
        float tm=aM.x>2.5?1.-uB:aM.x>1.5?uB:aM.x;
        float cx=mod(aM.y,2.)*4.+v,cy=floor(aM.y/2.)+tm*2.,fp=v>.5&&v<1.5||v>2.5?side:1.;vU=vec2((cx+.5+(uv.x-.5)*fp)/${COL}.,(cy+uv.y)/${ROW}.);float h=aM.x<.5?uH.x:uH.y;float j=h*aK.y*abs(sin(uT*(5.4+fract(aM.w)*2.)+aM.w))*.26;
        vec2 ev=aP.xz-uE;float el=length(ev)+.001;ev*=abs(aP.y)<.01?max(0.,3.2-el)/el:0.;vec3 w=vec3(aP.x+ev.x,aP.y+j,aP.z+ev.y)+vec3(to.y,0.,-to.x)*(position.x+sin(uT*1.1+aM.w)*.010*position.y)+vec3(0.,position.y,0.);vec4 p=viewMatrix*vec4(w,1.);vD=-p.z;vK=aK.x;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform sampler2D m;uniform vec3 fc;varying vec2 vU;varying float vD,vK;void main(){vec4 c=texture2D(m,vU);if(c.a<.35)discard;c.rgb*=vK;c.rgb=mix(c.rgb,fc*c.a,smoothstep(130.,420.,vD));gl_FragColor=c;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    const o = this.mesh = new T.Mesh(g, mt); o.frustumCulled = false; o.visible = false; scene.add(o);
    { const c = document.createElement('canvas'); c.width = c.height = 64; const k = c.getContext('2d'), r = k.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(1, 'rgba(0,0,0,0)'); k.fillStyle = r; k.fillRect(0, 0, 64, 64); const im = new T.InstancedMesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), shade.length), o = new T.Object3D(); o.rotation.x = -Math.PI / 2; shade.forEach(([x, z, s], i) => { o.position.set(x, .012, z); o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.renderOrder = -2; scene.add(im); }
    this.scene = scene; this.hy = [0, 0];
  }
  /** 경기가 시작되면 두 팀 유니폼을 다시 찍는다. 한 프레임에 조금씩 */
  dress(key) { if (key == this.key) return; this.key = key; this.mesh.visible = false; this.q = []; for (const [ti, tn] of ['home', 'away'].entries()) MEN[tn].forEach(([pic, num], m) => { for (let v = 0; v < 4; v++) this.q.push([ti, tn, pic, num, m, v]); }); this.fresh = 1; }
  shoot(R, n = 2) {
    if (!this.q.length) return; if (!this.make) return; if (!this.a) { this.a = this.make(); this.a.root.traverse(o => o.layers.set(5)); } const a = this.a, rt = this.rt, C = this.cam, sh = R.shadowMap.autoUpdate, al = R.getClearAlpha(), cc = R.getClearColor(new T.Color()), ot = R.getRenderTarget(), ac = R.autoClear, bg = this.scene.background, fg = this.scene.fog;
    this.scene.add(a.root); a.root.visible = true; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.setClearColor(0, 0); R.autoClear = false; this.scene.background = null; C.layers.set(5); this.scene.traverse(o => { if (o.isLight) o.layers.enable(5); }); if (this.fresh) { rt.scissorTest = false; rt.viewport.set(0, 0, COL * CW, ROW * CH); R.setRenderTarget(rt); R.clear(); this.fresh = 0; }
    while (n-- && this.q.length) { const [ti, tn, pic, num, m, v] = this.q.shift(), cx = (m % 2) * 4 + v, cy = (m >> 1) + ti * 2, X = 30, Z = -60; if (!v) { a.setPlayer(tn, { num, name: '', pic }); a.bare(m != 3); a.root.traverse(o => o.layers.set(5)); } a.lk = a.em = null; a.standAt(X, Z, 0, v == 3 ? (m == 3 ? .05 : .52) : .95, null, 0, 0, 0); a.root.updateMatrixWorld(true);
      const yw = [0, 1.2, Math.PI, .25][v]; C.position.set(X + Math.sin(yw) * 6, 0, Z + Math.cos(yw) * 6); C.lookAt(X, 0, Z); C.updateMatrixWorld(); rt.viewport.set(cx * CW, cy * CH, CW, CH); rt.scissor.set(cx * CW, cy * CH, CW, CH); rt.scissorTest = true; R.setRenderTarget(rt); R.render(this.scene, C); }
    rt.scissorTest = false; rt.viewport.set(0, 0, COL * CW, ROW * CH); R.setRenderTarget(ot); R.setClearColor(cc, al); R.autoClear = ac; R.shadowMap.autoUpdate = sh; this.scene.background = bg; this.scene.fog = fg; a.root.removeFromParent(); if (!this.q.length) { this.mesh.visible = true; this.done?.(); }
  }
  /** bat: 공격 팀(0 홈, 1 원정), joy: 어느 팀이 기뻐하나 [홈, 원정] */
  side(bat) { this.u.uB.value = bat; }
  cheer(t, s = 3) { this.hy[t] = s; }
  tick(dt, t) { this.u.uT.value = t; for (const k of [0, 1]) { this.hy[k] = Math.max(0, this.hy[k] - dt); const u = this.u.uH.value, n = k ? 'y' : 'x'; u[n] += ((this.hy[k] > 0 ? 1 : 0) - u[n]) * Math.min(1, dt * 6); } }
}
