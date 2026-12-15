import * as THREE from 'three';
import {clamp, fmt} from '../util.js';
import {Mt, MAT} from '../render/materials.js';
import {at, ringM, cyl} from '../render/geometry.js';
import {part, spin, gear, pack, shaft} from '../render/parts.js';
import {label} from '../render/view.js';
import {dogPack, finalDrive} from './shared.js';
import {DIFFS, solveDrive, lockFrac, bindFrac} from '../drivetrain.js';
import {wheelOf, approach} from './continuous.js';

/* ---- Differential: open, limited slip, Torsen and locked, with grip and corner controls ---- */
const KEY={Open:'open','Limited slip':'lsd',Torsen:'torsen',Locked:'locked',Auto:'open'},TIN=2400,CAPMAX=1150;
export function buildDiff(v){
  const D=[0,0],CT=[2,-2.6],exA=x=>[x*.5,0,0],exC=x=>[x*.5,-1.2,-3],up=y=>new THREE.Vector3(0,y,0);
  // carrier: a translucent drum that turns with the ring gear
  const car=new THREE.Group();car.add(ringM(1.75,1.62,3.0,Mt(0x8d969f,{transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide}),40));
  const pins=[],pm=MAT.gear();
  car.add(new THREE.Mesh(new THREE.CylinderGeometry(.14,.14,2.4,12),MAT.dark()));
  const pn=new THREE.Group();for(const s of[1,-1]){const g=new THREE.Group(),c=new THREE.Mesh(new THREE.CylinderGeometry(.34,.7,.8,22),pm);c.rotation.z=s>0?Math.PI:0;g.add(c);
    const tk=new THREE.Mesh(new THREE.BoxGeometry(.12,.7,.12),MAT.dark());tk.position.set(.55,0,0);g.add(tk);g.position.y=s*1.0;pn.add(g);pins.push({g,s})}
  car.add(pn);spin(v,car,'D');car.position.copy(at(D,0));
  part(v,'dcase','Differential carrier','Bolted to the ring gear, so it turns at the speed the final drive gives it. It carries the pinion cross-pin round with it. The two driveshafts can turn at different speeds relative to the carrier.',car,{ex:[0,0,3]});
  part(v,'pinions','Differential pinions','Two small bevel gears free to spin on the cross-pin. They carry the carrier\'s torque to both side gears. In a straight line they do not spin on their pin. In a corner they spin, and that is what lets the wheels turn at different speeds. An open diff always gives both wheels equal torque.',pn,{reg:false});
  v.root.add(car);
  const side=(id,name,x,key,dir)=>{const g=new THREE.Mesh(new THREE.CylinderGeometry(.4,1.0,.9,26).rotateZ(dir*Math.PI/2),MAT.gear());g.position.copy(at(D,x));spin(v,g,key);part(v,id,name,'Splined to a driveshaft. Both side gears mesh with both pinions.',g,{ex:exA(x*2.2)})};
  side('sgL','Left side gear',-.7,'L',1);side('sgR','Right side gear',.7,'R',-1);
  shaft(v,'axL','Left driveshaft','Goes out to the left wheel through a CV joint.',D,-4.8,-.9,.3,'L',exA(-4));shaft(v,'axR','Right driveshaft','Goes out to the right wheel.',D,.9,4.8,.3,'R',exA(4));
  finalDrive(v,CT,D,1.0,17,65,'CT',exC,exA);
  // limited slip clutch pack between the carrier and the left shaft
  pack(v,'LSD','Limited-slip clutch pack','Plates splined alternately to the carrier and to a side gear. Springs preload them, and the pinion thrust squeezes them harder as torque rises. The tighter they grip, the more the two wheels are forced to turn together.',{c:D,x:-1.55,r:1.4,outer:'D',inner:'L',hubR:.5,ex:exA(-3.2)});
  dogPack(v,'LK','Locker collar','A dog collar slides across and joins the carrier to the right side gear. Both driveshafts are then forced to turn at the same speed: no speed difference, but the full torque goes to the wheel with grip.',{c:D,x:1.55,r:1.3,a:'D',b:'R',ex:exA(3.2)});
  // Torsen: helical gears in place of bevel pinions
  const tors=new THREE.Group();for(const [y,z,k] of[[1.0,.5,1],[-1.0,-.5,-1]]){const t=gear(v,'tors','Torsen helical gears','Helical gears in place of bevel pinions. Under load a helical gear presses sideways against its housing, and that friction resists a speed difference. The harder the torque, the more it resists: a 3:1 bias means the wheel with grip can take up to three times the torque of the slipping one.',{N:12,r:.55,parent:tors,local:[y,z],w:1.0,key:'TP',hand:k*1})}
  tors.position.copy(at(D,0));part(v,'tors','Torsen helical gears','',tors,{ex:[0,2,0]});v.root.add(tors);
  label(v,'dcase','Carrier',at(D,0).add(up(1.8)),[0,0,3]);label(v,'sgL','Side gear',at(D,-.7).add(up(-1.0)),exA(-1.5));label(v,'pinions','Pinion',at(D,0).add(up(1.0)),[0,0,3]);label(v,'fring','Ring gear',at(D,1.0).add(up(-2.6)),exA(2));label(v,'LSD','Clutch pack',at(D,-1.55).add(up(1.4)),exA(-3.2));label(v,'LK','Locker',at(D,1.55).add(up(1.3)),exA(3.2));label(v,'axL','Left wheel',at(D,-4.6).add(up(.4)),exA(-4));label(v,'axR','Right wheel',at(D,4.6).add(up(.4)),exA(4));
  const mode=st=>st.force&&st.force!=='Auto'?st.force:'Open',show=(id,on)=>{v.parts[id]?.meshes.forEach(m=>m.visible=on);v.anchors.forEach(a=>{if(a.id===id)a.minE=on?-1:9})};
  const calc=(st,c)=>{const g=st.x,d=DIFFS[KEY[mode(st)]],cap=[g.gripL/100*CAPMAX,g.gripR/100*CAPMAX],Tin=c.thr*TIN,kap=g.turn/100/9,del=kap*1.6/2,kin=[1-del,1+del];
    const r=solveDrive({drive:'F',dF:KEY[mode(st)],dR:'open',cen:'open',lk:{}},Tin,[cap[0],cap[1],1e6,1e6],1);return{d,cap,Tin,kin,r,del}};
  return {key:'diff',fam:'cont',short:'Differential',name:'Differential',cam:[-8,7,17],target:[0,0,0],
    lede:'The differential splits the engine\'s torque between the two driven wheels and lets them turn at different speeds in a corner. Drop the grip under one wheel and see why an open diff gets you stuck, and what a limited-slip, Torsen or locked diff does about it.',
    positions:['D'],elements:[],modes:['Open','Limited slip','Torsen','Locked'],
    sliders:[{id:'gripL',label:'Left wheel grip',min:0,max:100,step:1,val:20,fmt:x=>x+'%'},{id:'gripR',label:'Right wheel grip',min:0,max:100,step:1,val:100,fmt:x=>x+'%'},{id:'turn',label:'Corner tightness',min:0,max:100,step:1,val:0,fmt:x=>x?Math.round(9/(x/100)*1)/1+' m radius':'Straight'}],
    update(v,st,dt,c){const eng=st.eng,k=calc(st,c),C=wheelOf(c.v,eng),w=k.r.w,L=C*k.kin[0]*w[0],R=C*k.kin[1]*w[1],m=mode(st);
      st.w={D:C,L,R,CT:-C*65/17,PN:(L-R)/2*1.4,TP:(L-R)*.8};st.E=clamp(C*3.4,eng.idle,eng.red);
      st.press.LSD=approach(st.press.LSD||0,m==='Limited slip'?bindFrac(k.d,k.Tin):0,dt,.3);st.press.LK=approach(st.press.LK||0,m==='Locked'?1:0,dt,.3);
      st.T=k.Tin;st.k=k;st.md=m;st.modeTxt=m+' diff · '+(k.Tin<1?'no torque':fmt(k.r.T[0])+' Nm left, '+fmt(k.r.T[1])+' Nm right')},
    frame(v,st){const m=mode(st);pins.forEach(p=>p.g.rotation.y=p.s*(v.ang.PN||0));show('pinions',m!=='Torsen');show('tors',m==='Torsen');show('LSD',m==='Limited slip');show('LK',m==='Locked')},
    steadyRpm:()=>0,cmpNote:st=>st.modeTxt,ratioText:()=>'–',spec:()=>({}),
    readouts(st){const k=st.k||calc(st,{thr:st.thr}),T=k.r.T,w=st.w,lost=k.Tin>1?Math.max(0,1-(T[0]+T[1])/k.Tin):0,lo=Math.min(T[0],T[1]),hi=Math.max(T[0],T[1]);
      return[['Torque into the diff',fmt(k.Tin)+' Nm'],['Left wheel torque',fmt(T[0])+' Nm','big'],['Right wheel torque',fmt(T[1])+' Nm','big'],['Left wheel speed',fmt(w.L)+' rpm'],['Right wheel speed',fmt(w.R)+' rpm'],['Carrier speed',fmt(w.D)+' rpm'],
        ['Torque not delivered',Math.round(lost*100)+'%'],['Grip wheel ÷ slipping wheel',lo>1?(hi/lo).toFixed(1)+' : 1':'–'],['Binding in this corner',Math.round(bindFrac(k.d,k.Tin)*Math.abs(k.kin[0]-k.kin[1])*100)+'% speed mismatch']]},
    bars(st){const k=st.k||calc(st,{thr:st.thr}),T=k.r.T;return[['Left wheel: grip used',k.cap[0]>0?T[0]/k.cap[0]:0,Math.round(k.cap[0]>0?T[0]/k.cap[0]*100:0)+'%'],['Right wheel: grip used',k.cap[1]>0?T[1]/k.cap[1]:0,Math.round(k.cap[1]>0?T[1]/k.cap[1]*100:0)+'%'],['Locking effect',lockFrac(T[0],T[1])],['Clutch pack',st.press.LSD||0],['Locker',st.press.LK||0]]},
    flowText:st=>({steps:['Driveshaft from gearbox','Final drive pinion','Ring gear and carrier','Pinions','Side gears','Driveshafts','Wheels'],key:['Pinions'],note:{Open:'The pinions can turn on their pin, so the carrier\'s torque always splits equally. The wheel with less grip decides how much torque both wheels get.','Limited slip':'The clutch pack drags the two side gears towards the same speed. The spinning wheel is slowed and the wheel with grip gets some extra torque, up to the pack\'s limit.',Torsen:'Under load the helical gears jam against each other, so they refuse to let the wheels turn at very different speeds. The grip wheel can take up to the bias ratio times the torque of the slipping one.',Locked:'The collar ties the carrier to the right side gear, so the pinions cannot turn. Both wheels turn together and the grip wheel takes all the torque it can use. In a corner on tarmac this makes the car resist turning.'}[mode(st)]}),
    flowPaths:()=>[['fp','fring','dcase','sgL','axL'],['dcase','sgR','axR']],
    flowParts:()=>['fp','fring','dcase','pinions','tors','sgL','sgR','axL','axR'],
    chart:{cols:['Open','Limited slip','Torsen','Locked'],rows:[['Straight, equal grip','50 / 50','50 / 50','50 / 50','50 / 50'],['One wheel on ice','Stuck: both get the ice wheel\'s torque','Some extra to the grip wheel','Up to 3 x the ice wheel','Grip wheel gets everything it can use'],['Tight corner on tarmac','Free','Slight drag','Slight drag','Binds, hops, scrubs tyres']],
      cur:st=>{const x=st.x||{};return Math.abs(x.gripL-x.gripR)>35?'One wheel on ice':x.turn>30?'Tight corner on tarmac':'Straight, equal grip'}},
    steps:[['Why a diff at all','In a corner the outer wheel travels further than the inner one, so it has to turn faster. A solid axle would drag one tyre.'],['Equal torque, not equal speed','An open diff gives both wheels the same torque. That is fine until one wheel loses grip: it then limits the torque on both.'],['Three ways to fight that','A clutch pack, helical gears that jam under load (Torsen), or a locker that joins the two sides. Switch between them with one wheel on ice.'],['The price of locking','A locked diff in a tight corner on grippy ground makes the tyres scrub. Raise the corner tightness with the Locked diff and watch the binding readout.']],
    note:'The torque split is a simple model: each wheel can carry its grip times its share of the car\'s weight, and the diff type decides how much extra the wheel with more grip can take. The 3:1 Torsen bias and the clutch preload (200 Nm plus 30% of input torque) are typical, not one maker\'s figures. Final drive teeth 17 and 65 are illustrative. Wheel speeds include a simple spin model for the slipping wheel.'};
}
