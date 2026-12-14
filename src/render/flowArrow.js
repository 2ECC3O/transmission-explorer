// A big red arrow that runs along the torque path. It is drawn on top of the parts, so you can follow it through a busy gearbox.
// A model gives `flowPaths(st)`: a list of paths, each an ordered list of part ids. The arrow re-reads the parts' world positions
// when the flow or the explode slider changes, so it follows the exploded view.
import * as THREE from 'three';
import {$} from '../util.js';
import {S} from '../state.js';

let TEX;
const chevrons = () => TEX ||= (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,40,30,.3)'; g.fillRect(0, 0, 128, 64);
  g.lineCap = g.lineJoin = 'round';
  for (const [c, w] of [['#fff', 34], ['#ff1a1a', 20]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(34, 8); g.lineTo(88, 32); g.lineTo(34, 56); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

const LONG = 2.5; // parts longer than this (shafts, drums) are entered at the x of their neighbour, so the arrow runs along them
function station(v, id) {
  const p = v.parts[id]; if (!p) return null;
  const b = new THREE.Box3(); p.meshes.forEach(m => b.union(new THREE.Box3().setFromObject(m)));
  if (b.isEmpty()) return null;
  const c = b.getCenter(new THREE.Vector3()), len = b.max.x - b.min.x;
  return {c, long: len > LONG, lo: b.min.x, hi: b.max.x};
}
function points(v, ids) {
  const st = ids.map(id => station(v, id)).filter(Boolean);
  st.forEach((s, i) => {
    if (!s.long) return;
    const n = st.slice(i + 1).find(q => !q.long) || st.slice(0, i).reverse().find(q => !q.long);
    if (n) s.c.x = Math.min(s.hi, Math.max(s.lo, n.c.x));
  });
  const out = [];
  for (const s of st) if (!out.length || out[out.length - 1].distanceTo(s.c) > .05) out.push(s.c);
  return out;
}

export function makeFlowArrow(v) {
  const g = new THREE.Group(); v.root.add(g);
  const red = new THREE.MeshBasicMaterial({color: 0xff2a1a, depthTest: false, transparent: true});
  const tube = new THREE.MeshBasicMaterial({map: chevrons(), depthTest: false, transparent: true});
  const a = {sig: null, ex: -1, g};
  const clear = () => g.children.splice(0).forEach(o => o.geometry.dispose());
  a.update = (dt) => {
    const on = $('tAR').checked && !!v.flowSig;
    g.visible = on; if (!on) return;
    if (a.sig !== v.flowSig + $('tPF').checked || Math.abs(a.ex - v.expl) > 1e-3) {
      a.sig = v.flowSig + $('tPF').checked; a.ex = v.expl; clear();
      for (const ids of v.model.flowPaths(v.st) || []) {
        const pts = points(v, ids); if (pts.length < 2) continue;
        const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = curve.getLength();
        const geo = new THREE.TubeGeometry(curve, Math.max(8, Math.round(L * 14)), .26, 10, false);
        const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / .9);
        const m = new THREE.Mesh(geo, tube); m.renderOrder = 998; g.add(m);
        const tip = curve.getPoint(1), dir = curve.getTangent(1).normalize();
        const cone = new THREE.Mesh(new THREE.ConeGeometry(.6, 1.2, 24), red);
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); cone.position.copy(tip).addScaledVector(dir, .45); cone.renderOrder = 999; g.add(cone);
      }
    }
    if (!S.paused) tube.map.offset.x -= dt * 1.1;
  };
  return a;
}
