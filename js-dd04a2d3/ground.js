// 그라운드: 잔디·흙·분필 선을 그림이 아니라 위치로 계산한다. 가까이서도 결이 살아 있고, 발자국이 경기 내내 쌓인다
import * as T from 'three';
import { RUBBER, MOUND } from './world.js';
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(9176);

/** 이어 붙여도 티 나지 않는 잡음. r 굵은 얼룩, g 흙 알갱이, b 잔디 잎, a 중간 얼룩. 두 번째 그림에는 그 기울기 */
function noise(N = 512) {
  const F = (n, oct) => { const o = new Float32Array(N * N); let amp = 1, sum = 0; for (let k = 0; k < oct; k++, n *= 2, amp *= .55) { const L = new Float32Array(n * n).map(rnd); sum += amp; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * n, v = y / N * n, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const i2 = (i + 1) % n, j2 = (j + 1) % n; o[y * N + x] += amp * ((L[j * n + i] * (1 - a) + L[j * n + i2] * a) * (1 - b) + (L[j2 * n + i] * (1 - a) + L[j2 * n + i2] * a) * b); } } return o.map(v => v / sum); };
  const big = F(4, 5), mid = F(24, 4), grain = F(170, 2), blade = new Float32Array(N * N).fill(.28);
  for (let i = 0; i < N * N * .8; i++) { const v = i / (N * N * .8), r = rnd(); if (r > .125) { i += 7; } const x0 = rnd() * N, y0 = rnd() * N, a = rnd() * 6.28, l = 5 + rnd() * 9, c = .2 + v * .55 + rnd() * .25; for (let t = 0; t < l; t++) { const X = ((x0 + Math.cos(a + t * .03) * t) | 0) & (N - 1), Y = ((y0 + Math.sin(a + t * .03) * t) | 0) & (N - 1); blade[Y * N + X] = c * (.55 + .45 * t / l); } }
  for (let i = 0; i < 2600; i++) { const x = rnd() * N, y = rnd() * N, r = .7 + rnd() * 1.7, c = rnd() < .6 ? .95 : .08; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (a * a + b * b <= r * r) grain[((y + b | 0) & (N - 1)) * N + ((x + a | 0) & (N - 1))] = c; } // 자갈
  const A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4), at = (o, x, y) => o[(y & (N - 1)) * N + (x & (N - 1))];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, q = i * 4; A[q] = big[i] * 255; A[q + 1] = grain[i] * 255; A[q + 2] = blade[i] * 255; A[q + 3] = mid[i] * 255; const d = (o, k) => [128 + (at(o, x + 1, y) - at(o, x - 1, y)) * k, 128 + (at(o, x, y + 1) - at(o, x, y - 1)) * k].map(v => Math.max(0, Math.min(255, v))); const g = d(grain, 110), b = d(blade, 110); B[q] = g[0]; B[q + 1] = g[1]; B[q + 2] = b[0]; B[q + 3] = b[1]; }
  return [A, B].map(d => { const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; });
}
/** 내야 자국 지도: 가로세로 60m. 빨강 = 파인 자국, 초록 = 지워진 분필 */
const MS = 60, MN = 1024, MX = -30, MZ = -10;
function markMap() {
  const c = document.createElement('canvas'); c.width = c.height = MN; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, MN, MN); const t = new T.CanvasTexture(c); t.anisotropy = 4; let dirty = 0, last = 0; const k = MN / MS;
  const oval = (x, z, a, b, ry, col) => { g.save(); g.globalCompositeOperation = 'lighter'; g.translate((x - MX) * k, (z - MZ) * k); g.rotate(ry); g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, a * k, b * k, 0, 0, 7); g.fill(); g.restore(); dirty = 1; };
  const soft = (x, z, r, a, ch = '255,0,0') => { const X = (x - MX) * k, Z = (z - MZ) * k, q = g.createRadialGradient(X, Z, 0, X, Z, r * k); q.addColorStop(0, `rgba(${ch},${a})`); q.addColorStop(1, `rgba(${ch},0)`); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(X - r * k, Z - r * k, r * k * 2, r * k * 2); g.restore(); dirty = 1; };
  const M = {
    tex: t, size: [MX, MZ, MS],
    /** 스파이크 자국 하나 */ step(x, z, yaw, a = .4) { oval(x, z, .055, .14, -yaw, `rgba(255,0,0,${a})`); },
    /** 미끄러진 자국 */ skid(x, z, yaw, l = 1.6, a = .5) { for (let i = 0; i < 16; i++) { const u = (i / 15 - 1) * l; oval(x + Math.sin(yaw) * u + (rnd() - .5) * .16, z + Math.cos(yaw) * u + (rnd() - .5) * .16, .10 + rnd() * .08, .2, -yaw, `rgba(255,0,0,${a * (.25 + rnd() * .5)})`); } },
    soft, wear(x, z, r, a) { soft(x, z, r, a, '0,255,0'); },
    reset() { g.fillStyle = '#000'; g.fillRect(0, 0, MN, MN); // 경기 전에도 사람이 다닌 흔적은 있다
      const R = (x, z, sx, sz, n, a = .3) => { for (let i = 0; i < n; i++) { const p = (rnd() + rnd() + rnd() - 1.5) * .9, q = (rnd() + rnd() + rnd() - 1.5) * .9; M.step(x + p * sx, z + q * sz, rnd() * 6.28, a * (.4 + rnd() * .6)); } };
      for (const s of [1, -1]) { R(s * .98, -.12, .5, .8, 46, .34); M.soft(s * .95, -.42, .38, .5); M.soft(s * .93, .42, .3, .35); M.wear(s * .68, -.2, .55, .5); M.wear(s * .95, -.86, .4, .4); }
      R(0, -1.9, .8, .5, 40); M.soft(0, -1.85, .6, .35); M.soft(-.1, RUBBER - .28, .32, .8); M.soft(0, RUBBER - 1.75, .4, .75); R(0, RUBBER - 1, .5, 1.1, 40);
      for (const [x, z] of [[-17, 24], [-9, 38], [9.5, 38], [17, 26]]) R(x, z, 1.8, 1.5, 60); for (const [x, z] of [[-18.6, 18.6], [18.6, 18.6], [0, 37.9]]) { R(x, z, 1.3, 1.3, 50); M.soft(x, z, 1, .25); }
      for (let i = 0; i < 90; i++) { const u = rnd(), w = (rnd() - .5) * 1.1; M.step(-19 * u + w, 19 * u + w, -.785, .16); } dirty = 1; },
    tick(now) { if (dirty && now - last > .12) { t.needsUpdate = true; dirty = 0; last = now; } }
  }; M.reset(); return M;
}
const GLSL = `
  varying vec3 vWP;uniform sampler2D nA,nB,mk,lg;uniform float uLg;uniform vec3 mkS;uniform float uWet;
  float seg(vec2 p,vec2 a,vec2 b,float w){vec2 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return w-length(p-a-d*h);}
  float bx(vec2 p,vec2 c,vec2 h){vec2 d=h-abs(p-c);return min(d.x,d.y);}
  float line4(vec2 p,vec2 c,vec2 h,float w){return min(bx(p,c,h+w),-bx(p,c,h-w));}
  /** 담장까지 남은 거리(wD)와 각도(wA): 한 번만 셈한다 */
  float wD,wA;void wallAt(vec2 P){float a=degrees(atan(abs(P.x),P.y));wA=a;wD=(a<=45.?122.-22.*pow(a/45.,1.6):a<=135.?mix(101.,24.,pow((a-45.)/90.,.55)):mix(24.,19.,(a-135.)/45.))-length(P);}
  /** 잔디에 그린 그림. c 가운데, h 반폭·반길이, r 기울기, s 그림의 왼쪽·폭 */
  vec4 art(vec2 P,vec2 c,vec2 h,float r,vec2 s){vec2 q=P-c;q=vec2(q.x*cos(r)-q.y*sin(r),q.x*sin(r)+q.y*cos(r));vec2 e=q/h;if(abs(e.x)>1.||abs(e.y)>1.)return vec4(0.);return texture2D(lg,vec2(s.x+s.y*(.5-.5*e.x),.5+.5*e.y));}
  // 양수면 흙(m 단위 깊이)
  float dirtAt(vec2 P){float ax=abs(P.x),r=length(P),d=min(29.-length(P-vec2(0.,18.4)),(P.y-ax)*.7071+1.35);
    d=min(d,-(16.4-ax-abs(P.y-19.4))*.7071-0.);d=max(d,4.2-r);d=max(d,3.02-length(P-vec2(0.,18.14)));
    vec2 q=vec2(ax,P.y);d=max(d,3.2-length(q-vec2(19.4,19.4)));d=max(d,3.2-length(P-vec2(0.,38.8)));
    if(ax>P.y&&ax>30.){float uu=(ax+P.y)*.7071,vv=abs((ax-P.y)*.7071-17.5)-1.7;d=max(d,1.75-length(vec2(uu-66.,vv)));d=max(d,1.35-length(vec2(uu-47.5,vv)));} // 불펜
    return max(d,(wA<=45.?5.:3.6+2.1*smoothstep(96.,103.,wA)*smoothstep(130.,123.,wA))-wD);}
  float chalkAt(vec2 P){float ax=abs(P.x);vec2 q=vec2(ax,P.y);float c=line4(q,vec2(.976,0.),vec2(.61,.915),.045);
    float f=min(.05-abs(ax-P.y)*.7071,min(r2(P)-1.62,100.-length(P)));c=max(c,f);
    c=max(c,seg(P,vec2(-10.34,9.06),vec2(-20.0,18.72),.045)); // 1루 쪽 주자 통로
    c=max(c,line4(vec2((ax-P.y)*.7071,(ax+P.y)*.7071),vec2(6.1,24.),vec2(1.5,3.),.045)); // 코치석
    c=max(c,.04-abs(length(q-vec2(11.3,-6.4))-.76));return c;}`.replace('r2(P)', 'length(P)');
export function groundMaterial(marks, logo) {
  const [nA, nB] = noise(), m = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), U = m.userData.U = { nA: { value: nA }, nB: { value: nB }, mk: { value: marks.tex }, mkS: { value: new T.Vector3(...marks.size) }, uWet: { value: 0 }, lg: { value: logo }, uLg: { value: 1 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <map_fragment>', `
      vec2 P=vWP.xz;vec3 vd=cameraPosition-vWP;float D=length(vd),De=clamp(length(dFdx(P))*1030.,D*.04,D*1.3),R0=length(P),nr=1./(1.+De*De*.0022),mr=1./(1.+De*.018);vd/=D;
      vec4 n0=texture2D(nA,P*.021),n1=texture2D(nA,P*.17+.31),n2=texture2D(nA,P*.83),n3=texture2D(nA,mat2(.8,.6,-.6,.8)*P*1.9);
      wallAt(P);float s=dirtAt(P);s+=(n1.a-.5)*.22+(n2.a-.5)*.10+(n2.b-.4)*.09*nr;float w=max(.012,D*.0011);float dk=smoothstep(-w,w,s);
      // 잔디: 45도로 깎은 줄무늬. 눕힌 방향과 보는 방향에 따라 밝기가 바뀐다
      vec2 uv=vec2(P.x+P.y,P.x-P.y)*.7071;float inn=step(abs(P.x)+abs(P.y-19.4),17.),fl=step(P.y+.05,abs(P.x))*step(.5,1.-inn);if(fl>.5)uv=vec2(abs(P.x)+P.y,abs(P.x)-P.y)*.7071;vec2 per=inn>.5?vec2(3.05):fl>.5?vec2(9.,3.6):vec2(6.);vec2 st=sin(uv/per*3.14159);st=smoothstep(-.06,.06,st+(n2.a-.5)*.10)*2.-1.;st.x*=inn>.5?1.5:fl>.5?.5:1.15;if(inn>.5)st.y*=.8;float rr=length(P-vec2(0.,18.4)),ar=smoothstep(31.9,31.8,rr)*step(29.,rr)*step(abs(P.x),P.y)*(1.-inn);st=mix(st,vec2(0.,1.35),ar);ar=smoothstep(34.8,34.7,rr)*smoothstep(31.8,31.9,rr)*step(abs(P.x),P.y);st=mix(st,vec2(0.,-1.1),ar);
      vec2 vh=normalize(vd.xz+1e-4);float face=dot(vh,vec2(.7071,-.7071))*st.y+dot(vh,vec2(.7071,.7071))*st.x*.6;
      float sk=texture2D(nA,vec2(uv.x*.022,uv.y*.55)).a-.5;vec2 k3=vec2(rr*.9,atan(P.x,P.y-18.4)*1.6),q=vec2(abs(P.x),P.y);vec2 mu=(P-mkS.xy)/mkS.z;mu.y=1.-mu.y;vec3 G=vec3(0.),E=G;float hole=0.,bl=mix(.5,n3.b*.62+n2.b*.5,mr);vec4 M=vec4(0.);
      if(dk<1.){
      G=mix(vec3(.036,.105,.024),vec3(.066,.165,.034),.5+.30*st.y+.16*st.x);G*=1.+.24*face;{G*=1.+(sk*.62)*mix(.55,1.,mr);}G=mix(G,vec3(.125,.150,.045),smoothstep(.52,.78,n0.r)*.38);G*=.80+.42*n1.r+.14*(n0.a-.5);
      G*=mix(1.,.20+1.62*bl,.42+.58*nr);G*=mix(1.,.70+.62*n2.a,.5+.5*mr);G=mix(G,vec3(.155,.170,.060),smoothstep(.60,.86,n1.a)*smoothstep(.35,.7,n2.b)*.42);G=mix(G,G*vec3(1.35,1.22,.85),smoothstep(.62,.9,n3.b)*.5*nr);
      {vec2 c=R0<30.?vec2(0.,8.):q.x>20.?vec2(39.,72.):vec2(0.,89.);float e=exp(-dot(q-c,q-c)/(R0<30.?3.:5.));G=mix(G,vec3(.17,.125,.062),e*.42*smoothstep(.35,.65,n2.a+n3.b*.3));}
      if(R0<62.){float wn=exp(-dot(q-vec2(21.3,12.7),q-vec2(21.3,12.7))/2.6)+exp(-dot(q-vec2(11.3,-6.4),q-vec2(11.3,-6.4))/2.2)*.8+smoothstep(1.6,.0,abs(seg(q,vec2(4.4,-1.6),vec2(25.,-9.5),0.)))*.55+exp(-dot(q-vec2(17.5,50.),q-vec2(17.5,50.))/9.)*.25;G=mix(G,vec3(.165,.125,.064),min(1.,wn)*.62*smoothstep(.30,.68,n2.a*.7+n3.b*.5));}
      // 잔디 그림: 홈 뒤 이름과 양쪽 파울 지역 마크. 칠이라서 풀결이 그대로 비친다
      if(R0<26.){vec4 L=art(P,vec2(0.,-9.9),vec2(8.2,3.3),3.14159,vec2(.5,.5));float hb=step(.01,L.a);if(L.a<.01)L=art(P,vec2(sign(P.x)*20.,3.6),vec2(3.4,3.4),0.,vec2(0.,.5));float la=L.a*uLg*(.86-.24*hb)*(.80+.20*n1.a)*smoothstep(.10,.36,n2.b+n3.b*.5);vec3 Lc=L.rgb/max(L.a,.01);G=mix(G,Lc*(.50+.62*bl)*(1.+.10*st.y),la*.86);}
      if(s>-.35)G=mix(G*(1.-.30*smoothstep(-.10,0.,s)),vec3(.20,.13,.07),smoothstep(-.35,.0,s)*smoothstep(.45,.75,n2.a)*.55*step(dk,.5));}
      // 흙: 정비차가 끈 결, 젖은 얼룩, 알갱이, 자국
      if(dk>0.){
      E=mix(vec3(.268,.128,.066),vec3(.355,.182,.098),n1.r);E*=.86+.34*n0.a;float rk=sin((length(P-vec2(0.,18.4))+n1.a*.5)*(R0<4.6?0.:26.));E*=1.+.075*rk*nr*step(3.4,length(P-vec2(0.,18.14)));{float rb=texture2D(nA,k3).a-.5;E*=1.+rb*.34*mix(.5,1.,mr)*step(4.6,R0);float ft=exp(-dot(q-vec2(17.,25.),q-vec2(17.,25.))/7.)+exp(-dot(q-vec2(9.2,38.),q-vec2(9.2,38.))/7.)+exp(-dot(q,q)/9.);E*=1.-.30*min(1.,ft+.28)*smoothstep(.56,.74,n2.g*.55+n3.a*.5);}
      E*=mix(1.,.62+.76*n3.g,.30+.55*nr);E*=mix(1.,.80+.4*n2.g,.6*mr);E=mix(E,E*vec3(.62,.58,.58),smoothstep(.50,.74,n1.a)*.35+uWet*.35);
      if(mu.x>0.&&mu.x<1.&&mu.y>0.&&mu.y<1.)M=texture2D(mk,mu);hole=M.r*(.6+.8*n3.g);E*=1.-.50*min(1.,hole);E=mix(E,E*1.22,smoothstep(.0,.25,hole)*smoothstep(.5,.25,hole)*.6);
      E*=1.-.42*smoothstep(.16,.0,s)*step(0.,s);}
      vec3 K=mix(G,E,dk);K*=.50+.50*smoothstep(-.15,2.3,wD+(n1.a-.5)*.3);
      // 분필: 가장자리가 부스러지고, 밟은 곳은 지워진다
      if(R0<31.||abs(q.x-q.y)<2.){float ck=chalkAt(P);ck+=(n3.g-.5)*.030*nr+(n2.a-.5)*.02;float cv=smoothstep(-max(.004,D*.0007),max(.004,D*.0007),ck);cv*=1.-smoothstep(.15,.8,M.g*(.5+n2.a))*.85;cv*=.72+.28*smoothstep(.18,.5,n3.g+.15);K=mix(K,vec3(.80,.77,.70)*(.82+.3*n3.g),cv*(dk>.5?.93:.80));}
      diffuseColor.rgb=K;`)
      .replace('#include <normal_fragment_maps>', `{vec4 b3=texture2D(nB,mat2(.8,.6,-.6,.8)*P*1.9)-.5;vec2 g2=mix(b3.ba*1.1,b3.rg*1.5,dk)*nr*2.2;g2=mat2(.8,-.6,.6,.8)*g2;vec3 wn=normalize(vec3(-g2.x,1.,-g2.y));normal=normalize(mix(normal,(viewMatrix*vec4(wn,0.)).xyz,step(.9,(vec4(normal,0.)*viewMatrix).y)));}`);
  };
  return m;
}
/** 셰이더와 같은 식: 양수면 흙 */
export function dirtAt(x, z) {
  const ax = Math.abs(x), r = Math.hypot(x, z); let d = Math.min(29 - Math.hypot(x, z - 18.4), (z - ax) * .7071 + 1.35); d = Math.min(d, -(16.4 - ax - Math.abs(z - 19.4)) * .7071); d = Math.max(d, 4.2 - r, 3.02 - Math.hypot(x, z - 18.14), 3.2 - Math.hypot(ax - 19.4, z - 19.4), 3.2 - Math.hypot(x, z - 38.8));
  const a = Math.atan2(ax, z) * 180 / Math.PI, w = a <= 45 ? 122 - 22 * (a / 45) ** 1.6 : a <= 135 ? 101 - 77 * ((a - 45) / 90) ** .55 : 24 - 5 * (a - 135) / 45, u = (ax + z) * .7071, v = Math.abs((ax - z) * .7071 - 17.5) - 1.7, S = T.MathUtils.smoothstep; d = Math.max(d, 1.75 - Math.hypot(u - 66, v), 1.35 - Math.hypot(u - 47.5, v)); return Math.max(d, (a <= 45 ? 5 : 3.6 + 2.1 * S(a, 96, 103) * (1 - S(a, 123, 130))) - (w - r));
}
/** 흙과 잔디의 경계, 마운드 둘레에 진짜로 솟은 잔디 잎 */
export function lawnEdge(scene, n = 24000) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .12, 1, 0], 3)); g.setIndex([0, 1, 2]); const P = new Float32Array(n * 4), Q = new Float32Array(n * 2); let i = 0;
  const put = (x, z) => { if (i >= n) return; P.set([x, z, rnd() * 6.28, .016 + rnd() * .030], i * 4); Q.set([rnd(), (rnd() - .5) * 1.1], i * 2); i++; };
  while (i < n) { const u = rnd(), e = Math.pow(rnd(), 2.2) * .62 - .03; if (u < .34) { const a = rnd() * 6.28; put(Math.sin(a) * (3.03 + e), RUBBER - .3 + Math.cos(a) * (3.03 + e)); } else if (u < .52) { const a = rnd() * 6.28, r = 4.24 + e, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z < Math.abs(x) - 1.9 || Math.abs(x) < z - 2.9) put(x, z); } else { const t = rnd() * 13.4, s = rnd() < .5 ? 1 : -1; put(s * (t - e * .707), 3.02 + t + e * .707); } }
  g.setAttribute('aP', new T.InstancedBufferAttribute(P, 4)); g.setAttribute('aQ', new T.InstancedBufferAttribute(Q, 2)); g.instanceCount = n;
  const u = { t: { value: 0 }, c: { value: new T.Color(1, 1, 1) } }, m = new T.ShaderMaterial({ side: 2, uniforms: u, vertexShader: `attribute vec4 aP;attribute vec2 aQ;uniform float t;varying float h,r;void main(){h=position.y;r=aQ.x;float c=cos(aP.z),s=sin(aP.z);float w=.0055+.004*r;vec3 p=vec3(position.x*w*c,position.y*aP.w,position.x*w*s);float b=(aQ.y*.5+sin(t*1.7+aP.x*2.+aP.y)*.10)*h*h*aP.w;p+=vec3(b*s,0.,-b*c);vec4 v=viewMatrix*vec4(aP.x+p.x,p.y,aP.y+p.z,1.);if(-v.z>32.)v.xyz=vec3(0.);gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform vec3 c;varying float h,r;void main(){vec3 k=mix(vec3(.045,.13,.028),mix(vec3(.15,.36,.07),vec3(.30,.40,.12),r*r*r),h);gl_FragColor=vec4(k*c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const o = new T.Mesh(g, m); o.frustumCulled = false; scene.add(o); return { ...u, mesh: o };
}
/** 베이스 가방: 모서리가 둥글고 가운데가 살짝 부푼 천 */
export function bag(scene, x, z, ry) {
  const w = .43, g = new T.BoxGeometry(w, .09, w, 10, 3, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); const e = Math.max(Math.abs(X), Math.abs(Z)) / (w / 2), r = Math.hypot(X, Z) / (w / 2); if (Y > 0) Y += .012 * (1 - e * e) - (e > .95 ? .014 : 0); if (r > 1.22) { X *= .965; Z *= .965; } p.setXYZ(i, X, Y, Z); } g.computeVertexNormals();
  const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#efe9dc'; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 500; i++) { q.fillStyle = `rgba(150,96,60,${rnd() * .16})`; q.beginPath(); q.arc(rnd() * 256, rnd() * 256, rnd() * 9, 0, 7); q.fill(); } for (let i = 0; i < 26; i++) { q.strokeStyle = `rgba(120,72,42,${.1 + rnd() * .3})`; q.lineWidth = 1 + rnd() * 4; q.beginPath(); const X = rnd() * 256, Y = rnd() * 256; q.moveTo(X, Y); q.lineTo(X + (rnd() - .5) * 80, Y + (rnd() - .5) * 80); q.stroke(); } q.strokeStyle = 'rgba(90,70,60,.55)'; q.setLineDash([7, 5]); q.lineWidth = 2; q.strokeRect(15, 15, 226, 226);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const o = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, roughness: .8 })); o.position.set(x, .047, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; scene.add(o); return o;
}
export { markMap, MOUND };
