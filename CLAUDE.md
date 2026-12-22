# Transmission explorer

An interactive 3D page of how real transmissions work: exploded views, live shaft speeds, slow-motion shifts, and a side-by-side comparison. It is a Vite project in plain ES modules (`src/`), with three.js 0.160.0 from npm. `npm i` once, then `npm run dev`.

Dhipok built this in a claude.ai chat (Dec 2026). That chat's published copy is at https://claude.ai/artifact/TQmqtvnyhsYkLvzZ2ar6TW. It is a snapshot: the copy here is the one to work on now.

## Run and check

- `npm run dev` (alias `npm run serve`), then open http://localhost:8765/. `npm run build` writes `dist/`. A hash picks the model: `#f10`, `#etech` or `#compare`.
- `npm run ratios` checks the ZF 8HP, ZF 9HP and Ford 10R80 layouts against published ratios with `planetarySolver` from `src/solver.js`. It reads the same spec files the page uses (`src/models/specs/`), so tooth counts live in one place. Run it after you touch a gearset, a tooth count or a clutch table.
- `npm test` runs `tests/smoke.mjs` once you have run `npm i` and `npx playwright install chromium`. It loads every model headless and checks ratios, the S+ Shift / 7-step paddle logic and the Renault gear picks, and it fails on any page error. Set `CHROME_PATH` to use an installed Chrome instead.
- Headless WebGL runs at a few frames per second, so time inside the page crawls. Tests start Vite themselves and drive the models' `update()` in a loop rather than waiting. `window.__tx` exposes `{VL, VR, MODELS, loadModel, setMode, requestShift}` for this.

## Models (`MODELS` in src/models/index.js)

| key | model | family | notes |
|---|---|---|---|
| honda5 | Honda 5-speed (parallel shaft) | step | 2.652 / 1.517 / 1.037 / 0.738 / 0.566, R 2.000 |
| aisin8 | Aisin TG-81SC (Volvo) 8-speed | step | double-pinion front set plus Ravigneaux; ratios within 0.4% |
| zf8p | ZF 8P plug-in hybrid | step | 8HP gear train, P2 motor and K0 clutch instead of the converter; modes Auto, EV, Engine; motor and engine are illustrative |
| aisin8p | Aisin 8-speed PHEV (Volvo T8 layout) | step | TG-81SC unchanged, crankshaft-mounted P1 starter-generator (34 kW, published) on the engine, motor on a rear e-axle drawn behind; modes Auto, EV, Engine |
| zf8 | ZF 8HP | step | `buildPlanetary`; matches published ratios exactly |
| zf9 | ZF 9HP | step | `buildPlanetary`; dog clutches A and F; final drive 65/15 |
| f10 | Ford 10R80 | step | `buildPlanetary`, with an `X` intermediate drum shaft (see below) |
| pdk7 | Porsche 7-speed PDK | step | twin clutch, no converter; transaxle, so the output turns 90° to the axle (correct, not a bug) |
| ths | Toyota e-CVT (Prius P410) | cont | power-split planetary; no gears to shift |
| ehev | Honda e:HEV | cont | modes Auto, EV, Hybrid, Engine and S+ Shift (8 virtual gears with paddles) |
| ehev2 | Honda e:HEV, two engine gears | cont | `buildEHEV` with a second, lower lock-up clutch (CR-V 2023 on); low ratio estimated |
| cvt | Belt CVT (Honda-style) | cont | modes Auto and 7-step (virtual gears with paddles) |
| etech | Renault E-Tech dog box (Symbioz) | cont | gear picks Auto, EV1, EV2, E1+M1, E2, E3+M2, E4; dog plus HSG sync sequence |

Each model's car list is `ENG` in `src/engines.js` (add a `LAY` entry for each new id). A car changes engine, motor, tyre and, on rear-drive planetary boxes and the PDK, final drive. Gear ratios stay the model's. The figures for the added cars are approximate, from memory of published specs except the e:HEV ones, which were spot-checked.

## Drivetrain pages

- `src/drivetrain.js` is pure physics (no three.js, no DOM). Engine layouts, firing and torque ripple; `splitDiff` (open, limited slip, Torsen, locked from one bias rule); `centreSplit` (centre diffs, couplings, e-axle); `SYSTEMS` (named AWD and 4x4 systems); `BODY`, `TYRES`, rolling radius from a tyre size, air density; `solveDrive` gives each wheel its torque, `stepCar` is the quasi-static car (gears, traction limit per tyre, weight transfer, drag, rolling resistance, slope, driveline efficiency, binding in corners). `tests/drivetrain.mjs` checks it in Node.
- Hybrids on the car page: `HYB`, `newHy` and `hybStep` in `drivetrain.js` (types `hyb` and `ev` in `gearboxes.js`). Three systems: e:HEV style (series plus engine lock-up), Toyota e-CVT style (planetary split, 30/78), E-Tech style (4 engine gears plus motor, torque fill while shifting). The battery has a size in kWh, a discharge and a charge C rate, a state of charge that derates at both ends, and regen. `stepCar` also counts fuel for every petrol car. Only Toyota's planetary and two reductions are published; every motor, battery and ratio default is an estimate.
- `src/render/car3d.js` is the 3D view beside the 2D top view on the car page (wheels spin per tyre, shafts glow with torque, the battery fills with its charge).
- `src/gearboxes.js` is the gearbox table for the car page. `tests/smoke.mjs` checks it against the live models, so do not edit one without the other.
- `src/carui.js` is the Build a car page: a 2D canvas top view plus its controls. `src/models/engine.js`, `diff.js` and `awd.js` are three explorer pages (family `cont`). A model can give `sliders` and `toggles`; `ui.js` draws them and keeps the values in `st.x`.
- Honest limits: grip, torque splits, coupling response and body figures are typical or estimated, not one maker's. Heat is not modelled (oil, tyre and brake temperature). Engine pressure curves are illustrative.

## Code map

`index.html` is markup only. `src/styles.css` holds the CSS. `src/main.js` is the frame loop and boot. Shared mutable state (mode, throttle, road speed, case view, paused) is the `S` object in `state.js`. `bus.js` is a tiny pub/sub: the sim emits `ui` and `rpm` and `ui.js` listens, so the sim never imports the UI.

- `styles.css`: follows the Folio design system (system fonts, square 3px corners, rules instead of shadows, mono uppercase eyebrows, mono counters on sections, 5px accent top rule on panels). The colours are the page's own (dark ground, red `--atf`, orange `--atf2`, blue), not Folio's.
- `util.js`: `$`, math helpers, `LS` (localStorage), gear-position text, `slow()`.
- `render/`: `materials.js`, `geometry.js` (helical `gearGeo`, `meshPhase`/`ringPhase`), `parts.js` (`part`, `gear`, `pack`, `shaft`, `converter`, `caseShell`), `view.js` (`makeView`, labels with leader lines and drag, `applyExplode`, `applyCase`).
- `models/`: one file per model (`honda5`, `aisin8`, `pdk7`, `ths`, `ehev`, `cvt`, `etech`). `planetary.js` is the spec-driven `buildPlanetary`; `specs/zf8.js`, `zf9.js` and `f10.js` are pure data with no three.js. `shared.js` has common sub-assemblies, `continuous.js` the helpers for cont models and `vGear` (S+ Shift virtual gears), `index.js` the `MODELS` and `NAMES` tables.
- `render/flowArrow.js`: the power-flow overlay. A 2D canvas over each 3D view draws small chevrons along the torque path. A model gives `flowPaths(st)`, a list of ordered part-id lists. An id can end in `:role:key` (`gs2:r:R2`) so a planetary set shows separate sun, carrier and ring lanes. Each stretch moves at a speed set by the rpm of its part (`st.w[key]`). Every model has one, and `tests/smoke.mjs` checks that each path has real part ids in every state. Add `flowPaths` to any new model. `planetary.js` finds its path by shortest route from input to output through applied clutches and working gearsets (not a torque solve); the Aisin paths are written by hand.
- `solver.js`: least-squares Willis solver (`planetarySolver`), shared by the page and `tools/ratios.mjs`.
- `engines.js`: `engine()` and `ENG`.
- `sim.js` (shifts, `sim`, `autoGear`, wheel torque), `visuals.js` (per-frame flow and HUD), `views.js` (`VL`, `VR`, `loadModel`), `ui.js` (controls and panel), `compare.js` (rpm chart, ratio bars, table).

Each model builder returns a descriptor with `key, fam ('step'|'cont'), positions, elements, apply, ratio/ratioAbs, solve, flow/flowText, flowParts, chart, steps, note, lede, cam, target` and, for `cont`, `update(v,st,dt,c,shDur), steadyRpm, wheelTq, readouts, bars, cmpNote, modes, paddleMode, paddle(st,d)`. Step models do clutch-to-clutch overlapped shifts by blending member speeds linearly (valid because the Willis equations are linear). `vGear()` shifts automatically until a paddle is used (`st.vgMan`), has a rev limiter, and waits `shDur*.6` between shifts. Compare mode has two views, a shared road speed, full or light throttle, an `autoGear` schedule, an rpm chart, ratio bars and a head-to-head table.

Models still read some controls straight from the DOM (`$('sT')`, `$('tLU')`). That is a known coupling left from the single-file version.

## Scenario controls (e:HEV and E-Tech)

The side panel has an engine rpm target slider (0 is Auto; used only when the engine is not tied to the wheels: e:HEV Hybrid, E-Tech Series), a Lock current action button (copies what the car is doing into the forced mode) and, on the E-Tech, a Series mode (engine to HSG to battery, e-motor drives) and a Hold shift toggle (stops the next shift before the dog engages, so only the e-motor fills torque). A model opts in with 
pmTarget, lockKey(st) and holdShift on its descriptor.

## What is sourced and what is estimated

- **Cases.** `caseShell` in `parts.js` lofts a housing through cross-sections; `rwdCase` and `fwdCase` are the two layouts. Only the 10R80 has a listed full size (707 x 449 x 445 mm, a parts seller). The 8HP case length (about 600 mm, owners) and 9HP length (367 mm, one site) are loose. All other sizes are estimates. Each case takes a target length in mm (`caseLen` in specs, the last argument of `fwdCase`): assembled, `applyExplode` scales the model along x to that length (`v.fit`) and relaxes to 1 as it explodes. 8HP length 668-684 mm is from community references.
- **ZF 8P.** Published: ZF's hybrid 8-speed puts a motor and a disconnect clutch in the housing where the converter was, on the 8HP gear train. Estimated: motor size (83 kW, 265 Nm), the drawn stack of flywheel, K0 and motor, and the mode strategy. The engine is not a specific car.
- **Aisin PHEV.** The gearbox is the TG-81SC as in aisin8. The Volvo T8 layout (starter-generator on the engine, motor on the rear axle) is the published idea. Estimated: motor sizes, the 9.5:1 rear reduction, the starter-generator ratio and the rear axle drawing.

Keep the in-page `note:` text honest when you change things. Each model's note says what is published and what is estimated.

- **Ford 10R80.** Published facts: suns 1 and 2 joined, carrier 1 = ring 4, input on carrier 2, ring 2 = sun 3, ring 3 = sun 4, output on carrier 4; brakes A (ring 1) and B (suns 1/2); clutch E from input to ring 3/sun 4. C, D and F around the `X` shaft were *inferred*: it is the only arrangement that reproduces Ford's ratios. Tooth counts 27/57, 48/84, 32/52 and 29/107 give every gear within 0.3%. The 3.55 axle ratio is assumed.
- **e:HEV.** The kM and kE reductions are estimates. The S+ Shift virtual ratios (15:1 down to 2.88:1, the real engine-drive gear) are illustrative; Honda doesn't publish the Prelude's. The motor torque dip that makes real S+ shifts felt is not modelled.
- **Belt CVT.** The 2.53–0.41 range, the 5.0 final drive and the 7-step ratios are estimates.
- **Renault E-Tech.** The pair ratios are approximate, and the control strategy is illustrative.

## Conventions

- Plain ES modules under `src/`, no framework. Keep three.js pinned at 0.160.0. Pure data and solver code must not import three.js, so `tools/` can load it in Node. Avoid import cycles: the sim talks to the UI through `bus.js`.
- Single quotes delimit the in-page text strings, so an apostrophe in a `note`, `lede` or `steps` entry must be escaped (`\'`), or the whole page breaks.
- Write UI text in plain, short sentences: no em dashes, no marketing tone. Dhipok likes `/humanizer` and `/stop-slop` style, and short directive instructions he expects to be acted on without long explanation.
- After any change, run `npm run ratios` (for gearbox changes) and `npm test`.

## Ideas mentioned but not built

- A road-load model, so top speed is limited by drag rather than redline × gearing. The current top-speed figures are pure gear math.
