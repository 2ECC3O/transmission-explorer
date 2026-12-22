import * as THREE from 'three';
import {TAU, clamp, isDrive, fmt} from '../util.js';
import {MAT} from '../render/materials.js';
import {at, ringM, polar, meshPhase, ringPhase} from '../render/geometry.js';
import {part, spin, gear, fwdCase, addEx, shaft, axles, pawlAt} from '../render/parts.js';
import {label} from '../render/view.js';
import {dist2, toward, motorUnit, finalDrive} from './shared.js';
import {wheelOf, approach} from './continuous.js';

/* ---- Toyota Hybrid System e-CVT (3rd-gen Prius P410 layout) ---- */
export function buildTHS(v){
  const IN=[0,0],CT=[-2.2,-1.6],up=y=>new THREE.Vector3(0,y,0),exA=x=>[(x-1.8)*.9,0,0],exC=x=>[(x-1.8)*.5,-1.4,-3],exD=x=>[(x-1.8)*.4,-3.6,1];
  const dIC=dist2(IN,CT),mc=2*dIC/(54+55),D=toward(CT,3.0,-.8,.6);
  {const d=ringM(1.9,.35,.3,MAT.dark());d.position.copy(at(IN,-1.3));spin(v,d,'E');part(v,'damper','Engine damper','Bolted to the engine flywheel. Its springs soak up engine pulses. There is no clutch and no torque converter: the engine is always connected to the planetary carrier.',d,{ex:exA(-1.3)});label(v,'damper','Engine input',at(IN,-1.3).add(up(1.9)),exA(-1.3))}
  shaft(v,'inshaft','Engine input shaft','Runs through the hollow MG1 rotor to the power-split carrier.',IN,-1.5,1.7,.2,'E',[0,3.2,0]);
  motorUnit(v,'mg1','MG1 (motor-generator 1)','Connected to the sun gear. Mostly a generator: by controlling its speed and load, the computer sets engine rpm independently of road speed. It also starts the engine. Max about 10,000 rpm.',{c:IN,x:.2,len:1.1,R:1.25,key:'MG1',ex:exA(.2),lab:'MG1'});
  const mkSet=(id,name,info,x,Zs,Zr,R,sKey,cKey,rKey,pKey,fixed)=>{const m=2*R/Zr,Zp=(Zr-Zs)/2,rs=Zs*m/2,rp=Zp*m/2,a=(Zs+Zp)*m/2,ex=exA(x);
    const sun=gear(v,id,name,info,{N:Zs,r:rs,c:IN,x,w:.4,key:sKey,mat:MAT.sun,ex});addEx(v,sun.mesh,-.5);
    const cg=new THREE.Group();cg.position.copy(at(IN,x));if(!fixed)spin(v,cg,cKey);for(const dx of[-.27,.27]){const pl=ringM(a+rp*.75,.3,.05,MAT.carrier());pl.position.x=dx;cg.add(pl);v.plates.push({m:pl,x:dx})}
    part(v,id,name,info,cg,{ex});let rph=0;for(let k=0;k<4;k++){const cp=polar(a,k*TAU/4);const pr=gear(v,id,name,info,{N:Zp,r:rp,parent:cg,local:cp,w:.4,key:pKey,phase:meshPhase(sun,{c:cp,N:Zp})});v.sub.push({m:pr.mesh,x:0,y:cp[0],z:cp[1]});if(!k)rph=ringPhase(pr,Zr)}
    const rg=gear(v,'ring','Ring gear (output)','The compound ring gear carries the power-split ring, the reduction ring and the counter drive gear. It is the output: it turns with the wheels.',{N:Zr,r:R,ring:R+.12,c:IN,x,w:.4,key:rKey,mat:MAT.ring,phase:rph,ex});addEx(v,rg.mesh,.7);
    return{rs,a}};
  const psd=mkSet('psd','Power-split device','A planetary gearset that splits engine power: the engine drives the carrier, about 72% of its torque goes to the ring gear and on to the wheels, and 28% to the sun gear and MG1. 30-tooth sun, 78-tooth ring.',1.3,30,78,1.1,'MG1','E','R','pP',false);
  label(v,'psd','Power-split device',at(IN,1.3).add(up(1.35)),exA(1.3),{maxE:.3});label(v,'psd','Sun → MG1',at(IN,1.3).add(up(-psd.rs)),[exA(1.3)[0]-.5,0,0],{minE:.3});label(v,'psd','Carrier ← engine',at(IN,1.3).add(up(psd.a)),[exA(1.3)[0],psd.a*.5,0],{minE:.3});
  const red=mkSet('redu','MG2 reduction gear','A second planetary set with its carrier fixed to the case. MG2 drives the sun; the ring is the same compound ring gear. Ratio 58:22 = 2.64, so MG2 spins fast and small.',2.75,22,58,1.1,'MG2','0','R','pM',true);
  label(v,'redu','MG2 reduction gear',at(IN,2.75).add(up(-1.3)),exA(2.75));
  {const t=ringM(1.28,1.22,1.8,MAT.drum());t.position.copy(at(IN,2.05));spin(v,t,'R');part(v,'ring','Ring gear (output)','',t,{ex:exA(2.05)})}
  const cd=gear(v,'cd','Counter drive gear','Part of the compound ring gear. Passes drive to the counter shaft.',{N:54,r:54*mc/2,c:IN,x:2.05,w:.45,key:'R',hand:1,ex:exA(2.05)});
  label(v,'cd','Counter drive gear',at(IN,2.05).add(up(54*mc/2)),exA(2.05));
  shaft(v,'mg2s','MG2 shaft','',IN,2.5,4.7,.2,'MG2',exA(3.6));
  motorUnit(v,'mg2','MG2 (traction motor)','Drives the ring gear through the reduction gear, and so drives the wheels directly. It moves the car on its own in EV mode and recovers energy when braking. About 60 kW here.',{c:IN,x:3.95,len:1.3,R:1.35,key:'MG2',ex:exA(3.95),lab:'MG2'});
  shaft(v,'CT','Counter shaft','Carries the counter driven gear and final drive pinion.',CT,.4,2.4,.28,'CT',exC(1.4));
  gear(v,'cn','Counter driven gear','Driven by the counter drive gear.',{N:55,r:55*mc/2,c:CT,x:2.05,w:.45,key:'CT',hand:-1,phase:meshPhase(cd,{c:CT,N:55}),ex:exC(2.05)});
  finalDrive(v,CT,D,.75,24,77,'CT',exC,exD);axles(v,D,-3.2,6.2,.75,exD(.75));
  gear(v,'park','Park gear','In P the pawl locks it.',{N:18,r:.7,c:CT,x:1.45,w:.3,key:'CT',hand:-1,ex:exC(1.45)});
  v.pawl=pawlAt(v,at(CT,1.45).add(new THREE.Vector3(0,-1.15,-1)),exC(1.45));
  fwdCase(v,{main:[[IN,1.75],[CT,1.55]],diff:[D,2.65],bell:{c:IN,x0:-2,x1:-.6,r:2.1},diffEnd:2.4,x1:4.75},'Its shape follows a typical front-drive transaxle.',{mm:400,src:'an estimate'});
  const FDR=55*77/(54*24);
  const strat=(spd,thr,eng,pos)=>{if(pos!=='D')return 0;const R=wheelOf(spd,eng)*FDR,Emin=Math.max(1000,(78*R-300000)/108);if(thr<.5&&spd<70)return Emin>1000?Emin:0;return clamp(1000+thr*(eng.pRpm-1000),Emin,eng.pRpm)};
  return {key:'ths',fam:'cont',short:'Toyota e-CVT',name:'Toyota Hybrid System e-CVT',cam:[-6,7,17],target:[1.6,-1.2,0],
    lede:'Toyota\'s power-split hybrid transmission (Prius, Corolla Cross Hybrid, Camry Hybrid). No gears to shift and no clutch: one planetary gearset ties the engine, MG1 and the wheels together, and MG1\'s speed decides how fast the engine turns at any road speed.',
    positions:['P','R','N','D'],elements:[],
    update(v,st,dt,c,shDur){const eng=st.eng,pos=st.pos,spd=isDrive(pos)?c.v:0,R=wheelOf(spd,eng)*FDR*(pos==='R'?-1:1);
      const Et=strat(spd,c.thr,eng,pos);st.E=Et===0&&st.E<300?approach(st.E,0,dt,.3):approach(st.E,Et,dt,shDur*.25);if(Et===0&&st.E<40)st.E=0;
      const E=st.E,MG1=(108*E-78*R)/30,MG2=-R*58/22,CT=-R*54/55;st.w={E,MG1,R,MG2,pP:-(MG1-E)*30/24,pM:-MG2*22/18,CT,D:-CT*24/77};
      st.pawl=approach(st.pawl,pos==='P'?1:0,dt,.3);st.T=E;st.ratio=E>0&&Math.abs(R)>1?E/Math.abs(R/FDR):0;
      st.modeTxt=pos==='P'?'Park':pos==='N'?'Neutral':E<50?(pos==='R'?'EV · reverse on MG2':'EV · engine off'):MG1>=0?'Hybrid · MG1 generating':'Hybrid · MG1 motoring'},
    steadyRpm:(spd,thr,eng)=>strat(spd,thr,eng,'D'),
    wheelTq(st){const w=st.w,eng=st.eng;if(!isDrive(st.pos))return 0;const mg2w=Math.max(1,Math.abs(w.MG2)*TAU/60),mg2=Math.min(eng.mNm,eng.mKW*1000/mg2w);return ((st.E>50?eng.tq(st.E)*78/108:0)+mg2*58/22)*FDR},
    readouts(st){const w=st.w;return[['Engine',fmt(w.E)],['MG1',fmt(w.MG1)+(Math.abs(w.MG1)>20?(w.MG1>0?' gen':' rev'):'')],['MG2',fmt(w.MG2)],['Ring gear',fmt(w.R)],['Driveshafts (wheel rpm)',fmt(w.D)+(Math.abs(w.D)>1?(w.D>0?' fwd':' rev'):''),'big'],['Road speed, est.',(Math.abs(w.D)*TAU*st.eng.tyre*60/1000).toFixed(0)+' km/h'],['Engine ÷ ring speed',st.ratio?st.ratio.toFixed(2)+':1':'–'],['Wheel torque at full power, est.',fmt(this.wheelTq(st))+' Nm','big'],['Mode',st.modeTxt,'txt']]},
    bars(st){const w=st.w;return[['Engine',st.E>50?1:0,st.E>50?'on':'off'],['MG1 speed',Math.min(1,Math.abs(w.MG1)/10000),fmt(w.MG1)],['MG2 speed',Math.min(1,Math.abs(w.MG2)/13500),fmt(w.MG2)]]},
    cmpNote:st=>st.modeTxt,ratioText:st=>'continuous',
    flowText(st){const E=st.E>50,gen=st.w.MG1>=0;if(st.pos==='P'||st.pos==='N')return{steps:['Everything stopped'],key:[],note:st.pos==='P'?'The park pawl locks the counter shaft.':'MG2 is not driving and the engine is off.'};
      if(!E)return{steps:['Battery','Inverter','MG2','Reduction gear','Ring gear','Counter gears','Final drive','Driveshafts'],key:['MG2'],note:'EV mode. The engine is stopped, so the carrier stands still and MG1 just spins backwards with no load. MG2 alone drives the car.'};
      return{steps:['Engine','Carrier','Ring gear (≈72% of torque)','+ MG2 assist','Counter gears','Final drive','Driveshafts'],key:['Carrier','+ MG2 assist'],note:gen?'Engine torque splits in the planetary: most goes mechanically to the ring and wheels, the rest turns MG1 as a generator. That electricity powers MG2, which adds torque back at the ring. Changing MG1\'s speed changes engine rpm without any gears.':'At high road speed with the engine slow, MG1 has to spin backwards and is now using power to hold engine rpm down (power recirculation). Toyota\'s strategy keeps this to a minimum because it costs efficiency.'}},
    flowPaths:st=>{if(!isDrive(st.pos))return[];const o=['cd','cn','CT','fp','fring','diff','axL'];
      if(st.E<=50)return[['mg2','mg2s','redu','ring',...o],['diff','axR']];
      return[['damper','inshaft','psd:c:E','psd:r:R','ring',...o],['mg2','mg2s','redu','ring'],st.w?.MG1>=0?['psd:c:E','psd:s:MG1','mg1']:['mg1','psd:s:MG1','psd:c:E'],['diff','axR']]},
    flowParts:st=>{const p=['ring','cd','cn','CT','fp','fring','diff','axL','axR'];if(!isDrive(st.pos))return st.pos==='P'?['park','pawl']:[];return st.E>50?['damper','inshaft','psd','mg1','redu','mg2','mg2s',...p]:['mg2','mg2s','redu',...p]},
    chart:{cols:['Engine','MG1','MG2'],rows:[['EV','Off','Spins backward, unloaded','Drives the car'],['Hybrid, normal','Runs','Generates','Drives (adds torque)'],['Hybrid, high speed','Runs','Motors backward (holds engine rpm down)','Drives / generates'],['Braking','Off','–','Generates (regen)']],cur:st=>st.E<50?'EV':st.w.MG1>=0?'Hybrid, normal':'Hybrid, high speed'},
    spec:eng=>({gears:'Continuous (power split)',spread:'–',low:'–',top:'–',drop:'none'}),
    steps:[['One planetary, three shafts','Engine on the carrier, MG1 on the sun, wheels on the ring. Fix any two speeds and the third is decided: MG1 is the one the computer controls.'],
      ['Engine speed on demand','Speed MG1 up and the engine speeds up at the same road speed; slow it down and the engine slows. That is the continuously variable part.'],
      ['EV mode','With the engine stopped, the carrier holds still and MG2 drives. MG1 freewheels backwards. Its 10,000 rpm limit is why the engine must start at higher speeds.'],
      ['No gears to shift','There is no clutch, no torque converter and no shifting. The only gears are fixed reductions.']],
    note:'Tooth counts are Toyota\'s 3rd-generation Prius (P410) figures: power-split sun 30 and ring 78, MG2 reduction sun 22 and ring 58, counter gears 54/55, final drive 24/77 (3.267 overall). The power-split ring and pinion counts don\'t satisfy ring = sun + 2 × pinion because of profile shift, so pinions here are drawn with 24 teeth. Engine and motor ratings, the 10,000 rpm MG1 limit and the control strategy (engine starts above 70 km/h or 50% throttle) are simplified estimates.'};
}
