import * as THREE from 'three';
import {S} from '../state.js';
import {$, TAU, clamp, lerp, ORD, isDrive, fmt, slow} from '../util.js';
import {Mt, MAT} from '../render/materials.js';
import {at, ringM, polar, meshPhase, ringPhase} from '../render/geometry.js';
import {part, spin, gear, pack, converter, fwdCase, addEx, shaft, axles, pawlAt} from '../render/parts.js';
import {label} from '../render/view.js';
import {vGear, wheelOf, approach, pumpPress} from './continuous.js';
import {toward, pumpAt, finalDrive} from './shared.js';

/* ---- Belt CVT (Honda-style, with torque converter) ---- */
export function buildCVT(v){
  const IN=[0,0],SA=[-2.4,0],up=y=>new THREE.Vector3(0,y,0),RMIN=.408,RMAX=2.526,FD=5.0,XB=3.2;
  const exA=x=>[(x-2)*.8,0,0],exD=x=>[(x-2)*.4,-2.4,1.6],IM=toward(SA,1.6,-.5,.85),D=toward(IM,2.9,-.75,.66);
  converter(v,IN,-1.75,2.4,exA(-1.75),1);pumpAt(v,IN,-.25,exA(-.25));
  shaft(v,'inshaft','Input shaft','Driven by the turbine. It carries the sun of the forward/reverse planetary.',IN,-1.6,1.95,.22,'T',exA(.8));
  pack(v,'RB','Reverse brake','Holds the planetary carrier in R, so the ring (and the primary pulley) turns backwards.',{c:IN,x:.45,r:1.5,outer:'0',inner:'PC',hubR:.9,brake:true,ex:exA(.45)});
  label(v,'RB','Reverse brake',at(IN,.45).add(up(-1.5)),exA(.45));
  {const R=1.0,Zs=30,Zr=66,m=2*R/Zr,Zp=18,rs=Zs*m/2,rp=Zp*m/2,a=(Zs+Zp)*m/2,x=1.2,ex=exA(x);
   const sun=gear(v,'fr','Forward/reverse planetary','Sun on the input shaft, ring on the primary pulley. Forward clutch locks it solid for D; reverse brake holds its carrier for R.',{N:Zs,r:rs,c:IN,x,w:.4,key:'T',mat:MAT.sun,ex});addEx(v,sun.mesh,-.4);
   const cg=new THREE.Group();cg.position.copy(at(IN,x));spin(v,cg,'PC');for(const dx of[-.26,.26]){const pl=ringM(a+rp*.75,.3,.05,MAT.carrier());pl.position.x=dx;cg.add(pl);v.plates.push({m:pl,x:dx})}
   part(v,'fr','Forward/reverse planetary','',cg,{ex});let rph=0;for(let k=0;k<3;k++){const cp=polar(a,k*TAU/3);const pr=gear(v,'fr','Forward/reverse planetary','',{N:Zp,r:rp,parent:cg,local:cp,w:.4,key:'pp',phase:meshPhase(sun,{c:cp,N:Zp})});v.sub.push({m:pr.mesh,x:0,y:cp[0],z:cp[1]});if(!k)rph=ringPhase(pr,Zr)}
   const rg=gear(v,'fr','Forward/reverse planetary','',{N:Zr,r:R,ring:R+.12,c:IN,x,w:.4,key:'P1',phase:rph,mat:MAT.ring,ex});addEx(v,rg.mesh,.6);
   label(v,'fr','Fwd/rev planetary',at(IN,x).add(up(1.15)),ex)}
  pack(v,'FC','Forward clutch','Locks the planetary sun to its ring, so the primary pulley turns with the input shaft in D.',{c:IN,x:1.95,r:1.15,outer:'T',inner:'P1',hubR:.45,ex:exA(1.95)});
  label(v,'FC','Forward clutch',at(IN,1.95).add(up(-1.15)),exA(1.95));
  shaft(v,'p1s','Primary shaft','',IN,1.2,4.2,.25,'P1',exA(3));shaft(v,'p2s','Secondary shaft','Driven by the secondary pulley. Carries the final drive pinion.',SA,.3,4.2,.25,'P2',exA(2.5));
  const sheave=(id,name,info,c,key,dir)=>{const g=new THREE.Group();const m=Mt(0xb9c3cc,{roughness:.25,transparent:true,opacity:.45,depthWrite:false,side:THREE.DoubleSide});const cone=new THREE.Mesh(new THREE.CylinderGeometry(.45,1.32,.42,48).rotateZ(dir>0?-Math.PI/2:Math.PI/2),m);g.add(cone);
    const st=new THREE.Mesh(new THREE.BoxGeometry(.06,.6,.06),MAT.dark());st.position.set(dir*.22,1.0,0);g.add(st);spin(v,g,key);g.position.copy(at(c,XB));part(v,id,name,info,g,{ex:exA(XB)});return v.roots[v.roots.length-1]};
  const pF=sheave('pp','Primary pulley','Driven by the engine (through the converter and forward clutch). Its movable half slides in to push the belt outward for a taller ratio.',IN,'P1',1);
  const pM=sheave('pp','Primary pulley','',IN,'P1',-1);
  const sF=sheave('sp','Secondary pulley','Drives the wheels. Its movable half, spring and oil pressure keep the belt clamped; it opens as the primary closes.',SA,'P2',-1);
  const sM=sheave('sp','Secondary pulley','',SA,'P2',1);
  label(v,'pp','Primary pulley',at(IN,XB).add(up(1.32)),exA(XB));label(v,'sp','Secondary pulley',at(SA,XB).add(up(-1.32)),exA(XB));
  const belt=new THREE.Group();belt.position.set(XB,0,0);const bm=Mt(0xf2f5f8,{roughness:.2,emissive:0x333a40});const els=[];for(let i=0;i<44;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(.3,.12,.07),bm);belt.add(b);els.push(b)}
  part(v,'belt','Steel push belt','Hundreds of thin steel elements held by steel bands. Unlike a chain or rubber belt, the elements push the secondary pulley round rather than pull it.',belt,{ex:exA(XB)});
  label(v,'belt','Steel belt',new THREE.Vector3(XB,-1.2,1.1),exA(XB));
  const sg=gear(v,'sg','Secondary output gear','On the secondary shaft. It drives the intermediate gear.',{N:30,r:.8,c:SA,x:.75,w:.45,key:'P2',hand:1,ex:exA(.75)});
  shaft(v,'ims','Intermediate shaft','Carries the intermediate gear and the final drive pinion.',IM,.3,1.75,.25,'IM',exD(1));
  gear(v,'ig','Intermediate gear','Driven by the secondary output gear.',{N:30,r:.8,c:IM,x:.75,w:.45,key:'IM',hand:-1,phase:meshPhase(sg,{c:IM,N:30}),ex:exD(.75)});
  finalDrive(v,IM,D,1.4,14,70,'IM',exD,exD);axles(v,D,-3,5.5,1.4,exD(1.4));
  gear(v,'park','Park gear','On the secondary shaft. In P the pawl locks it.',{N:18,r:.7,c:SA,x:1.6,w:.3,key:'P2',ex:exA(1.6)});
  v.pawl=pawlAt(v,at(SA,1.6).add(new THREE.Vector3(0,-1.1,-1)),exA(1.6));
  fwdCase(v,{main:[[IN,1.75],[SA,1.6],[IM,1.1]],diff:[D,2.75],bell:{c:IN,x0:-3,x1:0,r:2.7},diffEnd:2.6,x1:4.4},'Its shape follows a typical front-drive transaxle.',{mm:370,src:'an estimate'});
  const path=(ra,rb)=>{const d=2.4,ph=Math.asin(clamp((ra-rb)/d,-.99,.99)),L1=ra*(Math.PI+2*ph),L2=d*Math.cos(ph),L3=rb*(Math.PI-2*ph),L=L1+2*L2+L3;
    return {L,at(s){s=((s%L)+L)%L;if(s<L1){const a=-ph+s/ra;return[ra*Math.sin(a),ra*Math.cos(a)*-1,a]}s-=L1;
      if(s<L2){const p0=[ra*Math.sin(Math.PI+ph),-ra*Math.cos(Math.PI+ph)],p1=[-d+rb*Math.sin(Math.PI+ph),-rb*Math.cos(Math.PI+ph)];const t=s/L2;return[lerp(p0[0],p1[0],t),lerp(p0[1],p1[1],t),Math.PI+ph]}s-=L2;
      if(s<L3){const a=Math.PI+ph+s/rb;return[-d+rb*Math.sin(a),-rb*Math.cos(a),a]}s-=L3;
      const p0=[-d+rb*Math.sin(TAU-ph),-rb*Math.cos(TAU-ph)],p1=[ra*Math.sin(-ph),-ra*Math.cos(-ph)];const t=s/L2;return[lerp(p0[0],p1[0],t),lerp(p0[1],p1[1],t),TAU-ph]}}};
  const radii=r=>{const ra=1.62/(1+r);return[ra,ra*r]};
  const strat=(spd,thr,eng)=>{const P2=wheelOf(spd,eng)*FD,Et=eng.idle+200+thr*(eng.pRpm-eng.idle-200),r=P2>1?clamp(Et/P2,RMIN,RMAX):RMAX;return{r,E:Math.max(eng.idle,P2*r)}};
  const SR=[...Array(7)].map((_,i)=>2.4*(.5/2.4)**(i/6)); // ponytail: 7 even steps, illustrative
  return {key:'cvt',modes:['Auto','7-step'],paddleMode:'7-step',paddle(st,d){st.vgReq=d},fam:'cont',short:'Belt CVT',name:'Belt CVT (Honda-style)',cam:[-6,6,17],target:[1.6,-1.2,0],
    lede:'A continuously variable transmission like the one in the Honda City, Jazz and HR-V. Two V-shaped pulleys squeeze a steel push belt; as one pulley closes and the other opens, the ratio slides smoothly from 2.53:1 to 0.41:1 with no steps at all.',
    positions:['P','R','N','D'],elements:[{id:'FC',name:'Forward clutch'},{id:'RB',name:'Reverse brake'}],
    update(v,st,dt,c,shDur){const eng=st.eng,pos=st.pos,spd=isDrive(pos)?c.v:0,dir=pos==='R'?-1:1;
      const P2s=wheelOf(spd,eng)*FD*dir,sp=pos==='D'&&st.force==='7-step',tg=pos==='R'?{r:RMAX,E:Math.max(eng.idle,Math.abs(P2s)*RMAX*66/30)}:sp?{r:SR[vGear(st,wheelOf(spd,eng),c.thr,eng,SR.map(r=>r*FD),dt,shDur)-1]}:strat(spd,c.thr,eng);if(!sp){st.vg=0;st.vgMan=false}
      st.r=approach(st.r??RMAX,isDrive(pos)?tg.r:RMAX,dt,shDur*(sp?.12:.35));
      pumpPress(st,'FC',pos==='D'?1:0,dt,shDur);pumpPress(st,'RB',pos==='R'?1:0,dt,shDur);
      st.lock=approach(st.lock,$('tLU').checked&&pos==='D'&&spd>20?1:0,dt,shDur*.35);
      const P1=st.r*P2s,T=pos==='R'?-P1*66/30:pos==='D'?P1:0;
      const Ec=isDrive(pos)?Math.max(eng.idle,Math.abs(T)/lerp(.9,1,st.lock)):eng.idle;st.E=approach(st.E,Ec,dt,.15);
      const Tw=isDrive(pos)?T:st.E*.97,PC=pos==='R'?0:pos==='D'?Tw:Tw*30/96;
      st.w={E:st.E,T:Tw,P1:isDrive(pos)?P1:0,PC,pp:-(Tw-PC)*30/18,P2:P2s,IM:-P2s,D:P2s/FD};st.T=Math.abs(Tw);st.pawl=approach(st.pawl,pos==='P'?1:0,dt,.3);
      st.modeTxt=pos==='P'?'Park':pos==='N'?'Neutral':pos==='R'?'Reverse':st.r>=RMAX-.01?'Lowest ratio (2.53:1)':st.r<=RMIN+.01?'Top ratio (0.41:1)':`Holding ${fmt(st.E)} rpm · ratio ${st.r.toFixed(2)}:1`;if(st.vg)st.modeTxt=`Virtual ${ORD[st.vg-1]} of 7${st.vgMan?' (paddles)':''} · ratio ${st.r.toFixed(2)}:1`},
    steadyRpm:(spd,thr,eng)=>strat(spd,thr,eng).E,
    wheelTq(st){if(!isDrive(st.pos))return 0;const sr=st.T/st.E,tr=sr<.85?lerp(2,1,sr/.85):1;return st.eng.tq(st.E)*tr*st.r*FD},
    readouts(st){const w=st.w;return[['Engine',fmt(w.E)],['Primary pulley',fmt(w.P1)],['Secondary pulley',fmt(w.P2)],['Belt ratio',st.r.toFixed(2)+':1'],['Driveshafts (wheel rpm)',fmt(w.D)+(Math.abs(w.D)>1?(w.D>0?' fwd':' rev'):''),'big'],['Road speed, est.',(Math.abs(w.D)*TAU*st.eng.tyre*60/1000).toFixed(0)+' km/h'],['Overall ratio',isDrive(st.pos)?(st.r*FD).toFixed(2)+':1':'–'],['Wheel torque at full throttle, est.',fmt(this.wheelTq(st))+' Nm','big'],['CVT',st.modeTxt,'txt']]},
    bars(st){return[['Forward clutch',st.press.FC||0],['Reverse brake',st.press.RB||0],['Lock-up',st.lock||0],['Ratio (low→high)',(RMAX-st.r)/(RMAX-RMIN),st.r.toFixed(2)]]},
    cmpNote:st=>`Ratio ${st.r.toFixed(2)}:1`,
    flowText(st){if(!isDrive(st.pos))return{steps:[['7-step mode','The same S+ Shift idea on a belt: the pulleys jump between seven fixed ratios instead of sliding, so engine speed rises and drops in steps. Use the paddles or the − / + keys.'],'Converter','Input shaft'],key:[],note:st.pos==='P'?'Forward clutch and reverse brake are open; the park pawl locks the secondary shaft.':'Forward clutch and reverse brake are open, so the pulleys get no drive.'};
      return st.pos==='R'?{steps:['Converter','Input shaft','Planetary (carrier held)','Primary pulley (backwards)','Belt','Secondary pulley','Final drive','Driveshafts'],key:['Planetary (carrier held)'],note:'The reverse brake holds the planetary carrier, so the ring and the primary pulley turn backwards. The pulleys stay at their lowest ratio.'}
        :{steps:['Converter','Input shaft','Forward clutch','Primary pulley','Steel belt','Secondary pulley','Final drive','Driveshafts'],key:['Forward clutch','Steel belt'],note:`The control unit picks an engine speed for the throttle you give it (about ${fmt(st.E)} rpm now) and moves the pulleys to hold it while the car speeds up. Ratio now ${st.r.toFixed(2)}:1.`}},
    flowPaths:st=>!isDrive(st.pos)?[]:[['turbine','inshaft','fr',st.pos==='R'?'RB':'FC','p1s','pp','belt','sp','p2s','sg','ims','ig','fp','fring','diff','axL'],['diff','axR']],
    flowParts:st=>isDrive(st.pos)?['cover','impeller','turbine','lockup','inshaft','fr',st.pos==='R'?'RB':'FC','p1s','pp','belt','sp','p2s','sg','ims','ig','fp','fring','diff','axL','axR']:st.pos==='P'?['park','pawl']:[],
    chart:{cols:['Forward clutch','Reverse brake','Lock-up'],rows:[['P','','',''],['R','','●',''],['N','','',''],['D','●','','● above ~20 km/h']],cur:st=>st.pos},
    spec:eng=>({gears:'Continuous (belt)',spread:(RMAX/RMIN).toFixed(2)+':1',low:(RMAX*FD).toFixed(1)+':1',top:(RMIN*FD).toFixed(2)+':1',drop:'none'}),
    frame(v,st){const [ra,rb]=radii(st.r??RMAX),o=v.expl;const off=r=>(r-.45)*.55;
      pF.o.position.x=pF.base.x+pF.ex.x*o-.21-.0;pM.o.position.x=pM.base.x+pM.ex.x*o+.21+(.4-off(ra));
      sF.o.position.x=sF.base.x+sF.ex.x*o+.21;sM.o.position.x=sM.base.x+sM.ex.x*o-.21-(.4-off(rb));
      const p=path(ra,rb);v.extra.bs=(v.extra.bs||0)+(S.paused?0:(st.w.P1||0)/60*TAU*ra*slow()*v.extra.dt);
      els.forEach((b,i)=>{const [y,z,a]=p.at(v.extra.bs+i*p.L/els.length);b.position.set(0,y,z);b.rotation.x=a-Math.PI/2});
      v.pawl.rotation.x=lerp(.32,0,st.pawl)},
    steps:[['Two pulleys, one belt','Each pulley is two cone halves. Squeezing them together pushes the belt to a bigger radius; letting them apart lets it sink to a smaller one.'],
      ['Ratio without steps','As the primary pulley closes, the secondary opens, so the belt runs on a small radius at one end and a big one at the other. The ratio changes continuously.'],
      ['Holding engine rpm','Instead of shifting, the CVT holds the engine at the speed that suits the throttle and changes ratio as the car speeds up. That\'s the "rubber band" feel Honda works to disguise.'],
      ['Forward and reverse','A belt can\'t reverse, so a small planetary set with a forward clutch and reverse brake sits in front of the pulleys.']],
    note:'Engine figures are the Honda City 1.0 turbo (122 hp, 173 Nm at 2,000–4,500 rpm). Honda does not publish this CVT\'s internal ratios: the 2.53–0.41 range and 5.0 final reduction here are estimates typical of Honda small-car CVTs. Pulley motion and belt elements are simplified, and the control strategy (engine rpm set by throttle position) is illustrative.'};
}
