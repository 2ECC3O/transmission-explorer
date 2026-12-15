# Plan: engine, differential, transaxle and AWD

Status: hybrid mode (motor, battery, state of charge, 3D view beside the 2D view) is on the car page too. All five stages are built (diff, transaxle tags and layouts, engine, AWD page, Build a car page). Not done: a shared transaxle drawing in the 3D models, a heat model, and the low-range gearset drawing in the AWD page (low range is in the car sim only).

Goal: the page already shows the gearbox. Add the parts around it, so a car can be followed from the crankshaft to the tyres.

## What exists now

- `engines.js` has torque curves only. No cylinders, no crank, no firing.
- `shared.js` has `finalDrive` (one gear pair and a drawn diff, no differential action) and `axles()`-style drawing in a few models.
- `pdk7` and `etech` are transaxles, but the page does not call them that or explain the layout.
- The Aisin PHEV draws a rear e-axle behind the box. It is the only hint of AWD.

## Order of work

Each stage ships on its own, with tests and an honest `note:`.

### 1. Differential (smallest, most reused)

New model `diff`, family `cont` with no gears (like the THS), so it needs no new simulation core.

- Open diff: carrier, two side gears, pinions. Torque split is always 50/50, so speed difference is free.
- Controls: left and right wheel grip sliders (0 to 100%) and a corner slider (turn radius).
- Variants as modes: Open, Limited slip (clutch pack, preload Nm), Torsen (bias ratio 3:1), Locked.
- Readouts: left and right wheel rpm and torque, carrier rpm, and "torque lost to the slipping wheel".
- The key demo: one wheel on ice. Open diff sends almost nothing to the grip wheel. Torsen and LSD send more, up to the bias ratio.
- Flow arrow: `flowPaths` with lanes `ring`, `carrier`, `sideL`, `sideR`.
- Source for the numbers: published bias ratios and clutch preloads are typical, not one car. Say so in the note.

### 2. Transaxle view

No new simulation. Add a "Transaxle" tag and an explainer step to `honda5`, `pdk7` and `etech`, and put the output in a shared `transaxle()` helper in `shared.js`:

- Gearbox and diff in one case, with a shared sump.
- Front-wheel-drive layout: engine across the car, output goes straight to the diff.
- Rear transaxle (Porsche 911, Corvette C8, Alfa 4C style) as a second drawing, with the shaft going back.
- Replace the duplicated final-drive drawing in those models with the shared helper. This is the part that pays back the work.

### 3. Engine

New model `engine`, family `cont`. Drawn: crank, rods, pistons, cams, valves, flywheel.

- Presets: inline-4, V6, V8 (cross-plane), flat-6, single (for the basics). The 3-cylinder from the Renault E-Tech is a good first one, because that car is already in the project.
- Four-stroke cycle with a stroke label and a slow-motion slider (reuse `slow()`).
- Readouts: crank angle, piston speed, torque pulses per revolution, firing order.
- Torque ripple graph: why a flywheel and a dual-mass flywheel exist, and why the PHEV P1 starter-generator smooths the pulses. This ties the engine to the existing models.
- Link back: the `ENG` torque curves stay as they are. The engine page gets its own idea of "pulsing torque" and the other models keep the mean.
- Do not model combustion or fuel. Torque ripple is geometry plus a cylinder pressure curve shape, and the note says it is illustrative.

### 4. AWD systems

New models, each its own file, all family `cont` (no gearset) using the diff from stage 1:

| key | system | what it teaches |
|---|---|---|
| `awd_center` | Centre diff (open, Torsen, viscous) with 3 axle outputs | Front, centre and rear split. Audi quattro (Torsen) is the classic. |
| `awd_haldex` | Clutch-coupled on-demand (Haldex style) | Front-drive until slip, then a multi-plate clutch sends torque rear. Slip needed before it acts. |
| `awd_tv` | Torque vectoring rear diff (clutch or planetary) | Overspeed unit that adds torque to the outer wheel in a corner. |
| `awd_evrear` | Electric rear axle (reuse the Aisin PHEV e-axle) | No shaft at all, torque split is a software number. |

Shared controls: front grip, rear grip, corner slider. Readouts: torque to each wheel, which wheel is slipping, and the total traction available.

This stage needs the biggest drawing work. A top-down "car" view with four wheels may be better than another 3D exploded view: build one `car-plan.js` renderer that places the driveline parts in a top-down layout and reuse it for stage 4 and for linking everything together.

### 5. Join them up

- A "Whole car" model: engine, a chosen gearbox, a chosen diff or AWD system. Reuses the existing builders. Needs a descriptor that holds children, so `models/index.js` gains a `compose()`.
- Defer this until stages 1 to 4 exist. It is the only stage that changes the shared descriptor shape.

## Risks and decisions

- Descriptor shape: `compose()` in stage 5 is the only structural change. Stages 1 to 4 use the current `cont` descriptor.
- Facts: published numbers go in the note as published. Anything chosen to look right is labelled illustrative. Mixed sources get listed in `CLAUDE.md`, as for the other models.
- Tests: each new model gets `npm test` coverage (load, flow paths, and one physics check). Diff: open diff gives equal torque with one wheel on ice. Engine: torque pulses per revolution equals cylinders / 2.
- Scope: stages 1 and 2 are about the size of the last two additions. Stage 3 is bigger. Stage 4 is the biggest.

## Suggested start

Stage 1 (differential), then stage 2. They give the most per line and need nothing new from the core.
