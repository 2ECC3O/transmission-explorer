import * as THREE from 'three';
import {TAU, lerp, isDrive} from '../util.js';
import {MAT} from '../render/materials.js';
import {at, ringM, polar, meshPhase, ringPhase} from '../render/geometry.js';
import {part, spin, gear, pack, converter, fwdCase, addEx, shaft, axles, pawlAt} from '../render/parts.js';
import {label} from '../render/view.js';
import {gauss} from '../solver.js';

export function buildAisin(v){
  const IN=[0,0],CT=[-2.2,-1.6],D=[-4.6,.2];
  const exA=x=>[(x-3.6)*.85,0,0],exC=x=>[(x-2)*.4,-1.4,-3],exD=x=>[(x-1)*.4,-3.6,1];
  const up=y=>new THREE.Vector3(0,y,0);
  converter(v,IN,-1.65,2.55,exA(-1.65),1);
  {const p=new THREE.Group();p.add(ringM(1.75,.35,.35,MAT.dark()));for(let i=0;i<7;i++){const t=new THREE.Mesh(new THREE.BoxGeometry(.38,.2,.2),MAT.piston());const h=new THREE.Group();t.position.y=.75;h.add(t);h.rotation.x=i*TAU/7;p.add(h)}
   p.position.copy(at(IN,.15));spin(v,p,'E');part(v,'pump','Oil pump','Driven by the converter hub at engine speed. It supplies the pressurised ATF that the valve body sends to the clutches and brakes.',p,{ex:exA(.15)});label(v,'pump','Oil pump',at(IN,.15).add(up(-1.7)),exA(.15))}
  shaft(v,'inshaft','Input shaft','Splined to the turbine. It drives the front planetary carrier, and the drums of clutches C2 and C4 at the rear.',IN,-1.5,8.5,.24,'I',[0,3.6,0],['Input shaft',8.4]);
  // front double-pinion planetary: carrier = input, sun fixed, ring = reduced speed
  const Zf={s:37,r:76,p:17},mf=2*1.6/76,a1=(Zf.s+Zf.p)*mf/2,a2=(Zf.r-Zf.p)*mf/2,dd=Zf.p*mf,dl=Math.acos((a1*a1+a2*a2-dd*dd)/(2*a1*a2));
  const fInfo='A double-pinion planetary. Its sun is fixed to the case and the input shaft drives the carrier, so the ring always turns at about 1/1.95 of input speed. That reduced speed feeds clutches C1 and C3.';
  const fs=gear(v,'fsun','Front sun gear (fixed)','Splined to the stationary oil-pump support, so it never turns. Holding it is what makes the front set a fixed reduction.',{N:37,r:37*mf/2,c:IN,x:.95,w:.4,key:'0',mat:MAT.sun,ex:exA(.95)});
  addEx(v,fs.mesh,-.7);
  const fc=new THREE.Group();fc.position.copy(at(IN,.95));spin(v,fc,'I');
  for(const dx of[-.26,.26]){const pl=ringM(a2+.42,.45,.05,MAT.carrier());pl.position.x=dx;fc.add(pl);v.plates.push({m:pl,x:dx})}
  part(v,'front','Front planetary',fInfo,fc,{ex:exA(.95)});
  let fr=0;
  for(let k=0;k<3;k++){const ph=k*TAU/3,ci=polar(a1,ph),co=polar(a2,ph+dl);
    const pi=gear(v,'front','Front planetary',fInfo,{N:17,r:17*mf/2,parent:fc,local:ci,w:.4,key:'fpi',phase:meshPhase(fs,{c:ci,N:17})});
    const po=gear(v,'front','Front planetary',fInfo,{N:17,r:17*mf/2,parent:fc,local:co,w:.4,key:'fpo',phase:meshPhase(pi,{c:co,N:17})});
    v.sub.push({m:pi.mesh,x:0,y:ci[0],z:ci[1]},{m:po.mesh,x:0,y:co[0],z:co[1]});
    if(!k)fr=ringPhase(po,76)}
  addEx(v,gear(v,'front','Front planetary',fInfo,{N:76,r:1.6,ring:1.8,c:IN,x:.95,w:.4,key:'F',phase:fr,mat:MAT.ring,ex:exA(.95)}).mesh,.8);
  label(v,'front','Front planetary',at(IN,.95).add(up(1.8)),exA(.95),{maxE:.3});
  label(v,'fsun','Front sun (fixed)',at(IN,.95).add(up(-.75)),[exA(.95)[0]-.7,0,0],{minE:.3});
  label(v,'front','Front pinion pairs',at(IN,.95).add(up(a2)),[exA(.95)[0],a2*.5,0],{minE:.3});
  label(v,'front','Front ring',at(IN,.95).add(up(-1.75)),[exA(.95)[0]+.8,0,0],{minE:.3});
  {const t=ringM(1.86,1.8,1.7,MAT.drum());t.position.copy(at(IN,1.75));spin(v,t,'F');part(v,'front','Front planetary',fInfo,t,{ex:exA(1.75)});addEx(v,t,.8)}
  const P=(id,name,info,o,lab,ly)=>{pack(v,id,name,info,o);label(v,id,lab,at(IN,o.x).add(up(ly??o.r+.05)),o.ex)};
  P('C1','C1 clutch','Joins the front ring (reduced speed) to the small Ravigneaux sun. Applied in 1st to 5th.',{c:IN,x:1.75,r:1.3,outer:'F',inner:'S3',hubR:.5,ex:exA(1.75)},'C1');
  P('C3','C3 clutch','Joins the front ring (reduced speed) to the large Ravigneaux sun. Applied in 3rd, 7th and reverse.',{c:IN,x:2.55,r:1.3,outer:'F',inner:'S2',hubR:.64,ex:exA(2.55)},'C3');
  const tube=(id,name,info,ro,ri,x0,x1,key,ex)=>{const t=ringM(ro,ri,x1-x0,MAT.shaft(),32);t.position.copy(at(IN,(x0+x1)/2));spin(v,t,key);part(v,id,name,info,t,{ex})};
  tube('S3','Small sun gear (S3)','Meshes with the short pinions of the Ravigneaux set. C1 drives it at reduced speed.',.48,.36,1.75,3.95,'S3',exA(2.8));
  tube('S2','Large sun gear (S2)','Meshes with the long pinions. It can be driven at reduced speed (C3), at input speed (C4), or held by brake B1.',.64,.52,2.55,8,'S2',exA(4.5));
  // counter drive gear on the Ravigneaux ring
  const cdi='Fixed to the Ravigneaux ring gear, the output of the gearset. It passes drive across to the counter driven gear.';
  const cd=gear(v,'cd','Counter drive gear',cdi,{N:40,r:1.36,c:IN,x:3.15,w:.5,key:'R',hand:1,ex:exA(3.15)});
  label(v,'cd','Counter drive gear',at(IN,3.15).add(up(-1.4)),exA(3.15));
  // Ravigneaux
  const Zr={s3:29,s2:38,r:78,sh:17,l:20},mr=.05,al=(Zr.s2+Zr.l)*mr/2,as=(Zr.s3+Zr.sh)*mr/2,dsl=(Zr.sh+Zr.l)*mr/2,da=Math.acos((as*as+al*al-dsl*dsl)/(2*as*al));
  const rInfo='A Ravigneaux compound set: two suns, one carrier with short and long pinions, and one ring. The ring is the output. What each gear does depends on which two members the clutches and brakes drive or hold.';
  const s2=gear(v,'S2','Large sun gear (S2)','Meshes with the long pinions.',{N:38,r:38*mr/2,c:IN,x:4.5,w:.5,key:'S2',mat:MAT.sun,ex:exA(4.5)});
  const rc=new THREE.Group();rc.position.copy(at(IN,4.25));spin(v,rc,'C');
  for(const dx of[-.62,.62]){const pl=ringM(al+.42,.7,.06,MAT.carrier());pl.position.x=dx;rc.add(pl);v.plates.push({m:pl,x:dx})}
  part(v,'ravC','Ravigneaux carrier',rInfo+' C2 drives the carrier at input speed; B2 and the one-way clutch F1 hold it.',rc,{ex:exA(4.25)});
  let rr=0,shP=null;
  for(let k=0;k<3;k++){const ph=k*TAU/3,cl=polar(al,ph),cs=polar(as,ph-da);
    const lp=gear(v,'ravC','Long pinion',rInfo,{N:20,r:20*mr/2,parent:rc,local:cl,x:0,w:1.15,key:'rl',phase:meshPhase(s2,{c:cl,N:20})});
    const sp=gear(v,'ravC','Short pinion',rInfo,{N:17,r:17*mr/2,parent:rc,local:cs,x:-.3,w:.42,key:'rsh',phase:meshPhase(lp,{c:cs,N:17})});
    v.sub.push({m:lp.mesh,x:0,y:cl[0],z:cl[1]},{m:sp.mesh,x:-.3,y:cs[0],z:cs[1]});
    if(!k){rr=ringPhase(lp,78);shP=sp}}
  addEx(v,gear(v,'S3','Small sun gear (S3)','Meshes with the short pinions.',{N:29,r:29*mr/2,c:IN,x:3.95,w:.4,key:'S3',mat:MAT.sun,phase:meshPhase(shP,{c:[0,0],N:29}),ex:exA(3.95)}).mesh,-.6);
  addEx(v,gear(v,'ravR','Ravigneaux ring gear (output)',rInfo,{N:78,r:1.95,ring:2.08,c:IN,x:4.5,w:.55,key:'R',phase:rr,mat:MAT.ring,ex:exA(4.5)}).mesh,1.0);
  {const t=ringM(2.14,2.08,1.5,MAT.drum());t.position.copy(at(IN,3.95));spin(v,t,'R');part(v,'ravR','Ravigneaux ring gear (output)',rInfo,t,{ex:exA(3.95)});addEx(v,t,1.0)}
  label(v,'ravC','Ravigneaux gearset',at(IN,4.25).add(up(2.15)),exA(4.25),{maxE:.3});
  label(v,'ravC','Long pinions',at(IN,4.25).add(up(al)),[exA(4.25)[0],al*.5,0],{minE:.3});
  label(v,'ravC','Short pinions',at(IN,3.95).add(up(-as)),[exA(3.95)[0],-as*.5,0],{minE:.3});
  label(v,'S3','Small sun S3',at(IN,3.95).add(up(.7)),[exA(3.95)[0]-.6,0,0],{minE:.3});
  label(v,'S2','Large sun S2',at(IN,4.5).add(up(-.9)),exA(4.5),{minE:.3});
  label(v,'ravR','Ring gear (output)',at(IN,4.5).add(up(2.05)),[exA(4.5)[0]+1,0,0],{minE:.3});
  tube('ravC','Ravigneaux carrier',rInfo,.9,.78,4.85,7.25,'C',exA(6));
  P('B1','B1 brake','Holds the large sun (S2) to the case. Applied in 2nd and 8th. In this family one of the two brakes is a band; it is drawn here as a plate pack.',{c:IN,x:5.35,r:1.5,outer:'0',inner:'S2',hubR:.64,brake:true,ex:exA(5.35)},'B1 brake');
  {const g=new THREE.Group();g.add(ringM(1.12,.98,.36,MAT.dark()));const inr=ringM(.92,.82,.36,MAT.gear());spin(v,inr,'C');g.add(inr);
   for(let i=0;i<18;i++){const sp=new THREE.Mesh(new THREE.BoxGeometry(.3,.07,.04),MAT.steel());sp.rotation.x=.5;const h=new THREE.Group();sp.position.y=.95;h.add(sp);h.rotation.x=i*TAU/18;g.add(h)}
   g.position.copy(at(IN,5.95));part(v,'F1','F1 one-way clutch','A sprag clutch between the carrier and the case. It stops the carrier turning backwards, so in 1st it holds the carrier without hydraulic pressure and the 1–2 shift needs only B1 to apply.',g,{ex:exA(5.95)});label(v,'F1','F1 one-way',at(IN,5.95).add(up(-1.15)),exA(5.95))}
  P('B2','B2 brake','Holds the Ravigneaux carrier to the case. Applied in reverse, and in 1st for engine braking.',{c:IN,x:6.55,r:1.5,outer:'0',inner:'C',hubR:.9,brake:true,ex:exA(6.55)},'B2 brake');
  P('C2','C2 clutch','Joins the input shaft to the Ravigneaux carrier. Applied in 5th to 8th.',{c:IN,x:7.25,r:1.3,outer:'I',inner:'C',hubR:.9,ex:exA(7.25)},'C2');
  P('C4','C4 clutch','Joins the input shaft to the large sun (S2). Applied in 4th and 6th.',{c:IN,x:7.95,r:1.3,outer:'I',inner:'S2',hubR:.64,ex:exA(7.95)},'C4');
  // counter shaft, final drive, differential
  shaft(v,'CT','Counter (intermediate) shaft','Carries the counter driven gear and the final drive pinion. Its gears add the transfer and final reduction.',CT,.3,3.6,.3,'CT',exC(2));
  const cn=gear(v,'cn','Counter driven gear','Driven by the counter drive gear on the Ravigneaux ring.',{N:40,r:1.36,c:CT,x:3.15,w:.5,key:'CT',hand:-1,phase:meshPhase(cd,{c:CT,N:40}),ex:exC(3.15)});
  const fp=gear(v,'fp','Final drive pinion','On the counter shaft. It drives the differential ring gear.',{N:18,r:18*3/78,c:CT,x:.75,w:.55,key:'CT',hand:-1,ex:exC(.75)});
  gear(v,'fring','Final driven gear','Bolted to the differential case. About 3.33:1 overall final reduction here.',{N:60,r:60*3/78,c:D,x:.75,w:.55,key:'D',hand:1,phase:meshPhase(fp,{c:D,N:60}),ex:exD(.75)});
  label(v,'fring','Final drive',at(D,.75).add(up(-2.4)),exD(.75));
  axles(v,D,-3.4,9.6,.75,exD(.75));
  gear(v,'park','Park gear','On the counter shaft. In P the pawl locks it, and with it the wheels.',{N:18,r:.8,c:CT,x:2.2,w:.35,key:'CT',hand:-1,ex:exC(2.2)});
  v.pawl=pawlAt(v,at(CT,2.2).add(new THREE.Vector3(0,-1.25,-1.1)),[(2.2-2)*.4,-1.8,-3]);
  fwdCase(v,{main:[[IN,2.4],[CT,1.75]],diff:[D,2.75],bell:{c:IN,x0:-3,x1:0,r:2.85},diffEnd:2.8,x1:8.6},'Its shape follows a typical front-drive transaxle.',{mm:370,src:'an estimate; the 6-speed before it is listed at 358 mm'});

  // kinematics: unknowns I F S3 S2 C R
  const EL={C1:[[2,1],[1,-1]],C2:[[4,1],[0,-1]],C3:[[3,1],[1,-1]],C4:[[3,1],[0,-1]],B1:[[3,1]],B2:[[4,1]],F1:[[4,1]]};
  const AP={P:[],N:[],R:['C3','B2'],1:['C1','F1'],2:['C1','B1'],3:['C1','C3'],4:['C1','C4'],5:['C1','C2'],6:['C2','C4'],7:['C2','C3'],8:['C2','B1']};
  const core=(pos,out,T)=>{const A=[],b=[],row=(pr,rhs=0)=>{const r=[0,0,0,0,0,0];pr.forEach(([i,c])=>r[i]+=c);A.push(r);b.push(rhs)};
    row([[1,1],[0,-(1-Zf.s/Zf.r)]]);row([[3,Zr.s2],[5,Zr.r],[4,-(Zr.s2+Zr.r)]]);row([[2,Zr.s3],[5,-Zr.r],[4,Zr.r-Zr.s3]]);
    if(isDrive(pos)){AP[pos].forEach(e=>row(EL[e]));row([[5,1]],out)}else{row([[0,1]],T);row([[5,1]],0);row([[4,1]],0)}
    return gauss(A,b)};
  const RAT={};['R','1','2','3','4','5','6','7','8'].forEach(p=>RAT[p]=core(p,1,0)[0]);
  const solve=(pos,out,T)=>{const [I,F,S3,S2,C,R]=core(pos,out,T),w={T:I,I,F,S3,S2,C,R};
    w.fpi=I*Zf.s/Zf.p;w.fpo=-w.fpi;w.rl=-(S2-C)*Zr.s2/Zr.l;w.rsh=-(S3-C)*Zr.s3/Zr.sh;w.CT=-R;w.D=R*18/60;return w};
  const fr0=['front'],base=['cover','impeller','turbine','lockup','inshaft'],out=['ravR','cd','cn','CT','fp','fring','diff','axL','axR'];
  const FS={R:[...fr0,'C3','S2','ravC','B2'],1:[...fr0,'C1','S3','ravC','F1'],2:[...fr0,'C1','S3','ravC','B1','S2'],3:[...fr0,'C1','C3','S3','S2','ravC'],4:[...fr0,'C1','S3','C4','S2','ravC'],5:[...fr0,'C1','S3','C2','ravC'],6:['C2','C4','ravC','S2'],7:[...fr0,'C3','S2','C2','ravC'],8:['C2','ravC','B1','S2']};
  const T=(steps,key,note)=>({steps,key,note}),os=['Ravigneaux ring','Counter gears','Final drive','Driveshafts'];
  const rat=p=>Math.abs(RAT[p]).toFixed(2);
  return {key:'aisin8',fam:'step',tc:true,cam:[-7,8,19],target:[3.4,-1.2,0],short:'Aisin 8AT',name:'Aisin TG-81SC 8-speed automatic',
    lede:'Aisin\'s transverse 8-speed (AWF8F35, called TG-81SC/SD by Volvo). A fixed-ratio front planetary and a Ravigneaux set, with four clutches and two brakes, give eight speeds from just three gearsets.',
    positions:['P','R','N','1','2','3','4','5','6','7','8'],ratio:p=>RAT[p],ratioAbs:p=>Math.abs(RAT[p]),fdS:60/18,solve,selector:false,lockG:'2345678',
    inName:'Input shaft',inKey:'I',midName:'Front ring (reduced)',midKey:'F',outName:'Ravigneaux ring',outKey:'R',
    elements:['C1','C2','C3','C4','B1','B2','F1'].map(id=>({id,name:id==='F1'?'F1 one-way':id[0]==='B'?id+' brake':id+' clutch'})),
    apply:AP,
    flowPaths:st=>{const p=st.pos;if(!isDrive(p))return[];
      const o=['ravR','cd','cn','CT','fp','fring','diff','axL'],h=['turbine','inshaft'],fr=[...h,'front'];
      const R={R:[[...fr,'C3','S2','ravC',...o]],1:[[...fr,'C1','S3','ravC',...o]],2:[[...fr,'C1','S3','ravC',...o]],
        3:[[...fr,'C1','S3','ravC',...o],['front','C3','S2','ravC']],
        4:[[...fr,'C1','S3','ravC',...o],['inshaft','C4','S2','ravC']],
        5:[[...h,'C2','ravC',...o],['inshaft','front','C1','S3','ravC']],
        6:[[...h,'C2','ravC',...o],['inshaft','C4','S2','ravC']],
        7:[[...h,'C2','ravC',...o],['inshaft','front','C3','S2','ravC']],
        8:[[...h,'C2','ravC',...o]]};
      // name which member of each planetary set carries the torque, so the arrow gets sun, carrier and ring lanes
      const lane=ids=>ids.flatMap((id,i)=>{const q=ids[i-1],n=ids[i+1];
        if(id==='front')return q==='inshaft'?['front:c:I','front:r:F']:['front:r:F'];
        if(id==='ravC')return[q==='C2'?'ravC:c:C':'ravC:s:'+q,...(n==='ravR'?['ravC:r:R']:[])];
        return[id]});
      return[...R[p].map(lane),['diff','axR']]},
    flowParts:p=>[...base,...(isDrive(p)?FS[p].concat(out):p==='P'?['front','park','pawl','CT']:['front'])],
    flow:{P:T(['Converter','Input shaft','Front planetary'],[],'No clutch is applied, so the Ravigneaux set is free and the ring gets no drive. The park pawl locks the counter shaft, and with it the wheels.'),
      N:T(['Converter','Input shaft','Front planetary'],[],'The front planetary turns, but with no clutch applied the Ravigneaux set has nothing driving it, so the output stays still.'),
      R:T(['Converter','Input shaft','Front planetary (reduced)','C3','Large sun S2','Long pinions',...os],['C3','B2'],`C3 drives the large sun at reduced speed while B2 holds the carrier. The long pinions turn the ring backwards (${rat('R')}:1 here; 4.015 published).`),
      1:T(['Converter','Input shaft','Front planetary (reduced)','C1','Small sun S3','Short + long pinions',...os],['C1','F1'],`Reduced speed drives the small sun while F1 holds the carrier, giving the deepest reduction (${rat(1)}:1 here; 5.250 published).`),
      2:T(['Converter','Input shaft','Front planetary (reduced)','C1','Small sun S3','Pinions',...os],['C1','B1'],'B1 holds the large sun instead of the carrier. The carrier now creeps forward, so the ring turns faster (3.03:1). The 1–2 shift only applies B1, because F1 simply overruns.'),
      3:T(['Converter','Input shaft','Front planetary (reduced)','C1 + C3','Both suns at reduced speed',...os],['C1','C3'],'With both suns driven at the same reduced speed, the Ravigneaux set locks and turns as one, so 3rd equals the front-set reduction (1.95:1).'),
      4:T(['Converter','Input shaft','Front planetary (reduced)','C1','Small sun S3','+ C4','Large sun at input speed',...os],['C1','C4'],'The small sun turns at reduced speed while C4 spins the large sun at full input speed. The ring settles between the two (1.46:1).'),
      5:T(['Converter','Input shaft','C2','Carrier at input speed','+ C1','Small sun (reduced)',...os],['C1','C2'],'C2 drives the carrier at input speed while the small sun stays at reduced speed, so the ring runs a little below input speed (1.22:1).'),
      6:T(['Converter','Input shaft','C2 + C4','Carrier + large sun at input speed',...os],['C2','C4'],'Carrier and large sun both turn at input speed, so the Ravigneaux set locks: direct drive, 1:1. The front planetary carries no load.'),
      7:T(['Converter','Input shaft','C2','Carrier at input speed','+ C3','Large sun (reduced)',...os],['C2','C3'],'The carrier turns at input speed but the large sun lags at reduced speed, so the ring overruns: overdrive (0.81:1).'),
      8:T(['Converter','Input shaft','C2','Carrier at input speed','+ B1','Large sun held',...os],['C2','B1'],'With the large sun held and the carrier at input speed, the ring runs fastest: 0.67:1 overdrive.')},
    chart:{cols:['C1','C2','C3','C4','B1','B2','F1'],rows:Object.fromEntries(['P','R','N','1','2','3','4','5','6','7','8'].map(p=>[p,['C1','C2','C3','C4','B1','B2','F1'].map(e=>AP[p].includes(e)?'●':p==='1'&&e==='B2'?'(●)':'')]))},
    steps:[['A fixed reduction up front','The front double-pinion planetary has its sun fixed to the case, so its ring always turns at about 1/1.95 of input speed. The clutches can feed that reduced speed or the full input speed to different members of the Ravigneaux set.'],
      ['Two elements per gear','Every gear applies exactly two of C1–C4, B1, B2 (F1 stands in for B2 in 1st). Each step up or down swaps just one element for another, which keeps shifts quick and smooth.'],
      ['Direct and overdrive','6th locks the Ravigneaux set for 1:1. In 7th and 8th the carrier runs at input speed while the large sun lags or is held, so the ring overruns the engine.'],
      ['Smaller steps','Eight ratios across a 7.8:1 spread means each upshift drops engine speed less than in a 5-speed, so the engine stays closer to its best rpm.']],
    note:'Layout: front double-pinion planetary with fixed sun (input on the carrier, reduced output on the ring), feeding a Ravigneaux set whose ring is the output; 3 gearsets, 2 brakes, 4 clutches, as published for the AWF8F35 family. Volvo uses both the TG-81SC and TG-81SD names for it, and both list the same ratios: 5.250, 3.029, 1.950, 1.457, 1.221, 1.000, 0.809, 0.673, reverse 4.015, final drive 3.329 (reported for an XC90 T8). The tooth counts here were worked out to reproduce those ratios within 0.4%. Positions of the clutches, brakes and counter gears are a schematic arrangement, not Aisin drawings. (●) B2 is applied in 1st only for engine braking in manual mode.',
    frame(v,st){v.pawl.rotation.x=lerp(.32,0,st.pawl)}};
}
