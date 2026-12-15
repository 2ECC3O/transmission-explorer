import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

/* 3D drivetrain for the Build a car page. Same layout and numbers as the 2D view, drawn with plain boxes and cylinders:
   wheels spin with each tyre's own speed, shafts thicken and glow with torque, the battery fills with its state of charge. */
const M=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.55,metalness:.3,...o});
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export function makeCar3D(stage){
  const r=new THREE.WebGLRenderer({antialias:true,alpha:true});r.setPixelRatio(Math.min(devicePixelRatio,2));stage.prepend(r.domElement);
  const sc=new THREE.Scene();sc.add(new THREE.HemisphereLight(0xdde6f0,0x20242a,1.2));const dl=new THREE.DirectionalLight(0xffffff,2.2);dl.position.set(-4,9,6);sc.add(dl);
  const cam=new THREE.PerspectiveCamera(38,1,.1,100);cam.position.set(5.6,4.6,5.8);
  const ctl=new OrbitControls(cam,r.domElement);ctl.enableDamping=true;ctl.target.set(0,.3,0);ctl.minDistance=3;ctl.maxDistance=20;
  const grid=new THREE.GridHelper(60,60,0x4a525a,0x2a2f35);sc.add(grid);
  const root=new THREE.Group();sc.add(root);
  new ResizeObserver(()=>{const W=stage.clientWidth,H=stage.clientHeight;if(!W||!H)return;r.setSize(W,H);cam.aspect=W/H;cam.updateProjectionMatrix()}).observe(stage);
  let sig='',wheels=[],nodes={},links=[],bat=null,mot=null,spin=[0,0,0,0];
  const ORANGE=new THREE.Color(0xff8a3c),RED=new THREE.Color(0xff3b30),GREY=new THREE.Color(0x4b5560),BLUE=new THREE.Color(0x4aa3ff),GREEN=new THREE.Color(0x3fb950),AMBER=new THREE.Color(0xe3a81c);

  function build(g){
    root.clear();wheels=[];nodes={};links=[];
    const{L,WP,cfg,mid}=g,pos=n=>L.n[n]||WP[n];
    // body shell
    const shell=new THREE.Mesh(new THREE.BoxGeometry(2.1,.5,4.7),new THREE.MeshStandardMaterial({color:0x8d969f,transparent:true,opacity:.12,roughness:.4}));shell.position.y=.62;root.add(shell);
    const edges=new THREE.LineSegments(new THREE.EdgesGeometry(shell.geometry),new THREE.LineBasicMaterial({color:0x6b7580}));edges.position.copy(shell.position);root.add(edges);
    // wheels
    ['FL','FR','RL','RR'].forEach((n,i)=>{const[x,y]=WP[n],rad=.34,wd=.24,grp=new THREE.Group(),geo=new THREE.CylinderGeometry(rad,rad,wd,28).rotateZ(Math.PI/2);
      const tyre=new THREE.Mesh(geo,M(0x20252b,{roughness:.9,metalness:0}));grp.add(tyre);
      const rim=new THREE.Mesh(new THREE.CylinderGeometry(rad*.6,rad*.6,wd*1.04,20).rotateZ(Math.PI/2),M(0x9aa3ad));grp.add(rim);
      const mark=new THREE.Mesh(new THREE.BoxGeometry(wd*1.08,rad*.14,rad*1.7),M(0xff3b30,{emissive:0x551010}));grp.add(mark);
      const holder=new THREE.Group();holder.position.set(x,rad,-y);holder.add(grp);root.add(holder);wheels.push({grp,tyre,mat:tyre.material,holder})});
    // drivetrain parts
    const BOX={ENG:[1,.3,.5],GB:[.8,.3,.34],FD:[.7,.26,.3],CC:[.5,.26,.3],RD:[L.rl?1.3:.8,.26,.3]};
    for(const n in L.n){const[x,y]=L.n[n],sz=BOX[n]||[.8,.3,.34],mat=M(0x3a424b),m=new THREE.Mesh(new THREE.BoxGeometry(...sz),mat);m.position.set(x,.4,-y);root.add(m);nodes[n]={m,mat}}
    // shafts: a box from one part to the next, sized each frame by the torque it carries
    for(const[a,b,k]of L.l){const pa=pos(a),pb=pos(b),A=new THREE.Vector3(pa[0],a in WP?.34:.4,-pa[1]),B=new THREE.Vector3(pb[0],b in WP?.34:.4,-pb[1]),len=A.distanceTo(B);
      const mat=M(0x4b5560,{emissive:0x000000}),m=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),mat);m.position.copy(A).add(B).multiplyScalar(.5);m.lookAt(B);m.userData={len,k};root.add(m);links.push({m,mat,k,len})}
    // electric parts
    bat=mot=null;
    if(cfg.hy){
      const bp=[-.5,mid?.5:-.45],wire=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.85,.24,.75)),new THREE.LineBasicMaterial({color:0x9aa3ad}));wire.position.set(bp[0],.2,-bp[1]);root.add(wire);
      const fill=new THREE.Mesh(new THREE.BoxGeometry(.82,.22,.72),M(0x3fb950,{emissive:0x104020}));fill.position.set(bp[0],.2,-bp[1]);root.add(fill);bat={fill,y0:.2-.11,h:.22};
      if(cfg.box.type==='hyb'){const ep=L.n.ENG,mp=[-.5,ep[1]-.42],mm=M(0x2f6fb5,{emissive:0x000000}),m=new THREE.Mesh(new THREE.CylinderGeometry(.17,.17,.5,22).rotateZ(Math.PI/2),mm);m.position.set(mp[0],.4,-mp[1]);root.add(m);mot={m,mat:mm}}}
  }

  return{
    // g: {L, WP, cfg, mid, layKey}; car: the live car; dt in seconds
    update(g,car,dt){
      const s=g.layKey+'|'+g.cfg.box.type+(g.cfg.hy?'h':'')+(g.cfg.eng.ev?'e':'');if(s!==sig){sig=s;build(g)}
      const o=car.out,{L,cfg}=g;
      wheels.forEach((w,i)=>{spin[i]-=car.v/(o.rA[i]||.33)*(o.spin?.[i]||1)*dt;w.grp.rotation.x=spin[i];
        const sp=(o.spin?.[i]||1)>1.04;w.mat.emissive.setHex(sp?0x802010:0x000000);const air=g.mu[i]<.05;w.holder.position.y=.34+(air?.12:0)});
      const kindT=k=>k==='all'?Math.abs(o.Tw):k==='F'?Math.abs(o.T[0]+o.T[1]):k==='R'?Math.abs(o.T[2]+o.T[3]):Math.abs(o.T[k]);
      for(const l of links){const T=kindT(l.k),th=.03+clamp(T/6000,0,1)*.1;l.m.scale.set(th,th,l.len);l.mat.color.copy(GREY).lerp(RED,clamp(T/2500,0,1));l.mat.emissive.copy(RED).multiplyScalar(clamp(T/5000,0,.8))}
      const lock={FD:cfg.lk.f,RD:cfg.lk.r,CC:cfg.lk.c};
      for(const n in nodes){const q=nodes[n];q.mat.emissive.setHex(0);q.mat.color.setHex(lock[n]?0x7a2a24:0x3a424b)}
      if(nodes.ENG){const on=cfg.hy&&cfg.box.type==='hyb'?o.hy?.ice:!cfg.eng.ev,q=nodes.ENG;if(on)q.mat.emissive.copy(ORANGE).multiplyScalar(clamp(o.E/6500,.15,1)*.7);if(cfg.eng.ev)q.mat.color.setHex(0x2f6fb5)}
      if(mot){mot.mat.emissive.copy(BLUE).multiplyScalar(clamp(Math.abs(o.hy?.Tm||0)/150,0,1)*.8)}
      if(bat&&o.bat){const soc=clamp(o.bat.soc,.001,1);bat.fill.scale.y=soc;bat.fill.position.y=bat.y0+bat.h*soc/2;
        bat.fill.material.color.copy(soc<.2?RED:soc<.4?AMBER:GREEN);bat.fill.material.emissive.copy(o.bat.P<-500?GREEN:o.bat.P>500?BLUE:RED).multiplyScalar(o.bat.P?.35:0)}
      grid.position.z=car.dist%1;ctl.update();r.render(sc,cam)}
  };
}
