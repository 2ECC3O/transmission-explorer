import * as THREE from 'three';
import {TAU, clamp, fmt} from '../util.js';
import {Mt, MAT} from '../render/materials.js';
import {at, ringM, polar, meshPhase, ringPhase} from '../render/geometry.js';
import {part, gear, pack, shaft, addEx} from '../render/parts.js';
import {label} from '../render/view.js';
import {dogPack} from './shared.js';
import {CENTRE, solveDrive, lockFrac} from '../drivetrain.js';
import {wheelOf, approach} from './continuous.js';

/* ---- Centre differential and coupling for all-wheel drive, with a centre locker ---- */
const KEY={Open:'open',Torsen:'torsen',Viscous:'viscous','Clutch coupling':'haldex'},CAP=1500,TIN=3000,Zs=28,Zr=42,Zp=7;
export function buildAWD(v){
  const AX=[0,0],RS=[-3.3,0],exA=x=>[x*.5,0,0],exR=x=>[x*.5,-3,0],up=y=>new THREE.Vector3(0,y,0),x0=0;
  shaft(v,'in','Input shaft','Comes from the gearbox. It is splined to the planetary carrier, or, in the coupling modes, goes straight on to the front shaft.',AX,-5.4,-.5,.3,'CI',exA(-3.5));
  const R=1.5,m=2*R/Zr,rp=Zp*m/2,rs=Zs*m/2,a=(Zs+Zp)*m/2,x=.4,ex=exA(x);
  const sun=gear(v,'cdiff','Centre differential (planetary)','A planetary gearset used as a centre differential. The input drives the carrier. The sun goes to the front axle and the ring to the rear. Because the sun is the smaller gear, it takes 40% of the torque and the ring 60%, with the speed difference taken up by the planets turning.',{N:Zs,r:rs,c:AX,x,w:.5,key:'FS',mat:MAT.sun,ex});addEx(v,sun.mesh,-.3);
  const cg=new THREE.Group();cg.position.copy(at(AX,x));for(const dx of[-.3,.3]){const pl=ringM(a+rp*.8,.35,.05,MAT.carrier());pl.position.x=dx;cg.add(pl);v.plates.push({m:pl,x:dx})}
  part(v,'cdiff','Centre differential (planetary)','',cg,{ex});v.spins.push({obj:cg,key:'CI',phase:0});let rph=0;
  for(let k=0;k<3;k++){const cp=polar(a,k*TAU/3),pr=gear(v,'cdiff','Centre differential (planetary)','',{N:Zp,r:rp,parent:cg,local:cp,w:.5,key:'PP',phase:meshPhase(sun,{c:cp,N:Zp})});v.sub.push({m:pr.mesh,x:0,y:cp[0],z:cp[1]});if(!k)rph=ringPhase(pr,Zr)}
  const rg=gear(v,'cdiff','Centre differential (planetary)','',{N:Zr,r:R,ring:R+.12,c:AX,x,w:.5,key:'RR',mat:MAT.ring,phase:rph,ex});addEx(v,rg.mesh,.5);
  // outputs: sun shaft to the front, ring gear to a parallel rear shaft
  shaft(v,'fs','Front output shaft','Splined to the sun gear. It carries drive on to the front axle.',AX,.4,5.2,.3,'FS',exA(3.6));
  const dd0=Math.hypot(RS[0],RS[1]),ro=gear(v,'ro','Rear output gear','Bolted to the ring gear. It drives the rear shaft.',{N:46,r:dd0/2,c:AX,x:1.15,w:.45,key:'RR',hand:1,ex:exA(1.15)});
  const dd=Math.hypot(RS[0],RS[1]);
  const rg2=gear(v,'rg','Rear shaft gear','Driven by the rear output gear.',{N:46,r:dd/2,c:RS,x:1.15,w:.45,key:'RS',hand:-1,phase:meshPhase(ro,{c:RS,N:46}),ex:exR(1.15)});
  shaft(v,'rs','Rear output shaft','Carries drive back to the rear axle.',RS,-1.6,5.2,.3,'RS',exR(2));
  pack(v,'cp','Coupling clutch pack','Plates joined alternately to the front shaft and the rear drive. In a viscous coupling they are sheared through thick fluid and transmit more as the speed difference grows. In a clutch coupling (Haldex type) an electronically controlled pump squeezes them. Either way the rear axle only gets torque once the front slips.',{c:AX,x:.4,r:1.35,outer:'FS',inner:'RR',hubR:.7,ex:exA(.4)});
  dogPack(v,'LK','Centre locker','A dog collar joins the sun and the ring, so the front and rear shafts are forced to the same speed and the planetary can no longer turn. This is the "4WD lock" button, or the part-time 4WD of a truck.',{c:AX,x:2.4,r:1.1,a:'FS',b:'RR',ex:exA(2.6)});
  label(v,'cdiff','Centre diff',at(AX,x).add(up(1.8)),ex);label(v,'cp','Clutch pack',at(AX,.4).add(up(-1.5)),exA(.4));label(v,'LK','Locker',at(AX,2.4).add(up(1.2)),exA(2.6));label(v,'fs','To front axle',at(AX,4.8).add(up(.5)),exA(3.6));label(v,'rs','To rear axle',at(RS,4.8).add(up(.5)),exR(2));label(v,'in','From gearbox',at(AX,-4.6).add(up(.5)),exA(-3.5));
  const mode=st=>st.force&&st.force!=='Auto'?st.force:'Open',isC=st=>mode(st)==='Viscous'||mode(st)==='Clutch coupling',vis=(id,on)=>{v.parts[id]?.meshes.forEach(m=>m.visible=on);v.anchors.forEach(a=>{if(a.id===id)a.minE=on?-1:9})};
  const calc=(st,c)=>{const g=st.x,cs=CENTRE[KEY[mode(st)]],Tin=c.thr*TIN,cF=g.gripF/100*CAP,cR=g.gripR/100*CAP,kap=g.turn/100/9,L=2.7,Rr=kap?1/kap:0,k=Rr?Math.hypot(Rr,L)/Rr:1;
    const r=solveDrive({drive:'A',dF:'open',dR:'open',cen:KEY[mode(st)],lk:{c:!!g.lock,f:false,r:false}},Tin,[cF/2,cF/2,cR/2,cR/2],1000);return{cs,Tin,cF,cR,r,kin:[k,1]}};
  return {key:'awd',fam:'cont',short:'AWD centre',name:'AWD centre differential and coupling',cam:[-8,6,16],target:[0,-.5,0],
    lede:'All-wheel drive needs something between the front and rear axles. Put the front axle on ice and compare an open centre diff, a Torsen, a viscous or clutch coupling and a locked centre. Only the locked and bias-type centres get torque to the axle with grip.',
    positions:['D'],elements:[],modes:['Open','Torsen','Viscous','Clutch coupling'],
    sliders:[{id:'gripF',label:'Front axle grip',min:0,max:100,step:1,val:15,fmt:x=>x+'%'},{id:'gripR',label:'Rear axle grip',min:0,max:100,step:1,val:100,fmt:x=>x+'%'},{id:'turn',label:'Corner tightness',min:0,max:100,step:1,val:0,fmt:x=>x?Math.round(9/(x/100))+' m radius':'Straight'}],
    toggles:[{id:'lock',label:'Lock centre (4WD lock)'}],
    update(v,st,dt,c){const eng=st.eng,k=calc(st,c),Cin=wheelOf(c.v,eng)*3.4,r=k.r,sa=k.cs.sa??.4,fM=(r.w[0]+r.w[1])/2,rM=(r.w[2]+r.w[3])/2,coup=isC(st),lc=st.x.lock?1:coup?0:lockFrac(r.Tf/sa,r.Tr/(1-sa)),D=(fM-rM)*(1-lc);
      let wf,wr;if(coup||lc>=1){wf=Cin*k.kin[0]*fM;wr=Cin*k.kin[1]*rM;if(lc>=1)wf=wr=Cin}else{wf=Cin*k.kin[0]*(1+D*(1-sa));wr=Cin*k.kin[1]*(1-D*sa)}
      st.w={CI:Cin,FS:wf,RR:wr,RS:-wr*46/46,PP:-(wf-Cin)*Zs/Zp*(coup?0:1)};st.E=clamp(Cin,eng.idle,eng.red);st.lc=lc;st.k=k;st.T=k.Tin;st.md=mode(st)+(st.x.lock?'L':'');
      st.press.cp=approach(st.press.cp||0,coup?clamp(Math.abs(wf-wr)/200+(mode(st)==='Clutch coupling'?.2:0),0,1):0,dt,.25);st.press.LK=approach(st.press.LK||0,st.x.lock?1:0,dt,.3);
      st.modeTxt=(st.x.lock?'Locked · ':'')+mode(st)+' · '+(r.Tf+r.Tr<1?'no torque':'front '+Math.round(100-r.rear*100)+'% · rear '+Math.round(r.rear*100)+'%')},
    frame(v,st){const c=isC(st);vis('cdiff',!c);vis('cp',c)},
    steadyRpm:()=>0,cmpNote:st=>st.modeTxt,ratioText:()=>'–',spec:()=>({}),
    readouts(st){const k=st.k||calc(st,{thr:st.thr}),r=k.r,w=st.w;
      return[['Torque into the centre',fmt(k.Tin)+' Nm'],['Front axle torque',fmt(r.Tf)+' Nm','big'],['Rear axle torque',fmt(r.Tr)+' Nm','big'],['Share to the rear',Math.round(r.rear*100)+'%'],['Front shaft speed',fmt(w.FS)+' rpm'],['Rear shaft speed',fmt(w.RR)+' rpm'],['Carrier or input speed',fmt(w.CI)+' rpm'],
        ['Torque not delivered',k.Tin>1?Math.round((1-(r.Tf+r.Tr)/k.Tin)*100)+'%':'0%'],['Binding in this corner',Math.round((st.x.lock?1:st.lc||0)*Math.abs(k.kin[0]-k.kin[1])*100)+'% speed mismatch']]},
    bars(st){const k=st.k||calc(st,{thr:st.thr}),r=k.r;return[['Front axle: grip used',k.cF>0?r.Tf/k.cF:0,Math.round(k.cF>0?r.Tf/k.cF*100:0)+'%'],['Rear axle: grip used',k.cR>0?r.Tr/k.cR:0,Math.round(k.cR>0?r.Tr/k.cR*100:0)+'%'],['Clutch pack',st.press.cp||0],['Locker',st.press.LK||0]]},
    flowText:st=>({steps:['Input shaft',isC(st)?'Coupling clutch pack':'Planetary carrier','Front output (sun)','Rear output (ring)','Rear shaft','Axles'],key:[isC(st)?'Coupling clutch pack':'Planetary carrier'],note:st.x.lock?'The locker joins the front and rear shafts. They turn at one speed, and each axle takes what its grip allows. In a tight corner on tarmac the front axle wants to turn faster than the rear, so the driveline winds up.':{Open:'The planets turn freely, so the planetary always splits torque 40:60, front to rear. The axle with less grip limits both, so the axle with grip gets the same small torque.',Torsen:'Under load the gears jam, so the axle with grip can take up to 2.7 times the torque of the slipping one. Without load it acts like an open diff.',Viscous:'The front axle is driven directly. The rear gets torque only when the plates start to turn at different speeds, so the front has to slip first.','Clutch coupling':'The front axle is driven directly. A controller squeezes the clutch pack when it sees front slip, sending up to half the torque back. It takes a moment to engage.'}[mode(st)]}),
    flowPaths:st=>isC(st)?[['in','cp','fs'],['cp','ro','rg','rs']]:[['in','cdiff','fs'],['cdiff','ro','rg','rs']],
    flowParts:(_,st)=>['in',isC(st)?'cp':'cdiff','fs','ro','rg','rs'],
    chart:{cols:['Open','Torsen','Viscous','Clutch coupling','Locked'],rows:[['Straight, equal grip','40 : 60','40 : 60','Front only until slip','Front only until slip','50 : 50, fixed'],['Front axle on ice','Rear gets only what front gets','Rear up to 2.7 x front','Rear takes over as it slips','Rear takes over, up to 50%','Rear takes all it can use'],['Tight corner on tarmac','Free','Slight drag','Free','Free','Binds and scrubs']],
      cur:st=>{const x=st.x||{};return Math.abs(x.gripF-x.gripR)>35?'Front axle on ice':x.turn>30?'Tight corner on tarmac':'Straight, equal grip'}},
    steps:[['Why a centre differential','In a corner the front axle travels further than the rear, so the two axles must turn at different speeds. A fixed link between them would wind up.'],['Why not always lock it','Locked centres are for loose ground. On tarmac in a tight corner the driveline fights itself and the tyres scrub.'],['Passive and active','A Torsen reacts to torque. A viscous coupling reacts to speed difference. A clutch coupling reacts to a controller. An electric rear axle needs no shaft at all.'],['Try it','Set the front grip low. Compare how much total torque reaches the road in each mode, then press Lock centre.']],
    note:'The 40:60 planetary split and the Torsen 2.7:1 bias are typical of quattro-style systems. The coupling figures (viscous 2.2 Nm per rpm of slip, clutch preload 140 Nm) and the grip numbers are illustrative, not one maker\'s. Tooth counts 28, 42 and 7 are chosen to give the 40:60 split. The coupling modes hide the planetary and show the clutch pack instead.'};
}
