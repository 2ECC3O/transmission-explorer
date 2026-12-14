import * as THREE from 'three';
import {TAU} from '../util.js';
import {Mt, MAT} from '../render/materials.js';
import {at, cyl, ringM, meshPhase} from '../render/geometry.js';
import {part, spin, gear, pack} from '../render/parts.js';
import {label} from '../render/view.js';

export const dist2=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const toward=(a,d,dy,dz)=>{const L=Math.hypot(dy,dz);return[a[0]+d*dy/L,a[1]+d*dz/L]};
export function dogPack(v,id,name,info,{c,x,r,a,b,ex}){
  const g=new THREE.Group();g.position.copy(at(c,x));
  const mk=(key,dir)=>{const grp=new THREE.Group();const base=ringM(r,r-.3,.14,MAT.steel(),40);grp.add(base);
    for(let i=0;i<10;i++){const t=new THREE.Mesh(new THREE.BoxGeometry(.16,.22,.2),base.material);const h=new THREE.Group();t.position.set(dir*.15,r-.15,0);h.add(t);h.rotation.x=i*TAU/10;grp.add(h)}
    spin(v,grp,key);return grp};
  const ga=mk(a,1),gb=mk(b,-1);ga.position.x=-.18;g.add(ga,gb);
  part(v,id,name,info,g,{ex});v.dogs[id]={gb};
}
export function motorUnit(v,id,name,info,{c,x,len,R,key,ex,lab,labY}){
  const g=new THREE.Group();g.position.copy(at(c,x));
  g.add(ringM(R,R*.74,len,Mt(0xb87333,{metalness:.7,roughness:.4,transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide}),48));
  const rot=cyl(R*.66,len*.96,Mt(0x7c8794),36);const sp=new THREE.Mesh(new THREE.BoxGeometry(len*.96,.07,R*.32),MAT.dark());sp.position.y=R*.66;rot.add(sp);spin(v,rot,key);g.add(rot);
  part(v,id,name,info,g,{ex});label(v,id,lab||name,at(c,x).add(new THREE.Vector3(0,labY??R,0)),ex);
}
export function pumpAt(v,c,x,ex){const p=new THREE.Group();p.add(ringM(1.7,.35,.35,MAT.dark()));for(let i=0;i<7;i++){const t=new THREE.Mesh(new THREE.BoxGeometry(.38,.2,.2),MAT.piston());const h=new THREE.Group();t.position.y=.75;h.add(t);h.rotation.x=i*TAU/7;p.add(h)}
  p.position.copy(at(c,x));spin(v,p,'E');part(v,'pump','Oil pump','Driven at engine speed. It supplies the pressurised ATF that the valve body sends to the clutches and brakes.',p,{ex})}
export function finalDrive(v,CT,D,xFd,Np,Nr,ctKey,exC,exD,pre){
  const dd=dist2(CT,D),m=2*dd/(Np+Nr);
  const fp=gear(v,'fp','Final drive pinion','Drives the differential ring gear for the final reduction.',{N:Np,r:Np*m/2,c:CT,x:xFd,w:.55,key:ctKey,hand:-1,ex:exC(xFd),phase:pre||0});
  gear(v,'fring','Final driven gear','Bolted to the differential case.',{N:Nr,r:Nr*m/2,c:D,x:xFd,w:.55,key:'D',hand:1,phase:meshPhase(fp,{c:D,N:Nr}),ex:exD(xFd)});
  label(v,'fring','Final drive',at(D,xFd).add(new THREE.Vector3(0,-Nr*m/2-.1,0)),exD(xFd));
}

// P2 hybrid front end that replaces the torque converter: flywheel, K0 disconnect clutch, and a motor whose rotor sits on the input shaft.
export function p2Module(v,c,exA){
  const fly=new THREE.Group();fly.add(ringM(2.45,.55,.28,MAT.dark(),48));
  for(let i=0;i<8;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(.3,.18,.18),MAT.piston());const h=new THREE.Group();b.position.y=2.1;h.add(b);h.rotation.x=i*TAU/8;fly.add(h)}
  fly.position.copy(at(c,-2.9));spin(v,fly,'E');
  part(v,'damper','Flywheel and damper','Bolted to the crankshaft. A dual-mass flywheel smooths the engine pulses before they reach the K0 clutch.',fly,{ex:exA(-2.9)});
  label(v,'damper','Flywheel',at(c,-2.9).add(new THREE.Vector3(0,2.5,0)),exA(-2.9));
  pack(v,'K0','K0 disconnect clutch','Joins the engine to the motor. Open: the engine is stopped and the car runs on the motor alone. Closed: the engine drives the gearbox, with or without motor assist, and the motor can charge the battery.',{c,x:-2.0,r:1.45,outer:'E',inner:'IN',hubR:.6,ex:exA(-2.0)});
  label(v,'K0','K0 clutch',at(c,-2.0).add(new THREE.Vector3(0,-1.5,0)),exA(-2.0));
  motorUnit(v,'motor','Electric motor (P2)','Sits where the torque converter would be, with its rotor on the input shaft. It can launch the car, add torque to the engine, start the engine through K0 and recover energy when braking.',{c,x:-.7,len:1.5,R:1.95,key:'IN',ex:exA(-.7),lab:'Electric motor',labY:-2.05});
}
// motor torque: constant up to its base speed, then constant power
export const motorNm=(kW,nm,rpm)=>{const base=kW*9549/nm;return rpm<=base?nm:kW*9549/Math.max(rpm,1)};
