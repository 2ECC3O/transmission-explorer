// ZF 8P (plug-in hybrid 8HP): the 8HP gear train with a P2 motor and K0 clutch where the torque converter was. Pure data, no three.js.
import {spec as zf8} from './zf8.js';
export const spec = {
  ...zf8,
  key: 'zf8p', short: 'ZF 8P hybrid', name: 'ZF 8P plug-in hybrid 8-speed', hybrid: true,
  caseAbout:'Shape follows the hybrid 8HP, which keeps the 8HP housing layout.',caseLen:{mm:672,src:'assumed to match the 8HP'},
  lede: 'The 8HP gear train with an electric motor built into the housing in place of the torque converter. A K0 clutch connects or disconnects the engine, so the car can drive on electricity alone or on both power sources. Pick a mode to see the arrow change.',
  inDesc: 'The motor rotor is fixed to it. It drives carrier 2 directly, and gearset 3\'s ring and gearset 4\'s sun through clutch C.',
  steps: [
    ['No torque converter', 'A flywheel, the K0 clutch and the motor take the converter\'s place. The motor can launch the car, so no fluid coupling is needed.'],
    ['K0 separates the engine', 'With K0 open the engine is stopped and the car drives on the motor alone through the same eight gears. Closing K0 starts the engine and adds its torque.'],
    ['Same gearsets as the 8HP', 'Four planetary sets and five shift elements with the same tooth counts, so every ratio matches the 8HP.'],
    ['Motor torque is multiplied too', 'The motor sits on the input shaft, so the gearbox multiplies its torque by the same ratio as the engine\'s. A modest motor gives strong acceleration in low gears.'],
  ],
  note: 'Gear train, tooth counts and clutch table are the 8HP\'s. ZF\'s hybrid 8-speed does put a motor and a disconnect clutch in the housing instead of the converter. Estimated: the motor size (83 kW, 265 Nm here), how the motor, K0 and flywheel are stacked in the drawing, and the launch and mode strategy. The engine in the list is illustrative, not a specific car.',
};
