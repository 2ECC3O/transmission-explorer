import {spec as zf8pSpec} from './specs/zf8p.js';
import {spec as zf8Spec} from './specs/zf8.js';
import {spec as zf9Spec} from './specs/zf9.js';
import {spec as f10Spec} from './specs/f10.js';
import * as THREE from 'three';
import {TAU, lerp, isDrive} from '../util.js';
import {MAT} from '../render/materials.js';
import {at, cyl, ringM, polar, meshPhase, ringPhase} from '../render/geometry.js';
import {part, spin, gear, pack, converter, rwdCase, fwdCase, addEx, shaft, axles, pawlAt} from '../render/parts.js';
import {label} from '../render/view.js';
import {dogPack, pumpAt, finalDrive, p2Module, motorNm} from './shared.js';
import {planetarySolver} from '../solver.js';

function buildPlanetary(v,P){
  const IN=[0,0],up=y=>new THREE.Vector3(0,y,0),exA=x=>[(x-P.mid)*.85,0,0];
  if(P.hybrid)p2Module(v,IN,exA);else{converter(v,IN,-1.65,2.55,exA(-1.65),1);pumpAt(v,IN,.15,exA(.15))}
  shaft(v,'inshaft','Input shaft','Splined to '+(P.hybrid?'the motor rotor':'the turbine')+'. '+P.inDesc,IN,-1.5,P.inEnd,.24,'IN',[0,3.6,0],['Input shaft',P.inEnd-.4]);
  const apIn=e=>Object.keys(P.ap).filter(p=>P.ap[p].includes(e)).map(p=>p==='R'?'R':p).join(', ');
  P.sets.forEach((g,i)=>{
    const id='gs'+(i+1),R=g.R||1.45,m=2*R/g.Zr,Zp=(g.Zr-g.Zs)/2,rs=g.Zs*m/2,rp=Zp*m/2,a=(g.Zs+Zp)*m/2,n=(g.Zs+g.Zr)%3===0?3:4,x=g.x,ex=exA(x);g.Zp=Zp;
    const info=`Simple planetary gearset ${i+1}: ${g.Zs}-tooth sun, ${n} pinions, ${g.Zr}-tooth ring. ${g.desc}`;
    const sun=gear(v,id,`Planetary gearset ${i+1}`,info,{N:g.Zs,r:rs,c:IN,x,w:.45,key:g.s,mat:MAT.sun,ex});addEx(v,sun.mesh,-.5);
    const cg=new THREE.Group();cg.position.copy(at(IN,x));spin(v,cg,g.c);
    for(const dx of[-.3,.3]){const pl=ringM(a+rp*.75,.45,.05,MAT.carrier());pl.position.x=dx;cg.add(pl);v.plates.push({m:pl,x:dx})}
    part(v,id,`Planetary gearset ${i+1}`,info,cg,{ex});
    let rph=0;for(let k=0;k<n;k++){const cp=polar(a,k*TAU/n);const pr=gear(v,id,`Planetary gearset ${i+1}`,info,{N:Zp,r:rp,parent:cg,local:cp,w:.45,key:'p'+i,phase:meshPhase(sun,{c:cp,N:Zp})});v.sub.push({m:pr.mesh,x:0,y:cp[0],z:cp[1]});if(!k)rph=ringPhase(pr,g.Zr)}
    const rg=gear(v,id,`Planetary gearset ${i+1}`,info,{N:g.Zr,r:R,ring:R+.13,c:IN,x,w:.45,key:g.r,phase:rph,mat:MAT.ring,ex});addEx(v,rg.mesh,.8);
    label(v,id,`Gearset ${i+1}`,at(IN,x).add(up(R+.15)),ex,{maxE:.3});
    label(v,id,`Sun ${i+1}`,at(IN,x).add(up(-rs)),[ex[0]-.5,0,0],{minE:.3});
    label(v,id,`Pinions ${i+1}`,at(IN,x).add(up(a)),[ex[0],a*.5,0],{minE:.3});
    label(v,id,`Ring ${i+1}`,at(IN,x).add(up(R+.1)),[ex[0]+.8,0,0],{minE:.3});
  });
  (P.tubes||[]).forEach(t=>{const m=ringM(t.ro,t.ri,t.x1-t.x0,MAT.shaft(),32);m.position.copy(at(IN,(t.x0+t.x1)/2));spin(v,m,t.key);part(v,t.id,t.name,t.info,m,{ex:exA((t.x0+t.x1)/2)});label(v,t.id,t.label,at(IN,t.lx).add(up(t.ro)),exA(t.lx))});
  for(const [id,E] of Object.entries(P.el)){const ex=exA(E.x),nm=E.kind==='clutch'?`${id} clutch`:E.kind==='brake'?`${id} brake`:E.kind==='dogbrake'?`${id} dog brake`:`${id} dog clutch`;
    const info=`${E.desc} Applied in ${apIn(id)}.${E.kind.startsWith('dog')?' A dog clutch has interlocking teeth instead of friction plates: it can only engage when both sides turn at the same speed, but it has almost no drag when open.':''}`;
    let rr=1.3;
    if(E.kind==='brake'){rr=1.62;pack(v,id,nm,info,{c:IN,x:E.x,r:rr,outer:'0',inner:E.a,hubR:E.hub||.7,brake:true,ex})}
    else if(E.kind==='clutch')pack(v,id,nm,info,{c:IN,x:E.x,r:rr,outer:E.a,inner:E.b,hubR:E.hub||.6,ex});
    else{rr=1.25;dogPack(v,id,nm,info,{c:IN,x:E.x,r:rr,a:E.kind==='dogbrake'?'0':E.a,b:E.kind==='dogbrake'?E.a:E.b,ex})}
    label(v,id,nm,at(IN,E.x).add(up(-(rr+.02))),ex)}
  if(P.out==='rwd'){const s=cyl(.3,2.4,MAT.shaft());s.position.copy(at(IN,P.outX+1.2));const st=new THREE.Mesh(new THREE.BoxGeometry(2.4,.05,.18),MAT.dark());st.position.y=.3;s.add(st);spin(v,s,'OUT');
    part(v,'outshaft','Output shaft','The carrier of the last gearset drives the output shaft, which turns the propshaft to the rear axle. The axle ratio set by the engine choice gives wheel speed.',s,{ex:exA(P.outX+1.2)});
    const f=ringM(.95,.3,.16,MAT.dark());f.position.copy(at(IN,P.outX+2.4));spin(v,f,'OUT');part(v,'outshaft','Output shaft','',f,{ex:exA(P.outX+2.4)});
    label(v,'outshaft','Output to propshaft',at(IN,P.outX+2.2).add(up(.95)),exA(P.outX+2.2));
    gear(v,'park','Park gear','On the output shaft. In P the pawl locks it.',{N:18,r:.8,c:IN,x:P.outX+.5,w:.3,key:'OUT',ex:exA(P.outX+.5)});
    v.pawl=pawlAt(v,new THREE.Vector3(P.outX+.5,-1.25,-1.1),exA(P.outX+.5));
    rwdCase(v,P.outX,P.caseAbout,P.caseLen);
  }else{const CT=[-2.2,-1.6],D=[-4.6,.2],exC=x=>[(x-P.mid)*.5,-1.4,-3],exD=x=>[(x-P.mid)*.4,-3.6,1];
    const td=gear(v,'td','Transfer drive gear','Driven by the output carrier. It passes drive across to the counter shaft.',{N:40,r:1.36,c:IN,x:P.tx,w:.5,key:'OUT',hand:1,ex:exA(P.tx)});
    label(v,'td','Transfer gear',at(IN,P.tx).add(up(-1.4)),exA(P.tx));
    shaft(v,'CT','Counter shaft','Carries the transfer driven gear and the final drive pinion.',CT,.3,P.tx+.6,.3,'CT',exC(1));
    gear(v,'tn','Transfer driven gear','Driven by the transfer drive gear.',{N:40,r:1.36,c:CT,x:P.tx,w:.5,key:'CT',hand:-1,phase:meshPhase(td,{c:CT,N:40}),ex:exC(P.tx)});
    finalDrive(v,CT,D,.25,15,65,'CT',exC,exD);axles(v,D,-3.6,P.inEnd,.25,exD(.25));
    gear(v,'park','Park gear','On the counter shaft. In P the pawl locks it.',{N:18,r:.8,c:CT,x:P.tx+.45,w:.3,key:'CT',hand:-1,ex:exC(P.tx+.45)});
    v.pawl=pawlAt(v,at(CT,P.tx+.45).add(new THREE.Vector3(0,-1.25,-1.1)),exC(P.tx+.45));
    fwdCase(v,{main:[[IN,2.05],[CT,1.75]],diff:[D,2.75],bell:{c:IN,x0:-3,x1:0,r:2.85},diffEnd:2.3,x1:P.inEnd-.3},P.caseAbout,P.caseLen);
  }
  const solveP=planetarySolver(P),AP={P:[],N:[]};Object.entries(P.ap).forEach(([k,s])=>AP[k]=[...s]);
  const RAT={};Object.keys(P.ap).forEach(p=>RAT[p]=solveP(AP[p],[['OUT',1]]).IN);
  const fd=()=>P.out==='rwd'?(v.st?.eng.fd||P.fd):65/15;
  const solve=(pos,out,T)=>{const w=isDrive(pos)?solveP(AP[pos],[['OUT',out]]):solveP([],[['IN',T],['OUT',0]]);w.T=w.IN;P.sets.forEach((g,i)=>w['p'+i]=-(w[g.s]-w[g.c])*g.Zs/g.Zp);if(P.out==='rwd')w.D=w.OUT/fd();else{w.CT=-w.OUT;w.D=w.OUT*15/65}return w};
  const nG=P.positions.length-3,front=st=>P.hybrid?(st?.force==='EV'?['motor','inshaft']:['damper','K0','motor','inshaft']):['cover','impeller','turbine','lockup','inshaft','pump'],outP=P.out==='rwd'?['outshaft']:['td','tn','CT','fp','fring','diff','axL','axR'];
  const flow={};P.positions.forEach(p=>{const ap=AP[p];flow[p]={steps:isDrive(p)?['Converter','Input shaft',...ap.map(e=>`${e} ${P.el[e].kind.includes('brake')?'brake':'clutch'}`),'Gearsets 1–'+P.sets.length,P.out==='rwd'?'Output shaft':'Transfer gears',P.out==='rwd'?'Rear axle':'Final drive','Wheels']:['Converter','Input shaft'],
    key:ap.map(e=>`${e} ${P.el[e].kind.includes('brake')?'brake':'clutch'}`),note:isDrive(p)?(P.notes?.[p]||'')+` Elements applied: ${ap.join(', ')}. Ratio ${Math.abs(RAT[p]).toFixed(3)}:1.`:(p==='P'?'Nothing is applied and the park pawl locks the output.':'Nothing is applied, so the gearsets turn freely and the output stays still.')}});
  return {key:P.key,fam:'step',tc:!P.hybrid,short:P.short,name:P.name,lede:P.lede,cam:P.cam,target:P.target,
    positions:P.positions,ratio:p=>RAT[p],ratioAbs:p=>Math.abs(RAT[p]),get fdS(){return fd()},solve,selector:false,lockG:P.lockG,
    inName:'Input shaft',inKey:'IN',midName:P.midName,midKey:P.midKey,outName:'Output shaft',outKey:'OUT',
    elements:Object.keys(P.el).map(id=>({id,name:`${id} ${P.el[id].kind.includes('brake')?'brake':'clutch'}`})),apply:AP,
    flowPaths:st=>{const p=st.pos;if(!isDrive(p))return[];
      // shortest route from input to output through the applied clutches and the gearsets that are doing work (not a torque solve).
      // Locked gearsets are only used when there is no other way through.
      const w=solveP(AP[p],[['OUT',1]]),held=new Set(AP[p].map(e=>P.el[e]).filter(E=>E.kind.includes('brake')).map(E=>E.a)),C=[],G=[],L=[];
      AP[p].forEach(e=>{const q=P.el[e];if(q.b)C.push([q.a,q.b,e])});
      P.sets.forEach((g,i)=>{const m=[g.s,g.c,g.r],f=m.filter(x=>!held.has(x)),eq=m.every(x=>Math.abs(w[x]-w[m[0]])<1e-6)&&!m.some(x=>held.has(x));
        f.forEach(x=>f.forEach(y=>x<y&&(eq?L:G).push([x,y,'gs'+(i+1)])))});
      const mem=(id,k)=>{const g=P.sets[id.slice(2)-1];return id+":"+(g.s===k?"s":g.c===k?"c":"r")+":"+k};
      const route=E=>{const prev={IN:null},q=['IN'];while(q.length){const n=q.shift();if(n==='OUT')break;E.forEach(([x,y,id])=>{const o=x===n?y:y===n?x:null;if(o&&!(o in prev)&&!held.has(o)){prev[o]=[n,id];q.push(o)}})}
        if(!('OUT' in prev))return null;const r=[];for(let n='OUT';prev[n];n=prev[n][0]){const[f,id]=prev[n];r.unshift(id.startsWith('gs')?[mem(id,f),mem(id,n)]:[id])}return r.flat()};
      const mid=route([...C,...G])||route([...C,...G,...L]);if(!mid)return[];
      const o=P.out==='rwd'?['outshaft']:['td','tn','CT','fp','fring','diff','axL'];
      return[[...(P.hybrid?front(st):['turbine','inshaft']),...mid,...o],...(P.out==='rwd'?[]:[['diff','axR']])]},
    flowParts:(p,st)=>[...front(st),...(isDrive(p)?[...AP[p],...P.sets.map((_,i)=>'gs'+(i+1)),...outP,...(P.tubes||[]).map(t=>t.id)]:p==='P'?['park','pawl']:[])],flow,
    chart:{cols:Object.keys(P.el),rows:Object.fromEntries(P.positions.map(p=>[p,Object.keys(P.el).map(e=>AP[p].includes(e)?'●':'')]))},
    steps:P.steps,note:P.note,frame(v,st){v.pawl.rotation.x=lerp(.32,0,st.pawl);if(P.hybrid)st.press.K0=lerp(st.press.K0??1,st.force==='EV'?0:1,.15)},
    ...(P.hybrid?{hybrid:true,modes:['Auto','EV','Engine'],engName:st=>st.force==='EV'?'Motor (input)':'Engine',engineOn:st=>st.force!=='EV',
      motorTq:st=>st.force==='Engine'||!isDrive(st.pos)?0:motorNm(st.eng.mKW,st.eng.mNm,st.E)*Math.abs(RAT[st.pos])*Math.abs(fd()),
      adjust(st,w){if(st.force==='EV')w.E=0},
      clutchText:st=>st.force==='EV'?'EV · K0 open, engine stopped':st.force==='Engine'?'Engine only · K0 closed':'Hybrid · K0 closed, motor assists',
      flowText(st){const f=flow[st.pos],ev=st.force==='EV',eo=st.force==='Engine';
        const fr=ev?['Motor (engine off)']:eo?['Engine','K0 clutch (closed)']:['Engine + motor','K0 clutch (closed)'];
        return{steps:isDrive(st.pos)?[...fr,...f.steps.slice(1)]:f.steps.map(x=>x==='Converter'?'Motor and K0':x),key:f.key,
          note:(ev?'EV: K0 is open, the engine is stopped and the motor drives the input shaft. ':eo?'Engine only: K0 is closed and the motor spins freely. ':'Hybrid: K0 is closed, so engine and motor both drive the input shaft. ')+f.note}}}:{})};
}
export const buildZF8p=v=>buildPlanetary(v,zf8pSpec);
export const buildZF8=v=>buildPlanetary(v,zf8Spec);
export const buildZF9=v=>buildPlanetary(v,zf9Spec);
export const buildF10=v=>buildPlanetary(v,f10Spec);
