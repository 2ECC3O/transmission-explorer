// Pure drivetrain physics: engine firing and torque ripple, differentials, AWD couplings and a quasi-static car.
// No three.js and no DOM, so tests and tools can load it in Node. All wheel torques are at the wheel (after the final drive).
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2,sum=a=>a.reduce((x,y)=>x+y,0),avg=a=>sum(a)/a.length;
export const G=9.81;

/* ---------- engines: cylinder layouts and torque ripple ---------- */
// c: [position along the crank, bank angle in degrees (0 = inline), start of the power stroke in the 720 degree cycle]
export const LAYOUTS={
  i1:{name:'Single',c:[[0,0,0]]},
  i3:{name:'Inline-3',c:[[0,0,0],[1,0,480],[2,0,240]]},
  i4:{name:'Inline-4',c:[[0,0,0],[1,0,540],[2,0,180],[3,0,360]]},
  i5:{name:'Inline-5',c:[[0,0,0],[1,0,144],[2,0,576],[3,0,288],[4,0,432]]},
  i6:{name:'Inline-6',c:[[0,0,0],[1,0,480],[2,0,240],[3,0,600],[4,0,120],[5,0,360]]},
  v6:{name:'V6 (60°)',c:[[0,-30,0],[0,30,360],[1,-30,240],[1,30,600],[2,-30,480],[2,30,120]]},
  v8:{name:'V8 (cross-plane)',c:[[0,30,0],[1,30,630],[2,30,270],[3,30,180],[0,-30,450],[1,-30,360],[2,-30,540],[3,-30,90]].map(([x,b,f])=>[x,b*1.5,f])},
  f4:{name:'Flat-4 (boxer)',c:[[0,-90,0],[1,-90,180],[0,90,360],[1,90,540]]},
  f6:{name:'Flat-6 (boxer)',c:[[0,-90,0],[1,-90,480],[2,-90,600],[0,90,240],[1,90,360],[2,90,120]]}
};
// piston travel below top dead centre, as a fraction of the stroke, for a crank angle in degrees. Rod length is 3.2 cranks.
const RL=3.2;
export const pistonDrop=deg=>{const a=deg*Math.PI/180,r=.5,l=RL*r;return(r*(1-Math.cos(a))+l-Math.sqrt(l*l-r*r*Math.sin(a)**2))};
const dsdphi=a=>{const r=.5,l=RL*r,s=Math.sin(a);return r*(s+r*s*Math.cos(a)/Math.sqrt(l*l-r*r*s*s))};
// gas pressure on a piston, 0 to 1, by degrees into its 720 degree cycle (0 = firing top dead centre)
const gas=ph=>ph<180?(1-Math.exp(-(ph+8)/8))*Math.exp(-ph/45)+.04:ph>=540?.04+.5*((ph-540)/180)**3.5:.03;
export const stroke=(deg,fire)=>{const ph=(((deg-fire)%720)+720)%720;return ph<180?'Power':ph<360?'Exhaust':ph<540?'Intake':'Compression'};
const ripT={};
function ripTable(id){return ripT[id]||(()=>{const L=LAYOUTS[id],t=[];for(let d=0;d<720;d++){let T=0;for(const[,,f]of L.c){const ph=(((d-f)%720)+720)%720;T+=gas(ph)*dsdphi((ph%360)*Math.PI/180)}t.push(T)}
  const mean=avg(t);return ripT[id]=t.map(x=>x/mean)})()}
// torque at a crank angle, as a multiple of the mean torque
export const instTorque=(id,deg)=>ripTable(id)[((Math.round(deg)%720)+720)%720];
// peak-to-peak torque ripple as a fraction of the mean, before any flywheel
export const ripple=id=>{const t=ripTable(id);return Math.max(...t)-Math.min(...t)};

/* ---------- differentials ---------- */
export const DIFFS={
  open:{name:'Open',tbr:1},
  lsd:{name:'Limited slip (clutch pack)',tbr:1,pre:200,ramp:.3},
  torsen:{name:'Torsen (3:1 bias)',tbr:3},
  locked:{name:'Locked',lock:1}
};
// Split torque Tin between outputs A and B (shares sa and 1-sa) when each can carry at most cA and cB.
// The side with less grip holds at its limit. The other side may take up to bias x that, plus any clutch preload and ramp.
export function splitDiff(Tin,cA,cB,d={},sa=.5){
  const sb=1-sa,X=Math.min(Tin,sa>0?cA/sa:Infinity,sb>0?cB/sb:Infinity);let a=sa*X,b=sb*X;
  if(X<Tin&&sa>0&&sb>0){
    const aLow=cA/sa<=cB/sb,sl=aLow?sa:sb,sh=1-sl,cl=aLow?cA:cB,ch=aLow?cB:cA;
    const bias=cl*(d.tbr||1)*sh/sl+(d.pre||0)+(d.ramp||0)*Tin;
    const th=Math.max(0,Math.min(ch,Tin-cl,d.lock?Infinity:bias));
    if(aLow){a=cl;b=th}else{b=cl;a=th}
  }
  return[a,b];
}
// how much of the speed difference the diff holds back: 0 for open, near 1 for locked
export const lockFrac=(a,b)=>{const hi=Math.max(a,b);return hi>1?clamp(1-Math.min(a,b)/hi,0,1):0};
// how hard a diff binds on a surface that grips: 1 when locked, partial for bias and clutch types under load
export const bindFrac=(d,T)=>d.lock?1:d.tbr>1?(d.tbr-1)/(d.tbr+1)*Math.min(1,T/800):(d.pre||d.ramp)?Math.min(1,((d.pre||0)+(d.ramp||0)*T)/(T+400)):0;

/* ---------- centre systems ---------- */
export const CENTRE={
  open:{name:'Open centre diff (40:60)',type:'diff',sa:.4,tbr:1},
  torsen:{name:'Torsen centre diff (40:60)',type:'diff',sa:.4,tbr:2.7},
  viscous:{name:'Viscous coupling',type:'coupling',k:2.2,pre:0,rmax:.5},
  haldex:{name:'Clutch coupling (Haldex type)',type:'coupling',k:1.6,pre:140,rmax:.5},
  eaxle:{name:'Electric rear axle (e-AWD)',type:'eaxle',rmax:.5,motor:1800},
  fixed:{name:'Part-time 4WD (no centre diff)',type:'diff',sa:.5,tbr:1,lock:1},
  open50:{name:'Open centre diff (50:50)',type:'diff',sa:.5,tbr:1,short:'OPEN 50:50'},
  ultra:{name:'Clutch coupling, front-biased (quattro ultra type)',type:'coupling',k:1.8,pre:100,rmax:.5,short:'CLUTCH'},
  grn:{name:'Electronic clutch, Normal 60:40 front:rear',type:'coupling',k:2,pre:100,base:.4,rmax:.5,short:'CLUTCH 60:40'},
  grs:{name:'Electronic clutch, Sport 30:70',type:'coupling',k:2,pre:100,base:.7,rmax:.7,short:'CLUTCH 30:70'},
  grt:{name:'Electronic clutch, Track 50:50',type:'coupling',k:2,pre:100,base:.5,rmax:.5,short:'CLUTCH 50:50'},
  subc:{name:'Electronic clutch, 60:40 front:rear (Subaru CVT type)',type:'coupling',k:2,pre:100,base:.4,rmax:.5,short:'CLUTCH 60:40'},
  subm:{name:'Planetary diff 50:50 with viscous LSD (Subaru manual type)',type:'diff',sa:.5,tbr:1,pre:250,ramp:.1,short:'VISCOUS LSD'},
  xdrive:{name:'Electronic clutch, rear-biased (BMW xDrive type)',type:'coupling',rb:true,k:2,pre:100,base:.3,rmax:.8,short:'CLUTCH REAR-BIAS'},
  ptm:{name:'Electronic clutch, rear-biased (Porsche PTM type)',type:'coupling',rb:true,k:2,pre:100,base:.1,rmax:.5,short:'CLUTCH REAR-BIAS'},
  mb4:{body:'sedanL',tyre:'summer',name:'Planetary diff 45:55 with clutch assist (4MATIC type)',type:'diff',sa:.45,tbr:1,pre:150,ramp:.1,short:'45:55 + CLUTCH'},
  hrt:{name:'Dual-pump hydraulic clutch (Honda Real Time AWD type)',type:'coupling',k:2.5,pre:80,rmax:.5,short:'HYDRAULIC CLUTCH'}
};
// Named real-world systems. lay and diffs are what the car page sets; avail says which lockers the real system has.
// The torque splits are typical figures, not engineering data.
export const SYSTEMS={
  gwagon:{body:'suv',tyre:'at',name:'Mercedes G-Class (3 locking diffs, low range)',lay:'truck',cen:'open50',dF:'open',dR:'open',avail:{c:1,f:1,r:1,low:1}},
  truck4x4:{body:'pickup',tyre:'at',name:'Part-time 4x4 truck (transfer case, low range)',lay:'truck',cen:'fixed',dF:'open',dR:'open',avail:{f:1,r:1,low:1}},
  gr4n:{body:'hatch',tyre:'uhp',name:'Toyota GR-Four, Normal 60:40 (GR Yaris, GR Corolla)',lay:'awdT',cen:'grn',dF:'torsen',dR:'torsen',avail:{}},
  gr4s:{body:'hatch',tyre:'uhp',name:'Toyota GR-Four, Sport 30:70',lay:'awdT',cen:'grs',dF:'torsen',dR:'torsen',avail:{}},
  gr4t:{body:'hatch',tyre:'uhp',name:'Toyota GR-Four, Track 50:50',lay:'awdT',cen:'grt',dF:'torsen',dR:'torsen',avail:{}},
  audi:{body:'sedanL',tyre:'summer',name:'Audi quattro (Torsen centre, 40:60)',lay:'awdL',cen:'torsen',dF:'open',dR:'open',avail:{}},
  audiu:{body:'sedanL',tyre:'summer',name:'Audi quattro ultra (clutch, front-biased)',lay:'awdL',cen:'ultra',dF:'open',dR:'open',avail:{}},
  subcvt:{body:'cross',tyre:'eco',name:'Subaru Symmetrical AWD (CVT, clutch 60:40)',lay:'awdL',cen:'subc',dF:'open',dR:'open',avail:{}},
  submt:{body:'sedan',tyre:'summer',name:'Subaru Symmetrical AWD (manual, viscous LSD centre)',lay:'awdL',cen:'subm',dF:'open',dR:'lsd',avail:{}},
  bmw:{body:'sedanL',tyre:'summer',name:'BMW xDrive (clutch, rear-biased)',lay:'awdL',cen:'xdrive',dF:'open',dR:'open',avail:{}},
  mb4:{name:'Mercedes 4MATIC (45:55 planetary)',lay:'awdL',cen:'mb4',dF:'open',dR:'open',avail:{}},
  porsche:{body:'coupe',tyre:'uhp',name:'Porsche Traction Management (911 Carrera 4)',lay:'awdMid',cen:'ptm',dF:'open',dR:'lsd',avail:{}},
  vw:{body:'hatch',tyre:'summer',name:'VW 4Motion (Haldex clutch)',lay:'awdT',cen:'haldex',dF:'open',dR:'open',avail:{}},
  toyefour:{body:'cross',tyre:'eco',name:'Toyota e-Four (electric rear motor, hybrids)',lay:'awdT',cen:'eaxle',dF:'open',dR:'open',avail:{}},
  honda:{body:'cross',tyre:'eco',name:'Honda Real Time AWD (dual-pump clutch)',lay:'awdT',cen:'hrt',dF:'open',dR:'open',avail:{}},
  hondavtm:{body:'cross',tyre:'eco',name:'Honda i-VTM4 (rear torque vectoring, approximated by a rear LSD)',lay:'awdT',cen:'hrt',dF:'open',dR:'lsd',avail:{}}
};
// front and rear axle torque. slip is the front-to-rear speed difference in rpm; lock forces the centre closed.
export function centreSplit(cs,lock,Tin,cF,cR,slip){
  if(cs.type==='diff')return splitDiff(Tin,cF,cR,lock?{...cs,lock:1}:cs,cs.sa);
  if(cs.type==='coupling'){ // one axle is driven directly, the other through a clutch. rb: the rear axle is the direct one
    const A=cs.rb?cR:cF,B=cs.rb?cF:cR,cmax=Math.min(cs.rmax*Tin,lock?Infinity:Math.max((cs.base||0)*Tin,cs.pre+cs.k*slip)),x=Math.min(cmax,Tin,B),a=Math.min(Tin-x,A);return cs.rb?[x,a]:[a,x]}
  const r=Math.min(cR,cs.motor,lock?Tin*.5:Math.max(Tin-cF,Tin*.3),cs.rmax*Tin);return[Math.min(cF,Tin-r),r];
}
const axleCap=(d,a,b)=>sum(splitDiff(1e9,a,b,d));

/* ---------- the car ---------- */
export const LAYS={
  fwd:{name:'Front engine, front drive (transaxle)',drive:'F',fw:.62,eng:'front',ta:'transverse transaxle: gearbox and diff in one case beside the engine',mass:1350},
  rwd:{name:'Front engine, rear drive (propshaft)',drive:'R',fw:.53,eng:'front',ta:'gearbox behind the engine, propshaft to a separate rear diff',mass:1500},
  rwdTa:{name:'Front engine, rear drive (rear transaxle)',drive:'R',fw:.50,eng:'front',ta:'gearbox and diff in one case at the back, joined to the engine by a torque tube',mass:1550},
  mid:{name:'Mid or rear engine, rear drive (transaxle)',drive:'R',fw:.40,eng:'mid',ta:'engine and transaxle both behind the cabin',mass:1450},
  awdT:{name:'Front engine, AWD (transverse)',drive:'A',fw:.58,eng:'front',ta:'transverse transaxle with a power take-off to a rear coupling',mass:1600},
  awdMid:{name:'Mid or rear engine, AWD',drive:'A',fw:.38,eng:'mid',ta:'transaxle behind the cabin with a shaft forward to the front axle',mass:1550},
  awdL:{name:'Front engine, AWD (longitudinal)',drive:'A',fw:.54,eng:'front',ta:'gearbox with a centre diff on its tail, shafts to both axles',mass:1700},
  truck:{name:'4x4 truck or SUV (transfer case)',drive:'A',fw:.52,eng:'front',ta:'gearbox, then a transfer case with low range',mass:2200}
};
export const LOW=2.72;
export const wheelKin=(R,L=2.7,t=1.6)=>{if(!R)return[1,1,1,1];const Rf=Math.hypot(R,L),k=Rf/R;return[k*(1-t/(2*Rf)),k*(1+t/(2*Rf)),1-t/(2*R),1+t/(2*R)]};
// Give each wheel its torque. c: {drive, dF, dR, cen, lk:{c,f,r}}; cap: grip limit of each wheel [FL,FR,RL,RR].
// Returns torques, the speed factor of each wheel (1 = rolling, above 1 = spinning), the lock fractions and the share to the rear.
export function solveDrive(c,Tin,cap,rpm=0){
  const dF={...DIFFS[c.dF]},dR={...DIFFS[c.dR]};if(c.lk.f)dF.lock=1;if(c.lk.r)dR.lock=1;
  const cs={...CENTRE[c.cen]},capF=axleCap(dF,cap[0],cap[1]),capR=axleCap(dR,cap[2],cap[3]);
  const run=slip=>{let Tf=0,Tr=0;
    if(c.drive==='F')Tf=Tin;else if(c.drive==='R')Tr=Tin;else[Tf,Tr]=centreSplit(cs,c.lk.c,Tin,capF,capR,slip);
    return[Tf,Tr,splitDiff(Tf,cap[0],cap[1],dF),splitDiff(Tr,cap[2],cap[3],dR)]};
  let slip=0,res,s=[0,0,0,0];
  for(let i=0;i<5;i++){
    res=run(slip);const T=[...res[2],...res[3]],u=Tin>1?Math.max(0,(Tin-sum(T))/Tin):0;
    s=T.map((t,j)=>t>=cap[j]*.98&&u>.02?.35*clamp(u*1.6,0,1):0);slip=Math.abs(Math.min(s[0],s[1])-Math.min(s[2],s[3]))*rpm}
  const[Tf,Tr,f,r]=res,lf=lockFrac(f[0],f[1]),lr=lockFrac(r[0],r[1]);
  const wheel=(a,b,lk)=>{const m=Math.min(a,b),d=(1-lk)*(a-b);return[1+m+d,1+m-d]};
  return{T:[...f,...r],w:[...wheel(s[0],s[1],lf),...wheel(s[2],s[3],lr)],Tf,Tr,lf,lr,rear:Tf+Tr>1?Tr/(Tf+Tr):0,slip};
}


/* ---------- body styles, tyres, wheels and weather ---------- */
// Cd, frontal area (m2), kerb mass (kg) and centre of gravity height (m): typical values for each style, partly estimated.
export const BODY={
  hatch:{name:'Hatchback',cd:.30,A:2.1,mass:1200,cg:.52},
  sedan:{name:'Compact sedan',cd:.29,A:2.15,mass:1320,cg:.52},
  sedanL:{name:'Large sedan',cd:.25,A:2.35,mass:1850,cg:.53},
  coupe:{name:'Sports coupe',cd:.31,A:2.05,mass:1450,cg:.46},
  super:{name:'Supercar (mid-engine)',cd:.33,A:1.95,mass:1400,cg:.42},
  cross:{name:'Crossover SUV',cd:.32,A:2.6,mass:1650,cg:.62},
  suv:{name:'Boxy SUV',cd:.57,A:2.9,mass:2500,cg:.80},
  pickup:{name:'Pickup truck',cd:.40,A:3.2,mass:2250,cg:.75}
};
// mu: grip against a dry-road summer tyre (1.0). lo: extra factor on snow, ice and mud (surface grip below 0.5). crr: rolling resistance.
export const TYRES={
  eco:{name:'Eco or all-season',mu:.9,lo:1.1,crr:.008},
  summer:{name:'Performance summer',mu:1,lo:.8,crr:.010},
  uhp:{name:'Ultra-high-performance summer',mu:1.12,lo:.75,crr:.011},
  rc:{name:'Semi-slick track tyre',mu:1.35,lo:.5,crr:.014},
  winter:{name:'Winter',mu:.88,lo:1.5,crr:.010},
  at:{name:'All-terrain',mu:.85,lo:1.25,crr:.014},
  mt:{name:'Mud-terrain',mu:.78,lo:1.4,crr:.018}
};
// 'width/aspectRrim', e.g. 255/40R19. Rolling radius is 0.975 of the nominal radius.
export const rolling=sz=>{const[,w,a,r]=sz.match(/(\d+)\/(\d+)R(\d+)/);return(r*25.4/2+w*a/100)*.975/1000};
export const tyreW=sz=>+sz.split('/')[0];
export const SIZES=['185/65R15','205/55R16','225/45R17','235/40R18','235/35R19','255/40R19','255/35R20','295/30R20','305/30R20','265/70R17','275/55R20','285/75R16'];
// air density from altitude (m) and temperature (C)
export const rhoAir=(alt=0,tC=15)=>101325*(1-2.25577e-5*alt)**5.2559/(287.05*(tC+273.15));

/* ---------- hybrid and electric: motor, battery, three power-split systems ---------- */
// Ratios run from motor or engine to the wheel, final drive included. Only Toyota's 30/78 planetary and the Prius 2.636 and 3.267 reductions are published;
// the rest, and every motor and battery default, is a typical or estimated figure. The sliders exist so you can change them.
export const HYB={
  ehev:{name:'Honda e:HEV style (series, engine lock-up)',rM:8.2,rE:2.85,lock:75,eff:.95,def:{kW:135,Nm:315,kWh:1.05,cDis:30,cChg:25}},
  ths:{name:'Toyota e-CVT style (power split)',rho:30/78,rRing:3.267,rM:2.636,mg1:10000,eff:.96,def:{kW:53,Nm:163,kWh:.75,cDis:36,cChg:30}},
  etech:{name:'Renault E-Tech style (dog box and motor)',rE:[13.2,8.2,5.5,3.9],rM:8,eff:.95,def:{kW:36,Nm:205,kWh:1.2,cDis:20,cChg:15}},
  ev:{def:{kWh:75,cDis:3,cChg:2}}
};
export const HMODES=['Auto','EV','Engine','Charge'];
const EM=.93,EB=.97,EG=.93; // motor and inverter, battery, generator efficiencies, each way
export const newHy=(sys,o={})=>({sys,...HYB[sys].def,mode:'Auto',soc0:.6,socT:.55,regen:.6,wmax:13500*TAU/60,...o});
const motTq=(h,w)=>w<1?h.Nm:Math.min(h.Nm,h.kW*1000/w)*clamp((h.wmax-w)/(.1*h.wmax),0,1);
export const batLimits=(h,soc)=>({dis:h.kWh*h.cDis*1000*clamp((soc-.05)/.05,0,1),chg:h.kWh*h.cChg*1000*clamp((.98-soc)/.05,0,1)});
const pkP=e=>e._pk??=Math.max(...Array.from({length:60},(_,i)=>{const E=e.idle+(e.red-e.idle)*i/59;return e.tq(E)*E*TAU/60}));
// engine speed that delivers power P at about 85% load: the "efficient" line
const opRpm=(e,P,pf)=>{for(let E=Math.max(1300,e.idle+300);E<e.red*.9;E+=100)if(e.tq(E)*pf*.85*E*TAU/60>=P)return E;return e.red*.9};
// one step of the hybrid driveline. nW: wheel rpm of the driven wheels. Returns the torque going into the axle(s), before final-drive losses.
function hybStep(car,dt,nW,thr,pf){
  const c=car.cfg,h=c.hy,S=HYB[h.sys],e=c.eng,hs=car.hy,soc=hs.soc,mode=h.mode,ww=nW*TAU/60,kmh=car.v*3.6,lim=batLimits(h,soc),k=c.lk.low?LOW:1;
  const hasIce=!e.ev,Pk=hasIce?pkP(e)*pf:0,tqE=E=>e.tq(E)*pf,regen=h.regen;
  const wmot=ww*(S.rho?S.rRing*S.rM:S.rM)*k,Tmax=motTq(h,wmot);
  let ice=hs.ice;const wantP=thr*Tmax*wmot/EM;
  if(!hasIce||mode==='EV')ice=false;else if(mode==='Engine'||mode==='Charge')ice=true;
  else{if(!ice&&(soc<h.socT-.08||wantP>.75*lim.dis))ice=true;else if(ice&&soc>h.socT+.03&&wantP<.4*lim.dis)ice=false}
  if(hasIce&&soc<.04)ice=true;
  if(S.rho&&hasIce&&mode!=='EV'&&ww*S.rRing*k/S.rho>S.mg1*TAU/60*.9)ice=true; // MG1 cannot spin that fast with the engine stopped
  hs.ice=ice;
  const chgW=mode==='Charge'?lim.chg:clamp((h.socT-soc)/.15,0,1)*.5*lim.chg;
  const out={E:0,Te:0,Pe:0,Tm:0,Tin:0,Pnet:0,Pg:0,ice,ratio:S.rM,wmot,mode:'EV',gear:0};
  // motor torque after the battery limit, and regen on lift-off
  const motor=(Treq,Pgen)=>{let Tm=Treq;
    if(thr<.03)Tm=-regen*.6*Tmax;
    const Pav=Pgen+lim.dis*EB;if(Tm>0&&wmot>=1)Tm=Math.min(Tm,Math.max(0,Pav)*EM/wmot);
    if(Tm<0&&wmot>=1)Tm=Math.max(Tm,-(lim.chg/EB+Pgen)/(EM*wmot));
    return Tm};
  const elec=Tm=>Tm>0?Tm*wmot/EM:Tm*wmot*EM;
  const series=()=>{let E=0,Te=0,Pg=0;
    if(ice){const Pm=Math.max(0,thr*Tmax*wmot/EM),tgt=Math.max(6000,Pm-(mode==='Charge'||soc<h.socT-.02?0:.5*lim.dis)+chgW),Pme=Math.min(tgt/EG,Pk*.9);E=opRpm(e,Pme,pf);const wE=E*TAU/60;Te=Math.min(Pme/wE,tqE(E));Pg=Te*wE*EG}
    const Tm=motor(thr*Tmax,Pg),Pm=elec(Tm);let Pnet=Pm-Pg;
    if(Pnet<0&&-Pnet*EB>lim.chg&&Pg>0){Pg=Math.max(0,Pm+lim.chg/EB);Te=E?Pg/EG/(E*TAU/60):0;Pnet=Pm-Pg}
    Object.assign(out,{E,Te,Pe:Te*E*TAU/60,Tm,Tin:Tm*S.rM*k,Pnet,Pg,mode:ice?'Series':'EV'})};
  const parallel=rE=>{const Ee=ww*rE*k*60/TAU,E=Math.max(Ee,e.idle),on=car.sh<=0&&thr>=.03&&Ee<e.red;
    const Te=on?thr*tqE(E):0;let Tm;
    if(thr<.03)Tm=motor(0,0);
    else if(mode==='Engine')Tm=0;
    else if(soc<h.socT||mode==='Charge'){const f=mode==='Charge'?1:clamp((h.socT-soc)/.1,0,1);Tm=-Math.min(Tmax,.3*Te*rE/S.rM*f+0,(lim.chg/EB)/(EM*Math.max(wmot,1)));if(f<1)Tm=Math.max(Tm,-.3*Te*rE/S.rM*f)}
    else Tm=motor(thr*Tmax,0);
    const Pm=elec(Tm);
    Object.assign(out,{E,Te,Pe:Te*E*TAU/60,Tm,Tin:(Te*rE+Tm*S.rM)*k,Pnet:Pm,Pg:0,mode:'Parallel',ratio:rE})};
  if(h.sys==='ehev'){if(ice&&kmh>S.lock&&mode!=='Charge')parallel(S.rE);else series()}
  else if(h.sys==='etech'){
    if(car.sh>0)car.sh=Math.max(0,car.sh-dt);
    if(ice&&mode!=='Charge'&&kmh>25){
      if(car.sh<=0){const Eg=g=>ww*S.rE[g-1]*k*60/TAU,upR=lerp(e.light,e.up,clamp((thr-.3)/.5,0,1));
        if(car.g<4&&Eg(car.g)>upR){car.g++;car.sh=.25}else if(car.g>1&&Eg(car.g-1)<upR*.85&&Eg(car.g)<e.idle+400){car.g--;car.sh=.25}}
      parallel(S.rE[car.g-1]);out.gear=car.g}
    else{car.g=1;series()}}
  else{ // power split: ring torque from the engine is Te/(1+rho), MG1 holds the rest
    const rho=S.rho,wr=ww*S.rRing*k,TmRingMax=Tmax*S.rM,mg=S.mg1*TAU/60,TcapEst=ice?tqE(2500)/(1+rho):0;
    const eng=tgt=>{const E0=opRpm(e,tgt,pf);let wE=E0*TAU/60,E=E0,ws=((1+rho)*wE-wr)/rho;
      if(Math.abs(ws)>mg){ws=Math.sign(ws)*mg;wE=(rho*ws+wr)/(1+rho);E=Math.max(wE*60/TAU,e.idle)}
      wE=E*TAU/60;const Te=Math.min(tgt/wE,tqE(E)),P1=Te*rho/(1+rho)*ws;return{E,Te,Tr:Te/(1+rho),P1el:P1>0?P1*EG:P1/EG}};
    let en={E:0,Te:0,Tr:0,P1el:0},tgt=0;
    const solve=()=>{const Tcap=ice?tqE(en.E||2500)/(1+rho):0,Tm=motor(clamp(thr*(TmRingMax+Tcap)-en.Tr,-TmRingMax,TmRingMax)/S.rM,en.P1el);return[Tm,elec(Tm)]};
    if(ice){const Pw=thr*(TmRingMax+TcapEst)*wr,disAllow=mode==='Charge'||soc<h.socT-.02?0:.5*lim.dis;
      tgt=Math.min(thr<.03?6000:Math.max(6000,Pw*.9-disAllow+chgW,thr>.5?(thr-.5)*1.6*Pk:0),Pk*.95);en=eng(tgt);
      // the engine may not charge the battery faster than it accepts: back it off
      // and the wheels may not get more torque than the pedal asks for
      for(let i=0;i<8;i++){const[Tm,Pm]=solve(),Pnet=Pm-en.P1el,over=en.Tr+Tm*S.rM-thr*(TmRingMax+tqE(en.E)/(1+rho));
        if(-Pnet*EB>lim.chg&&en.P1el>0)tgt=Math.max(6000,tgt*Math.max(.3,(Pm+lim.chg/EB)/en.P1el));
        else if(over>8&&thr>=.03&&tgt>6000)tgt=Math.max(6000,tgt*.8);else break;en=eng(tgt)}}
    const[Tm,Pm]=solve();
    Object.assign(out,{E:en.E,Te:en.Te,Pe:en.Te*en.E*TAU/60,Tm,Tin:(en.Tr+Tm*S.rM)*S.rRing*k,Pnet:Pm-en.P1el,Pg:en.P1el,mode:ice?'Split':'EV',ratio:S.rRing})}
  out.Pbat=out.Pnet>0?out.Pnet/EB:out.Pnet*EB;
  return out}

export function newCar(cfg){return{cfg,v:0,E:cfg.eng.idle,g:1,sh:0,a:0,w:[1,1,1,1],rt:null,fuel:0,dist:0,hy:cfg.hy?{soc:cfg.hy.soc0,ice:false,Pbat:0}:null,out:{T:[0,0,0,0],cap:[0,0,0,0],kmh:0,E:0,g:1,a:0,bind:0,rear:0,Tw:0,lf:0,lr:0,spin:[1,1,1,1],rA:[.33,.33,.33,.33],rho:1.225,hy:null,bat:null,loss:{crank:0,driveline:0,aero:0,roll:0,grade:0,wheels:0,eta:1}}}}
// u: {thr 0..1, radius metres (0 = straight, positive = left), mu:[FL,FR,RL,RR], grade %, gear: 'auto' or a number}
// cfg may also hold: body, tyre, szF, szR (tyre sizes), alt, tempC. Without them it is a 1.3 tonne car on 0.334 m tyres at sea level.
export function stepCar(car,dt,u){
  const c=car.cfg,e=c.eng,b=c.box,m=c.mass,L=c.lay,fw=L.fw,drv=L.drive==='R'?[2,3]:L.drive==='F'?[0,1]:[0,1,2,3];
  const body=c.body||{cd:.31,A:2.2,cg:.55},tyre=c.tyre||{mu:1,lo:1,crr:.012},rF=c.szF?rolling(c.szF):e.tyre,rR=c.szR?rolling(c.szR):rF,rA=[rF,rF,rR,rR];
  // turbo engines lose less power with height than naturally aspirated ones
  const rho=rhoAir(c.alt||0,c.tempC??15),pf=e.ev?1:Math.min(1,(rho/1.225)**(e.t1-e.t0>1000?.35:.9)),wk=[c.szF?tyreW(c.szF):225,c.szF?tyreW(c.szF):225,c.szR?tyreW(c.szR):225,c.szR?tyreW(c.szR):225];
  const kin=wheelKin(u.radius),lowK=c.lk.low?LOW:1,fd=b.fd*lowK,thr=clamp(u.thr,0,1);
  const wrpm=i=>car.v*kin[i]*car.w[i]/(TAU*rA[i])*60,nDr=avg(drv.map(wrpm)),nRef=car.v/(TAU*rR)*60,n=b.r.length;
  const ratioOf=g=>b.r[g-1]*fd;
  let ratio;
  if(b.type==='cvt'){const Et=lerp(e.idle+600,e.pRpm,thr),want=clamp(Et/Math.max(nDr,1),b.r[1]*fd,b.r[0]*fd);car.rt=car.rt==null?want:car.rt+(want-car.rt)*Math.min(1,dt/.25);ratio=car.rt}
  else if(b.type==='ev')ratio=b.r[0]*fd;
  else if(b.type==='hyb')ratio=1;
  else{
    if(u.gear!=='auto'&&u.gear!=null)car.g=clamp(+u.gear,1,n);
    else if(car.sh<=0){const upR=lerp(e.light,e.up,clamp((thr-.3)/.5,0,1)),Eg=g=>nDr*ratioOf(g);
      if(car.g<n&&Eg(car.g)>upR){car.g++;car.sh=.3}
      else if(car.g>1&&Eg(car.g-1)<upR*.85&&Eg(car.g)<e.idle+400){car.g--;car.sh=.3}}
    car.sh=Math.max(0,car.sh-dt);ratio=ratioOf(car.g)}
  // efficiency: gearbox, final drive and diff (0.98), and an extra transfer case, propshaft and diff on AWD (0.96)
  const eta=b.eff*.98*(L.drive==='A'?.96:1);
  let E,Te,Tin,Pe,cut=false,hy=null,pb=0;
  if(b.type==='hyb'){hy=hybStep(car,dt,nDr,thr,pf);E=hy.E;Te=hy.Te;Pe=hy.Pe;ratio=hy.ratio;Tin=hy.Tin*(hy.Tin>0?eta:1/eta);pb=hy.Pbat}
  else{
    const En=nDr*ratio,Elaunch=b.type==='ev'?0:lerp(e.idle,Math.min(2800,e.pRpm*.55),thr);
    cut=En>e.red;E=clamp(Math.max(En,Elaunch),0,e.red);
    Te=cut?0:thr>.03?thr*e.tq(E)*pf:En>e.idle?-.1*e.tq(E):0;if(car.sh>0&&b.type==='step')Te=Math.min(Te,0);
    if(b.type==='ev'&&c.hy){const h=c.hy,lim=batLimits(h,car.hy.soc),w=E*TAU/60;
      if(thr<=.03&&En>50)Te=-h.regen*.4*e.tq(E);
      let Pm=Te*w;if(Pm>0){const cap=lim.dis*EB*EM;if(Pm>cap){Te*=cap/Pm;Pm=cap}}else if(Pm<0){const cap=lim.chg/(EM*EB);if(-Pm>cap){Te*=cap/-Pm;Pm=-cap}}
      const el=Pm>0?Pm/EM:Pm*EM;pb=el>0?el/EB:el*EB;Pe=0}
    else Pe=Te*E*TAU/60;
    Tin=Te*ratio*(Te>0?eta:1/eta)}
  // axle loads, with load moving to the rear as the car accelerates
  const Nf=clamp(m*G*fw-m*car.a*body.cg/2.7,.08*m*G,.92*m*G),N=[Nf/2,Nf/2,(m*G-Nf)/2,(m*G-Nf)/2];
  const grip=i=>u.mu[i]*(u.mu[i]<.5?tyre.lo:tyre.mu)*(wk[i]/225)**.12,cap=N.map((x,i)=>grip(i)*x*rA[i]);
  const sd=Tin>=0?solveDrive(c,Tin,cap,Math.abs(nDr)):null;
  let T,w=[1,1,1,1],extra={};
  if(sd){T=sd.T;w=sd.w;extra=sd}else{T=[0,0,0,0];drv.forEach(i=>T[i]=Tin/drv.length)}
  const F=sum(T.map((t,i)=>t/rA[i])),vv=car.v,aero=.5*rho*body.cd*body.A*vv*vv,roll=tyre.crr*(1+(vv/50)**2)*m*G*(vv>.1?1:0),grade=m*G*Math.sin(Math.atan(u.grade/100));
  // bind: locked diffs cannot let the wheels turn at different speeds in a corner
  const mis=(a,b)=>Math.abs(a-b)/((a+b)/2),kF=(kin[0]+kin[1])/2,kR=(kin[2]+kin[3])/2,dF={...DIFFS[c.dF]},dR={...DIFFS[c.dR]};if(c.lk.f)dF.lock=1;if(c.lk.r)dR.lock=1;
  const Tf=extra.Tf||0,Tr=extra.Tr||0,cs=CENTRE[c.cen],cl=c.lk.c||(cs.lock?1:0);
  // axle radii that differ (stagger, or mixed sizes) make the axles turn at different speeds too
  const axMis=mis(rF,rR),bind=(L.drive!=='R'?bindFrac(dF,Tf||Tin)*mis(kin[0],kin[1]):0)+(L.drive!=='F'?bindFrac(dR,Tr||Tin)*mis(kin[2],kin[3]):0)+(L.drive==='A'?(cl?1:cs.type==='diff'&&cs.tbr>1?.4*Math.min(1,Tin/800):0)*(mis(kF,kR)+axMis):0);
  const muAvg=Math.min(1,avg(u.mu)),Fbind=.5*m*G*muAvg*bind*(vv>.3?1:0);
  const a=(F-aero-roll-grade-Fbind)/m;car.a=vv<.05&&a<0?0:a;car.v=Math.max(0,vv+car.a*dt);car.w=w;car.E=E;
  if(car.hy){const h=c.hy;car.hy.Pbat=pb;car.hy.soc=clamp(car.hy.soc-pb*dt/(h.kWh*3.6e6),0,1)}
  // fuel: about 235 g/kWh at good load, worse at light load; 0.2 g/s with the engine idling, none on the overrun
  if(b.type==='hyb'?hy.ice:b.type!=='ev'){const ld=Pe>0?clamp(Te/Math.max(e.tq(E)*pf,1),0,1):0;car.fuel+=(Pe>0?Pe*dt/3.6e6*(235+Math.max(0,.6-ld)*350):0)+(Pe<1000&&Te>=0?.2*dt:0)}
  car.dist+=car.v*dt;
  const Pcr=b.type==='ev'?Math.max(0,Te*E*TAU/60):b.type==='hyb'?Pe+Math.max(0,hy.Tm*hy.wmot):Pe;
  car.out={T,cap,kmh:car.v*3.6,E,g:b.type==='step'?car.g:0,ratio,a:car.a,bind,rear:extra.rear||0,Tw:Tin,lf:extra.lf||0,lr:extra.lr||0,Fx:F,drag:aero+roll+grade,spin:w,cut,sh:car.sh>0,Te,rA,rho,
    hy,bat:car.hy?{soc:car.hy.soc,P:pb,...batLimits(c.hy,car.hy.soc)}:null,fuel:car.fuel,dist:car.dist,
    loss:{crank:Pcr,driveline:Pcr>0?Pcr*(1-eta):0,aero:aero*vv,roll:roll*vv,grade:grade*vv,wheels:F*vv,eta}}
  return car.out;
}
