import * as THREE from 'three';
import {TAU, clamp, fmt, isDrive} from '../util.js';
import {Mt, MAT} from '../render/materials.js';
import {ringM, cyl} from '../render/geometry.js';
import {part, spin} from '../render/parts.js';
import {label} from '../render/view.js';
import {LAYOUTS, instTorque, ripple, pistonDrop, stroke} from '../drivetrain.js';
import {layOf} from '../engines.js';
import {approach} from './continuous.js';

/* ---- Four-stroke piston engine, any layout from LAYOUTS ---- */
const R=1,L=3.2,PITCH=2.1,NAMES=Object.fromEntries(Object.entries(LAYOUTS).map(([k,l])=>[l.name,k]));
export function buildEngine(v){
  const up=y=>new THREE.Vector3(0,y,0),slots=[],lerp=THREE.MathUtils.lerp;
  const liners=new THREE.Group(),pistons=new THREE.Group(),rods=new THREE.Group(),valves=new THREE.Group(),crank=new THREE.Group();
  const lm=Mt(0x9aa7b4,{roughness:.3,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide}),pm=()=>Mt(0xc9d0d6,{roughness:.35}),vm=c=>Mt(c,{roughness:.4});
  for(let k=0;k<8;k++){
    const s={k,grp:[]};
    const mk=(parent,o)=>{const g=new THREE.Group();g.add(o);parent.add(g);s.grp.push(g);return g};
    s.liner=mk(liners,new THREE.Mesh(new THREE.CylinderGeometry(.97,.97,4.6,28,1,true),lm));s.liner.children[0].position.y=3.6;
    const pis=new THREE.Mesh(new THREE.CylinderGeometry(.86,.86,1.1,24),pm());s.pm=pis.material;s.pis=mk(pistons,pis);
    s.rod=mk(rods,new THREE.Mesh(new THREE.BoxGeometry(.3,L,.34),Mt(0x8d969f)));
    const iv=new THREE.Mesh(new THREE.CylinderGeometry(.26,.26,.18,12),vm(0x4aa3ff)),ev=new THREE.Mesh(new THREE.CylinderGeometry(.26,.26,.18,12),vm(0xff8a3d));
    s.iv=mk(valves,iv);s.ev=mk(valves,ev);
    const cg=new THREE.Group();crank.add(cg);s.crank=cg;
    const web=new THREE.Mesh(new THREE.BoxGeometry(.36,R+.7,.9),MAT.gear());web.position.y=(R)/2-.1;cg.add(web);
    const pin=cyl(.3,.6,MAT.shaft(),16);pin.position.y=R;cg.add(pin);
    slots.push(s)}
  const main=cyl(.36,13.6,MAT.shaft());crank.add(main);
  spin(v,crank,'E');
  const fly=ringM(2.2,.5,.5,MAT.dark(),48);fly.position.x=7.2;for(let i=0;i<8;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(.3,.2,.2),MAT.piston());const h=new THREE.Group();b.position.y=1.9;h.add(b);h.rotation.x=i*TAU/8;fly.add(h)}spin(v,fly,'E');
  part(v,'block','Cylinders','Each cylinder is a bore with a piston sliding in it. Only the bores the chosen layout uses are shown. V and flat engines put two rows of cylinders at an angle around one crankshaft.',liners,{ex:[0,0,0]});
  part(v,'pistons','Pistons','Gas pressure pushes a piston down on its power stroke. The other three strokes use the crankshaft\'s momentum to push the piston back up. The crown glows just after the spark.',pistons,{ex:[0,0,0]});
  part(v,'rods','Connecting rods','Turn the piston\'s straight line into the crank pin\'s circle. The rod swings from side to side, which is why a piston moves faster in the lower half of the stroke than in the upper.',rods,{ex:[0,0,0]});
  part(v,'valves','Valves','Blue is the intake valve, orange the exhaust. Each opens once in every two crank turns: the camshaft turns at half engine speed. Valve lift is drawn exaggerated.',valves,{ex:[0,0,0]});
  part(v,'crank','Crankshaft','Each crank pin sits at its own angle. Where the pins are set decides the firing order and the gaps between power strokes.',crank,{ex:[0,-2.4,0]});
  part(v,'flywheel','Flywheel','Stores energy from each power stroke and gives it back during the other strokes, which smooths the torque. More cylinders overlap more power strokes, so they need less flywheel.',fly,{ex:[3,0,0]});
  label(v,'pistons','Pistons',new THREE.Vector3(0,4.6,0),[0,2.2,0]);label(v,'crank','Crankshaft',new THREE.Vector3(-5.8,0,0),[0,-2.4,0]);label(v,'flywheel','Flywheel',new THREE.Vector3(7.2,2.3,0),[3,0,0]);label(v,'valves','Valves',new THREE.Vector3(0,6.5,0),[0,3.4,0]);label(v,'rods','Connecting rods',new THREE.Vector3(0,1.8,1),[0,1,0]);
  const lay=st=>{const k=NAMES[st.force]||layOf(st.eng)[0];return LAYOUTS[k]?k:'i4'};
  const fireOrder=k=>LAYOUTS[k].c.map(([,,f],i)=>[f,i+1]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('-');
  const info=(v,st)=>{const k=lay(st),Ls=LAYOUTS[k],deg=((v.ang.E||0)*180/Math.PI%720+720)%720;return{k,Ls,deg,n:Ls.c.length}};
  return {key:'engine',fam:'cont',short:'Engine',name:'Piston engine',cam:[-9,7,24],target:[0,2,0],
    lede:'The engine at the front of every other model here. Pick a layout and watch the four strokes, the valves and the firing order. The torque that leaves the crankshaft is not smooth: it comes in pulses, and the fewer the cylinders the bigger the gaps.',
    positions:['D'],elements:[],modes:['Auto',...Object.values(LAYOUTS).map(l=>l.name)],refreshOnMode:true,
    sliders:[{id:'rpm',label:'Engine speed',min:0,max:7500,step:50,val:1500,fmt:x=>fmt(x)+' rpm'}],
    update(v,st,dt,c){const eng=st.eng,E=clamp(st.x?.rpm??1500,0,eng.red);st.E=approach(st.E,E,dt,.1);st.w={E:st.E,CAM:st.E/2};
      const{k,deg}=info(v,st);st.lay=k;st.md=k;st.degs=deg;st.modeTxt=LAYOUTS[k].name+' · '+(c.thr<.05?'no throttle':Math.round(c.thr*100)+'% throttle')},
    frame(v,st){const{k,Ls,deg}=info(v,st),xs=Math.max(...Ls.c.map(c=>c[0]))+1;
      slots.forEach((s,i)=>{const d=Ls.c[i],on=!!d;s.grp.forEach(g=>g.visible=on);s.crank.visible=on;if(!on)return;
        const[x,bank,fire]=d,beta=bank*Math.PI/180,X=(x-(xs-1)/2)*PITCH,ph=(deg-fire),th=ph*Math.PI/180,sn=Math.sin(th),cs=Math.cos(th),py=R*cs+Math.sqrt(L*L-R*R*sn*sn);
        for(const g of s.grp){g.position.x=X;g.rotation.x=beta}
        s.crank.position.x=X;s.crank.rotation.x=(bank*Math.PI/180)-fire*Math.PI/180;
        const e=v.expl||0;s.pis.children[0].position.y=py+.45+2.2*e; // the bank rotates the wrapper, so move the mesh inside it
        const cy=R*cs,cz=R*sn;s.rod.children[0].position.set(0,(cy+py)/2+1*e,cz/2);s.rod.children[0].rotation.x=Math.atan2(-cz,py-cy);
        const pp=(((ph%720)+720)%720),lift=(a,b)=>pp>a&&pp<b?Math.sin((pp-a)/(b-a)*Math.PI):0;
        s.iv.children[0].position.set(-.35,5.7-lift(360,540)*.5+3.4*e,.0);s.ev.children[0].position.set(.35,5.7-lift(180,360)*.5+3.4*e,0);
        s.pm.emissive.setHex(pp<45?0xff5a1a:0);s.pm.emissiveIntensity=pp<45?1-pp/45:0});
      },
    steadyRpm:()=>0,cmpNote:st=>st.modeTxt,ratioText:()=>'–',spec:()=>({}),
    readouts(st){const k=st.lay||layOf(st.eng)[0],Ls=LAYOUTS[k],n=Ls.c.length,T=st.eng.tq(st.E),thr=st.thr??.3,deg=st.degs||0,Ti=T*thr*instTorque(k,deg);
      return[['Layout',Ls.name],['Cylinders',n+' · firing '+fireOrder(k),'txt'],['Engine speed',fmt(st.E)+' rpm','big'],['Crank angle',Math.round(deg)+'° of 720°'],['Power strokes per turn',(n/2).toFixed(1)],
        ['Mean torque',fmt(T*thr)+' Nm'],['Torque this instant',fmt(Ti)+' Nm','big'],['Ripple, peak to peak',Math.round(ripple(k)*100)+'% of mean'],['Mean piston speed',(2*(layOf(st.eng)[1]||90)/1000*st.E/60).toFixed(1)+' m/s'],['Power',(T*thr*st.E*TAU/60/1000).toFixed(0)+' kW']]},
    bars(st){const k=st.lay||layOf(st.eng)[0],deg=st.degs||0;return LAYOUTS[k].c.map(([,,f],i)=>{const ph=(((deg-f)%720)+720)%720,sname=stroke(deg,f);return['Cylinder '+(i+1),(ph%180)/180,sname]})},
    flowText:()=>({steps:['Fuel and air','Piston','Connecting rod','Crankshaft','Flywheel','Gearbox'],key:['Piston','Crankshaft'],note:'Gas pressure pushes the piston down. The rod turns that push into torque on the crankshaft. Only the power stroke makes torque; compression takes some of it back, which is why the instantaneous torque goes negative at times.'}),
    flowPaths:()=>[['pistons','rods','crank','flywheel']],
    flowParts:()=>['pistons','rods','crank','flywheel'],
    chart:{cols:['Intake valve','Exhaust valve','Piston','Spark'],rows:[['Intake','Open','Closed','Moves down','–'],['Compression','Closed','Closed','Moves up','Fires near the top'],['Power','Closed','Closed','Pushed down','Burning'],['Exhaust','Closed','Open','Moves up','–']],cur:st=>stroke(st.degs||0,0)},
    steps:[['Four strokes, two turns','Intake, compression, power, exhaust. That takes two full turns of the crankshaft, so each cylinder fires once every 720°.'],['Firing order','The crank pins are spaced so the cylinders fire as evenly as possible. An even gap between power strokes makes a smoother engine.'],['Torque comes in pulses','Switch layouts and watch the instantaneous torque. A single-cylinder engine only makes torque a quarter of the time. A V8 always has a cylinder on its power stroke.'],['The flywheel and the damper','They store energy between pulses. The fewer the cylinders, the heavier the flywheel needs to be. This is the job a hybrid starter-generator on the crankshaft does too.']],
    note:'Layouts and firing orders are the usual ones. Cylinder pressure is a simple curve, so the ripple figures are illustrative: the order and the trend are right, the exact percentages are not. For V and flat engines the crank pins are drawn at the angles needed to give the stated firing intervals, not the exact pin offsets of a real crank. Strokes are approximate. Valve lift is exaggerated.'};
}
