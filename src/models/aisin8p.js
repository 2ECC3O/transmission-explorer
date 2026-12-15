// Aisin 8-speed plug-in hybrid in the Volvo T8 layout: the gearbox is the TG-81SC unchanged. A starter-generator sits on the engine
// and an electric motor drives the rear axle, so electric power never passes through the gearbox.
import * as THREE from 'three';
import {isDrive} from '../util.js';
import {Mt, MAT} from '../render/materials.js';
import {at, cyl, meshPhase} from '../render/geometry.js';
import {part, spin, gear} from '../render/parts.js';
import {label} from '../render/view.js';
import {motorUnit, motorNm} from './shared.js';
import {buildAisin} from './aisin8.js';

const YR = -10.5, ZR = .2, RED = 9.5; // rear axle line, and the rear reduction (estimated)
const exR = x => [(x - 3) * .3, -2.5, 0];

function rearAxle(v) {
  const M = [YR + 2.31, ZR], D = [YR, ZR];
  motorUnit(v, 'rmotor', 'Rear electric motor', 'Drives the rear axle on its own. It moves the car in EV mode, adds all-wheel drive in hybrid mode and recovers energy when braking. About 65 kW here (estimated).',
    {c: M, x: 2.4, len: 1.6, R: 1.0, key: 'RM', ex: exR(2.4), lab: 'Rear electric motor', labY: 1.1});
  const pin = gear(v, 'rred', 'Rear reduction gears', 'A single fixed reduction between the rear motor and the rear differential, about 9.5:1 here (estimated).', {N: 15, r: .45, c: M, x: .75, w: .5, key: 'RM', hand: 1, ex: exR(.75)});
  gear(v, 'rred', 'Rear reduction gears', '', {N: 62, r: .45 * 62 / 15, c: D, x: .75, w: .5, key: 'RD', hand: -1, phase: meshPhase(pin, {c: D, N: 62}), ex: exR(.75)});
  label(v, 'rred', 'Rear reduction', at(D, .75).add(new THREE.Vector3(0, -2.3, 0)), exR(.75));
  for (const [id, x0, x1] of [['raL', -3.4, .35], ['raR', 1.35, 9.6]]) {
    const g = new THREE.Group(); g.add(cyl(.24, x1 - x0, MAT.shaft(), 20));
    const s = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .05, .16), Mt(0xff3b30, {metalness: .2, roughness: .5})); s.position.y = .24; g.add(s);
    g.position.copy(at(D, (x0 + x1) / 2)); spin(v, g, 'RD');
    part(v, id, 'Rear driveshaft', 'Carries the rear motor\'s drive out to a rear wheel.', g, {ex: exR((x0 + x1) / 2)});
  }
  const dc = new THREE.Group(), b = new THREE.Mesh(new THREE.SphereGeometry(.95, 28, 18), MAT.gear()); b.scale.set(1.25, 1, 1); dc.add(b);
  dc.position.copy(at(D, 1.65)); spin(v, dc, 'RD');
  part(v, 'rdiff', 'Rear differential', 'Splits the rear motor\'s torque between the two rear wheels.', dc, {ex: exR(1.65)});
  label(v, 'raL', 'Rear driveshaft', at(D, -2.8).add(new THREE.Vector3(0, .5, 0)), exR(-2.8));
}

export function buildAisinPHEV(v) {
  const m = buildAisin(v);
  motorUnit(v, 'isg', 'Starter-generator', 'A crankshaft-mounted starter-generator (C-ISG), a P1 motor between the engine and the gearbox. It starts the engine, charges the battery and adds torque: 34 kW and an extra 150 Nm when needed.',
    {c: [0, 0], x: -3.1, len: 1.1, R: 1.2, key: 'ISG', ex: [-2.4, 0, 0], lab: 'Starter-generator (P1)'});
  rearAxle(v);
  const rear = ['rmotor', 'rred', 'rdiff', 'raL', 'raR'];
  return {
    ...m, key: 'aisin8p', short: 'Aisin 8AT PHEV', name: 'Aisin 8-speed plug-in hybrid (Volvo T8 layout)',
    cam: [-9, 5, 30], target: [3.4, -5, 0], hybrid: true, modes: ['Auto', 'EV', 'Engine'],
    lede: 'The Aisin 8-speed with a starter-generator on the engine and an electric motor on the rear axle. The engine drives the front wheels through the gearbox, the motor drives the rear wheels, and in Auto mode the arrow splits to show both.',
    engName: st => st.force === 'EV' ? 'Gearbox input (engine off)' : 'Engine',
    engineOn: st => st.force !== 'EV',
    motorTq: st => st.force === 'Engine' || !isDrive(st.pos) ? 0 : motorNm(st.eng.mKW, st.eng.mNm, Math.abs(st.w.D || 0) * RED) * RED,
    adjust(st, w) { if (st.force === 'EV') w.E = 0; w.RM = w.D * RED; w.RD = w.D; w.ISG = w.E; },
    flowParts: (p, st) => !isDrive(p) ? m.flowParts(p, st) : [...(st.force === 'EV' ? [] : m.flowParts(p, st)), ...(st.force === 'Engine' ? [] : rear)],
    flowPaths: st => !isDrive(st.pos) ? [] : [...(st.force === 'EV' ? [] : m.flowPaths(st)), ...(st.force === 'Engine' ? [] : [rear.slice(0, 4), ['rdiff', 'raR']])],
    flowText(st) {
      const f = m.flow[st.pos], ev = st.force === 'EV', eo = st.force === 'Engine';
      if (!isDrive(st.pos)) return f;
      const tail = ['Rear motor', 'Rear reduction', 'Rear differential', 'Rear wheels'];
      if (ev) return {steps: ['Battery', ...tail], key: ['Rear motor'], note: 'EV: the engine is stopped and the rear motor drives the rear wheels alone. This path does not go through the gearbox.'};
      return {steps: eo ? f.steps : [...f.steps, '+ rear motor', 'Rear wheels'], key: f.key,
        note: (eo ? 'Engine only: the rear motor is not driving. ' : 'Hybrid: the engine drives the front wheels through the gearbox and the rear motor drives the rear wheels. ') + f.note};
    },
    steps: [
      ['Gearbox unchanged', 'The front half is the same TG-81SC as the Aisin 8-speed: the converter, three gearsets, four clutches and two brakes.'],
      ['Electric power goes to the rear', 'A motor on the rear axle drives the rear wheels through a fixed reduction. That is why the arrow splits in Auto mode.'],
      ['Engine and motor drive different axles', 'Together they work as an all-wheel-drive system. Nothing electric has to fit inside the gearbox.'],
      ['Starter-generator', 'A small motor on the engine starts it, charges the battery and fills in torque.'],
    ],
    note: 'The gearbox is the Aisin TG-81SC as in the Aisin 8-speed model. Volvo\'s T8 plug-in hybrids do pair that gearbox with a crankshaft-mounted starter-generator (34 kW, about 150 Nm extra; a P1 motor) and an electric motor on the rear axle (87 hp, 240 Nm at launch). Estimated: the 9.5:1 rear reduction, the drawing of the rear axle and the starter-generator\'s size. There is no P2 motor in this layout. The engine in the list is illustrative.',
  };
}
