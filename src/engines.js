import {clamp, lerp} from './util.js';

function engine(o){const kw=o.hp*.7457,Tp=kw*9549/o.pRpm;
  o.tq=E=>E<o.t0?o.nm*lerp(.55,1,clamp((E-o.idle)/(o.t0-o.idle),0,1)):E<=o.t1?o.nm:E<=o.pRpm?lerp(o.nm,Tp,(E-o.t1)/Math.max(1,o.pRpm-o.t1)):lerp(Tp,Tp*.85,clamp((E-o.pRpm)/Math.max(1,o.red-o.pRpm),0,1));
  o.up=Math.round(Math.min(o.red-150,o.pRpm+.5*(o.red-o.pRpm)));o.light=o.diesel?1700:2100;return o}
export const ENG={
  honda5:[engine({id:'k24a1',name:'2.4 K24A1 (2005–06 CR-V) · 156 hp',hp:156,pRpm:5900,nm:217,t0:3600,t1:3600,idle:750,red:6500,tyre:.334}),
          engine({id:'k24z',name:'2.4 K24Z (2010 CR-V) · 180 hp',hp:180,pRpm:6800,nm:218,t0:4400,t1:4400,idle:750,red:7000,tyre:.362}),
    engine({id:'accord24',name:'2.4 K24A (2003–07 Accord) · 160 hp',hp:160,pRpm:5500,nm:218,t0:4500,t1:4500,idle:750,red:6800,tyre:0.317}),
    engine({id:'element',name:'2.4 K24 (2007 Element) · 166 hp',hp:166,pRpm:5800,nm:218,t0:4000,t1:4000,idle:750,red:6500,tyre:0.342})],
  aisin8:[engine({id:'t5',name:'Volvo T5 2.0 turbo (B4204T23) · 254 hp',hp:254,pRpm:5500,nm:350,t0:1500,t1:4800,idle:875,red:6000,tyre:.37}),
          engine({id:'t6',name:'Volvo T6 2.0 turbo + supercharger (B4204T27) · 316 hp',hp:316,pRpm:5700,nm:400,t0:2200,t1:5400,idle:875,red:6000,tyre:.37}),
          engine({id:'d4',name:'Volvo D4 2.0 diesel (D4204T14) · 190 hp',hp:190,pRpm:4250,nm:400,t0:1750,t1:2500,idle:800,red:4800,tyre:.37,diesel:true}),
    engine({id:'t4',name:'Volvo T4 2.0 turbo · 190 hp',hp:190,pRpm:5000,nm:300,t0:1400,t1:4000,idle:800,red:6000,tyre:0.33})],
  aisin8p:[engine({id:'t8',name:'2.0 turbo + supercharger PHEV (illustrative) · 320 hp + 65 kW rear motor',hp:320,pRpm:5700,nm:400,t0:2200,t1:5400,idle:875,red:6000,tyre:.37,mKW:65,mNm:240})],
  zf8:[engine({id:'b48',name:'BMW 330i 2.0 turbo (B48) · 258 hp',hp:258,pRpm:5000,nm:400,t0:1550,t1:4400,idle:700,red:6800,tyre:.33,fd:2.81}),
    engine({id:'b58',name:'BMW M340i 3.0 turbo (B58) · 382 hp',hp:382,pRpm:5800,nm:500,t0:1800,t1:5000,idle:700,red:7000,tyre:0.335,fd:2.81}),
    engine({id:'supra',name:'Toyota GR Supra 3.0 (B58) · 382 hp',hp:382,pRpm:5800,nm:500,t0:1800,t1:5000,idle:700,red:7000,tyre:0.335,fd:3.15}),
    engine({id:'hemi',name:'Ram 1500 5.7 Hemi V8 · 395 hp',hp:395,pRpm:5600,nm:556,t0:3950,t1:3950,idle:650,red:5800,tyre:0.406,fd:3.21})],
  zf8p:[engine({id:'phev20',name:'2.0 turbo PHEV (illustrative) · 184 hp + 83 kW motor',hp:184,pRpm:5000,nm:300,t0:1500,t1:4200,idle:700,red:6500,tyre:.33,fd:2.81,mKW:83,mNm:265})],
  f10:[engine({id:'eb35',name:'F-150 3.5 EcoBoost V6 · 375 hp',hp:375,pRpm:5000,nm:637,t0:2500,t1:3500,idle:650,red:6000,tyre:.407,fd:3.55}),
       engine({id:'gt50',name:'Mustang GT 5.0 V8 (2018) · 460 hp',hp:460,pRpm:7000,nm:569,t0:4600,t1:4600,idle:700,red:7500,tyre:.343,fd:3.55}),
    engine({id:'coy',name:'F-150 5.0 V8 (2018) · 395 hp',hp:395,pRpm:5750,nm:542,t0:4500,t1:4500,idle:650,red:6500,tyre:0.407,fd:3.31}),
    engine({id:'eb23',name:'Ranger 2.3 EcoBoost · 270 hp',hp:270,pRpm:5500,nm:420,t0:3000,t1:3000,idle:700,red:6300,tyre:0.394,fd:3.73})],
  zf9:[engine({id:'j35',name:'Honda Pilot 3.5 V6 (2019) · 280 hp',hp:280,pRpm:6000,nm:355,t0:4700,t1:4700,idle:700,red:6800,tyre:.3765}),
    engine({id:'ks',name:'Jeep Cherokee 3.2 V6 · 271 hp',hp:271,pRpm:6500,nm:324,t0:4400,t1:4400,idle:700,red:6600,tyre:0.357}),
    engine({id:'evq',name:'Range Rover Evoque 2.0 turbo · 240 hp',hp:240,pRpm:5500,nm:340,t0:1900,t1:3500,idle:750,red:6500,tyre:0.358}),
    engine({id:'tlx',name:'Acura TLX 3.5 V6 · 290 hp',hp:290,pRpm:6200,nm:355,t0:4500,t1:4500,idle:700,red:6800,tyre:0.334})],
  pdk7:[engine({id:'c',name:'911 Carrera 3.0 twin-turbo (991.2) · 370 hp',hp:370,pRpm:6500,nm:450,t0:1700,t1:5000,idle:800,red:7500,tyre:.357,fd:3.44}),
        engine({id:'cs',name:'911 Carrera S 3.0 twin-turbo (991.2) · 420 hp',hp:420,pRpm:6500,nm:500,t0:1700,t1:5000,idle:800,red:7500,tyre:.357,fd:3.59}),
    engine({id:'gts',name:'911 Carrera GTS 3.0 twin-turbo (991.2) · 450 hp',hp:450,pRpm:6500,nm:550,t0:2150,t1:5000,idle:800,red:7500,tyre:0.357,fd:3.59})],
  ths:[engine({id:'2zr',name:'Prius 1.8 hybrid (2ZR-FXE) · 98 hp + 60 kW MG2',hp:98,pRpm:5200,nm:142,t0:4000,t1:4000,idle:1000,red:5200,tyre:.317,mKW:60,mNm:207}),
    engine({id:'corolla',name:'Corolla Hybrid 1.8 · 98 hp + 53 kW MG2',hp:98,pRpm:5200,nm:142,t0:3600,t1:3600,idle:1000,red:5200,tyre:0.316,mKW:53,mNm:163}),
    engine({id:'yaris',name:'Yaris Hybrid 1.5 · 91 hp + 59 kW MG2',hp:91,pRpm:5500,nm:120,t0:3800,t1:4800,idle:1000,red:5500,tyre:0.3,mKW:59,mNm:141}),
    engine({id:'camry',name:'Camry Hybrid 2.5 · 176 hp + 88 kW MG2',hp:176,pRpm:5700,nm:221,t0:3600,t1:5200,idle:1000,red:5700,tyre:0.335,mKW:88,mNm:202}),
    engine({id:'rav4',name:'RAV4 Hybrid 2.5 · 176 hp + 88 kW MG2',hp:176,pRpm:5700,nm:221,t0:3600,t1:5200,idle:1000,red:5700,tyre:0.358,mKW:88,mNm:202})],
  ehev:[engine({id:'city',name:'City e:HEV 1.5 · 98 hp + 109 hp motor',hp:98,pRpm:6000,nm:127,t0:4500,t1:5000,idle:1200,red:6400,tyre:.305,mKW:80,mNm:253}),
    engine({id:'jazz',name:'Jazz e:HEV 1.5 · 97 hp + 109 hp motor',hp:97,pRpm:6000,nm:131,t0:4500,t1:5000,idle:1200,red:6400,tyre:0.298,mKW:80,mNm:253}),
    engine({id:'hrv',name:'HR-V e:HEV 1.5 · 105 hp + 131 hp motor',hp:105,pRpm:6000,nm:131,t0:4500,t1:5000,idle:1200,red:6400,tyre:0.345,mKW:96,mNm:253}),
    engine({id:'civic',name:'Civic e:HEV 2.0 · 141 hp + 181 hp motor',hp:141,pRpm:6000,nm:186,t0:4500,t1:5000,idle:1200,red:6500,tyre:0.317,mKW:135,mNm:315}),
    engine({id:'prelude',name:'Prelude e:HEV 2.0 · 141 hp + 181 hp motor',hp:141,pRpm:6000,nm:186,t0:4500,t1:5000,idle:1200,red:6500,tyre:0.33,mKW:135,mNm:315}),
    engine({id:'zrv',name:'ZR-V e:HEV 2.0 · 141 hp + 181 hp motor',hp:141,pRpm:6000,nm:186,t0:4500,t1:5000,idle:1200,red:6500,tyre:0.345,mKW:135,mNm:315}),
    engine({id:'accordh',name:'Accord e:HEV 2.0 (2023) · 146 hp + 181 hp motor',hp:146,pRpm:6100,nm:182,t0:4500,t1:5000,idle:1200,red:6500,tyre:0.33,mKW:135,mNm:335})],
  ehev2:[engine({id:'crv',name:'CR-V e:HEV 2.0 (2023) · 145 hp + 181 hp motor',hp:145,pRpm:6100,nm:187,t0:4500,t1:5000,idle:1200,red:6500,tyre:0.358,mKW:135,mNm:335})],
  etech:[engine({id:'e160',name:'Symbioz E-Tech 160 · 1.8 109 hp + 36 kW e-motor',hp:109,pRpm:5600,nm:172,t0:2000,t1:3800,idle:1000,red:6000,tyre:.347,mKW:36,mNm:205}),
    engine({id:'e145',name:'Clio / Captur E-Tech 145 · 1.6 94 hp + 36 kW e-motor',hp:94,pRpm:5600,nm:148,t0:3200,t1:3600,idle:1000,red:6000,tyre:0.316,mKW:36,mNm:205})],
  cvt:[engine({id:'city10',name:'City 1.0 VTEC Turbo · 122 hp',hp:122,pRpm:5500,nm:173,t0:2000,t1:4500,idle:750,red:6200,tyre:.305}),
    engine({id:'hrv18',name:'HR-V 1.8 i-VTEC (2016) · 141 hp',hp:141,pRpm:6500,nm:172,t0:4300,t1:4300,idle:750,red:6800,tyre:0.34}),
    engine({id:'civic20',name:'Civic 2.0 (2016) · 158 hp',hp:158,pRpm:6500,nm:187,t0:4200,t1:4200,idle:750,red:6800,tyre:0.317}),
    engine({id:'jazz15',name:'Jazz / Fit 1.5 (2015) · 130 hp',hp:130,pRpm:6600,nm:155,t0:4600,t1:4600,idle:750,red:6800,tyre:0.298})]
};

// Cylinder layout (see LAYOUTS in drivetrain.js) and stroke in mm for each engine. Strokes are approximate.
export const LAY={k24a1:['i4',99],k24z:['i4',99],t5:['i4',93],t6:['i4',93],d4:['i4',93],t8:['i4',93],b48:['i4',95],phev20:['i4',90],eb35:['v6',87],gt50:['v8',93],j35:['v6',93],c:['f6',76],cs:['f6',76],'2zr':['i4',88],city:['i4',89],e160:['i4',90],city10:['i3',80],
  accord24:['i4',99],element:['i4',99],t4:['i4',93],b58:['i6',95],supra:['i6',95],hemi:['v8',92],coy:['v8',93],eb23:['i4',94],ks:['v6',83],evq:['i4',83],tlx:['v6',93],gts:['f6',76],
  corolla:['i4',88],yaris:['i3',98],camry:['i4',103],rav4:['i4',103],jazz:['i4',89],hrv:['i4',89],civic:['i4',97],prelude:['i4',97],zrv:['i4',97],accordh:['i4',97],crv:['i4',97],e145:['i4',84],hrv18:['i4',87],civic20:['i4',97],jazz15:['i4',89]};
const ev=(id,name,kW,nm,red)=>{const o={id,name,hp:kW/.7457,nm,idle:0,red,pRpm:red*.55,tyre:.34,ev:true},base=kW*9549/nm;o.tq=E=>E<=base?nm:E>red?0:kW*9549/E;o.up=red*.9;o.light=red*.7;return o};
ENG.ev=[ev('ev150','Electric motor · 150 kW, 310 Nm',150,310,14000),ev('ev300','Electric motor · 300 kW, 600 Nm',300,600,16000)];
LAY.ev150=LAY.ev300=['ev',0];
// every engine once, for the car page and the engine model
export const ALLENG=[...new Map(Object.values(ENG).flat().map(e=>[e.id,e])).values()];
export const layOf=e=>LAY[e.id]||['i4',90];
ENG.engine=ALLENG.filter(e=>!e.ev);ENG.diff=ENG.awd=[ENG.f10[0]];
