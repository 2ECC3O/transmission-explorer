import * as THREE from 'three';
import {lerp, isDrive} from '../util.js';
import {Mt, MAT} from '../render/materials.js';
import {at, cyl, ringM, meshPhase} from '../render/geometry.js';
import {part, spin, gear, pack, converter, fwdCase, shaft, axles, pawlAt} from '../render/parts.js';
import {label} from '../render/view.js';

export function buildHonda(v){
  const CS={C:[0,0],M:[1.5,-2.598],S:[1.5,2.598],I:[2.544,0],D:[-3.2,0]};
  const mR=.11,dMR=(16+11)*mR/2,dCR=(11+32)*mR/2;
  {const d=3,a=(dCR*dCR-dMR*dMR+d*d)/(2*d),h=Math.sqrt(dCR*dCR-a*a),ux=CS.M[0]/d,uz=CS.M[1]/d;const p1=[a*ux-h*uz,a*uz+h*ux],p2=[a*ux+h*uz,a*uz-h*ux];CS.RI=p1[1]<p2[1]?p1:p2}
  const EX={M:[0,2.2,-3.4],S:[0,2.2,3.4],C:[0,0,0],I:[0,5.2,0],D:[0,-3.6,0],RI:[0,.6,-1.6]};
  const exAt=(sh,x)=>{const e=EX[sh];return[e[0]+(x-4.5)*.55,e[1],e[2]]};
  const up=y=>new THREE.Vector3(0,y,0);
  converter(v,CS.M,-1.55,2.7,exAt('M',-1.55),1);
  shaft(v,'M','Mainshaft','In line with the crankshaft and driven by the turbine. It carries the 4th and 5th clutches and the gears for 4th, 5th, reverse and the idler. The reverse gear is part of the 4th gear.',CS.M,-1.4,9.6,.28,'M',exAt('M',4),['Mainshaft',9.3]);
  shaft(v,'S','Secondary shaft','Driven from the mainshaft through the idler gears. It carries the 1st, 2nd and 3rd clutches and their gears.',CS.S,.5,10.4,.28,'S',exAt('S',5),['Secondary shaft',7.4]);
  shaft(v,'C','Countershaft','The output shaft. 1st, 2nd, 3rd, 5th and park gears are splined to it. 4th and reverse spin free until the selector locks one of them. The final drive gear is part of the shaft.',CS.C,.5,9.3,.3,'C',exAt('C',5),['Countershaft',9.1]);
  shaft(v,'Ish','Idler shaft','Carries the idler gear that passes mainshaft rotation across to the secondary shaft.',CS.I,.55,1.45,.25,'I',exAt('I',1));
  const info={idler:'The idler chain (mainshaft → idler shaft → secondary shaft) keeps the secondary shaft turning whenever the mainshaft turns.',
    sec:n=>`Rides free on the secondary shaft until the ${n} clutch locks it to the shaft. It is always in mesh with the countershaft ${n} gear.`,
    cnt:()=>'Splined to the countershaft. It is always in mesh with its partner, so it turns at countershaft speed in every gear.'};
  const DI=Math.hypot(CS.M[0]-CS.I[0],CS.M[1]-CS.I[1]);
  const G={};
  G.mI=gear(v,'mIdl','Mainshaft idler gear',info.idler,{N:26,r:1.4,c:CS.M,x:1,w:.42,key:'M',hand:-1,ex:exAt('M',1)});
  G.iI=gear(v,'iIdl','Idler shaft idler gear',info.idler,{N:26,r:DI-1.4,c:CS.I,x:1,w:.42,key:'I',hand:1,phase:meshPhase(G.mI,{c:CS.I,N:26}),ex:exAt('I',1)});
  G.sI=gear(v,'sIdl','Secondary shaft idler gear',info.idler,{N:26,r:1.4,c:CS.S,x:1,w:.42,key:'S',hand:-1,phase:meshPhase(G.iI,{c:CS.S,N:26}),ex:exAt('S',1)});
  label(v,'iIdl','Idler gears',at(CS.I,1).add(up(1.4)),exAt('I',1));
  const pair=(n,cid,sid,sh,Nc,Ns,x,keyS)=>{const rc=Nc*3/(Nc+Ns),rs=Ns*3/(Nc+Ns),c=CS[sh];
    G[cid]=gear(v,cid,`Countershaft ${n} gear`,n==='4th'?'Free on the countershaft. The reverse selector locks it to the shaft in the forward ranges, so 4th can be used.':info.cnt(),{N:Nc,r:rc,c:CS.C,x,w:.46,key:cid==='c4'?'c4':'C',hand:1,ex:exAt('C',x)});
    gear(v,sid,`${sh==='M'?'Mainshaft':'Secondary shaft'} ${n} gear`,sh==='M'?`Rides free on the mainshaft until the ${n} clutch locks it to the shaft.${n==='4th'?' The reverse gear is part of it, so the 4th clutch also drives reverse.':''}`:info.sec(n),{N:Ns,r:rs,c,x,w:.46,key:keyS,hand:-1,phase:meshPhase(G[cid],{c,N:Ns}),ex:exAt(sh,x)})};
  pair('1st','c1','s1','S',61,23,3.1,'s1');pair('5th','c5','m5','M',30,53,4.0,'m5');pair('2nd','c2','s2','S',44,29,5.8,'s2');pair('4th','c4','m4','M',31,42,6.7,'m4');pair('3rd','c3','s3','S',28,27,8.8,'s3');
  G.cr=gear(v,'cRev','Countershaft reverse gear','Free on the countershaft. In R the selector locks it to the shaft. It is driven backwards through the reverse idler.',{N:32,r:32*mR/2,c:CS.C,x:7.9,w:.42,key:'cr',hand:1,ex:exAt('C',7.9)});
  G.ri=gear(v,'ri','Reverse idler gear','Sits between the mainshaft reverse gear and the countershaft reverse gear. Its extra mesh reverses the countershaft\'s direction.',{N:11,r:11*mR/2,c:CS.RI,x:7.9,w:.42,key:'ri',hand:-1,phase:meshPhase(G.cr,{c:CS.RI,N:11}),ex:exAt('RI',7.9)});
  gear(v,'mRev','Mainshaft reverse gear','Part of the mainshaft 4th gear, so it is driven by the 4th clutch. It drives the reverse idler.',{N:16,r:16*mR/2,c:CS.M,x:7.9,w:.42,key:'m4',hand:1,phase:meshPhase(G.ri,{c:CS.M,N:16}),ex:exAt('M',7.9)});
  label(v,'ri','Reverse idler',at(CS.RI,7.9).add(up(-.6)),exAt('RI',7.9));
  {const h=cyl(.62,1,MAT.gear(),24);h.position.copy(at(CS.M,7.3));spin(v,h,'m4');part(v,'m4','Mainshaft 4th gear','Rides free on the mainshaft until the 4th clutch locks it. The reverse gear is part of it.',h,{ex:exAt('M',7.3)})}
  G.fd=gear(v,'fd','Final drive gear','Part of the countershaft. It drives the differential ring gear for the final 4.44:1 reduction.',{N:16,r:16*3.2/87,c:CS.C,x:1,w:.5,key:'C',hand:1,ex:exAt('C',1)});
  gear(v,'ring','Final driven gear','Bolted to the differential case and driven by the countershaft final drive gear.',{N:71,r:71*3.2/87,c:CS.D,x:1,w:.5,key:'D',hand:-1,phase:meshPhase(G.fd,{c:CS.D,N:71}),ex:exAt('D',1)});
  label(v,'ring','Final drive',at(CS.D,1).add(up(-2.6)),exAt('D',1));
  axles(v,CS.D,-3.6,11.8,1,exAt('D',1));
  gear(v,'park','Park gear','Splined to the countershaft. In P the park pawl drops into its teeth and locks the countershaft.',{N:18,r:.9,c:CS.C,x:2.1,w:.35,key:'C',hand:1,ex:exAt('C',2.1)});
  v.pawl=pawlAt(v,new THREE.Vector3(2.1,-1.35,-1.25),[(2.1-4.5)*.55,-1.2,0]);
  const cl=(id,n,c,x,dir,sk,gk,sh)=>{pack(v,id,`${n} clutch`,`A wet multi-plate clutch. Steel plates are splined to the drum, which turns with the ${sk==='M'?'mainshaft':'secondary shaft'}. Friction discs are splined to the hub of the ${n} gear. ATF pressure pushes the piston and clamps the stack, locking the gear to its shaft.`,{c,x,dir,outer:sk,inner:gk,ex:exAt(sh,x)});
    label(v,id,`${n} clutch`,at(c,x).add(up(1.25)),exAt(sh,x))};
  cl('cl1','1st',CS.S,2.1,-1,'S','s1','S');cl('cl5','5th',CS.M,4.95,1,'M','m5','M');cl('cl2','2nd',CS.S,4.95,-1,'S','s2','S');cl('cl4','4th',CS.M,8.8,1,'M','m4','M');cl('cl3','3rd',CS.S,9.85,1,'S','s3','S');
  const selInfo='A sliding sleeve on a hub splined to the countershaft. A hydraulic servo and shift fork slide it onto the countershaft 4th gear in the forward ranges, or onto the reverse gear in R.';
  const hub=cyl(.55,.5,MAT.gear(),24);hub.position.copy(at(CS.C,7.3));spin(v,hub,'C');part(v,'sel','Reverse selector',selInfo,hub,{ex:exAt('C',7.3)});
  const sleeve=new THREE.Group();{const s=ringM(.85,.55,.42,MAT.steel(),36);sleeve.add(s,ringM(.9,.78,.1,MAT.dark(),36));spin(v,s,'C');
    const fork=new THREE.Group();const arm=new THREE.Mesh(new THREE.BoxGeometry(.1,.25,1.9),MAT.dark());arm.position.y=.95;const rod=cyl(.09,3.2,MAT.piston(),12);rod.position.set(.3,1.45,0);const servo=cyl(.3,1,Mt(0x5b636b),18);servo.position.set(1.9,1.45,0);fork.add(arm,rod,servo);fork.rotation.x=-.35;sleeve.add(fork);
    sleeve.position.copy(at(CS.C,6.95));part(v,'sel','Reverse selector',selInfo,sleeve,{ex:exAt('C',7.3)})}
  const sr=v.roots[v.roots.length-1];
  label(v,'sel','Reverse selector',at(CS.C,7.3).add(up(-.9)),exAt('C',7.3));
  fwdCase(v,{main:[[CS.C,2.75],[CS.M,2.35],[CS.S,1.95],[CS.I,1.95],[CS.RI,1.2]],diff:[CS.D,3.15],bell:{c:CS.M,x0:-2.7,x1:.3,r:3.05},diffEnd:2.8,x1:10.9},'Its shape follows a typical front-drive transaxle.',{mm:390,src:'an estimate'});

  const RC={P:0,N:0,R:16/32,1:-23/61,2:-29/44,3:-27/28,4:-42/31,5:-53/30};   // countershaft ÷ mainshaft
  const solve=(pos,out,T,sel)=>{const w={};let M,C;if(!isDrive(pos)){M=T;C=0}else{C=out;M=C/RC[pos]}
    w.T=M;w.M=M;w.I=-M;w.S=M;w.C=C;w.s1=-C*61/23;w.s2=-C*44/29;w.s3=-C*28/27;w.m5=-C*30/53;
    if(sel<.5){w.c4=C;w.m4=-C*31/42;w.ri=-w.m4*16/11;w.cr=-w.ri*11/32}else{w.cr=C;w.ri=-C*32/11;w.m4=-w.ri*11/16;w.c4=-w.m4*42/31}
    w.D=-C*16/71;return w};
  const idl=['mIdl','iIdl','Ish','sIdl','S'],out=['C','fd','ring','diff','axL','axR'],base=['cover','impeller','turbine','lockup','M'];
  const FS={1:['cl1','s1','c1'],2:['cl2','s2','c2'],3:['cl3','s3','c3'],4:['cl4','m4','c4','sel'],5:['cl5','m5','c5'],R:['cl4','m4','mRev','ri','cRev','sel']};
  const T=(steps,key,note)=>({steps,key,note});
  const idlS=['Converter','Mainshaft','Idler gears','Secondary shaft'],outS=['Countershaft','Final drive','Driveshafts'];
  return {key:'honda5',fam:'step',tc:true,cam:[-6,9,21],target:[3.6,.2,0],short:'Honda 5AT',name:'Honda 5-speed automatic',
    lede:'A parallel-shaft transmission with no planetary gears. Every gear stays in mesh, and five hydraulic clutches choose which pair carries the power.',
    positions:['P','R','N','1','2','3','4','5'],ratio:p=>1/RC[p],ratioAbs:p=>Math.abs(1/RC[p]),fdS:-71/16,solve,selector:true,lockG:'2345',
    inName:'Mainshaft',inKey:'M',midName:'Secondary shaft',midKey:'S',outName:'Countershaft',outKey:'C',
    elements:[{id:'cl1',name:'1st clutch'},{id:'cl2',name:'2nd clutch'},{id:'cl3',name:'3rd clutch'},{id:'cl4',name:'4th clutch'},{id:'cl5',name:'5th clutch'}],
    apply:{P:[],N:[],R:['cl4'],1:['cl1'],2:['cl2'],3:['cl3'],4:['cl4'],5:['cl5']},
    flowPaths:st=>{const p=st.pos;if(!isDrive(p))return[];
      const h=['turbine','M'],o=['C','fd','ring','diff','axL'],i=['mIdl','iIdl','sIdl','S'];
      const mid='123'.includes(p)?[...i,...FS[p]]:p==='R'?['cl4','m4','mRev','ri','cRev']:FS[p].slice(0,3);
      return[[...h,...mid,...o],['diff','axR']]},
    flowParts:p=>{const a=[...base];if('123NP'.includes(p))a.push(...idl);if(FS[p])a.push(...FS[p]);if(isDrive(p))a.push(...out);if(p==='P')a.push('park','pawl','C');return a},
    flow:{P:T(idlS,[],'No clutch is applied, so the countershaft gets no drive. The park pawl sits in the park gear and holds the countershaft, and with it the wheels.'),
      N:T(idlS,[],'The mainshaft and secondary shaft spin but no clutch is applied, so their gears idle and the countershaft stays still.'),
      R:T(['Converter','Mainshaft','4th clutch','Mainshaft reverse gear','Reverse idler','Countershaft reverse gear','Selector (R)',...outS],['4th clutch','Reverse idler','Selector (R)'],'The 4th clutch drives the 4th/reverse gear. The servo has slid the selector onto the reverse gear, and the reverse idler adds one more mesh, so the countershaft turns backwards.'),
      1:T([...idlS,'1st clutch','1st gear pair',...outS],['1st clutch'],'The 1st clutch locks the small secondary 1st gear to its shaft. It drives the large countershaft 1st gear for the biggest reduction (2.65:1).'),
      2:T([...idlS,'2nd clutch','2nd gear pair',...outS],['2nd clutch'],'The 2nd clutch applies while the 1st releases. From here the lock-up clutch can engage.'),
      3:T([...idlS,'3rd clutch','3rd gear pair',...outS],['3rd clutch'],'The 3rd pair is close to 1:1 (1.04). Power still takes the idler route through the secondary shaft.'),
      4:T(['Converter','Mainshaft','4th clutch','4th gear pair','Selector (D)',...outS],['4th clutch','Selector (D)'],'Power moves to the mainshaft: the 4th clutch drives the countershaft 4th gear, which the selector locks to the countershaft. The secondary-shaft gears just idle.'),
      5:T(['Converter','Mainshaft','5th clutch','5th gear pair',...outS],['5th clutch'],'In 5th the large mainshaft 5th gear drives the small countershaft gear. The countershaft turns faster than the engine (0.57:1 overdrive).')},
    chart:{cols:['1st','2nd','3rd','4th','5th','Selector','Lock-up'],rows:{P:['','','','','','Park pawl',''],R:['','','','●','','Reverse',''],N:['','','','','','–',''],1:['●','','','','','4th',''],2:['','●','','','','4th','●'],3:['','','●','','','4th','●'],4:['','','','●','','4th','●'],5:['','','','','●','4th','●']}},
    steps:[['Transaxle','The gearbox and the differential share one case, beside an engine turned across the car. That layout is a transaxle. Try the other layouts on the Build a car page.'],['Constant mesh','Every gear pair stays meshed all the time. A gear that isn\'t selected free-wheels on its shaft. Watch the secondary-shaft gears turn at different speeds from their shaft.'],
      ['Clutch to clutch','On a shift, pressure bleeds off the outgoing clutch while it builds in the incoming one. Both slip for a moment, so torque never drops to zero.'],
      ['Engine speed falls','Road speed stays the same through an upshift, so the engine and mainshaft slow down to suit the taller ratio.'],
      ['Reverse without a clutch','Reverse reuses the 4th clutch. A servo slides the selector from 4th gear to the reverse gear, and the reverse idler flips the direction.']],
    note:'Layout from Honda\'s 5-speed service documentation for the K-series version (CR-V, Element, RSX): mainshaft with the 4th and 5th clutches, secondary shaft with the 1st–3rd clutches, idler shaft, and a countershaft carrying the final drive, park gear and reverse selector. Ratios match Honda\'s published 2005–06 CR-V figures: 2.652, 1.517, 1.037, 0.738, 0.566, reverse 2.000, final drive 4.438. Tooth counts are chosen to give those ratios, and part sizes are approximate. V6 versions add a 1st-hold clutch and a one-way clutch, which aren\'t shown.',
    frame(v,st){sleeve.position.x=sr.base.x+.7*st.sel+sr.ex.x*v.expl;v.pawl.rotation.x=lerp(.32,0,st.pawl)}};
}
