import * as THREE from 'three';
import {TAU} from '../util.js';
import {Mt, MAT} from './materials.js';
import {at, gearGeo, cyl, ringM, lathe} from './geometry.js';
import {label} from './view.js';

export function part(v,id,name,info,obj,{ex=[0,0,0],reg=true}={}){
  const p=v.parts[id]||(v.parts[id]={id,name,info,meshes:[]});
  if(reg){v.roots.push({o:obj,base:obj.position.clone(),ex:new THREE.Vector3(...ex)});v.root.add(obj)}
  obj.traverse(o=>{if(o.isMesh){o.userData.part=id;p.meshes.push(o)}});
  return p;
}
export const spin=(v,obj,key,phase=0)=>{obj.rotation.x=phase;if(key!=='0')v.spins.push({obj,key,phase});return obj};
export function gear(v,id,name,info,o){
  const mesh=new THREE.Mesh(gearGeo(o.N,o.r,o.w||.45,o.hand||0,o.ring||0),(o.mat||MAT.gear)());
  if(o.parent){mesh.position.set(o.x||0,o.local[0],o.local[1]);o.parent.add(mesh);part(v,id,name,info,mesh,{reg:false})}
  else{mesh.position.copy(at(o.c,o.x));part(v,id,name,info,mesh,{ex:o.ex})}
  spin(v,mesh,o.key,o.phase||0);
  return {N:o.N,c:o.local||o.c,phase:o.phase||0,mesh};
}
export function pack(v,id,name,info,{c,x,dir=1,r=1.22,outer,inner,ex,hubR=.42,brake=false}){
  const g=new THREE.Group();g.position.copy(at(c,x));
  const drum=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.95,40,1,true).rotateZ(Math.PI/2),(brake?MAT.bdrum:MAT.drum)());
  const back=ringM(r,hubR+.06,.06,MAT.piston());back.position.x=dir*.47;
  const dg=new THREE.Group();dg.add(drum,back);spin(v,dg,outer);g.add(dg);
  const piston=ringM(r-.1,hubR+.08,.12,MAT.piston());spin(v,piston,outer);g.add(piston);
  const plates=[];
  for(let i=0;i<7;i++){const st=i%2===0;const p=st?ringM(r-.06,hubR+.22,.045,MAT.steel()):ringM(r-.2,hubR,.06,MAT.fric());
    for(let k=0;k<4;k++){const tb=new THREE.Mesh(new THREE.BoxGeometry(.05,.13,.16),p.material);const hh=new THREE.Group();tb.position.y=st?r-.03:hubR-.04;hh.add(tb);hh.rotation.x=k*TAU/4+(st?0:.4);p.add(hh)}
    spin(v,p,st?outer:inner);g.add(p);plates.push({p,st})}
  const hub=cyl(hubR,.95,MAT.gear(),20);spin(v,hub,inner);g.add(hub);
  part(v,id,name,info,g,{ex});
  v.packs[id]={plates,piston,dir,fric:plates.filter(q=>!q.st).map(q=>q.p.material)};
}
export function converter(v,c,x,R,ex,exAx){
  const mk=(id,name,info,obj,dx,key)=>{obj.position.copy(at(c,x));spin(v,obj,key);part(v,id,name,info,obj,{ex:[ex[0]+dx*exAx,ex[1],ex[2]]})};
  const halfTorus=(sgn,r0,r1)=>{const pts=[];for(let i=0;i<=16;i++){const a=i/16*Math.PI;pts.push([(r0+r1)/2-Math.cos(a)*(r1-r0)/2,sgn*Math.sin(a)*.55])}return pts};
  const fins=(n,r0,r1,sgn,m)=>{const g=new THREE.Group();for(let i=0;i<n;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(.5,r1-r0,.03),m);b.position.set(sgn*.25,(r0+r1)/2,0);b.rotation.y=sgn*.25;const h=new THREE.Group();h.add(b);h.rotation.x=i*TAU/n;g.add(h)}return g};
  const cv=new THREE.Group();cv.add(lathe([[.4,-1.15],[R-.25,-1.15],[R,-.9],[R,0]],MAT.cover()));
  for(let i=0;i<6;i++){const s=cyl(.12,.25,MAT.dark(),12);const h=new THREE.Group();s.position.set(-1.25,R-.45,0);h.add(s);h.rotation.x=i*TAU/6;cv.add(h)}
  mk('cover','Converter front cover','Bolted to the engine flexplate, so it always turns at engine speed. It is welded to the impeller, so the two form one sealed, fluid-filled housing.',cv,-5.2,'E');
  const lp=new THREE.Group();lp.add(ringM(R-.35,.5,.08,MAT.piston()));const lf=ringM(R-.4,R-.85,.1,MAT.fric());lf.position.x=-.08;lp.add(lf);
  mk('lockup','Lock-up clutch','A piston plate splined to the turbine. When applied it clamps against the front cover and locks engine and input shaft together, so the converter stops slipping.',lp,-3.9,'T');
  const tu=new THREE.Group();const tm=MAT.tur();tu.add(lathe(halfTorus(-1,.9,R-.25).map(([q,y])=>[q,y-.05]),tm));tu.add(fins(22,1,R-.4,-1,tm));
  mk('turbine','Turbine','Fluid thrown off the impeller strikes the turbine blades and turns it. The turbine is splined to the transmission input shaft.',tu,-2.5,'T');
  const st=new THREE.Group();st.add(ringM(.95,.45,.32,MAT.sta()));const sm=MAT.sta();for(let i=0;i<13;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(.3,.45,.05),sm);b.position.y=1.15;b.rotation.y=.6;const h=new THREE.Group();h.add(b);h.rotation.x=i*TAU/13;st.add(h)}
  mk('stator','Stator','Sits between turbine and impeller on a one-way clutch. At low speed ratio it is held still and redirects the returning fluid, multiplying torque. Near coupling speed it freewheels.',st,-1.3,'ST');
  const im=new THREE.Group();const imm=MAT.imp();im.add(lathe(halfTorus(1,.9,R-.1).map(([q,y])=>[q,y+.05]),imm));im.add(fins(26,1,R-.25,1,imm));im.add(lathe([[.55,.7],[.55,1.25]],MAT.cover()));
  mk('impeller','Impeller (pump)','The rear shell of the converter, driven at engine speed. Its curved vanes fling ATF outward and across into the turbine.',im,-.2,'E');
  label(v,'turbine','Torque converter',at(c,x).add(new THREE.Vector3(0,R*.85,0)),[ex[0]-2.5*exAx,ex[1],ex[2]]);
  v.tcAxisZ=c[1];v.tcExZ=ex[2];
  for(const id of['cover','impeller'])v.parts[id].meshes.forEach(m=>{m.material.clippingPlanes=[v.clipTC]});
}
// The case is lofted through cross-sections [x, [[centre, radius], ...]]. Each section is the outline round its circles.
const N=96;
const ring=([x,circles])=>Array.from({length:N},(_,i)=>{const a=i/N*TAU,cy=Math.cos(a),cz=Math.sin(a);
  const[c,r]=circles.reduce((b,q)=>q[0][0]*cy+q[0][1]*cz+q[1]>b[0][0]*cy+b[0][1]*cz+b[1]?q:b);
  return new THREE.Vector3(x,c[0]+r*cy,c[1]+r*cz)});
export function caseShell(v,sections,{about='',flanges=[],sump,real}={}){
  // real: {mm, ref:[mm, units], span:[x0,x1], src}. Assembled, the model is squeezed along the shafts to this length (applyExplode).
  if(real){const{mm,ref,span=[sections[0][0],sections[sections.length-1][0]],src}=real;v.fit=mm*ref[1]/ref[0]/(span[1]-span[0]);v.real={mm,unitsPerMm:ref[1]/ref[0],span};
    about+=` Assembled, it is drawn about ${mm} mm long (${src}); exploding it spreads the parts out.`}
  const g=new THREE.Group(),m=v.caseM=new THREE.MeshStandardMaterial({color:0xb7bcc0,metalness:.55,roughness:.6,side:THREE.DoubleSide});
  const rings=sections.map(ring),add=(geo)=>{const o=new THREE.Mesh(geo,m);g.add(o);return o};
  const surf=(pts,idx)=>{const geo=new THREE.BufferGeometry().setFromPoints(pts);geo.setIndex(idx);geo.computeVertexNormals();add(geo)};
  const seq=[...Array(N).keys()];
  rings.slice(1).forEach((r,k)=>surf([...rings[k],...r],seq.flatMap(i=>{const j=(i+1)%N;return[i,j,N+i,j,N+j,N+i]})));
  const last=rings[rings.length-1],mid=last.reduce((s,p)=>s.add(p),new THREE.Vector3()).divideScalar(N);
  surf([...last,mid],seq.flatMap(i=>[i,(i+1)%N,N])); // closed at the far end, open at the engine end
  const tube=(pts,r,closed)=>{const c=new THREE.CurvePath();for(let i=0;i<pts.length-(closed?0:1);i++)c.add(new THREE.LineCurve3(pts[i],pts[(i+1)%pts.length]));add(new THREE.TubeGeometry(c,closed?N*2:pts.length*8,r,8,closed))};
  flanges.forEach(k=>{tube(rings[k],.13,true);for(let i=0;i<N;i+=8){const b=cyl(.17,.45,m,10);b.position.copy(rings[k][i]);g.add(b)}});
  for(let i=6;i<N;i+=12)tube(rings.slice(1,-1).map(r=>r[i]),.07,false); // cast ribs
  if(sump){const[x0,x1,y,w]=sump,p=add(new THREE.BoxGeometry(x1-x0,.65,w));p.position.set((x0+x1)/2,y,0);
    const lip=add(new THREE.BoxGeometry(x1-x0+.35,.12,w+.35));lip.position.set((x0+x1)/2,y+.33,0)}
  v.case=g;part(v,'case','Transmission case','The aluminium housing holds the shaft bearings and the ATF, with the bell housing at the engine end. '+about,g,{ex:[0,9,-6]});
  return g;
}
// Longitudinal (rear-drive) case: wide bell, stepped barrel, narrow tail housing, flat oil pan underneath.
export function rwdCase(v,outX,about,len){
  const c=[0,0],s=(x,r)=>[x,[[c,r]]];
  caseShell(v,[s(-3,3.85),s(-2.3,3.8),s(-.4,3.05),s(.5,2.45),s(3.5,2.35),s(outX-2.2,2.15),s(outX-.2,1.85),s(outX+.6,1.75),s(outX+1.9,.95)],
    {about,flanges:[0,3,6],real:{...len,ref:[449,7.7],span:[-3,outX+2.48]},sump:[.7,outX-1.4,-2.55,3.3]});
}
// Transverse (front-drive) transaxle: bell and differential bulge at the engine end, stepping down to the end cover.
export function fwdCase(v,{main,diff,bell,diffEnd,x1},about,len){
  // 197 mm input-to-differential distance (published for the 9HP, assumed for the others) sets the scale
  const ref=[197,Math.hypot(bell.c[0]-diff[0][0],bell.c[1]-diff[0][1])];
  const all=[...main,diff],face=[[bell.c,bell.r+.2],[diff[0],diff[1]*.85]],end=main.map(([c,r])=>[c,r*.8]);
  caseShell(v,[[bell.x0,face],[bell.x0+.3,face],[bell.x1,all],[diffEnd,all],[diffEnd+1,main],[x1-.6,main],[x1,end]],{about,flanges:[0,2,5],real:{...len,ref}});
}
export const addEx=(v,o,dx)=>{const r=v.roots.find(q=>q.o===o);if(r)r.ex.x+=dx};
export function shaft(v,id,name,info,c,x0,x1,r,key,ex,lab){
  const s=cyl(r,x1-x0,MAT.shaft());s.position.copy(at(c,(x0+x1)/2));const st=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,.05,r*.6),MAT.dark());st.position.y=r;s.add(st);
  spin(v,s,key);part(v,id,name,info,s,{ex});if(lab)label(v,id,lab[0],at(c,lab[1]).add(new THREE.Vector3(0,r,0)),ex);
}
export function axles(v,c,xl,xr,xd,ex){
  for(const [id,x0,x1] of[['axL',xl,xd-.4],['axR',xd+.6,xr]]){const g=new THREE.Group();g.add(cyl(.24,x1-x0,MAT.shaft(),20));
    const j=new THREE.Mesh(new THREE.SphereGeometry(.5,20,14),MAT.dark());j.scale.set(1.4,1,1);j.position.x=(id==='axL'?-1:1)*(x1-x0)/2;g.add(j);
    const s=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,.05,.16),Mt(0xff3b30,{metalness:.2,roughness:.5}));s.position.y=.24;g.add(s);
    g.position.copy(at(c,(x0+x1)/2));spin(v,g,'D');part(v,id,'Driveshaft (half shaft)','Splined into the differential side gear. It carries drive out through a CV joint to a front wheel. In this model the wheels turn at driveshaft rpm.',g,{ex:[ex[0]+((x0+x1)/2-xd)*.4,ex[1],ex[2]]})}
  label(v,'axL','Driveshaft',at(c,xl+.6).add(new THREE.Vector3(0,.5,0)),[ex[0]+(xl-xd)*.4,ex[1],ex[2]]);
  const dc=new THREE.Group();const b=new THREE.Mesh(new THREE.SphereGeometry(.95,28,18),MAT.gear());b.scale.set(1.25,1,1);dc.add(b);
  for(const s of[-1,1]){const pg=new THREE.Mesh(new THREE.ConeGeometry(.38,.4,14),MAT.dark());pg.position.y=s*.55;pg.rotation.z=s>0?0:Math.PI;dc.add(pg)}
  dc.position.copy(at(c,xd+.9));spin(v,dc,'D');part(v,'diff','Differential','Turns with the final driven gear. Its bevel gears split torque between the left and right driveshafts and let them turn at different speeds in corners.',dc,{ex});
}
export function pawlAt(v,pos,ex){
  const p=new THREE.Group();const b=new THREE.Mesh(new THREE.BoxGeometry(.3,.22,1.5),MAT.dark());b.position.z=.75;const t=new THREE.Mesh(new THREE.BoxGeometry(.3,.3,.18),MAT.dark());t.position.set(0,.15,1.25);p.add(b,t,cyl(.14,.4,MAT.piston(),12));
  p.position.copy(pos);part(v,'pawl','Park pawl','A spring-loaded lever moved by the shift cable. In P its tooth drops into the park gear and locks the output, and through it the wheels.',p,{ex});
  label(v,'pawl','Park pawl',pos.clone(),ex);return p;
}
