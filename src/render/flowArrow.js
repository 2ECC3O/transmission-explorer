// Power flow, drawn in 2D over the 3D view as many small chevrons.
// A model gives `flowPaths(st)`: a list of paths, each an ordered list of part ids. An id can end in `:role:key`
// (`gs2:r:R2`) to say which member of a planetary set carries the torque, so sun, carrier and ring get their own lanes.
// Each stretch of a path moves at a speed set by the rpm of the part it runs through (st.w[key]); a held part stands still.
import * as THREE from 'three';
import {$} from '../util.js';
import {S} from '../state.js';

const LONG = 2.5, GAP = 26, LANE = {s: .2, c: .55, r: .92}, ROLE = {s: 'SUN', c: 'CARRIER', r: 'RING'};
const speed = rpm => rpm < 1 ? 0 : Math.min(420, 14 * Math.pow(rpm / 50, .7)); // px per second

function box(v, id) {
  const p = v.parts[id]; if (!p) return null;
  const b = new THREE.Box3(); p.meshes.forEach(m => b.union(new THREE.Box3().setFromObject(m)));
  return b.isEmpty() ? null : b;
}
function keyOf(v, id) {
  const p = v.parts[id]; if (!p) return null;
  const by = new Map(v.spins.map(s => [s.obj, s.key]));
  for (const m of p.meshes) for (let o = m; o; o = o.parent) if (by.has(o)) return by.get(o);
  return null;
}
// ids -> [{c: world point, key, role}]
function stops(v, ids) {
  const st = [];
  ids.forEach((raw, i) => {
    const [id, role, key] = raw.split(':'), b = box(v, id); if (!b) return;
    const c = b.getCenter(new THREE.Vector3()), len = b.max.x - b.min.x, s = {c, key: key || keyOf(v, id), role, long: !role && len > LONG, lo: b.min.x, hi: b.max.x};
    if (role) {
      const Ro = (b.max.y - b.min.y) / 2, first = ids[i - 1]?.startsWith(id + ':');
      c.y += Ro * LANE[role]; c.x += first ? .25 : -.25;
    }
    st.push(s);
  });
  // a shaft or drum is a run, not a point: enter it at the previous neighbour's x and leave it at the next one's
  const run = [], near = (i, d) => { for (let k = i + d; k >= 0 && k < st.length; k += d) if (!st[k].long) return st[k]; };
  st.forEach((s, i) => {
    if (!s.long) return run.push(s);
    const p = near(i, -1) || near(i, 1), n = near(i, 1) || p, at = q => Math.min(s.hi, Math.max(s.lo, q ? q.c.x : s.c.x));
    const e = {...s, c: s.c.clone()}; s.c.x = at(p); e.c.x = at(n); run.push(s); if (Math.abs(s.c.x - e.c.x) > .05) run.push(e);
  });
  // route at right angles: along x first, then across (y, then z), so exploded parts are joined by straight runs and square corners
  const out = [];
  for (const s of run) {
    const q = out[out.length - 1];
    if (q && q.c.distanceTo(s.c) <= .05) continue;
    if (q) {
      const A = q.c, B = s.c, c1 = new THREE.Vector3(B.x, A.y, A.z), c2 = new THREE.Vector3(B.x, B.y, A.z);
      for (const c of [c1, c2]) if (Math.abs(c.x - A.x) + Math.abs(c.y - A.y) + Math.abs(c.z - A.z) > .05 && c.distanceTo(B) > .05 && c.distanceTo(out[out.length - 1].c) > .05) out.push({c, key: s.key});
    }
    out.push(s);
  }
  return out;
}

export function makeFlowArrow(v) {
  v.stage.querySelector('.flow2d')?.remove();
  const cv = document.createElement('canvas'); cv.className = 'flow2d'; v.stage.insertBefore(cv, v.layer);
  const g = cv.getContext('2d'), a = {sig: null, ex: -1, paths: []}, P = new THREE.Vector3();
  const rebuild = () => { a.paths = (v.model.flowPaths(v.st) || []).map(ids => stops(v, ids)).filter(s => s.length > 1).map(s => ({s, ph: s.map(() => 0)})) };
  a.update = dt => {
    const on = $('tAR').checked && !!v.flowSig; cv.style.display = on ? '' : 'none'; if (!on || !v.W) return;
    const sig = v.flowSig + $('tPF').checked;
    if (a.sig !== sig || Math.abs(a.ex - v.expl) > 1e-3) { a.sig = sig; a.ex = v.expl; rebuild(); }
    const d = Math.min(2, devicePixelRatio), W = v.W * d, H = v.H * d;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, v.W, v.H); g.lineCap = g.lineJoin = 'round';
    const w = v.st.w || {};
    for (const p of a.paths) {
      const xy = p.s.map(s => { P.copy(s.c).project(v.cam); return [(P.x + 1) / 2 * v.W, (1 - P.y) / 2 * v.H] });
      const rpm = p.s.map(s => s.key != null && w[s.key] != null ? Math.abs(w[s.key]) : null);
      const fill = rpm.map((r, i) => r ?? rpm.slice(i + 1).find(q => q != null) ?? rpm.slice(0, i).reverse().find(q => q != null) ?? 0);
      g.beginPath(); xy.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
      g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 7; g.stroke(); g.strokeStyle = 'rgba(255,59,48,.38)'; g.lineWidth = 3.5; g.stroke();
      for (let i = 0; i < xy.length - 1; i++) {
        const [x0, y0] = xy[i], [x1, y1] = xy[i + 1], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 4) continue;
        const sp = speed((fill[i] + fill[i + 1]) / 2); if (!S.paused) p.ph[i] = (p.ph[i] + sp * dt) % GAP;
        const ux = dx / L, uy = dy / L, ang = Math.atan2(dy, dx);
        for (let t = p.ph[i]; t < L; t += GAP) {
          g.save(); g.translate(x0 + ux * t, y0 + uy * t); g.rotate(ang); g.beginPath(); g.moveTo(-5, -5.5); g.lineTo(2, 0); g.lineTo(-5, 5.5);
          g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.strokeStyle = sp ? '#ff2a1a' : '#8a5b57'; g.lineWidth = 2.6; g.stroke(); g.restore();
        }
      }
      g.font = '10px "Courier New",monospace'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 3;
      p.s.forEach((s, i) => { if (s.role && p.s[i - 1]?.role !== s.role) { const [x, y] = xy[i], t = ROLE[s.role]; g.strokeText(t, x + 8, y - 6); g.fillText(t, x + 8, y - 6) } });
    }
  };
  return a;
}
