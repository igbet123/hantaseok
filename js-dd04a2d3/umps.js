// 심판 넷: 주심과 1·2·3루심. 얼굴은 셋 중에서 경기마다 섞고, 플레이가 시작되면 판정이 날 베이스로 가서 보고 신호를 낸다
import * as T from 'three';
import { Umpire } from './actors.js';
import { BASE, runPos } from './play.js';
const V = (x, y, z) => new T.Vector3(x, y, z), cl = T.MathUtils.clamp, lerp = T.MathUtils.lerp, ss = T.MathUtils.smoothstep;
/** 서 있는 자리. 2루심은 주자가 있으면 내야 안쪽으로 들어온다 */
const SPOT = [[.3, -2.75], [-24.7, 21.3], [-5.4, 46.5], [24.7, 21.3]], IN2 = [4.4, 32.5];
/** 판정을 보는 자리: 중계 화면에 걸리되 베이스와 주자를 가리지 않는 곳 */
const CALL = [null, [-23.4, 20.2], [1.5, 34.7], [16.4, 18.7], [2.6, -1.55]], STR = v => 1.55 + .2 * Math.max(1, v);
export class Crew {
  constructor(scene) { this.u = [0, 1, 2, 3].map(i => { const a = new Umpire(i % 3, !i); a.root.visible = false; scene.add(a.root); return { a, x: SPOT[i][0], z: SPOT[i][1], yaw: Math.atan2(-SPOT[i][0], (i ? 8 : 18) - SPOT[i][1]), v: 0, c: 0, h: .8, n: 0 }; }); this.P = null; this.ev = []; }
  get home() { return this.u[0].a; }
  /** 주심 신호. 세이프·아웃은 그 베이스를 맡은 심판이 낸다(plan). 파울은 선을 보는 심판도 함께 팔을 든다 */
  call(k) { if ((k == 'safe' || k == 'out') && this.P) return; this.home.call(k); if (k == 'foul' && this.P) { const e = this.P.h.at; if (e && Math.hypot(e.x, e.z) > 16 && e.z > 4) this.u[e.x < 0 ? 1 : 3].a.call('foul'); } }
  /** 경기 시작: 얼굴을 새로 섞는다 */
  draw() { const l = [0, 1, 2].sort(() => Math.random() - .5); l.push(l[Math.random() * 2 | 0]); this.u.forEach((u, i) => u.a.face(l[i])); this.reset(0); }
  reset(on) { this.u.forEach((u, i) => { const s = i == 2 && on ? IN2 : SPOT[i]; u.x = s[0]; u.z = s[1]; u.v = 0; u.yaw = Math.atan2(-u.x, (i ? 8 : 18) - u.z); u.a.c = null; }); }
  /** 플레이에서 판정이 나는 순간들: {i 심판, t 초, k 신호, b 베이스} */
  plan(P) {
    const h = P.h, ev = [], add = (i, t, k, b) => ev.push({ i, t, k, b }), at = h.at || { x: 0, z: 30 }, thr = P.throws || [];
    if (h.hr) add(2, h.t - .1, 'hr');
    else if (h.out && !h.thr && h.t != null) add(h.k == 8 ? 0 : h.k < 5 && Math.hypot(at.x, at.z) < 12 ? 0 : h.k == 0 ? 2 : at.x < -14 ? 1 : at.x > 14 ? 3 : 2, h.t + .24, 'out');
    for (const r of P.runs || []) {
      const b = r.to; if (r.bat && h.out && !h.thr) continue; if (!(b >= 1 && b <= 4) || h.hr || h.foul && !h.out) continue;
      if (r.out) add(b == 4 ? 0 : b, r.out + .2, 'out', b);
      else if (r.to != r.from || r.back) { const t1 = r.back || r.t1, q = thr.find(x => x.base == b && Math.abs(x.t1 - t1) < .75); if (q) add(b == 4 ? 0 : b, Math.max(q.t1, t1) + .2, 'safe', b); }
    }
    return ev.sort((a, b) => a.t - b.t);
  }
  /** s: {on 보이기, ph, pt, P 지금 플레이, run 주자 있음, ball, cam, view, near 비켜 줄 사람들, live 매 프레임 움직임} */
  tick(s, dt, t) {
    if (!s.on) { for (const u of this.u) u.a.root.visible = false; return; }
    const play = s.ph == 'field' && s.P; if (play && this.P != s.P) { this.P = s.P; this.ev = this.plan(s.P); } if (!play && s.ph != 'res' && this.P) { this.P = null; this.ev = []; }
    const hb = s.ph == 'field' || this.P;
    this.u.forEach((u, i) => {
      const a = u.a, e = this.ev.find(x => x.i == i), nx = this.ev.find(x => x.i == i && !x.d); let g = i == 2 && s.run ? IN2 : SPOT[i], f = i ? V(0, 0, 9) : V(0, 0, 18), h = .78, look = s.ball;
      if (play && nx && s.pt >= nx.t) { nx.d = 1; a.call(nx.k); }
      if (hb && this.P) {
        if (e?.b) { g = CALL[e.b]; f = BASE[e.b].clone(); const w = nx ? ss(s.pt, nx.t - 1.3, nx.t - .5) : 0; h = nx ? .78 - .62 * w : .6; if (nx?.b == 4) { const r = this.P.runs.find(r => r.to == 4); if (r && s.pt > nx.t - .8) { const q = runPos(r, Math.min(s.pt, r.t1)).p; look = V(q.x * .5, .3, q.z * .5); } } } // 무릎을 짚고 태그를 본다
        else if (!i) { g = [1.9, -2.5]; f = s.ball; h = .9; } else { f = s.ball; h = .7; if (e?.k == 'hr' || e && !e.b && this.P.h.k > 4) { const d = Math.hypot(s.ball.x - SPOT[i][0], s.ball.z - SPOT[i][1]) || 1, o = Math.min(7, d * .3); g = [SPOT[i][0] + (s.ball.x - SPOT[i][0]) / d * o, SPOT[i][1] + (s.ball.z - SPOT[i][1]) / d * o]; u.g ??= g; g = u.g; } } // 외야 타구는 몇 걸음 따라 나가며 본다
      } else { u.g = null; if (!i) { h = s.ph == 'wind' ? .34 : s.ph == 'fly' ? .12 : .74; f = V(0, 0, 18); } else { h = s.ph == 'wind' || s.ph == 'fly' ? .30 : .82; } }
      if (nx && s.pt > nx.t - .42 && hb) g = [u.x, u.z]; // 판정 직전에는 멈춰 서서 본다
      const dx = g[0] - u.x, dz = g[1] - u.z, d = Math.hypot(dx, dz), vt = d < .08 ? 0 : Math.min(i ? 4.6 : 3.2, Math.sqrt(2 * 4.5 * d)); u.v += cl(vt - u.v, -9 * dt, 5.5 * dt); if (d < .08) u.v = Math.min(u.v, d / Math.max(dt, .001)); const st = Math.min(d, u.v * dt); if (d > 1e-4) { u.x += dx / d * st; u.z += dz / d * st; }
      for (const q of s.near) { const X = u.x - q.x, Z = u.z - q.z, D = Math.hypot(X, Z); if (D < 1.25 && D > .01) { const k = (1.25 - D) * Math.min(1, dt * 9) / D; u.x += X * k; u.z += Z * k; } } // 선수와 겹치면 비켜 준다
      const far = u.v > 1.1 && d > .5, w = far ? Math.atan2(dx, dz) : Math.atan2(f.x - u.x, f.z - u.z), dy = Math.atan2(Math.sin(w - u.yaw), Math.cos(w - u.yaw)); u.yaw += cl(dy, -7 * dt, 7 * dt); u.h += (h - u.h) * (1 - Math.exp(-dt * 5)); u.c += u.v * dt / STR(u.v);
      const see = this.see(u, s.cam), nw = see && !a.root.visible; if (see != a.root.visible) a.root.visible = see; if (a.c && !see) { a.c.t += dt; if (a.c.t > 2.6) a.c = null; }
      if (see && !(s.view == 'bat' && !i)) { if (s.live || nw || a.c || u.v > .3 || (u.n = (u.n + 1) % 3) == i % 3) a.show(u, look, (u.dt || 0) + dt, t), u.dt = 0; else u.dt = (u.dt || 0) + dt; } else if (!i && s.view == 'bat') a.root.visible = false;
    });
  }
  /** 화면 안에 있을 때만 그린다 */
  see(u, cam) { const p = (this.v_ ??= V()).set(u.x, 1, u.z).project(cam); return p.z < 1 && Math.abs(p.x) < 1.25 && Math.abs(p.y) < 1.6; }
}
