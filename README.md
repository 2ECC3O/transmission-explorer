# Transmission explorer

An interactive 3D page that shows how real transmissions work: exploded views, live shaft speeds, slow-motion shifts, a moving power-flow overlay and a side-by-side comparison.

Live: https://2ecc3o.github.io/transmission-explorer/
Repo: https://github.com/2ECC3O/transmission-explorer

## Run it

```
npm i
npm run dev
```

Open http://localhost:8765/. On Windows, double-click `Launch Transmission Explorer.bat`.
`npm run build` writes `dist/`. A hash picks the model: `#f10`, `#etech`, `#compare`.

## Models

| key | model | type |
|---|---|---|
| honda5 | Honda 5-speed (parallel shaft) | step |
| aisin8 | Aisin TG-81SC 8-speed (Volvo) | step |
| zf8p | ZF 8P plug-in hybrid | step, hybrid |
| aisin8p | Aisin 8-speed PHEV (Volvo T8 layout) | step, hybrid |
| zf8 | ZF 8HP | step |
| zf9 | ZF 9HP | step |
| f10 | Ford 10R80 | step |
| pdk7 | Porsche 7-speed PDK | step |
| ths | Toyota e-CVT (Prius) | continuous |
| ehev | Honda e:HEV (S+ Shift) | continuous |
| cvt | Belt CVT (7-step mode) | continuous |
| etech | Renault E-Tech dog box (Symbioz) | continuous |
| engine | Piston engine: nine layouts, four strokes, firing order, torque ripple | part |
| diff | Differential: open, limited slip, Torsen, locked | part |
| awd | AWD centre diff and coupling with a centre locker | part |

**Build a car** (`#car`) is a top view of a whole car. Pick the layout, body style, engine or motor, gearbox, tyres and tyre sizes per axle (stagger), front, centre and rear differentials, lockers and low range, or choose a named system (G-Class, GR-Four, quattro, Subaru, xDrive, 4MATIC, Porsche, 4Motion, e-Four, Honda). Then set the surface, grip at each wheel, corner, slope, altitude and temperature, and watch the torque go to each tyre. Hybrid gearboxes (e:HEV, Toyota e-CVT and E-Tech style) and the EV box add a motor, a battery with size, discharge and charge C rates, state of charge, regen and fuel use. A 3D view sits beside the top view. It reports acceleration, 0 to 100 km/h, top speed and where the power goes (driveline, air, rolling, slope).

Each model's in-page note says what is published and what is estimated.

## Controls

Hold shift (step models) freezes a shift halfway, with both clutches part applied.


- Drag to orbit, click a part for its description, drag labels to move them.
- Shift lever, hybrid modes, throttle and road speed sliders, slow motion, shift duration, exploded view, case view.
- The flow overlay draws small chevrons along the torque path. Speed follows the rpm of each part. Planetary sets show sun, carrier and ring lanes.

## Tests

```
npm i
npx playwright install chromium
npm test
npm run ratios
```

`npm test` starts Vite, loads every model headless and checks ratios, S+ Shift and 7-step paddle logic, the Renault gear picks, the flow paths for all 12 models, and that no page error occurs. Set `CHROME_PATH` to use an installed Chrome.
`npm run ratios` checks ZF 8HP, ZF 9HP and Ford 10R80 against published ratios.

### Last full run

```
ok   honda5 1: 2.652 (want 2.652)
ok   honda5 5: 0.566 (want 0.566)
ok   honda5 R: 2.000 (want 2)
ok   aisin8 1: 5.241 (want 5.241)
ok   aisin8 8: 0.672 (want 0.672)
ok   aisin8 R: 4.000 (want 4)
ok   zf8 1: 4.714 (want 4.714)
ok   zf8 8: 0.667 (want 0.667)
ok   zf8 R: 3.317 (want 3.317)
ok   zf9 1: 4.700 (want 4.7)
ok   zf9 9: 0.479 (want 0.479)
ok   zf9 R: 3.805 (want 3.805)
ok   pdk7 1: 3.913 (want 3.913)
ok   pdk7 7: 0.621 (want 0.621)
ok   pdk7 R: 3.550 (want 3.55)
ok   f10 1: 4.690 (want 4.696)
ok   f10 7: 1.000 (want 1)
ok   f10 10: 0.636 (want 0.636)
ok   f10 R: 4.850 (want 4.866)
ok   zf8p 1: 4.714 (want 4.714)
ok   zf8p 8: 0.667 (want 0.667)
ok   zf8p R: 3.317 (want 3.317)
ok   aisin8p 1: 5.241 (want 5.241)
ok   aisin8p 8: 0.672 (want 0.672)
ok   aisin8p R: 4.000 (want 4)
ok   ehev S+ Shift: engine stays under redline (1305, 6183, 6094, 2510, 1901, 2407)
ok   ehev S+ Shift: 1st at 10 km/h, top gear (8) cruising (1, 2, 5, 8, 7, 6)
ok   ehev S+ Shift: two paddle downshifts hold
ok   cvt 7-step: engine stays under redline (1159, 4826, 5716, 2203, 1694, 2201)
ok   cvt 7-step: 1st at 10 km/h, top gear (7) cruising (1, 2, 4, 7, 6, 5)
ok   cvt 7-step: two paddle downshifts hold
ok   etech E2 at 60 km/h → engine gear 2
ok   etech E1+M1 at 40 km/h → engine gear 1
ok   etech E4 at 100 km/h → engine gear 4
ok   etech EV2 at 90 km/h → engine gear 0
ok   honda5 flow arrow paths
ok   aisin8 flow arrow paths
ok   zf8 flow arrow paths
ok   zf9 flow arrow paths
ok   f10 flow arrow paths
ok   pdk7 flow arrow paths
ok   zf8p flow arrow paths
ok   aisin8p flow arrow paths
ok   ths flow arrow paths
ok   ehev flow arrow paths
ok   cvt flow arrow paths
ok   etech flow arrow paths
ok   no page errors 

$ npm run ratios
> node tools/ratios.mjs

ZF 8HP      1:4.714 2:3.143 3:2.106 4:1.667 5:1.285 6:1.000 7:0.839 8:0.667 R:-3.317
ZF 9HP      1:4.700 2:2.842 3:1.909 4:1.382 5:1.000 6:0.808 7:0.699 8:0.580 9:0.479 R:-3.805
Ford 10R80  1:4.690 2:2.984 3:2.145 4:1.768 5:1.519 6:1.275 7:1.000 8:0.854 9:0.690 10:0.636 R:-4.850
```

48 checks passed, 0 failed.

## Code layout

Plain ES modules in `src/`, three.js 0.160.0 pinned, no framework. See `CLAUDE.md` for the code map and conventions.
