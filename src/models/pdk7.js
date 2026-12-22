import * as THREE from 'three';
import {lerp, ORD, isDrive, posTag} from '../util.js';
import {Mt, MAT} from '../render/materials.js';
import {at, gearGeo, cyl, ringM, meshPhase} from '../render/geometry.js';
import {part, spin, gear, pack, caseShell, shaft, pawlAt} from '../render/parts.js';
import {label} from '../render/view.js';

export function buildPDK(v){
  const IN=[0,0],O=[-2.9,0],up=y=>new THREE.Vector3(0,y,0),exA=x=>[(x-4.5)*.75,0,0],exO=x=>[(x-4.5)*.75,-1.6,0];
  const T={1:[23,90],2:[31,71],3:[38,60],4:[44,52],5:[50,47],6:[53,42],7:[58,36]},RT={R:71/20};Object.entries(T).forEach(([g,[a,b]])=>RT[g]=b/a);
  const odd=['1','3','5','7'],ev=['2','4','6','R'],shaftOf=g=>odd.includes(g)?'IN1':'IN2';
  {const f=ringM(2.1,.3,.35,MAT.dark());f.position.copy(at(IN,-1.7));spin(v,f,'E');part(v,'fly','Dual-mass flywheel','Bolted to the crankshaft. It smooths engine pulses before they reach the two clutches.',f,{ex:exA(-1.7)});label(v,'fly','Flywheel',at(IN,-1.7).add(up(2.1)),exA(-1.7))}
  pack(v,'K2','K2 clutch (even gears)','The outer wet clutch. It joins the engine to the hollow outer input shaft, which carries the drive gears for 2nd, 4th, 6th and reverse.',{c:IN,x:-.6,r:1.75,outer:'E',inner:'IN2',hubR:1.05,ex:exA(-.6)});
  pack(v,'K1','K1 clutch (odd gears)','The inner wet clutch. It joins the engine to the solid inner input shaft, which carries the drive gears for 1st, 3rd, 5th and 7th.',{c:IN,x:-.6,r:.98,outer:'E',inner:'IN1',hubR:.3,ex:exA(-.6)});
  label(v,'K2','K2 (even)',at(IN,-.6).add(up(1.75)),exA(-.6));label(v,'K1','K1 (odd)',at(IN,-.6).add(up(-.98)),exA(-.6));
  shaft(v,'in1','Inner input shaft','Driven by K1. Carries the drive gears for 1st, 3rd, 5th and 7th.',IN,-.6,8.4,.25,'IN1',[(4-4.5)*.75,3.2,0],['Inner shaft (1-3-5-7)',8.1]);
  {const t=ringM(.5,.38,4.6,MAT.shaft(),32);t.position.copy(at(IN,1.7));spin(v,t,'IN2');part(v,'in2','Outer input shaft','A hollow shaft around the inner one, driven by K2. Carries the drive gears for 2nd, 4th, 6th and reverse.',t,{ex:exA(1.7)});label(v,'in2','Outer shaft (2-4-6-R)',at(IN,.6).add(up(.5)),exA(.6))}
  shaft(v,'out','Output shaft','Every driven gear rides free on this shaft until a synchroniser sleeve locks it. It runs back to the engine end, where its bevel pinion drives the differential.',O,-.25,9.3,.3,'O',exO(4.5),['Output shaft',8.9]);
  const X={2:.5,4:1.6,6:2.4,R:3.5,1:4.9,3:6.0,5:6.8,7:7.9};const D0=2.9;
  for(const g of['1','2','3','4','5','6','7']){const [a,b]=T[g],m=2*D0/(a+b),k=shaftOf(g);
    const dg=gear(v,'dg'+g,`${ORD[g-1]} drive gear`,`Fixed to the ${k==='IN1'?'inner':'outer'} input shaft. Always meshed with the ${ORD[g-1]} driven gear.`,{N:a,r:a*m/2,c:IN,x:X[g],w:.42,key:k,hand:1,ex:exA(X[g])});
    gear(v,'g'+g,`${ORD[g-1]} driven gear`,`Free on the output shaft until its synchroniser sleeve locks it. Ratio ${RT[g].toFixed(2)}:1.`,{N:b,r:b*m/2,c:O,x:X[g],w:.42,key:'g'+g,hand:-1,phase:meshPhase(dg,{c:O,N:b}),ex:exO(X[g])})}
  {const mr=.07,rI=20*mr/2,rO=71*mr/2,ri=15*mr/2,dI=rI+ri,dO=rO+ri,d=D0,aa=(dI*dI-dO*dO+d*d)/(2*d),h=Math.sqrt(dI*dI-aa*aa),RI=[-aa,h];
   const dr=gear(v,'dgR','Reverse drive gear','Fixed to the outer input shaft. Drives the reverse idler.',{N:20,r:rI,c:IN,x:X.R,w:.42,key:'IN2',hand:1,ex:exA(X.R)});
   const id=gear(v,'ri','Reverse idler','Adds one more mesh so the output turns backwards in R.',{N:15,r:ri,c:RI,x:X.R,w:.42,key:'ri',hand:-1,phase:meshPhase(dr,{c:RI,N:15}),ex:[exA(X.R)[0],-.4,1.2]});
   gear(v,'gR','Reverse driven gear','Free on the output shaft until the 6–R synchroniser locks it.',{N:71,r:rO,c:O,x:X.R,w:.42,key:'gR',hand:1,phase:meshPhase(id,{c:O,N:71}),ex:exO(X.R)});
   label(v,'ri','Reverse idler',at(RI,X.R).add(up(.5)),[exA(X.R)[0],-.4,1.2])}
  const sleeves=[];for(const [l,r] of[['2','4'],['6','R'],['1','3'],['5','7']]){const x=(X[l]+X[r])/2,g=new THREE.Group();const s=ringM(.78,.46,.3,MAT.steel(),36);spin(v,s,'O');g.add(s,ringM(.84,.72,.09,MAT.dark(),36));
    const fork=new THREE.Mesh(new THREE.BoxGeometry(.1,.25,1.5),MAT.dark());fork.position.set(0,-.75,0);fork.rotation.x=.3;g.add(fork);
    g.position.copy(at(O,x));part(v,'syn'+l+r,`${l}–${r} synchroniser`,`A sliding sleeve splined to the output shaft. A hydraulic fork slides it onto the ${l==='R'||r==='R'?'6th or reverse':ORD[l-1]+' or '+ORD[r==='R'?0:r-1]} gear. Its cone synchroniser matches speeds first, then the dog teeth lock the gear to the shaft.`,g,{ex:exO(x)});
    const rt=v.roots[v.roots.length-1];sleeves.push({rt,l,r,pos:0});label(v,'syn'+l+r,`Sync ${l}–${r}`,at(O,x).add(up(-.85)),exO(x))}
  const pin=new THREE.Mesh(new THREE.ConeGeometry(.55,.9,24).rotateZ(Math.PI/2),MAT.gear());pin.position.copy(at(O,.05));spin(v,pin,'O');part(v,'pin','Final drive pinion','A bevel pinion on the engine end of the output shaft. It turns the drive through 90° into the crown wheel, because the gearbox lies lengthwise but the rear wheels are either side of the car.',pin,{ex:exO(-1.2)});
  const fdEx=[-3.2,-1.6,0],rw=new THREE.Group();rw.rotation.y=Math.PI/2;rw.position.set(-0.95,O[0],-.62);const rg=new THREE.Mesh(gearGeo(40,1.15,.4,0),MAT.gear());spin(v,rg,'D');rw.add(rg);
  const dcase=new THREE.Mesh(new THREE.SphereGeometry(.6,24,16),MAT.gear());dcase.position.x=-.45;rg.add(dcase);
  part(v,'ring','Crown wheel and differential','In a 911 the final drive sits at the engine end of the gearbox, right behind the engine, with the rear axle running across the car. So the half-shafts come out at 90° to the gearbox shafts, as they do in any longitudinal transaxle.',rw,{ex:fdEx});
  label(v,'ring','Crown wheel + differential',new THREE.Vector3(-0.95,O[0]-1.2,-.62),fdEx);
  for(const [id,z0,z1] of[['axL',-.9,-4.8],['axR',-.35,4.2]]){const w=new THREE.Group();w.rotation.y=Math.PI/2;w.position.set(-0.95,O[0],(z0+z1)/2);const s=cyl(.24,Math.abs(z1-z0),MAT.shaft(),20);const st=new THREE.Mesh(new THREE.BoxGeometry(Math.abs(z1-z0),.05,.16),Mt(0xff3b30,{metalness:.2,roughness:.5}));st.position.y=.24;s.add(st);
    const cvj=new THREE.Mesh(new THREE.SphereGeometry(.45,18,12),MAT.dark());cvj.scale.set(1.4,1,1);cvj.position.x=(id==='axL'?1:-1)*Math.abs(z1-z0)/2;s.add(cvj);spin(v,s,'D');w.add(s);
    part(v,id,'Rear driveshaft','Runs sideways from the differential to a rear wheel.',w,{ex:[fdEx[0],fdEx[1],(z0+z1)/2*.4]})}
  label(v,'axL','Rear driveshaft',new THREE.Vector3(-0.95,O[0]+.3,-4.2),[fdEx[0],fdEx[1],-1.2]);
  gear(v,'park','Park gear','On the output shaft. In P the pawl locks it.',{N:18,r:.8,c:O,x:8.8,w:.3,key:'O',ex:exO(8.8)});
  v.pawl=pawlAt(v,at(O,8.8).add(new THREE.Vector3(0,-1.2,-1)),exO(8.8));
  {const s=(x,a,b)=>[x,[[IN,a],[O,b]]];
    const g=caseShell(v,[s(-2.3,2.55,1.7),s(-1.9,2.55,1.7),s(-1.1,2.15,2.75),s(5.4,2.05,2.75),s(6.9,2.15,2.1),s(8.6,2.05,1.7),s(9.4,1.4,1.2)],{real:{mm:650,ref:[450,7.6],src:'an estimate'},flanges:[0,2,4],about:'Its shape follows a rear transaxle: clutch bell, differential with a side cover for each half-shaft, then a long case that steps down to the end cover. '});
    for(const z of[-2.55,1.35]){const c=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.15,.7,40,1,true).rotateX(Math.PI/2),v.caseM);c.position.set(-.95,O[0],z);c.userData.part='case';g.add(c);v.parts.case.meshes.push(c)}}
  const presel=p=>p==='P'?['1','R']:p==='N'?['1','2']:p==='R'?['R','1']:[p,String(+p<7?+p+1:6)];
  const fd=()=>v.st?.eng.fd||3.44;
  const solve=(pos,out,T)=>{const G=presel(pos),go=G.find(g=>odd.includes(g)),ge=G.find(g=>ev.includes(g)),w={O:out};
    w.IN1=go?-out*RT[go]:0;w.IN2=ge?(ge==='R'?out*RT.R:-out*RT[ge]):0;
    if(!isDrive(pos)){w.IN1=0;w.IN2=0}
    for(const g of['1','2','3','4','5','6','7'])w['g'+g]=-(odd.includes(g)?w.IN1:w.IN2)/RT[g];
    w.gR=w.IN2/RT.R;w.ri=-w.IN2*20/15;w.D=-out/fd();w.T=isDrive(pos)?(odd.includes(pos)?w.IN1:w.IN2):0;return w};
  const RAT={};['R','1','2','3','4','5','6','7'].forEach(p=>RAT[p]=p==='R'?RT.R:-RT[p]);
  const AP={P:[],N:[],R:['K2']};['1','3','5','7'].forEach(g=>AP[g]=['K1']);['2','4','6'].forEach(g=>AP[g]=['K2']);
  const syncOf=g=>g==='R'||g==='6'?'syn6R':g==='2'||g==='4'?'syn24':g==='1'||g==='3'?'syn13':'syn57';
  const flow={};['P','R','N','1','2','3','4','5','6','7'].forEach(p=>{const G=presel(p);
    flow[p]=isDrive(p)?{steps:['Engine','Flywheel',odd.includes(p)?'K1 clutch':'K2 clutch',odd.includes(p)?'Inner input shaft':'Outer input shaft',`${p==='R'?'Reverse':ORD[p-1]} gear pair`,...(p==='R'?['Reverse idler']:[]),'Synchroniser','Output shaft','Bevel pinion','Ring gear','Driveshafts'],key:[odd.includes(p)?'K1 clutch':'K2 clutch','Synchroniser'],
      note:`${p==='R'?'Reverse':ORD[p-1]} is driven through ${odd.includes(p)?'K1':'K2'}. ${G[1]==='R'?'Reverse':ORD[G[1]-1]} is already locked by its synchroniser on the other shaft, so the next shift is just a swap from ${odd.includes(p)?'K1 to K2':'K2 to K1'}: no gear has to move under load.`}
      :{steps:['Engine','Flywheel','Both clutches open'],key:[],note:p==='P'?'Both clutches are open and the park pawl locks the output. 1st and reverse are pre-selected, ready to go.':'Both clutches are open. 1st and 2nd are pre-selected.'}});
  return {key:'pdk7',fam:'step',tc:false,short:'Porsche PDK',name:'Porsche 7-speed PDK',cam:[-6,9,22],target:[4.6,-1.2,0],
    lede:'Porsche\'s 7-speed dual-clutch gearbox (991.2 911 Carrera). It is really two manual gearboxes in one: odd gears on an inner shaft with clutch K1, even gears and reverse on an outer shaft with clutch K2. The next gear is always pre-selected, so a shift is just one clutch handing over to the other.',
    positions:['P','R','N','1','2','3','4','5','6','7'],ratio:p=>RAT[p],ratioAbs:p=>Math.abs(RAT[p]),get fdS(){return -fd()},solve,selector:false,lockG:'',
    inName:'Inner shaft (K1)',inKey:'IN1',midName:'Outer shaft (K2)',midKey:'IN2',outName:'Output shaft',outKey:'O',
    elements:[{id:'K1',name:'K1 (odd)'},{id:'K2',name:'K2 (even/R)'}],apply:AP,
    flowPaths:st=>{const p=st.pos;if(!isDrive(p))return[];
      return[['fly',AP[p][0],odd.includes(p)?'in1':'in2','dg'+p,...(p==='R'?['ri']:[]),'g'+p,syncOf(p),'out','pin','ring','axL'],['ring','axR']]},
    flowParts:p=>isDrive(p)?['fly',AP[p][0],odd.includes(p)?'in1':'in2','dg'+p,'g'+p,syncOf(p),'out','pin','ring','axL','axR',...(p==='R'?['ri']:[])]:p==='P'?['fly','park','pawl']:['fly'],flow,
    chart:{cols:['K1','K2','Pre-selected'],rows:Object.fromEntries(['P','R','N','1','2','3','4','5','6','7'].map(p=>[p,[AP[p].includes('K1')?'●':'',AP[p].includes('K2')?'●':'',presel(p).map(g=>g==='R'?'R':g).join(' + ')]]))},
    clutchText:st=>`K1 ${Math.round((st.press.K1||0)*100)}% · K2 ${Math.round((st.press.K2||0)*100)}% · ready: ${presel(st.pos).map(posTag).join(', ')}`,
    steps:[['Transaxle','Gearbox and differential in one case, behind the rear axle, with the engine hanging out behind it. The bevel pinion turns the drive through 90° to reach the axle. Compare this layout with the others on the Build a car page.'],['Two gearboxes in one','Odd gears sit on the inner input shaft, even gears and reverse on the hollow outer shaft. Each half has its own wet clutch.'],
      ['Pre-selection','While you drive in one gear, the synchroniser for the next gear is already engaged on the other shaft, spinning freely because its clutch is open.'],
      ['The shift itself','K1 releases while K2 applies, in a few hundredths of a second. Drive never stops, which is why PDK shifts feel instant.'],
      ['No torque converter','The car pulls away by slipping the clutch, like a manual done perfectly. Engine and wheels are always mechanically joined in gear.']],
    note:'The half-shafts leave at 90° to the gearbox because the 911\'s transaxle lies lengthwise; the final drive sits at the engine end, just behind the clutch housing. Gear ratios are Porsche\'s published 991.2 Carrera figures: 3.91, 2.29, 1.58, 1.18, 0.94, 0.79, 0.62, reverse 3.55 (tooth counts here are chosen to match them to two decimals). Final drive 3.44 (Carrera) and 3.59 (Carrera S), as reported by owners from Porsche documents. The layout is a schematic of the ZF-built 7DT: concentric input shafts, one output shaft, four synchronisers; the real unit splits gears across more than one output shaft.',
    frame(v,st){const s=st.shift,set=new Set(s?(s.t<.85?[...presel(s.from),...presel(s.to)]:presel(s.to)):presel(st.pos));
      for(const q of sleeves){const tg=set.has(q.l)?-1:set.has(q.r)?1:0;q.pos+=(tg-q.pos)*Math.min(1,.15);q.rt.o.position.x=q.rt.base.x+q.rt.ex.x*v.expl+q.pos*.24}
      v.pawl.rotation.x=lerp(.32,0,st.pawl)}};
}
