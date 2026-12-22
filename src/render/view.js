import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {S} from '../state.js';
import {clamp, NS, LS} from '../util.js';

export function makeView(id,stage,camPos,target){
  const v={id,stage,parts:{},spins:[],anchors:[],roots:[],packs:{},dogs:{},ang:{},W:0,H:0,expl:0,sub:[],plates:[],extra:{},labKey:'txlab:'+id};
  const r=v.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  r.setClearColor(0,0);r.setPixelRatio(Math.min(devicePixelRatio,2));r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;r.localClippingEnabled=true;
  stage.prepend(r.domElement);
  const sc=v.scene=new THREE.Scene();
  sc.environment=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;
  sc.add(new THREE.HemisphereLight(0xdde6f0,0x20242a,.9));
  const l1=new THREE.DirectionalLight(0xffffff,2.2);l1.position.set(-6,14,10);sc.add(l1);
  const l2=new THREE.DirectionalLight(0x9fc4ff,.8);l2.position.set(10,-4,-10);sc.add(l2);
  v.cam=new THREE.PerspectiveCamera(38,1,.1,200);v.cam.position.set(...camPos);
  v.ctl=new OrbitControls(v.cam,r.domElement);v.ctl.target.set(...target);v.ctl.enableDamping=true;v.ctl.minDistance=4;v.ctl.maxDistance=70;
  v.center=new THREE.Vector3(...target);
  v.root=new THREE.Group();sc.add(v.root);
  v.layer=document.createElement('div');v.layer.className='lab';v.svg=document.createElementNS(NS,'svg');v.layer.appendChild(v.svg);stage.appendChild(v.layer);
  v.clipCase=new THREE.Plane(new THREE.Vector3(0,0,-1),-.2);v.clipTC=new THREE.Plane(new THREE.Vector3(0,0,-1),0);
  v.saved={};
  const info=stage.querySelector('.info');info.querySelector('button').addEventListener('click',()=>info.style.display='none');
  v.showInfo=pid=>{const p=v.parts[pid];if(!p)return;info.querySelector('h3').textContent=p.name;info.querySelector('p').textContent=p.info;info.style.display='block'};
  const ray=new THREE.Raycaster(),ptr=new THREE.Vector2();let down=null;
  r.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
  r.domElement.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
    const b=r.domElement.getBoundingClientRect();ptr.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(ptr,v.cam);
    const hit=ray.intersectObjects(v.root.children,true).find(h=>h.object.visible&&h.object.userData.part&&!(h.object.userData.part==='case'&&S.caseMode!=='solid'));
    if(hit)v.showInfo(hit.object.userData.part)});
  const stageRO=new ResizeObserver(()=>{const W=stage.clientWidth,H=stage.clientHeight;if(!W||!H)return;r.setSize(W,H);v.cam.aspect=W/H;v.cam.fov=clamp(38*1.45/(W/H),38,62);v.cam.updateProjectionMatrix();v.W=W;v.H=H;v.anchors.forEach(a=>a.w=0)});
  stageRO.observe(stage);
  return v;
}
export function label(v,id,text,pos,ex=[0,0,0],{minE=-1,maxE=2}={}){
  const el=document.createElement('div');el.className='lb';el.textContent=text;el.title='Drag to move · double-click to reset';v.layer.appendChild(el);
  const ln=document.createElementNS(NS,'line'),dot=document.createElementNS(NS,'circle');dot.setAttribute('r','3');v.svg.append(ln,dot);
  const a={id,el,ln,dot,base:pos.clone(),ex:new THREE.Vector3(...ex),cur:pos.clone(),off:v.saved[id+text]||v.saved[id]||null,minE,maxE,key:id+text,w:0,h:0,sx:0,sy:0,bx:0,by:0,drag:null};
  el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);a.drag={x:e.clientX,y:e.clientY,bx:a.bx,by:a.by,moved:false}});
  el.addEventListener('pointermove',e=>{const d=a.drag;if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.hypot(dx,dy)>3)d.moved=true;if(d.moved)a.off=[d.bx+dx-a.sx,d.by+dy-a.sy]});
  el.addEventListener('pointerup',()=>{const d=a.drag;a.drag=null;if(!d)return;if(d.moved){v.saved[a.key]=a.off;LS.set(v.labKey,v.saved)}else v.showInfo(id)});
  el.addEventListener('dblclick',()=>{a.off=null;delete v.saved[a.key];LS.set(v.labKey,v.saved)});
  v.anchors.push(a);
}
const _p=new THREE.Vector3();
export function layoutLabels(v){
  const W=v.W,H=v.H;if(!W)return;
  _p.copy(v.center).project(v.cam);const cx=(_p.x+1)/2*W,cy=(1-_p.y)/2*H,placed=[];
  for(const a of v.anchors){
    _p.copy(a.cur).project(v.cam);
    const vis=_p.z<1&&Math.abs(_p.x)<1.15&&Math.abs(_p.y)<1.15&&v.expl>=a.minE&&v.expl<=a.maxE;
    a.el.style.display=a.ln.style.display=a.dot.style.display=vis?'':'none';if(!vis)continue;
    const sx=(_p.x+1)/2*W,sy=(1-_p.y)/2*H;a.sx=sx;a.sy=sy;
    const w=a.w||(a.w=a.el.offsetWidth),h=a.h||(a.h=a.el.offsetHeight);
    let bx,by;
    if(a.off){bx=sx+a.off[0];by=sy+a.off[1]}
    else{let dx=sx-cx,dy=sy-cy;const L=Math.hypot(dx,dy)||1;dx/=L;dy/=L;bx=sx+dx*(46+w/2);by=sy+dy*50-14;
      for(let i=0;i<12;i++){const q=placed.find(q=>Math.abs(q.x-bx)<(q.w+w)/2+6&&Math.abs(q.y-by)<(q.h+h)/2+4);if(!q)break;by+=(by>=q.y?1:-1)*(h+6)}}
    if(!a.drag){bx=clamp(bx,w/2+4,W-w/2-4);by=clamp(by,h/2+4,H-h/2-4)}
    placed.push({x:bx,y:by,w,h});a.bx=bx;a.by=by;
    a.el.style.transform=`translate(${(bx-w/2).toFixed(1)}px,${(by-h/2).toFixed(1)}px)`;
    a.ln.setAttribute('x1',sx);a.ln.setAttribute('y1',sy);a.ln.setAttribute('x2',bx);a.ln.setAttribute('y2',by);
    a.dot.setAttribute('cx',sx);a.dot.setAttribute('cy',sy);
  }
}
export function applyCase(v){
  const m=v.caseM;if(!m){applyExplode(v);return}m.clippingPlanes=S.caseMode==='cut'?[v.clipCase]:[];m.transparent=S.caseMode==='xray';m.opacity=S.caseMode==='xray'?.16:1;m.depthWrite=S.caseMode!=='xray';m.needsUpdate=true;
  ['cover','impeller'].forEach(id=>(v.parts[id]?.meshes||[]).forEach(x=>{x.material.clippingPlanes=S.caseMode==='solid'?[]:[v.clipTC];x.material.needsUpdate=true}));
  applyExplode(v);
}
export function applyExplode(v){
  const e=v.expl;for(const r of v.roots)r.o.position.copy(r.base).addScaledVector(r.ex,e);
  const s=THREE.MathUtils.lerp(v.fit??1,1,e);v.root.scale.x=s;v.root.position.x=v.center.x*(1-s); // true length assembled, spread out when exploded
  for(const a of v.anchors){a.cur.copy(a.base).addScaledVector(a.ex,e);a.cur.x=v.root.position.x+a.cur.x*s}
  if(v.tcAxisZ!==undefined)v.clipTC.constant=v.tcAxisZ+v.tcExZ*e;if(v.case)v.case.visible=S.caseMode!=='off'&&e<.35;
}
