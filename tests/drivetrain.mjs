// Physics checks for src/drivetrain.js. Pure Node, no browser.
import {splitDiff,solveDrive,ripple,instTorque,LAYOUTS,CENTRE,wheelKin,lockFrac,LAYS,SYSTEMS,BODY,TYRES,rolling,rhoAir,newCar,stepCar} from '../src/drivetrain.js';
import {ALLENG} from '../src/engines.js';
import {GBOX} from '../src/gearboxes.js';
let bad=0;const check=(ok,msg)=>{console.log((ok?'ok   ':'FAIL ')+msg);if(!ok)bad++};
const near=(a,b,t=.02)=>Math.abs(a-b)<=t*Math.max(1,Math.abs(b));
// one wheel on ice (cap 100), the other on tarmac (cap 1000), 1500 Nm in
const O=splitDiff(1500,100,1000,{tbr:1}),T=splitDiff(1500,100,1000,{tbr:3}),K=splitDiff(1500,100,1000,{lock:1}),Ls=splitDiff(1500,100,1000,{tbr:1,pre:200,ramp:.3});
check(near(O[0],100)&&near(O[1],100),'open diff: both wheels get the ice wheel\'s torque '+O.map(Math.round));
check(near(T[0],100)&&near(T[1],300),'Torsen 3:1: grip wheel gets 3 x the ice wheel '+T.map(Math.round));
check(near(K[0],100)&&near(K[1],1000),'locked: grip wheel takes all it can '+K.map(Math.round));
check(O[1]<Ls[1]&&Ls[1]<K[1]&&near(Ls[1],100+200+.3*1500),'limited slip sits between open and locked '+Ls.map(Math.round));
check(near(splitDiff(800,1000,1000,{tbr:1})[0],400),'open diff on good grip: equal split');
check(lockFrac(100,100)===0&&lockFrac(100,1000)>.85,'lock fraction: 0 for open, near 1 for locked');
// whole car: front on ice, rear dry, AWD
const cfg=(cen,lk={})=>({drive:'A',dF:'open',dR:'open',cen,lk:{c:false,f:false,r:false,...lk}});
const cap=[100,100,1000,1000],tot=r=>r.T.reduce((a,b)=>a+b,0);
const open=solveDrive(cfg('open'),2000,cap,2000),tors=solveDrive(cfg('torsen'),2000,cap,2000),locked=solveDrive(cfg('open',{c:true}),2000,cap,2000),hal=solveDrive(cfg('haldex'),2000,cap,2000),ea=solveDrive(cfg('eaxle'),2000,cap,2000);
check(tot(open)<tot(tors)&&tot(tors)<tot(locked),'AWD, front on ice: open centre < Torsen < locked ('+[open,tors,locked].map(r=>Math.round(tot(r))).join(' < ')+')');
check(hal.rear>.2&&tot(hal)>tot(open),'clutch coupling moves torque to the rear once the front slips (rear share '+hal.rear.toFixed(2)+')');
check(tot(ea)>=tot(hal)*.95,'electric rear axle needs no slip to help');
const front=solveDrive({...cfg('open'),drive:'F'},1500,cap,1500);
check(front.T[2]===0&&front.T[3]===0,'FWD sends nothing to the rear wheels');
check(open.w[0]>1.1&&near(open.w[2],1,.02),'spinning front wheels show spin, rolling rear wheels do not');
// engines
const r=id=>ripple(id);
check(r('i1')>r('i4')&&r('i4')>r('i6')&&r('i6')>r('v8')*.9&&r('v8')<r('i4'),'torque ripple falls with more cylinders ('+['i1','i3','i4','i6','v8'].map(k=>k+' '+r(k).toFixed(1)).join(', ')+')');
for(const k in LAYOUTS){const t=Array.from({length:720},(_,d)=>instTorque(k,d)),m=t.reduce((a,b)=>a+b)/720;check(near(m,1,.001),k+' mean torque is 1');}
const k=wheelKin(10);check(k[0]<k[1]&&k[2]<k[3]&&k[0]>k[2],'corner: inner wheels slower, front axle faster than rear');
// the car: 0 to 100 km/h and top speed on dry tarmac
const eng=id=>ALLENG.find(e=>e.id===id);
const mk=(e,b,l,o={})=>({eng:eng(e),box:GBOX[b],lay:LAYS[l],drive:LAYS[l].drive,mass:LAYS[l].mass,dF:'open',dR:'open',cen:'open',lk:{c:false,f:false,r:false,low:false},...o});
function run(cfg,u,sec=40){const car=newCar(cfg);let t=0,t100=null,o;const mu=u.mu||[1,1,1,1];while(t<sec){o=stepCar(car,1/120,{thr:1,radius:0,grade:0,gear:'auto',...u,mu});t+=1/120;if(t100==null&&o.kmh>=100)t100=t}return{t100,top:o.kmh,car,o}}
const z=run(mk('c','pdk7','mid'),{}),f=run(mk('b48','zf8','awdL',{cen:'torsen'}),{}),kc=run(mk('k24a1','honda5','fwd'),{});
check(z.t100>2.5&&z.t100<5.5,'911 Carrera, PDK, rear drive: 0 to 100 in '+z.t100?.toFixed(1)+' s');
check(f.t100>2.5&&f.t100<6,'330i, ZF 8HP, AWD: 0 to 100 in '+f.t100?.toFixed(1)+' s');
check(kc.t100>6&&kc.t100<14,'CR-V 2.4, 5-speed, FWD: 0 to 100 in '+kc.t100?.toFixed(1)+' s');
check(z.top>250&&z.top<400&&kc.top<260,'top speed is limited by drag: 911 '+Math.round(z.top)+', CR-V '+Math.round(kc.top)+' km/h');
// on ice, AWD with a locked centre beats an open centre, and any AWD beats FWD
const ice=[.12,.12,.12,.12],split=[.12,1,.12,1],t30=(cfg,mu)=>{const car=newCar(cfg);let t=0,o;while(t<20&&(o=stepCar(car,1/120,{thr:1,radius:0,grade:0,gear:'auto',mu})).kmh<30)t+=1/120;return t};
const awd=o=>mk('b48','zf8','awdL',o);
check(t30(awd({cen:'open'}),ice)<t30(mk('b48','zf8','fwd'),ice),'on ice, AWD reaches 30 km/h before FWD ('+t30(awd({cen:'open'}),ice).toFixed(1)+' vs '+t30(mk('b48','zf8','fwd'),ice).toFixed(1)+' s)');
const art=[.02,1,1,.02],trk=o=>mk('gt50','f10','truck',o);
check(t30(trk({cen:'open'}),art)>t30(trk({cen:'fixed',dF:'locked',dR:'locked'}),art),'two wheels in the air (diagonal): all locked beats open ('+t30(trk({cen:'open'}),art).toFixed(1)+' vs '+t30(trk({cen:'fixed',dF:'locked',dR:'locked'}),art).toFixed(1)+' s)');
const pull=low=>{const car=newCar(trk({cen:'fixed',lk:{c:true,f:false,r:false,low}}));let x;for(let i=0;i<12;i++)x=stepCar(car,1/120,{thr:1,radius:0,grade:0,gear:1,mu:[3,3,3,3]});return x.Fx};
check(pull(true)>pull(false)*1.5,'low range gives much more pull at the wheels ('+Math.round(pull(true))+' N vs '+Math.round(pull(false))+' N)');
check(t30(awd({cen:'open',dF:'open',dR:'open'}),split)>t30(awd({cen:'open',dF:'locked',dR:'locked'}),split),'split-friction road: locked diffs get away sooner than open ('+t30(awd({cen:'open'}),split).toFixed(1)+' vs '+t30(awd({cen:'open',dF:'locked',dR:'locked'}),split).toFixed(1)+' s to 30 km/h)');
check(t30(awd({cen:'open',dF:'torsen',dR:'torsen'}),split)<t30(awd({cen:'open'}),split),'Torsen diffs beat open diffs on split friction');
// binding: a locked rear diff in a tight corner on dry tarmac costs speed
const corner=cfg=>run(cfg,{radius:12},12).o.kmh;
check(corner(mk('c','pdk7','mid',{dR:'locked'}))<corner(mk('c','pdk7','mid')),'locked rear diff in a tight corner is slower than open (binding)');
// named systems
const sys=(id,o={})=>{const y=SYSTEMS[id];return{drive:LAYS[y.lay].drive,dF:y.dF,dR:y.dR,cen:y.cen,lk:{c:false,f:false,r:false,low:false,...o}}};
const share=(id,mu)=>solveDrive(sys(id),2000,mu||[1500,1500,1500,1500],1000).rear;
check(share('gr4s')>share('gr4t')&&share('gr4t')>share('gr4n'),'GR-Four: Sport sends more to the rear than Track, Track more than Normal ('+['gr4n','gr4t','gr4s'].map(k=>share(k).toFixed(2)).join(', ')+')');
check(share('bmw')>.55&&share('audiu')<.2,'xDrive is rear-biased, quattro ultra is front-biased ('+share('bmw').toFixed(2)+', '+share('audiu').toFixed(2)+')');
check(share('toyefour',[100,100,1500,1500])>.5&&share('honda',[100,100,1500,1500])>.4,'e-Four and Real Time AWD move torque to the rear once the front is on ice');
for(const id in SYSTEMS){const c=run({eng:eng('b48'),box:GBOX.zf8,lay:LAYS[SYSTEMS[id].lay],mass:1600,...sys(id)},{},5).o;check([c.kmh,...c.T].every(Number.isFinite)&&c.kmh>10,id+': '+SYSTEMS[id].name+' drives off ('+Math.round(c.kmh)+' km/h in 5 s)')}
// body, tyres, wheels and weather
const dress=(o={})=>({...mk('b48','zf8','awdL',{cen:'torsen'}),mass:1700,body:BODY.sedanL,tyre:TYRES.summer,szF:'235/40R18',szR:'235/40R18',...o});
const RN=(cfg,u={},sec=40)=>run(cfg,u,sec);
check(RN(dress({body:BODY.suv,mass:2500})).top<RN(dress()).top-30,'a boxy SUV tops out far below a sedan with the same drivetrain ('+Math.round(RN(dress({body:BODY.suv,mass:2500})).top)+' vs '+Math.round(RN(dress()).top)+' km/h)');
const dryRC=RN(dress({tyre:TYRES.rc,eng:eng('c'),box:GBOX.pdk7,lay:LAYS.mid,cen:'open',drive:'R'})).t100,dryEco=RN(dress({tyre:TYRES.eco,eng:eng('c'),box:GBOX.pdk7,lay:LAYS.mid,cen:'open',drive:'R'})).t100;
check(dryRC<dryEco,'a semi-slick launches a rear-drive car quicker than an eco tyre ('+dryRC.toFixed(1)+' vs '+dryEco.toFixed(1)+' s to 100)');
const snow=[.3,.3,.3,.3],tt=(tyre)=>t30(dress({tyre}),snow);
check(tt(TYRES.winter)<tt(TYRES.summer)&&tt(TYRES.summer)<tt(TYRES.rc),'on snow winter tyres beat summer tyres, and semi-slicks are worst ('+[TYRES.winter,TYRES.summer,TYRES.rc].map(x=>tt(x).toFixed(1)).join(', ')+' s to 30 km/h)');
check(Math.abs(rolling('255/40R19')*1000-335)<4&&rolling('295/30R20')>rolling('235/35R19'),'rolling radius: 255/40R19 is about 335 mm, a 295/30R20 is bigger than a 235/35R19');
const big=RN(dress({szF:'255/40R19',szR:'255/40R19'}),{},12).car.out,small=RN(dress({szF:'205/55R16',szR:'205/55R16'}),{},12).car.out;
check(big.rA[0]>small.rA[0],'bigger tyres have a bigger rolling radius');
check(RN(dress({alt:3000})).t100>RN(dress()).t100,'at 3000 m a petrol engine accelerates slower ('+RN(dress({alt:3000})).t100.toFixed(1)+' vs '+RN(dress()).t100.toFixed(1)+' s)');
check(rhoAir(0,15)>1.22&&rhoAir(0,15)<1.23&&rhoAir(2000,15)<rhoAir(0,15)*.85&&rhoAir(0,35)<rhoAir(0,15),'air density: 1.225 at sea level, thinner with height and heat');
const stag=RN(dress({szF:'235/35R19',szR:'295/30R20',cen:'torsen'}),{},6).o;
check(stag.bind>RN(dress(),{},6).o.bind,'a staggered AWD car loads its centre diff more than matched tyres');
const l=RN(dress(),{},10).o.loss;check(l.driveline>0&&l.aero>0&&l.roll>0,'power losses are reported: driveline, air and rolling');
// engines and boxes: all combinations run without NaN
let nan=0;for(const e of ALLENG)for(const b in GBOX)for(const l of ['fwd','awdL']){const o=run(mk(e.id,b,l),{},6).o;if(![o.kmh,o.E,...o.T].every(Number.isFinite))nan++}
check(nan===0,'every engine, gearbox and layout combination gives finite numbers');
process.exit(bad?1:0);
