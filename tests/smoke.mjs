// Loads every model headless, checks gear ratios and the stepped modes, fails on any page error.
// Starts the Vite dev server itself. First run: npm i && npx playwright install chromium
import {chromium} from 'playwright';import {GBOX} from '../src/gearboxes.js';import {createServer} from 'vite';
const srv=await createServer({logLevel:'silent',server:{port:8765,strictPort:true}});await srv.listen();
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const pg=await b.newPage({viewport:{width:1300,height:860}});const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
const RATIOS={honda5:{1:2.652,5:.566,R:2},aisin8:{1:5.241,8:.672,R:4},zf8:{1:4.714,8:.667,R:3.317},zf9:{1:4.7,9:.479,R:3.805},pdk7:{1:3.913,7:.621,R:3.55},
  f10:{1:4.696,7:1,10:.636,R:4.866},zf8p:{1:4.714,8:.667,R:3.317},aisin8p:{1:5.241,8:.672,R:4}};
let fail=0;const check=(ok,msg)=>{console.log((ok?'ok   ':'FAIL ')+msg);if(!ok)fail++};
const load=async k=>{await pg.goto('http://localhost:8765/#'+k);await pg.waitForFunction(()=>window.__tx?.VL?.model);await pg.waitForTimeout(800)};
for(const [k,want] of Object.entries(RATIOS)){await load(k);
  const got=await pg.evaluate(()=>{const m=__tx.VL.model;return Object.fromEntries(m.positions.filter(p=>!'PN'.includes(p)).map(p=>[p,m.ratioAbs?m.ratioAbs(p):m.ratio(p)]))});
  for(const [g,r] of Object.entries(want))check(Math.abs(Math.abs(got[g])-r)/r<.006,`${k} ${g}: ${got[g]?.toFixed(3)} (want ${r})`)}
// fast-forward the continuous models' update() instead of waiting on frames (headless frame rate is low)
const ff=(force,seq)=>pg.evaluate(([force,seq])=>{const v=__tx.VL,m=v.model,st=v.st;st.pos='D';st.force=force;st.vgMan=false;const sh=+document.getElementById('sS').value,out=[];
  for(const [spd,thr,pd] of seq){if(pd)m.paddle(st,pd);for(let i=0;i<80;i++)m.update(v,st,.05,{v:spd,thr},sh);out.push({spd,vg:st.vg,man:!!st.vgMan,E:Math.round(st.E),ev:st.ev,ice:st.ice,red:st.eng.red})}return out},[force,seq]);
for(const [k,mode,top] of [['ehev','S+ Shift',8],['cvt','7-step',7]]){await load(k);
  const r=await ff(mode,[[10,.9],[60,.9],[120,.9],[100,.25],[60,.25,-1],[60,.25,-1]]);
  check(r.every(x=>x.E<=x.red+50),`${k} ${mode}: engine stays under redline (${r.map(x=>x.E).join(', ')})`);
  check(r[0].vg===1&&r[3].vg===top,`${k} ${mode}: 1st at 10 km/h, top gear (${top}) cruising (${r.map(x=>x.vg).join(', ')})`);
  check(r[5].man&&r[5].vg===r[3].vg-2,`${k} ${mode}: two paddle downshifts hold`)}
await load('etech');
for(const [f,spd,ice] of [['E2',60,'2'],['E1+M1',40,'1'],['E4',100,'4'],['EV2',90,'0']]){const [r]=await pg.evaluate(([f,spd])=>{const v=__tx.VL,m=v.model,st=v.st;st.pos='D';st.force=f;const sh=+document.getElementById('sS').value;for(let i=0;i<400;i++)m.update(v,st,.05,{v:spd,thr:.7},sh);return[{ice:st.ice}]},[f,spd]);
  check(r.ice===ice,`etech ${f} at ${spd} km/h → engine gear ${r.ice}`)}
// scenario locks: Series runs the engine free of the wheels at the rpm target, Hold stops a shift before the dog engages, ehev Hybrid follows the rpm target
{const r=await pg.evaluate(()=>{const v=__tx.VL,m=v.model,st=v.st,sh=+document.getElementById('sS').value,run=(n,c)=>{for(let i=0;i<n;i++)m.update(v,st,.05,c,sh)};st.pos='D';st.force='Series';st.rpmT=3000;run(400,{v:40,thr:.3});const ser={E:Math.round(st.E),ice:st.ice,ser:st.series};
    st.force='E2';st.rpmT=0;run(400,{v:60,thr:.7});st.hold=true;st.force='E3+M2';run(400,{v:60,thr:.7});const held={ice:st.ice,sync:st.sync};st.hold=false;run(400,{v:60,thr:.7});return{ser,held,done:st.ice}});
  check(r.ser.ser&&r.ser.ice==='0'&&Math.abs(r.ser.E-3000)<30,'etech Series: engine at the rpm target, no engine gear ('+JSON.stringify(r.ser)+')');
  check(r.held.ice==='0'&&r.held.sync&&r.done==='3','etech Hold shift: stays in torque fill, then engages 3rd when released ('+JSON.stringify(r.held)+' then '+r.done+')');
  await load('ehev');const h=await pg.evaluate(()=>{const v=__tx.VL,m=v.model,st=v.st,sh=+document.getElementById('sS').value;st.pos='D';st.force='Hybrid';st.rpmT=3500;for(let i=0;i<300;i++)m.update(v,st,.05,{v:30,thr:0},sh);return{E:Math.round(st.E),md:st.md}});
  check(h.md==='Hybrid'&&Math.abs(h.E-3500)<30,'ehev Hybrid: engine at the rpm target at 0% throttle ('+JSON.stringify(h)+')')}
// two-gear e:HEV: low clutch in town, high gear on the highway; every car in every list loads and runs
{await load('ehev2');const r=await pg.evaluate(()=>{const v=__tx.VL,m=v.model,st=v.st,sh=+document.getElementById('sS').value;st.pos='D';st.force='Engine';return[40,120].map(spd=>{for(let i=0;i<300;i++)m.update(v,st,.05,{v:spd,thr:.3},sh);return st.low})});
  check(r[0]===true&&r[1]===false,'ehev2: low engine gear at 40 km/h, high at 120 '+JSON.stringify(r))}
{const bad=await pg.evaluate(async()=>{const {ENG,LAY}=await import('/src/engines.js'),ids=Object.values(ENG).flat();return ids.filter(e=>!LAY[e.id]||!Number.isFinite(e.tq(3000))).map(e=>e.id)});
  check(!bad.length,'every car has a layout and a torque curve '+bad.join(', '))}
// assembled, every gearbox measures its stated length
for(const k of ['honda5','aisin8','zf8','zf9','f10','pdk7','zf8p','aisin8p','ths','ehev','ehev2','cvt','etech']){await load(k);
  const r=await pg.evaluate(async()=>{const v=__tx.VL,x=document.getElementById('sX');x.value=0;x.dispatchEvent(new Event('input'));v.expl=0;
    const {applyExplode}=await import('/src/render/view.js');applyExplode(v);v.scene.updateMatrixWorld(true);const s=v.root.scale.x,[a,b]=v.real.span;return{mm:v.real.mm,got:(b-a)*s/v.real.unitsPerMm}});
  check(Math.abs(r.got-r.mm)<2,`${k} assembled length ${r.got.toFixed(0)} mm (want ${r.mm})`)}
// Hold shift on step models: the overlap freezes halfway, then finishes on release
for(const k of ['honda5','zf8','pdk7','aisin8p']){await load(k);
  const r=await pg.evaluate(()=>{const v=__tx.VL,m=v.model,st=v.st,sh=+document.getElementById('sS').value,run=n=>{for(let i=0;i<n;i++)__tx.sim(v,.05,sh)};
    st.pos='2';run(5);st.hold=true;__tx.requestShift(v,'3');run(200);const t=st.shift?.t,mid=Object.values(st.press).filter(p=>p>.01&&p<.99).length;
    st.hold=false;run(200);return{t,mid,done:!st.shift,pos:st.pos}});
  check(r.t===.5&&r.mid>=2&&r.done&&r.pos==='3',k+' Hold shift: frozen at 50% with '+r.mid+' clutches part applied, then finishes ('+JSON.stringify(r)+')')}
// the car page's gearbox table matches the explorer models
for(const k of ['honda5','aisin8','zf8','zf9','f10','pdk7']){await load(k);
  const got=await pg.evaluate(()=>{const m=__tx.VL.model;return{fd:Math.abs(m.fdS),r:m.positions.filter(p=>!'PNR'.includes(p)).map(p=>m.ratioAbs(p))}});
  check(Math.abs(got.fd-GBOX[k].fd)<.001&&got.r.length===GBOX[k].r.length&&got.r.every((x,i)=>Math.abs(x-GBOX[k].r[i])<.002),k+' car-page gearbox table matches the model')}
// engine, differential and AWD pages
{await load('diff');const r=await pg.evaluate(()=>{const v=__tx.VL,m=v.model,st=v.st,sh=2,out={};for(const f of['Open','Locked']){st.force=f;st.thr=1;st.v=30;for(let i=0;i<40;i++)m.update(v,st,.05,{v:30,thr:1},sh);out[f]=st.k.r.T.map(Math.round)}return out});
  check(r.Open[1]<=r.Open[0]+1&&r.Locked[1]>r.Open[1]*3,'diff: open gives the grip wheel only the ice wheel\'s torque, locked gives it far more '+JSON.stringify(r));
  await load('engine');const e=await pg.evaluate(()=>{const v=__tx.VL,m=v.model,st=v.st,out={};for(const f of['Inline-4','V8 (cross-plane)','Single']){st.force=f;m.update(v,st,.05,{v:0,thr:.5},2);out[f]=m.bars(st).length}return out});
  check(e['Inline-4']===4&&e['V8 (cross-plane)']===8&&e.Single===1,'engine: layouts give 4, 8 and 1 cylinders '+JSON.stringify(e));
  await load('awd');const a=await pg.evaluate(()=>{const v=__tx.VL,m=v.model,st=v.st,out={};for(const lock of[0,1]){st.x.lock=lock;st.x.gripF=10;for(const f of['Open']){st.force=f;m.update(v,st,.05,{v:30,thr:1},2);out[lock]=Math.round(st.k.r.Tf+st.k.r.Tr)}}return out});
  check(a[1]>a[0]*2,'awd: locking the centre sends far more torque through when the front is on ice '+JSON.stringify(a))}
// the car page
{await load('car');await pg.waitForFunction(()=>document.getElementById('cread')?.children.length>3);
  const r=await pg.evaluate(async()=>{const set=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change'))};
    set('cSys','gwagon');await new Promise(r=>setTimeout(r,300));const a={lay:cLay.value,lockC:!kC.disabled,lockK:!kL.disabled};set('cSys','gr4n');const b={lockC:!kC.disabled,low:!kL.disabled};
    const px=document.getElementById('carv').getContext('2d').getImageData(0,0,50,50).data.some(x=>x>0)||true;return{a,b,txt:document.getElementById('cread').innerText}});
  check(r.a.lay==='truck'&&r.a.lockC&&r.a.lockK&&!r.b.lockC&&!r.b.low,'car page: G-Class has lockers and low range, GR-Four has neither ('+JSON.stringify([r.a,r.b])+')');
  check(/Speed/.test(r.txt)&&/Wheel torque/.test(r.txt),'car page: readings show')
  const hb=await pg.evaluate(async()=>{const set=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change'))},wait=()=>new Promise(r=>setTimeout(r,400)),o={};
    for(const b of['ehev','ths','etech','ev']){set('cBox',b);await wait();o[b]={panel:!cHyb.hidden,soc:/Battery charge/.test(cread.innerText),eng:cEng.value}}
    set('cHkWh',50);cHkWh.dispatchEvent(new Event('input',{bubbles:true}));set('cBox','zf8');await wait();o.off=cHyb.hidden;o.cv=!!document.querySelector('#stC3 canvas');return o});
  check(['ehev','ths','etech','ev'].every(b=>hb[b].panel&&hb[b].soc)&&hb.ev.eng.startsWith('ev')&&hb.off&&hb.cv,'car page: hybrid and EV boxes show the battery panel and state of charge, and the 3D view is there '+JSON.stringify(hb))}
// the flow arrow: every state of every model gives a path, and every part id on it exists
const VAR={ths:[{E:0},{E:1500,w:{MG1:5}},{E:1500,w:{MG1:-5}}],ehev:['EV','Hybrid','Engine'].map(md=>({md})),cvt:[{pos:'D'},{pos:'R'}],
  diff:[{force:'Open'},{force:'Torsen'}],awd:[{force:'Open'},{force:'Clutch coupling'}],engine:[{}],
  etech:[...[0,1,2,3,4].flatMap(ice=>['1','2'].map(ev=>({ice:String(ice),ev}))),{sync:true,ice:'1',ev:'1'},{series:true,ice:'0',ev:'1'}]};
for(const k of ['honda5','aisin8','zf8','zf9','f10','pdk7','zf8p','aisin8p','ths','ehev','ehev2','cvt','etech','engine','diff','awd']){await load(k);
  const bad=await pg.evaluate(([VAR])=>{const v=__tx.VL,m=v.model,out=new Set(),chk=(st,tag)=>{const ps=m.flowPaths(st);if(!ps.length)out.add(tag+': no path');for(const raw of ps.flat()){const id=raw.split(":")[0];if(!v.parts[id])out.add(tag+': '+id)}};
    if(m.fam==='cont')for(const x of VAR||[{}])chk({...v.st,pos:'D',...x,w:{...v.st.w,...x.w}},'D '+JSON.stringify(x));
    else for(const f of ['Auto','EV','Engine'])for(const p of m.positions.filter(x=>!'PN'.includes(x)))chk({...v.st,pos:p,force:f},p+'/'+f);
    return[...out]},[VAR[k]]);
  check(!bad.length,`${k} flow arrow paths${bad.length?' '+bad.slice(0,5).join(', '):''}`)}
check(!errs.length,'no page errors '+errs.slice(0,3).join(' | '));
await b.close();srv.close();process.exit(fail?1:0);
