// Checks the planetary layouts used by the page against published ratios.
// Run: node tools/ratios.mjs   (any gear more than 0.5% off fails)
import {planetarySolver} from '../src/solver.js';
import {spec as zf8} from '../src/models/specs/zf8.js';
import {spec as zf9} from '../src/models/specs/zf9.js';
import {spec as f10} from '../src/models/specs/f10.js';
const T = [
  [zf8, 'ZF 8HP', {R:-3.317,1:4.714,2:3.143,3:2.106,4:1.667,5:1.285,6:1.000,7:0.839,8:0.667}],
  [zf9, 'ZF 9HP', {R:-3.805,1:4.700,9:0.479}],
  [f10, 'Ford 10R80', {R:-4.866,1:4.696,2:2.985,3:2.146,4:1.769,5:1.520,6:1.275,7:1.000,8:0.854,9:0.689,10:0.636}],
];
let bad = 0;
for (const [P, name, pub] of T) {
  const solve = planetarySolver(P), row = [];
  for (const [g, e] of Object.entries(P.ap)) {
    const r = solve([...e], [['OUT', 1]]).IN, p = pub[g];
    const off = p ? Math.abs(r - p) / Math.abs(p) : 0;
    if (off > .005) bad++;
    row.push(`${g}:${r.toFixed(3)}${p ? (off > .005 ? ' ✗' : '') : ''}`);
  }
  console.log(name.padEnd(11), row.join(' '));
}
if (bad) { console.error(bad + ' gear(s) more than 0.5% off'); process.exit(1); }
