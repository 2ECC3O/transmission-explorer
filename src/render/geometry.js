import * as THREE from 'three';
import {TAU} from '../util.js';

export const at=(c,x)=>new THREE.Vector3(x,c[0],c[1]);
export function gearGeo(N,r,w,hand=0,outer=0){
  const m=2*r/N,p=TAU/N,inner=outer>0,ra=inner?r-m:r+m,rr=inner?r+1.25*m:r-1.25*m;
  const path=inner?new THREE.Path():new THREE.Shape();
  for(let k=0;k<N;k++){const c=k*p;[[rr,c-.27*p],[ra,c-.12*p],[ra,c+.12*p],[rr,c+.27*p]].forEach(([R,a],i)=>{const x=R*Math.cos(a),y=R*Math.sin(a);(k||i)?path.lineTo(x,y):path.moveTo(x,y)})}
  let s=path;
  if(inner){s=new THREE.Shape();s.absarc(0,0,outer,0,TAU,false);s.holes.push(path)}
  else{const hole=(x,y,q)=>{const h=new THREE.Path();h.absarc(x,y,q,0,TAU,true);s.holes.push(h)};hole(0,0,Math.min(.33,rr*.5));
    if(rr>1.3)for(let i=0;i<6;i++){const a=i*TAU/6;hole(Math.cos(a)*rr*.62,Math.sin(a)*rr*.62,rr*.17)}}
  const g=new THREE.ExtrudeGeometry(s,{depth:w,bevelEnabled:false,steps:hand?4:1,curveSegments:inner?48:10});
  g.translate(0,0,-w/2);g.rotateY(Math.PI/2);
  if(hand){const pos=g.attributes.position,t=Math.tan(.42)*hand/r;
    for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),a=t*x,c=Math.cos(a),sn=Math.sin(a);pos.setY(i,y*c-z*sn);pos.setZ(i,y*sn+z*c)}}
  g.computeVertexNormals();return g;
}
export function cyl(r,len,m,seg=28){const g=new THREE.CylinderGeometry(r,r,len,seg);g.rotateZ(Math.PI/2);return new THREE.Mesh(g,m)}
export function ringM(ro,ri,w,m,seg=48){const s=new THREE.Shape();s.absarc(0,0,ro,0,TAU,false);const h=new THREE.Path();h.absarc(0,0,ri,0,TAU,true);s.holes.push(h);const g=new THREE.ExtrudeGeometry(s,{depth:w,bevelEnabled:false,curveSegments:seg});g.translate(0,0,-w/2);g.rotateY(Math.PI/2);return new THREE.Mesh(g,m)}
export function lathe(pts,m){const g=new THREE.LatheGeometry(pts.map(([r,x])=>new THREE.Vector2(r,x)),64);g.rotateZ(-Math.PI/2);return new THREE.Mesh(g,m)}
const psi=(a,b)=>Math.atan2(b[0]-a[0],-(b[1]-a[1]));   // direction a→b in the cross-section, matches rotation.x
export const polar=(a,ang)=>[a*Math.sin(ang),-a*Math.cos(ang)];
// phase of gear B so a gap meets A's tooth on the line of centres (external mesh)
export function meshPhase(A,B){const ab=psi(A.c,B.c),pA=TAU/A.N,pB=TAU/B.N,fA=(((ab-A.phase)/pA)%1+1)%1;return ab+Math.PI-pB*(.5-fA)}
// phase of an internal ring (centre 0,0) meshing planet P
export function ringPhase(P,Nr){const ph=psi([0,0],P.c),pP=TAU/P.N,fP=(((ph-P.phase)/pP)%1+1)%1;return ph-(TAU/Nr)*(fP+.5)}
