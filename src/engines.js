import {clamp, lerp} from './util.js';

function engine(o){const kw=o.hp*.7457,Tp=kw*9549/o.pRpm;
  o.tq=E=>E<o.t0?o.nm*lerp(.55,1,clamp((E-o.idle)/(o.t0-o.idle),0,1)):E<=o.t1?o.nm:E<=o.pRpm?lerp(o.nm,Tp,(E-o.t1)/Math.max(1,o.pRpm-o.t1)):lerp(Tp,Tp*.85,clamp((E-o.pRpm)/Math.max(1,o.red-o.pRpm),0,1));
  o.up=Math.round(Math.min(o.red-150,o.pRpm+.5*(o.red-o.pRpm)));o.light=o.diesel?1700:2100;return o}
export const ENG={
  honda5:[engine({id:'k24a1',name:'2.4 K24A1 (2005–06 CR-V) · 156 hp',hp:156,pRpm:5900,nm:217,t0:3600,t1:3600,idle:750,red:6500,tyre:.334}),
          engine({id:'k24z',name:'2.4 K24Z (2010 CR-V) · 180 hp',hp:180,pRpm:6800,nm:218,t0:4400,t1:4400,idle:750,red:7000,tyre:.362})],
  aisin8:[engine({id:'t5',name:'Volvo T5 2.0 turbo (B4204T23) · 254 hp',hp:254,pRpm:5500,nm:350,t0:1500,t1:4800,idle:875,red:6000,tyre:.37}),
          engine({id:'t6',name:'Volvo T6 2.0 turbo + supercharger (B4204T27) · 316 hp',hp:316,pRpm:5700,nm:400,t0:2200,t1:5400,idle:875,red:6000,tyre:.37}),
          engine({id:'d4',name:'Volvo D4 2.0 diesel (D4204T14) · 190 hp',hp:190,pRpm:4250,nm:400,t0:1750,t1:2500,idle:800,red:4800,tyre:.37,diesel:true})],
  aisin8p:[engine({id:'t8',name:'2.0 turbo + supercharger PHEV (illustrative) · 320 hp + 65 kW rear motor',hp:320,pRpm:5700,nm:400,t0:2200,t1:5400,idle:875,red:6000,tyre:.37,mKW:65,mNm:240})],
  zf8:[engine({id:'b48',name:'BMW 330i 2.0 turbo (B48) · 258 hp',hp:258,pRpm:5000,nm:400,t0:1550,t1:4400,idle:700,red:6800,tyre:.33,fd:2.81})],
  zf8p:[engine({id:'phev20',name:'2.0 turbo PHEV (illustrative) · 184 hp + 83 kW motor',hp:184,pRpm:5000,nm:300,t0:1500,t1:4200,idle:700,red:6500,tyre:.33,fd:2.81,mKW:83,mNm:265})],
  f10:[engine({id:'eb35',name:'F-150 3.5 EcoBoost V6 · 375 hp',hp:375,pRpm:5000,nm:637,t0:2500,t1:3500,idle:650,red:6000,tyre:.407,fd:3.55}),
       engine({id:'gt50',name:'Mustang GT 5.0 V8 (2018) · 460 hp',hp:460,pRpm:7000,nm:569,t0:4600,t1:4600,idle:700,red:7500,tyre:.343,fd:3.55})],
  zf9:[engine({id:'j35',name:'Honda Pilot 3.5 V6 (2019) · 280 hp',hp:280,pRpm:6000,nm:355,t0:4700,t1:4700,idle:700,red:6800,tyre:.3765})],
  pdk7:[engine({id:'c',name:'911 Carrera 3.0 twin-turbo (991.2) · 370 hp',hp:370,pRpm:6500,nm:450,t0:1700,t1:5000,idle:800,red:7500,tyre:.357,fd:3.44}),
        engine({id:'cs',name:'911 Carrera S 3.0 twin-turbo (991.2) · 420 hp',hp:420,pRpm:6500,nm:500,t0:1700,t1:5000,idle:800,red:7500,tyre:.357,fd:3.59})],
  ths:[engine({id:'2zr',name:'Prius 1.8 hybrid (2ZR-FXE) · 98 hp + 60 kW MG2',hp:98,pRpm:5200,nm:142,t0:4000,t1:4000,idle:1000,red:5200,tyre:.317,mKW:60,mNm:207})],
  ehev:[engine({id:'city',name:'City e:HEV 1.5 · 98 hp + 109 hp motor',hp:98,pRpm:6000,nm:127,t0:4500,t1:5000,idle:1200,red:6400,tyre:.305,mKW:80,mNm:253})],
  etech:[engine({id:'e160',name:'Symbioz E-Tech 160 · 1.8 109 hp + 36 kW e-motor',hp:109,pRpm:5600,nm:172,t0:2000,t1:3800,idle:1000,red:6000,tyre:.347,mKW:36,mNm:205})],
  cvt:[engine({id:'city10',name:'City 1.0 VTEC Turbo · 122 hp',hp:122,pRpm:5500,nm:173,t0:2000,t1:4500,idle:750,red:6200,tyre:.305})]
};

// Cylinder layout (see LAYOUTS in drivetrain.js) and stroke in mm for each engine. Strokes are approximate.
export const LAY={k24a1:['i4',99],k24z:['i4',99],t5:['i4',93],t6:['i4',93],d4:['i4',93],t8:['i4',93],b48:['i4',95],phev20:['i4',90],eb35:['v6',87],gt50:['v8',93],j35:['v6',93],c:['f6',76],cs:['f6',76],'2zr':['i4',88],city:['i4',89],e160:['i4',90],city10:['i3',80]};
const ev=(id,name,kW,nm,red)=>{const o={id,name,hp:kW/.7457,nm,idle:0,red,pRpm:red*.55,tyre:.34,ev:true},base=kW*9549/nm;o.tq=E=>E<=base?nm:E>red?0:kW*9549/E;o.up=red*.9;o.light=red*.7;return o};
ENG.ev=[ev('ev150','Electric motor · 150 kW, 310 Nm',150,310,14000),ev('ev300','Electric motor · 300 kW, 600 Nm',300,600,16000)];
LAY.ev150=LAY.ev300=['ev',0];
// every engine once, for the car page and the engine model
export const ALLENG=[...new Map(Object.values(ENG).flat().map(e=>[e.id,e])).values()];
export const layOf=e=>LAY[e.id]||['i4',90];
ENG.engine=ALLENG.filter(e=>!e.ev);ENG.diff=ENG.awd=[ENG.f10[0]];
