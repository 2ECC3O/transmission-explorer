import * as THREE from 'three';
import {S} from '../state.js';
import {TAU, lerp, clamp, isDrive, fmt} from '../util.js';
import {MAT} from '../render/materials.js';
import {at, ringM, meshPhase} from '../render/geometry.js';
import {part, spin, gear, fwdCase, shaft, axles, pawlAt} from '../render/parts.js';
import {label} from '../render/view.js';
import {dist2, toward, dogPack, motorUnit, finalDrive} from './shared.js';
import {wheelOf, approach} from './continuous.js';

/* ---- Renault E-Tech multi-mode clutchless dog box (Symbioz 160) ---- */
export function buildRenault(v){
  const E0=[0,0],O=[-2.6,-.4],MA=[-2.0,2.4],HA=[1.6,1.2],up=y=>new THREE.Vector3(0,y,0),FDN=[16,62],FD=FDN[1]/FDN[0];
  const D=toward(O,3.0,-.7,-.7);
  const exE=x=>[(x-3)*.8,0,0],exO=x=>[(x-3)*.8,-1.4,-.4],exM=x=>[(x-3)*.8,1.8,-1.2],exH=x=>[(x-3)*.8,1.4,1.8],exD=x=>[(x-3)*.5,-3,-1.2];
  const pairTeeth=(d,ratio,mod)=>{const Na=Math.max(11,Math.round(2*d/(1+ratio)/mod)),Nb=Math.round(Na*ratio),m=2*d/(Na+Nb);return[Na,Nb,m]};
  const mk=(idA,nA,iA,cA,kA,idB,nB,iB,cB,kB,x,ratio,eA,eB)=>{const[Na,Nb,m]=pairTeeth(dist2(cA,cB),ratio,.085);
    const ga=gear(v,idA,nA,iA,{N:Na,r:Na*m/2,c:cA,x,w:.42,key:kA,hand:1,ex:eA});gear(v,idB,nB,iB,{N:Nb,r:Nb*m/2,c:cB,x,w:.42,key:kB,hand:-1,phase:meshPhase(ga,{c:cB,N:Nb}),ex:eB});return{r:Nb/Na,Na,Nb}};
  {const d=ringM(1.9,.35,.3,MAT.dark());d.position.copy(at(E0,-1.3));spin(v,d,'E');part(v,'damper','Engine damper','The 1.8-litre engine bolts straight to this shaft. There is no clutch and no torque converter anywhere in the gearbox.',d,{ex:exE(-1.3)});label(v,'damper','Engine (no clutch)',at(E0,-1.3).add(up(1.9)),exE(-1.3))}
  shaft(v,'eshaft','Engine shaft','Carries the engine\'s own gears (2nd and 4th), the I1 dog clutch and the HSG drive gear.',E0,-1.5,5.8,.22,'E',exE(2),['Engine shaft',5.6]);
  shaft(v,'oshaft','Traction shaft','The output shaft. Its gears ride free until dog clutch I2 or I3 locks one; the final drive pinion is on its front end.',O,-1.2,5.0,.28,'O',exO(2),['Traction shaft',4.9]);
  shaft(v,'mshaft','E-motor shaft','',MA,2.0,7.3,.25,'M',exM(4.5));shaft(v,'hshaft','HSG shaft','',HA,5.2,7.2,.2,'H',exH(6));
  const I2=mk('e2','Engine 2nd gear','Fixed to the engine shaft.',E0,'E','g2','Traction 2nd gear (engine)','Free on the traction shaft until I2 slides left.',O,'gI2',.3,2.05,exE(.3),exO(.3));
  const I4=mk('e4','Engine 4th gear','Fixed to the engine shaft.',E0,'E','g4','Traction 4th gear (engine)','Free on the traction shaft until I2 slides right.',O,'gI4',1.5,.85,exE(1.5),exO(1.5));
  const E1=mk('m1','Motor 1st gear','Fixed to the e-motor shaft.',MA,'M','gm1','Traction motor-1st gear','Free on the traction shaft until I3 slides left.',O,'gE1',3.4,4.44,exM(3.4),exO(3.4));
  const E2=mk('m2','Motor 2nd gear','Fixed to the e-motor shaft.',MA,'M','gm2','Traction motor-2nd gear','Free on the traction shaft until I3 slides right.',O,'gE2',4.6,2.08,exM(4.6),exO(4.6));
  // I1: engine shaft ↔ e-motor shaft through an idler
  const mI=.085,Ncm=16,Nce=23,Nci=14,rcm=Ncm*mI/2,rce=Nce*mI/2,rci=Nci*mI/2,dM=rcm+rci,dE=rce+rci,dd=dist2(E0,MA);
  const ux=(MA[0]-E0[0])/dd,uz=(MA[1]-E0[1])/dd,aa=(dE*dE-dM*dM+dd*dd)/(2*dd),hh=Math.sqrt(Math.max(0,dE*dE-aa*aa)),CI=[aa*ux-hh*uz,aa*uz+hh*ux];
  const cmg=gear(v,'cm','Coupling gear (e-motor)','Fixed to the e-motor shaft.',{N:Ncm,r:rcm,c:MA,x:2.3,w:.42,key:'M',hand:1,ex:exM(2.3)});
  const cig=gear(v,'ci','Coupling idler','Keeps the engine turning the right way when it is coupled to the e-motor shaft.',{N:Nci,r:rci,c:CI,x:2.3,w:.42,key:'CI',hand:-1,phase:meshPhase(cmg,{c:CI,N:Nci}),ex:[exE(2.3)[0],.9,-.6]});
  gear(v,'ce','Coupling gear (engine)','Free on the engine shaft until dog clutch I1 locks it. Then the engine drives through the e-motor\'s own gears: that is how engine 1st and 3rd are made.',{N:Nce,r:rce,c:E0,x:2.3,w:.42,key:'CE',hand:1,phase:meshPhase(cig,{c:E0,N:Nce}),ex:exE(2.3)});
  const c=Ncm/Nce;
  dogPack(v,'I1','I1 dog clutch','Locks the coupling gear to the engine shaft, joining the engine to the e-motor\'s path. Used for engine 1st (with motor 1st) and engine 3rd (with motor 2nd). It can\'t be on at the same time as I2.',{c:E0,x:2.85,r:1.0,a:'E',b:'CE',ex:exE(2.85)});
  label(v,'I1','I1 dog',at(E0,2.85).add(up(1.0)),exE(2.85));
  const sleeves=[];const sl=(id,name,info,x,lab)=>{const g=new THREE.Group();const s=ringM(.78,.46,.3,MAT.steel(),36);spin(v,s,'O');g.add(s,ringM(.84,.72,.09,MAT.dark(),36));
    for(const sd of[-1,1])for(let k=0;k<8;k++){const t=new THREE.Mesh(new THREE.BoxGeometry(.1,.16,.18),MAT.steel());const h=new THREE.Group();t.position.set(sd*.18,.62,0);h.add(t);h.rotation.x=k*TAU/8;s.add(h)}
    const fork=new THREE.Mesh(new THREE.BoxGeometry(.1,.25,1.5),MAT.dark());fork.position.set(0,-.75,0);fork.rotation.x=.3;g.add(fork);g.position.copy(at(O,x));part(v,id,name,info,g,{ex:exO(x)});
    sleeves.push({rt:v.roots[v.roots.length-1],id});label(v,id,lab,at(O,x).add(up(-.85)),exO(x))};
  sl('I2','I2 dog clutch','A sliding dog ring on the traction shaft, with no synchroniser. Left locks engine 2nd, right locks engine 4th. The HSG first spins the engine to exactly the right speed, then the dogs slide in.',.9,'I2 dog (ICE 2/4)');
  sl('I3','I3 dog clutch','A sliding dog ring on the traction shaft. Left locks the motor\'s 1st gear (good to about 75 km/h), right its 2nd gear (to about 160 km/h). The e-motor matches its own speed before each change.',4.0,'I3 dog (EV 1/2)');
  const eh=mk('eh','HSG drive gear','Fixed to the engine shaft.',E0,'E','hg','HSG gear','On the HSG shaft.',HA,'H',5.4,.42,exE(5.4),exH(5.4));
  motorUnit(v,'hsg','HSG (high-voltage starter generator)','A 15 kW motor permanently geared to the engine. It starts the engine, charges the battery, and before every dog-clutch shift it spins the engine to exactly the speed of the gear about to engage, doing the job of a clutch and synchronisers.',{c:HA,x:6.4,len:1.1,R:.85,key:'H',ex:exH(6.4),lab:'HSG'});
  motorUnit(v,'em','E-motor (36 kW)','The main 36 kW, 205 Nm electric motor. It always pulls away on its own, drives through its own two gears, and fills the torque gap while the engine\'s dog clutches change.',{c:MA,x:6.4,len:1.6,R:1.1,key:'M',ex:exM(6.4),lab:'E-motor'});
  finalDrive(v,O,D,-.5,FDN[0],FDN[1],'O',exO,exD);axles(v,D,-3.4,5.5,-.5,exD(-.5));
  gear(v,'park','Park gear','In P the pawl locks it.',{N:18,r:.7,c:O,x:-1.0,w:.25,key:'O',hand:1,ex:exO(-1.0)});
  v.pawl=pawlAt(v,at(O,-1.0).add(new THREE.Vector3(0,-1.1,-1)),exO(-1.0));
  fwdCase(v,{main:[[E0,1.9],[O,2.5],[MA,1.35],[HA,1.05]],diff:[D,2.6],bell:{c:E0,x0:-2,x1:-.9,r:2.1},diffEnd:1.4,x1:7.4},'Its shape follows a typical front-drive transaxle.',{mm:380,src:'an estimate'});
  const rE1=E1.r,rE2=E2.r,rI2=I2.r,rI4=I4.r,kH=eh.r;
  const OVR={1:c*rE1*FD,2:rI2*FD,3:c*rE2*FD,4:rI4*FD},EVR={1:rE1*FD,2:rE2*FD};
  const pick=(spd,thr,eng)=>{if(spd<1)return{ev:'1',ice:'0'};const w=wheelOf(spd,eng),ev=spd<70?'1':'2';if(thr<.5&&spd<50)return{ev,ice:'0'};
    const lim=thr>=.5?eng.up:4200,order=thr>=.5?['1','2','3','4']:['4','3','2','1'];
    for(const k of order){if(k==='1'&&ev!=='1')continue;if(k==='3'&&ev!=='2')continue;const E=w*OVR[k];if(E>=1250&&E<=lim)return{ev,ice:k}}return spd>=50&&w*OVR[4]<=eng.red?{ev,ice:'4'}:{ev,ice:'0'}};
  const lin=(cur,tg,step)=>Math.abs(tg-cur)<=step?tg:cur+Math.sign(tg-cur)*step;
  const WANT={EV1:{ev:'1',ice:'0'},EV2:{ev:'2',ice:'0'},'E1+M1':{ev:'1',ice:'1'},E2:{ice:'2'},Series:{ice:'0'},'E3+M2':{ev:'2',ice:'3'},E4:{ice:'4'}};
  const forced=(spd,thr,eng,f,st)=>{const w0=WANT[f];if(!w0){st.warn='';return pick(spd,thr,eng)}const want={ev:w0.ev||(spd<70?'1':'2'),ice:w0.ice},w=wheelOf(spd,eng);st.warn='';
    if(want.ev==='1'&&spd>78){st.warn='motor 1st only reaches about 75 km/h, so motor 2nd is used';want.ev='2';if(want.ice==='1'){st.warn='engine 1st rides on motor 1st, which can\'t go this fast';return pick(spd,thr,eng)}}
    if(want.ice!=='0'){const E=w*OVR[want.ice];if(E>eng.red){st.warn=`engine ${want.ice==='1'?'1st':want.ice==='2'?'2nd':want.ice==='3'?'3rd':'4th'} would over-rev (${fmt(E)} rpm)`;return pick(spd,thr,eng)}
      if(E<900){st.warn='too slow for that engine gear, so it drives on electricity until the engine can turn fast enough';return{ev:want.ev,ice:'0'}}}
    return want};
  return {key:'etech',modes:['Auto','EV1','EV2','E1+M1','E2','E3+M2','E4','Series'],rpmTarget:true,holdShift:true,lockKey:st=>{const i=st.tgIce??st.ice;return st.series?'Series':i==='0'?(st.ev==='2'?'EV2':'EV1'):i==='1'?'E1+M1':i==='2'?'E2':i==='3'?'E3+M2':'E4'},fam:'cont',short:'Renault E-Tech',name:'Renault E-Tech multi-mode dog box',cam:[-7,8,19],target:[2.4,-.2,0],
    lede:'Renault\'s E-Tech full hybrid gearbox (Symbioz, Captur, Clio, Austral). A Formula 1-style dog box with no clutch and no synchronisers: four gears for the engine, two for the main e-motor. A second motor, the HSG, matches speeds before every shift. Renault quotes 15 combinations of engine and motor gears.',
    positions:['P','R','N','D'],elements:[{id:'I1',name:'I1'},{id:'I2',name:'I2'},{id:'I3',name:'I3'}],
    update(v,st,dt,cc,shDur){const eng=st.eng,pos=st.pos,spd=isDrive(pos)?cc.v:0,dir=pos==='R'?-1:1,Dw=wheelOf(spd,eng)*dir,Ow=-Dw*FD;
      st.ev??='1';st.ice??='0';st.dI1??=0;st.dI2??=0;st.dI3??=-1;st.M??=0;
      const fm=S.mode==='compare'?'Auto':(st.force||'Auto'),tg=pos==='D'?(fm==='Auto'?(st.warn='',pick(spd,cc.thr,eng)):forced(spd,cc.thr,eng,fm,st)):pos==='R'?{ev:'1',ice:'0'}:{ev:'1',ice:'0'},step=dt/Math.max(.12,shDur*.22);
      st.series=pos==='D'&&fm==='Series';st.tgIce=tg.ice;const needEv=tg.ice==='1'?'1':tg.ice==='3'?'2':tg.ev;st.sync=false;st.shifting=st.ice!==tg.ice;
      if(st.ice!==tg.ice&&st.ice!=='0'){st.dI1=lin(st.dI1,0,step);st.dI2=lin(st.dI2,0,step);if(st.dI1===0&&st.dI2===0)st.ice='0'}
      else if(st.ice==='0'&&tg.ice!=='0'&&st.ev===needEv&&Math.abs(st.dI3)===1){const useI1=tg.ice==='1'||tg.ice==='3',side=tg.ice==='2'?-1:1;
        if(useI1&&st.dI2!==0)st.dI2=lin(st.dI2,0,step);
        else if(!useI1&&(st.dI1!==0||(st.dI2!==0&&Math.sign(st.dI2)!==side))){st.dI1=lin(st.dI1,0,step);if(Math.sign(st.dI2)!==side)st.dI2=lin(st.dI2,0,step)}
        else{const Etg=Math.abs(Ow)*OVR[tg.ice]/FD;st.sync=true;
          if(Math.abs(st.E-Etg)<70&&!st.hold){if(useI1)st.dI1=lin(st.dI1,1,step);else st.dI2=lin(st.dI2,side,step);if(st.dI1===1||Math.abs(st.dI2)===1)st.ice=tg.ice}}}
      else if(st.ice==='0'){st.dI1=lin(st.dI1,0,step);st.dI2=lin(st.dI2,0,step)}
      const evLocked=st.ice==='1'||st.ice==='3';
      if(!evLocked&&(st.ev!==needEv||Math.abs(st.dI3)<1)){const tgt=needEv==='1'?-1:1;
        if(st.ev!==needEv&&st.ev!=='0'){st.dI3=lin(st.dI3,0,step);if(st.dI3===0)st.ev='0'}
        else{st.ev='0';const Mt=-Ow*(needEv==='1'?rE1:rE2);st.M=approach(st.M,Mt,dt,.08);if(Math.abs(st.M-Mt)<40||Math.abs(Mt)<40){st.dI3=lin(st.dI3,tgt,step);if(Math.abs(st.dI3)===1)st.ev=needEv}}}
      const M=st.ev==='1'?-Ow*rE1:st.ev==='2'?-Ow*rE2:st.M;st.M=M;
      let E;if(st.ice==='2')E=-Ow*rI2;else if(st.ice==='4')E=-Ow*rI4;else if(evLocked)E=M*c;
      else{const Et=st.series?clamp(st.rpmT||1800,eng.idle,eng.red):st.sync||tg.ice!=='0'?Math.abs(Ow)*OVR[tg.ice!=='0'?tg.ice:'4']/FD*(tg.ice!=='0'?1:0):0;E=Et<1&&st.E<40?0:approach(st.E,Et,dt,shDur*.12)}
      st.E=Math.max(0,E);st.press={I1:st.dI1,I2:Math.abs(st.dI2),I3:Math.abs(st.dI3)};
      st.w={E:st.E,H:-st.E*kH,M,CE:M*c,CI:-M*Ncm/Nci,gI2:-st.E/rI2,gI4:-st.E/rI4,gE1:-M/rE1,gE2:-M/rE2,O:Ow,D:Dw};st.T=st.E;
      st.pawl=approach(st.pawl,pos==='P'?1:0,dt,.3);
      st.modeTxt=pos==='P'?'Park':pos==='N'?'Neutral':pos==='R'?'EV reverse · motor 1st':st.series?'Series · engine → HSG → battery, e-motor drives':st.sync&&st.hold?'Torque fill held · e-motor alone drives while the HSG matches engine speed':st.shifting&&st.ice!=='0'?'Shifting · releasing engine dog':st.shifting&&tg.ice!=='0'?'Shifting · HSG matching engine speed':st.ice==='0'?(st.E>50?'Engine stopping':`EV · motor gear ${st.ev==='0'?'changing':st.ev}`):`Hybrid · engine gear ${st.ice} + motor gear ${st.ev}`;if(st.warn)st.modeTxt+=' · '+st.warn},
    steadyRpm:(spd,thr,eng)=>{const p=pick(spd,thr,eng);return p.ice==='0'?0:wheelOf(spd,eng)*OVR[p.ice]},
    wheelTq(st){if(!isDrive(st.pos))return 0;const eng=st.eng,mw=Math.max(1,Math.abs(st.w.M)*TAU/60),tm=Math.min(eng.mNm,eng.mKW*1000/mw)*(st.ev==='2'?EVR[2]:EVR[1]);return tm+(st.ice!=='0'?eng.tq(st.E)*OVR[st.ice]:0)},
    readouts(st){const w=st.w;return[['Engine',fmt(w.E)],['HSG',fmt(w.H)],['E-motor',fmt(w.M)],['Traction shaft',fmt(w.O)],['Driveshafts (wheel rpm)',fmt(w.D)+(Math.abs(w.D)>1?(w.D>0?' fwd':' rev'):''),'big'],['Road speed, est.',(Math.abs(w.D)*TAU*st.eng.tyre*60/1000).toFixed(0)+' km/h'],
      ['Gears engaged',`Engine ${st.ice==='0'?'–':st.ice} · motor ${st.ev==='0'?'–':st.ev}`],['Wheel torque at full power, est.',fmt(this.wheelTq(st))+' Nm','big'],['Mode',st.modeTxt,'txt']]},
    bars(st){return[['I1 (eng → motor path)',st.dI1||0],['I2 (engine 2nd/4th)',Math.abs(st.dI2||0),st.dI2<-.5?'2nd':st.dI2>.5?'4th':'open'],['I3 (motor 1st/2nd)',Math.abs(st.dI3||0),st.dI3<-.5?'1st':st.dI3>.5?'2nd':'open'],['Engine',st.E>50?1:0,st.E>50?'on':'off']]},
    cmpNote:st=>st.modeTxt,
    flowText(st){if(!isDrive(st.pos))return{steps:['Stopped'],key:[],note:st.pos==='P'?'The park pawl locks the traction shaft.':'Nothing is driving.'};
      const ev=st.ev==='2'?'2nd':'1st',ice=st.ice;
      if(st.series)return{steps:['Engine','HSG','Battery','E-motor','Traction shaft','Final drive','Driveshafts'],key:['HSG','E-motor'],note:'Series mode. Both engine dogs are open, so the engine is not connected to the wheels. It only turns the HSG, which makes electricity. The e-motor drives the car. The engine speed is free: set it with the rpm target.'};
      if(st.sync)return{steps:['Battery','HSG','Engine speed matched','Dog clutch slides in'],key:['HSG'],note:'With the old dog released, the HSG spins the engine to exactly the speed of the next gear. Only then does the dog slide in: no clutch, no synchroniser. The e-motor keeps driving the wheels meanwhile, so there is no gap in drive.'};
      if(ice==='0')return{steps:['Battery','E-motor',`Motor ${ev} gear`,'I3 dog','Traction shaft','Final drive','Driveshafts'],key:['E-motor','I3 dog'],note:'All-electric. The car always pulls away like this; the engine is stopped and disconnected because both of its dog clutches are open.'};
      const path=ice==='1'||ice==='3'?['Engine','I1 dog','Idler',`Motor ${ev} gear`,'I3 dog']:['Engine',`Engine ${ice==='2'?'2nd':'4th'} gear`,'I2 dog'];
      return{steps:[...path,'+ E-motor','Traction shaft','Final drive','Driveshafts'],key:['I1 dog','I2 dog','+ E-motor'],note:ice==='1'||ice==='3'?`Engine ${ice==='1'?'1st':'3rd'} has no gear of its own: I1 couples the engine to the e-motor shaft, so engine and motor share the motor's ${ev} gear. That's why it can only be used together with that motor gear.`:`The engine drives through its own ${ice==='2'?'2nd':'4th'} gear while the e-motor adds torque through its ${ev} gear. Two separate paths, two ratios, added together on the traction shaft.`}},
    flowPaths:st=>{if(!isDrive(st.pos))return[];const o=['oshaft','fp','fring','diff','axL'],m2=st.ev==='2',mg=[m2?'m2':'m1',m2?'gm2':'gm1'];
      const ev=['em','mshaft',...mg,'I3',...o],P=[];
      if(st.series)return[ev,['damper','eshaft','eh','hg','hshaft','hsg'],['diff','axR']];
      if(st.sync)return[ev,['hsg','hshaft','hg','eh','eshaft','damper'],['diff','axR']];
      if(st.ice==='1'||st.ice==='3')P.push(['damper','eshaft','I1','ce','ci','cm','mshaft',...mg,'I3',...o],['em','mshaft']);
      else if(st.ice==='2'||st.ice==='4')P.push(['damper','eshaft',st.ice==='2'?'e2':'e4',st.ice==='2'?'g2':'g4','I2',...o],['em','mshaft',...mg,'I3','oshaft']);
      else P.push(ev);
      return[...P,['diff','axR']]},
    flowParts:st=>{if(!isDrive(st.pos))return st.pos==='P'?['park','pawl']:[];const p=['oshaft','fp','fring','diff','axL','axR','em','mshaft','I3',st.ev==='2'?'m2':'m1',st.ev==='2'?'gm2':'gm1'];
      if(st.sync)p.push('hsg','hshaft','eh','hg','eshaft','damper');
      if(st.ice==='1'||st.ice==='3')p.push('damper','eshaft','I1','ce','ci','cm');if(st.ice==='2'||st.ice==='4')p.push('damper','eshaft','I2',st.ice==='2'?'e2':'e4',st.ice==='2'?'g2':'g4');return p},
    chart:{cols:['I1','I2','I3','Engine','E-motor'],rows:[['EV 1','','','1st','Off','Drives (1st)'],['EV 2','','','2nd','Off','Drives (2nd)'],['ICE 1','●','','1st','Shares motor 1st','Drives (1st)'],['ICE 2','','left','1st or 2nd','2nd','Drives'],['ICE 3','●','','2nd','Shares motor 2nd','Drives (2nd)'],['ICE 4','','right','1st or 2nd','4th','Drives'],['Series','','','','Charges via HSG','Drives']],
      cur:st=>st.series?'Series':st.ice==='0'?(st.ev==='2'?'EV 2':'EV 1'):'ICE '+st.ice},
    spec:eng=>({gears:'4 engine + 2 motor gears (dog box)',spread:(OVR[1]/OVR[4]).toFixed(2)+':1',low:OVR[1].toFixed(1)+':1 (engine 1st)',top:OVR[4].toFixed(2)+':1 (engine 4th)',drop:'none felt (e-motor fills the gap)'}),
    frame(v,st){for(const q of sleeves){const p=q.id==='I2'?(st.dI2||0):(st.dI3??-1);q.rt.o.position.x=q.rt.base.x+q.rt.ex.x*v.expl+p*.24}v.pawl.rotation.x=lerp(.32,0,st.pawl)},
    steps:[['Transaxle','Gearbox and differential in one case, beside a transverse engine, driving the front wheels. Try the other layouts on the Build a car page.'],['No clutch, no synchros','Dog clutches are toothed rings that either lock solid or are fully open. They are tiny and nearly frictionless, but they only engage when both sides turn at exactly the same speed.'],
      ['The HSG is the synchroniser','The small starter-generator is geared to the engine. Before each shift it speeds the engine up or slows it down to the next gear\'s speed, then the dog slides in.'],
      ['Always pulls away on electricity','There is no clutch to slip, so the engine can\'t start the car moving. The e-motor does, in its 1st gear, and keeps driving during every engine shift.'],
      ['Engine 1st and 3rd borrow motor gears','Only 2nd and 4th are the engine\'s own gears. For 1st and 3rd, dog I1 couples the engine onto the e-motor shaft, so both share the motor\'s 1st or 2nd gear.']],
    note:'Renault publishes the principle (four engine gears, two e-motor gears, dog clutches without synchronisers, the HSG matching speeds, 15 combinations, motor 1st to about 75 km/h and 2nd to about 160 km/h) and the Symbioz 160 ratings: 1.8-litre engine 109 hp and 172 Nm, 36 kW / 205 Nm e-motor, 15 kW HSG. The shaft layout here follows published descriptions of its three dog clutches (I1 and I2 either/or; I3 selecting the motor gear; engine 1st working through an electric gear), but Renault does not publish tooth counts or ratios, so the gear sizes, ratios and the shift strategy are estimates.'};
}
