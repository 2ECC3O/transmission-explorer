import * as THREE from 'three';
import {TAU, clamp, ORD, isDrive, fmt} from '../util.js';
import {MAT} from '../render/materials.js';
import {at, ringM, meshPhase} from '../render/geometry.js';
import {part, spin, gear, pack, fwdCase, shaft, axles, pawlAt} from '../render/parts.js';
import {label} from '../render/view.js';
import {vGear, wheelOf, approach, pumpPress} from './continuous.js';
import {dist2, toward, motorUnit, finalDrive} from './shared.js';

/* ---- Honda e:HEV two-motor hybrid ---- */
export const buildEHEV2=v=>buildEHEV(v,true);
export function buildEHEV(v,two=false){ // two: a second, lower engine gear with its own clutch (CR-V, 2023 on)
  const IN=[0,0],CT=[-2.2,-1.4],up=y=>new THREE.Vector3(0,y,0);
  const dIC=dist2(IN,CT),me=2*dIC/(50+37),MA=toward(CT,1.8,.3,-.95),D=toward(CT,2.86,-.95,.31);
  const exA=x=>[(x-1.2)*.9,0,0],exM=x=>[(x-1.2)*.9,-1,-2],exC=x=>[(x-1.2)*.5,-1,-1.5],exD=x=>[(x-1.2)*.4,-2.6,-.5];
  {const d=ringM(1.9,.35,.3,MAT.dark());d.position.copy(at(IN,-1.3));spin(v,d,'E');part(v,'damper','Engine damper','The Atkinson-cycle engine drives this shaft. Nothing else connects it to the wheels unless a lock-up clutch is closed.',d,{ex:exA(-1.3)});label(v,'damper','Engine input',at(IN,-1.3).add(up(1.9)),exA(-1.3))}
  shaft(v,'inshaft','Engine shaft','',IN,-1.5,two?4.3:2.6,.22,'E',exA(.5));
  motorUnit(v,'gen','Generator motor','Turned directly by the engine. In hybrid mode it converts all of the engine\'s power into electricity for the traction motor and battery.',{c:IN,x:.3,len:1.1,R:1.3,key:'E',ex:exA(.3),lab:'Generator motor'});
  pack(v,'LC','Lock-up clutch','The engine-linked clutch. Closed only in engine-drive mode, at cruising speed, when it joins the engine straight to the wheels through one fixed gear.',{c:IN,x:1.45,r:1.0,outer:'E',inner:'EG',hubR:.35,ex:exA(1.45)});
  label(v,'LC','Lock-up clutch',at(IN,1.45).add(up(1.0)),exA(1.45));
  const eg=gear(v,'eg','Engine drive gear','Free on the engine shaft until the lock-up clutch closes. Always meshed with the counter shaft.',{N:50,r:50*me/2,c:IN,x:2.2,w:.45,key:'EG',hand:1,ex:exA(2.2)});
  label(v,'eg','Engine drive gear',at(IN,2.2).add(up(50*me/2)),exA(2.2));
  shaft(v,'CT','Counter shaft','Collects drive from the traction motor and, in engine-drive mode, the engine.',CT,.3,two?4.3:3.1,.28,'CT',exC(1.6));
  const cA=gear(v,'cA','Counter gear (engine)','Meshes with the engine drive gear.',{N:37,r:37*me/2,c:CT,x:2.2,w:.45,key:'CT',hand:-1,phase:meshPhase(eg,{c:CT,N:37}),ex:exC(2.2)});
  const cB=gear(v,'cB','Counter gear (motor)','Meshes with the traction motor gear.',{N:40,r:1.2,c:CT,x:2.85,w:.45,key:'CT',hand:-1,ex:exC(2.85)});
  shaft(v,'mshaft','Traction motor shaft','',MA,.1,2.9,.25,'M',exM(1.5));
  motorUnit(v,'tm','Traction motor','Drives the wheels in every mode, with full torque from zero rpm. It also regenerates when braking.',{c:MA,x:.9,len:1.4,R:1.0,key:'M',ex:exM(.9),lab:'Traction motor'});
  gear(v,'mg','Motor gear','On the traction motor shaft, driving the counter shaft (2:1 here).',{N:20,r:.6,c:MA,x:2.85,w:.45,key:'M',hand:1,phase:meshPhase(cB,{c:MA,N:20}),ex:exM(2.85)});
  if(two){pack(v,'LCL','Low lock-up clutch','The second engine clutch. It joins the engine to the wheels through a lower gear for engine drive in town or when towing.',{c:IN,x:3.35,r:1.0,outer:'E',inner:'EGL',hubR:.35,ex:exA(3.35)});
    label(v,'LCL','Low clutch',at(IN,3.35).add(up(1.0)),exA(3.35));
    const el=gear(v,'egl','Low engine drive gear','Free on the engine shaft until the low lock-up clutch closes.',{N:40,r:40*me/2,c:IN,x:4.0,w:.45,key:'EGL',hand:1,ex:exA(4.0)});
    gear(v,'cAL','Counter gear (low)','Meshes with the low engine drive gear.',{N:47,r:47*me/2,c:CT,x:4.0,w:.45,key:'CT',hand:-1,phase:meshPhase(el,{c:CT,N:47}),ex:exC(4.0)});
    label(v,'egl','Low gear',at(IN,4.0).add(up(40*me/2)),exA(4.0))}
  finalDrive(v,CT,D,.75,18,70,'CT',exC,exD);axles(v,D,-3.2,5.5,.75,exD(.75));
  gear(v,'park','Park gear','In P the pawl locks it.',{N:18,r:.7,c:CT,x:1.55,w:.3,key:'CT',hand:-1,ex:exC(1.55)});
  v.pawl=pawlAt(v,at(CT,1.55).add(new THREE.Vector3(0,1.1,1)),exC(1.55));
  fwdCase(v,{main:[[IN,1.7],[CT,1.5],[MA,1.3]],diff:[D,2.6],bell:{c:IN,x0:-2,x1:-.6,r:2.1},diffEnd:2,x1:two?4.6:3.3},'Its shape follows a typical front-drive transaxle.',{mm:390,src:'an estimate'});
  const kM=2*70/18,kE=37/50*70/18,kL=47/40*70/18,kMin=two?kL:kE; // kL: low engine gear, estimated
  const pick=(spd,thr,eng,pos,force)=>{if(pos!=='D')return 'EV';const Ed=wheelOf(spd,eng)*kMin;
    if(force==='EV')return 'EV';if(force==='Hybrid')return 'Hybrid';if(force==='Engine')return Ed>=1100?'Engine':'Hybrid';
    if(spd>=(two?35:65)&&thr<.5&&Ed>=1300)return 'Engine';if(thr>=.5||spd>=45)return 'Hybrid';return 'EV'};
  const VR=[...Array(8)].map((_,i)=>15*(kE/15)**(i/7)); // ponytail: 8 virtual ratios, 1st ~15:1 down to the real engine-drive gear in 8th; Honda doesn't publish Prelude's
  const low=(spd,eng)=>two&&wheelOf(spd,eng)*kE<1300; // the high gear would lug the engine
  const kOf=(spd,eng)=>low(spd,eng)?kL:kE;
  const Etg=(md,spd,thr,eng)=>md==='EV'?0:md==='Engine'?wheelOf(spd,eng)*kOf(spd,eng):1200+thr*(eng.pRpm-1200);
  return {key:two?'ehev2':'ehev',fam:'cont',short:two?'e:HEV 2-gear':'Honda e:HEV',name:two?'Honda e:HEV with two engine gears':'Honda e:HEV two-motor hybrid',cam:[-6,7,17],target:[1.2,-1.6,-.5],modes:['Auto','EV','Hybrid','Engine','S+ Shift'],rpmTarget:true,lockKey:st=>st.md,paddleMode:'S+ Shift',
    lede:'Honda\'s two-motor hybrid (City, Jazz, HR-V, Civic, Prelude, ZR-V, CR-V and Accord e:HEV). There is no gearbox at all: a traction motor always drives the wheels, the engine usually just turns a generator, and at cruising speed a clutch can lock the engine straight to the wheels through one fixed gear.',
    positions:['P','R','N','D'],elements:[{id:'LC',name:'Lock-up clutch'},...(two?[{id:'LCL',name:'Low clutch'}]:[])],
    update(v,st,dt,c,shDur){const eng=st.eng,pos=st.pos,spd=isDrive(pos)?c.v:0,Dw=wheelOf(spd,eng)*(pos==='R'?-1:1),sp=pos==='D'&&st.force==='S+ Shift';
      let md=pick(spd,c.thr,eng,pos,sp?'Auto':st.force||'Auto'),Et;
      if(sp){const w=wheelOf(spd,eng),g=vGear(st,w,c.thr,eng,VR,dt,shDur);md=g===8&&spd>=65&&c.thr<.5?'Engine':'Hybrid';Et=clamp(w*VR[g-1],eng.idle,eng.red)}else{st.vg=0;st.vgMan=false;Et=Etg(md,spd,c.thr,eng)}
      if(md==='Hybrid'&&st.rpmT&&!sp)Et=clamp(st.rpmT,eng.idle,eng.red);st.md=md;st.E=Et===0&&st.E<40?0:approach(st.E,Et,dt,shDur*(sp?.1:.25));st.low=md==='Engine'&&low(spd,eng);const shut=md==='Engine'&&Math.abs(st.E-Et)<80;pumpPress(st,'LC',shut&&!st.low?1:0,dt,shDur);if(two)pumpPress(st,'LCL',shut&&st.low?1:0,dt,shDur);
      const CT=-Dw*70/18;st.w={E:st.E,EG:-CT*37/50,EGL:-CT*47/40,CT,M:-CT*40/20,D:Dw};st.T=st.E;st.pawl=approach(st.pawl,pos==='P'?1:0,dt,.3);
      st.modeTxt=pos==='P'?'Park':pos==='N'?'Neutral':md==='EV'?'EV drive · engine off':md==='Hybrid'?'Hybrid drive · engine → generator':st.low?'Engine drive · low gear':'Engine drive · clutch closed';
      if(st.vg)st.modeTxt=`S+ Shift virtual ${ORD[st.vg-1]}${st.vgMan?' (paddles)':''} · `+st.modeTxt},
    paddle(st,d){st.vgReq=d},
    steadyRpm:(spd,thr,eng)=>Etg(pick(spd,thr,eng,'D','Auto'),spd,thr,eng),
    wheelTq(st){const w=st.w,eng=st.eng;if(!isDrive(st.pos))return 0;const mw=Math.max(1,Math.abs(w.M)*TAU/60),tm=Math.min(eng.mNm,eng.mKW*1000/mw);return tm*kM+(st.md==='Engine'?eng.tq(st.E)*(st.low?kL:kE):0)},
    readouts(st){const w=st.w;return[['Engine',fmt(w.E)],['Generator',fmt(w.E)],['Traction motor',fmt(w.M)],['Engine drive gear',fmt(w.EG)],['Driveshafts (wheel rpm)',fmt(w.D)+(Math.abs(w.D)>1?(w.D>0?' fwd':' rev'):''),'big'],['Road speed, est.',(Math.abs(w.D)*TAU*st.eng.tyre*60/1000).toFixed(0)+' km/h'],['Motor reduction',kM.toFixed(2)+':1'],['Wheel torque at full power, est.',fmt(this.wheelTq(st))+' Nm','big'],['Mode',st.modeTxt,'txt']]},
    bars(st){return[['Lock-up clutch',st.press.LC||0],...(two?[['Low clutch',st.press.LCL||0]]:[]),['Engine',st.E>50?1:0,st.E>50?'on':'off']]},
    cmpNote:st=>st.modeTxt,
    flowText(st){if(!isDrive(st.pos))return{steps:[['S+ Shift','Honda\'s virtual gearbox (Prelude, Civic e:HEV). The engine still mostly turns the generator, but its speed is tied to road speed through eight virtual ratios, so it climbs and drops in steps like a geared car. Paddles (or the − / + keys here) pick the step.'],'Stopped'],key:[],note:st.pos==='P'?'The park pawl locks the counter shaft.':'Nothing is driving.'};
      const m={EV:{steps:['Battery','Traction motor','Motor gear','Counter shaft','Final drive','Driveshafts'],key:['Traction motor'],note:'S+ Shift: Honda does not publish the Prelude\'s virtual ratios, so the eight steps here run evenly from about 15:1 down to the real engine-drive gear (2.88:1) in 8th. In virtual 1st to 7th the engine still only drives the generator. In the real car the traction motor also dips and restores torque so you feel each shift; that is not modelled here. '+'The engine is off. The battery powers the traction motor, which drives the wheels through a single reduction. This is how the car pulls away and drives in town.'},
        Hybrid:{steps:['Engine','Generator','Electricity','Traction motor','Counter shaft','Final drive','Driveshafts'],key:['Generator','Traction motor'],note:'The engine runs at its most efficient speed for the power needed, turning only the generator. Its electricity goes to the traction motor (and the battery). Engine rpm is free of road speed, like a series hybrid.'},
        Engine:{steps:['Engine','Lock-up clutch','Engine drive gear','Counter shaft','Final drive','Driveshafts'],key:['Lock-up clutch'],note:'At steady cruising the clutch closes and the engine drives the wheels through one fixed gear, which avoids the losses of converting to electricity and back. The motor can still assist or the generator can charge.'}};const r=m[st.md]||m.EV;return st.md==='Engine'&&st.low?{steps:['Engine','Low lock-up clutch','Low engine gear','Counter shaft','Final drive','Driveshafts'],key:['Low lock-up clutch'],note:'The low clutch closes, so the engine drives the wheels through the lower of its two gears. This works at town speeds and for towing.'}:r},
    flowPaths:st=>{if(!isDrive(st.pos))return[];const o=['CT','fp','fring','diff','axL'];
      return[st.md==='Engine'?['damper','inshaft',...(st.low?['LCL','egl','cAL']:['LC','eg','cA']),...o]:st.md==='Hybrid'?['damper','inshaft','gen','tm','mshaft','mg','cB',...o]:['tm','mshaft','mg','cB',...o],['diff','axR']]},
    flowParts:st=>{const p=['CT','fp','fring','diff','axL','axR'];if(!isDrive(st.pos))return st.pos==='P'?['park','pawl']:[];return st.md==='Engine'?['damper','inshaft',...(st.low?['LCL','egl','cAL']:['LC','eg','cA']),...p]:st.md==='Hybrid'?['damper','inshaft','gen','tm','mshaft','mg','cB',...p]:['tm','mshaft','mg','cB',...p]},
    chart:{cols:['Engine','Generator','Traction motor','Lock-up clutch'],rows:[['EV drive','Off','–','Drives','Open'],['Hybrid drive','Runs','Generates','Drives','Open'],['Engine drive','Drives the wheels','Can charge','Can assist','Closed']],cur:st=>st.md==='EV'?'EV drive':st.md==='Hybrid'?'Hybrid drive':'Engine drive'},
    spec:eng=>({gears:(two?'2 fixed gears':'1 fixed gear')+' + electric drive',spread:'–',low:(kM).toFixed(2)+':1 (motor)',top:kE.toFixed(2)+':1 (engine)'+(two?', low '+kL.toFixed(2)+':1':''),drop:'none'}),
    steps:[['Mostly electric','Below cruising speed the traction motor alone drives the wheels; the engine, when running, only makes electricity.'],
      ['Engine rpm is free','In hybrid mode the engine is not connected to the wheels at all, so it can run at whatever speed suits the power demand.'],
      ['One gear for the engine','At steady highway speed a single clutch locks the engine to the wheels. There is just one engine ratio, which is why it is only used for cruising.'],
      ['Why it feels like an EV','Pull-away and overtaking are electric, with the motor\'s full torque from zero rpm. The engine note follows power demand, not road speed.']],
    note:(two?'Honda gives the 2023 CR-V a second, low-speed lock-up clutch. The low ratio here (about 4.6:1) and the speeds where it closes are estimates, and the layout is drawn in line with the single-gear unit although the real one puts the motors side by side. ':'')+'Changing the car changes engine, motor and tyre ratings only, not the gear ratios. Car ratings are approximate published figures. Honda does not publish the internal gear ratios, so the motor reduction (about 7.8:1) and the engine-drive ratio (about 2.9:1) here are estimates, as is the mode strategy (engine drive above about 65 km/h at light throttle). Layout follows the in-line two-motor arrangement; newer CR-V and Accord units put the motors side by side and add a low-speed lock-up gear.'};
}
