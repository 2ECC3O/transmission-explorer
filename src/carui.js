import {S} from './state.js';
import {$, clamp, fmt} from './util.js';
import {ALLENG} from './engines.js';
import {GBOX} from './gearboxes.js';
import {LAYS, DIFFS, CENTRE, SYSTEMS, BODY, TYRES, SIZES, HYB, HMODES, newHy, newCar, stepCar, G} from './drivetrain.js';
import {makeCar3D} from './render/car3d.js';

/* ---- "Build a car": pick engine, gearbox, layout, diffs, centre system and lockers, then drive it on any surface ---- */
const SURF={'Dry tarmac':[1,1,1,1],'Wet tarmac':[.6,.6,.6,.6],'Snow':[.3,.3,.3,.3],'Ice':[.12,.12,.12,.12],'Mud':[.4,.4,.4,.4],'Split: left side on ice':[.12,1,.12,1],'Front axle on ice':[.12,.12,1,1],'Rear axle on ice':[1,1,.12,.12],'Diagonal wheels in the air':[.02,1,1,.02]};
const SHORT={open:'OPEN',lsd:'LSD',torsen:'TORSEN',locked:'LOCKED',viscous:'VISCOUS',haldex:'CLUTCH',eaxle:'E-AXLE',fixed:'4WD FIXED'};
const WP={FL:[-.95,1.35],FR:[.95,1.35],RL:[-.95,-1.35],RR:[.95,-1.35]};
const LAYOUT={
  fwd:{n:{ENG:[-.45,1.8],GB:[.5,1.8],FD:[.4,1.35]},l:[['ENG','GB','all'],['GB','FD','F'],['FD','FL',0],['FD','FR',1]]},
  rwd:{n:{ENG:[0,1.8],GB:[0,1.05],RD:[0,-1.35]},l:[['ENG','GB','all'],['GB','RD','R'],['RD','RL',2],['RD','RR',3]]},
  rwdTa:{n:{ENG:[0,1.8],RD:[0,-1.35]},l:[['ENG','RD','all'],['RD','RL',2],['RD','RR',3]],rl:'GEARBOX + DIFF'},
  mid:{n:{ENG:[0,-.5],RD:[0,-1.35]},l:[['ENG','RD','all'],['RD','RL',2],['RD','RR',3]],rl:'GEARBOX + DIFF'},
  awdT:{n:{ENG:[-.45,1.8],GB:[.5,1.8],FD:[.4,1.35],CC:[0,-.85],RD:[0,-1.35]},l:[['ENG','GB','all'],['GB','FD','F'],['FD','FL',0],['FD','FR',1],['GB','CC','R'],['CC','RD','R'],['RD','RL',2],['RD','RR',3]]},
  awdL:{n:{ENG:[0,1.85],GB:[0,.9],CC:[0,.3],FD:[.4,1.35],RD:[0,-1.35]},l:[['ENG','GB','all'],['GB','CC','all'],['CC','FD','F'],['FD','FL',0],['FD','FR',1],['CC','RD','R'],['RD','RL',2],['RD','RR',3]]}
};
LAYOUT.truck=LAYOUT.awdL;
LAYOUT.awdMid={n:{ENG:[0,-.45],RD:[0,-1.35],CC:[0,-.95],FD:[.4,1.35]},l:[['ENG','RD','all'],['RD','CC','F'],['CC','FD','F'],['FD','FL',0],['FD','FR',1],['RD','RL',2],['RD','RR',3]],rl:'GEARBOX + DIFF'};
const col={},css=getComputedStyle(document.documentElement);
let cfg,car,c3,lastSys='',U={thr:1,turn:0,grade:0,gear:'auto',mu:[1,1,1,1]},t=0,t100=null,ui=0,ph=0,built=false;
const opt=(o,f)=>Object.entries(o).map(([k,v])=>`<option value="${k}">${f(v)}</option>`).join('');
const sel=id=>$(id).value;
// a named system only has the lockers the real one has
function lockAvail(){const y=SYSTEMS[sel('cSys')],d=LAYS[sel('cLay')].drive;
  for(const[k,j]of[['C','c'],['F','f'],['R','r'],['L','low']]){const on=!y||y.avail[j];$('k'+k).disabled=!on||(k==='C'&&d!=='A');if(!on)$('k'+k).checked=false}
  if(cfg)cfg.lk={c:$('kC').checked,f:$('kF').checked,r:$('kR').checked,low:$('kL').checked}}
// hybrid and battery sliders: [key, label, id, min, max, step, unit, scale]
const HS=[['kW','Motor power','cHkW',10,400,5,'kW',1],['Nm','Motor torque','cHNm',30,800,5,'Nm',1],['kWh','Battery size','cHkWh',.3,100,.1,'kWh',1],['cDis','Battery discharge rate','cHcd',1,60,1,'C',1],['cChg','Battery charge rate','cHcc',1,60,1,'C',1],['soc0','State of charge now','cHsoc',0,100,1,'%',.01],['socT','Hold charge near','cHsocT',10,90,1,'%',.01],['regen','Regen when you lift off','cHreg',0,100,1,'%',.01]];
const hyRead=()=>{const o={mode:$('cHMode').value};for(const[k,,id,,,,,sc]of HS)o[k]=+$(id).value*sc;return o};
const hyShow=()=>{for(const[,,id,,,,u]of HS)$(id+'O').textContent=$(id).value+' '+u};
function hyDefaults(sys){const h=newHy(sys);for(const[k,,id,,,,,sc]of HS)$(id).value=Math.round(h[k]/sc*10)/10;$('cHMode').value='Auto';hyShow()}
const hyMass=h=>h?h.kWh*6+(h.sys==='ev'?0:h.kW*.6):0;
export function carBuild(){
  const e=ALLENG.find(x=>x.id===sel('cEng')),lay=LAYS[sel('cLay')],box=GBOX[sel('cBox')];
  const body=BODY[sel('cBody')],ty=box.type,hs=ty==='hyb'?box.sys:ty==='ev'?'ev':null;
  if(hs&&hs!==lastSys){hyDefaults(hs)}lastSys=hs||'';
  cfg={eng:e,box,lay,body,tyre:TYRES[sel('cTyre')],szF:sel('cTF'),szR:sel('cTR'),alt:+$('cAlt').value,tempC:+$('cTemp').value,drive:lay.drive,m0:body.mass+(lay.drive==='A'?90:0),dF:sel('cDF'),dR:sel('cDR'),cen:sel('cCen'),lk:{c:$('kC').checked,f:$('kF').checked,r:$('kR').checked,low:$('kL').checked}};
  cfg.hy=hs?newHy(hs,hyRead()):undefined;cfg.mass=cfg.m0+hyMass(cfg.hy);
  $('cHyb').hidden=!hs;for(const e of document.querySelectorAll('#cHyb [data-h]'))e.hidden=hs==='ev';$('cHtxt').textContent=hs&&hs!=='ev'?HYB[hs].name:'Battery for the electric motor';
  car=newCar(cfg);t=0;t100=null;
  const n=box.type==='step'?box.r.length:0;$('cGear').innerHTML='<option value="auto">Auto</option>'+Array.from({length:n},(_,i)=>`<option value="${i+1}">${i+1}</option>`).join('');U.gear='auto';
  const d=lay.drive;$('cDF').disabled=d==='R';$('cDR').disabled=d==='F';$('cCen').disabled=$('kC').disabled=d!=='A';$('cGear').disabled=!n;
  $('cLayNote').textContent=lay.name+': '+lay.ta+'.';lockAvail()}
export function carInit(){
  if(built)return;built=true;
  $('cEng').innerHTML=opt(Object.fromEntries(ALLENG.map(e=>[e.id,e])),e=>e.name);$('cEng').value='b48';
  $('cSys').innerHTML='<option value="">Custom: pick each part</option>'+opt(SYSTEMS,s=>s.name);
  $('cHyb').insertAdjacentHTML('beforeend',HS.map(([k,l,id,mn,mx,st])=>`<label class="sl" ${k==='kW'||k==='Nm'||k==='socT'?'data-h':''}><span>${l} <output id="${id}O"></output></span><input id="${id}" type="range" min="${mn}" max="${mx}" step="${st}"></label>`).join(''));
  $('cHMode').innerHTML=HMODES.map(m=>`<option>${m}</option>`).join('');
  c3=makeCar3D($('stC3'));
  $('cBox').innerHTML=opt(GBOX,b=>b.name);$('cBody').innerHTML=opt(BODY,b=>`${b.name} · Cd ${b.cd}, ${b.mass} kg`);$('cBody').value='sedanL';
  $('cTyre').innerHTML=opt(TYRES,t=>t.name);$('cTyre').value='summer';$('cTF').innerHTML=$('cTR').innerHTML=SIZES.map(z=>`<option>${z}</option>`).join('');$('cTF').value=$('cTR').value='235/40R18';$('cBox').value='zf8';
  $('cLay').innerHTML=opt(LAYS,l=>l.name);$('cLay').value='awdL';
  $('cDF').innerHTML=$('cDR').innerHTML=opt(DIFFS,d=>d.name);$('cCen').innerHTML=opt(CENTRE,c=>c.name);$('cCen').value='torsen';
  $('cSurf').innerHTML=Object.keys(SURF).map(k=>`<option>${k}</option>`).join('');
  const setMu=a=>{U.mu=[...a];a.forEach((m,i)=>{$('cmu'+i).value=Math.round(m*100)});showMu()};
  const showMu=()=>{$('cMuO').textContent=U.mu.map(m=>Math.round(m*100)).join(' / ')};
  $('cSurf').addEventListener('change',()=>setMu(SURF[sel('cSurf')]));
  for(let i=0;i<4;i++)$('cmu'+i).addEventListener('input',()=>{U.mu[i]=+$('cmu'+i).value/100;showMu()});
  setMu(SURF['Dry tarmac']);
  $('cBox').addEventListener('change',()=>{const ty=GBOX[sel('cBox')].type;if(ty==='ev'&&!ALLENG.find(e=>e.id===sel('cEng')).ev)$('cEng').value='ev150';else if(ty!=='ev'&&ALLENG.find(e=>e.id===sel('cEng')).ev)$('cEng').value='b48'});
  for(const id of['cEng','cBox','cBody','cTyre','cTF','cTR'])$(id).addEventListener('change',carBuild);
  $('cHyb').addEventListener('input',e=>{if(!cfg.hy)return;Object.assign(cfg.hy,hyRead());hyShow();cfg.mass=cfg.m0+hyMass(cfg.hy);if(e.target.id==='cHsoc')car.hy.soc=cfg.hy.soc0});
  $('cHMode').addEventListener('change',()=>{if(cfg.hy)cfg.hy.mode=$('cHMode').value});
  const env=()=>{cfg.alt=+$('cAlt').value;cfg.tempC=+$('cTemp').value;$('cAltO').textContent=$('cAlt').value+' m';$('cTempO').textContent=$('cTemp').value+' °C'};$('cAlt').addEventListener('input',env);$('cTemp').addEventListener('input',env);
  const custom=()=>{$('cSys').value='';lockAvail()};
  $('cLay').addEventListener('change',()=>{custom();carBuild()});
  $('cSys').addEventListener('change',()=>{const y=SYSTEMS[sel('cSys')];if(!y){lockAvail();return}
    $('cLay').value=y.lay;$('cBody').value=y.body;$('cTyre').value=y.tyre;$('cCen').value=y.cen;$('cDF').value=y.dF;$('cDR').value=y.dR;for(const k of['C','F','R','L'])$('k'+k).checked=false;carBuild();lockAvail()});
  for(const id of['cDF','cDR','cCen'])$(id).addEventListener('change',()=>{if($('cSys').value){$('cSys').value='';lockAvail()}});
  for(const id of['cDF','cDR','cCen','kC','kF','kR','kL'])$(id).addEventListener('change',()=>{cfg.dF=sel('cDF');cfg.dR=sel('cDR');cfg.cen=sel('cCen');cfg.lk={c:$('kC').checked,f:$('kF').checked,r:$('kR').checked,low:$('kL').checked}});
  const slid=(id,k,f)=>$(id).addEventListener('input',()=>{U[k]=+$(id).value/(k==='thr'?100:1);$(id+'O').textContent=f(+$(id).value)});
  slid('cThr','thr',x=>x+'%');slid('cTurn','turn',x=>x?Math.round(9/(x/100))+' m radius':'Straight');slid('cGrade','grade',x=>x+'%');
  $('cGear').addEventListener('change',()=>U.gear=sel('cGear'));
  $('cReset').addEventListener('click',()=>{car=newCar(cfg);t=0;t100=null});
  for(const k of['--atf','--atf2','--blue','--dim','--ink','--line','--panel'])col[k]=css.getPropertyValue(k).trim();
  carBuild();
  const ro=new ResizeObserver(()=>draw());ro.observe($('stC'))}
const rr=(c,x,y,w,h,r)=>{c.beginPath();c.roundRect(x-w/2,y-h/2,w,h,r)};
function draw(){
  const cv=$('carv');if(!cv||!car)return;const W=cv.clientWidth,H=cv.clientHeight,dpr=Math.min(devicePixelRatio,2);if(!W||!H)return;
  if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
  const c=cv.getContext('2d'),o=car.out,L=LAYOUT[sel('cLay')],nar=W<560,s=Math.max(22,Math.min((H-150)/4.9,(W-(nar?70:250))/(nar?2.4:3.4))),X=x=>W/2+x*s,Y=y=>H/2+40-y*s;
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);c.font='11px "Courier New",monospace';c.textAlign='center';
  // body
  c.fillStyle='rgba(255,255,255,.035)';c.strokeStyle=col['--line'];c.lineWidth=2;rr(c,X(0),Y(0),2.1*s,4.7*s,.5*s);c.fill();c.stroke();
  // wheels
  const names=['FL','FR','RL','RR'],drv=cfg.drive==='R'?[2,3]:cfg.drive==='F'?[0,1]:[0,1,2,3];
  names.forEach((n,i)=>{const[x,y]=WP[n],air=U.mu[i]<.05,sp=o.spin?.[i]>1.04;
    c.save();c.fillStyle=sp?'rgba(255,59,48,.55)':'#2a2f36';c.strokeStyle=sp?col['--atf']:air?col['--dim']:'#6b7580';c.lineWidth=sp?3:2;if(air)c.setLineDash([4,4]);
    rr(c,X(x),Y(y),.3*s,.62*s,.05*s);c.fill();c.stroke();c.restore();
    const F=o.T[i]/o.rA[i],len=clamp(F/9000,0,1)*1.1*s,sx=x<0?-1:1;
    c.strokeStyle=col['--atf2'];c.fillStyle=col['--atf2'];c.lineWidth=4;if(len>2){c.beginPath();c.moveTo(X(x),Y(y));c.lineTo(X(x),Y(y)-len);c.stroke();c.beginPath();c.moveTo(X(x)-6,Y(y)-len+3);c.lineTo(X(x),Y(y)-len-7);c.lineTo(X(x)+6,Y(y)-len+3);c.fill()}
    c.fillStyle=sp?col['--atf']:col['--ink'];const gt=air?'AIR':'grip '+Math.round(U.mu[i]*100)+'%'+(sp?' · SPIN':'');
    if(nar){c.font='9px "Courier New",monospace';c.fillText(fmt(o.T[i])+' Nm',X(x),Y(y)+.31*s+11);c.fillStyle=col['--dim'];c.fillText(gt,X(x),Y(y)+.31*s+21);c.font='11px "Courier New",monospace'}
    else{c.textAlign=x<0?'right':'left';c.fillText(n+' '+fmt(o.T[i])+' Nm',X(x)+sx*(.3*s),Y(y)+4);c.textAlign='center';c.fillStyle=col['--dim'];c.fillText(gt,X(x)+sx*(.3*s),Y(y)+18)}});
  // links, with torque as thickness and dashes that move with speed
  const kindT=k=>k==='all'?Math.abs(o.Tw):k==='F'?Math.abs(o.T[0]+o.T[1]):k==='R'?Math.abs(o.T[2]+o.T[3]):Math.abs(o.T[k]);
  const pos=n=>L.n[n]||WP[n];
  for(const[a,b,k]of L.l){const T=kindT(k),w=2+clamp(T/6000,0,1)*11;c.save();c.strokeStyle=T>5?col['--atf']:'#4b5560';c.lineWidth=w;c.setLineDash([w*1.2,w*1.2]);c.lineDashOffset=-ph;c.beginPath();c.moveTo(X(pos(a)[0]),Y(pos(a)[1]));c.lineTo(X(pos(b)[0]),Y(pos(b)[1]));c.stroke();c.restore()}
  // nodes
  const lab={ENG:cfg.eng.ev?'MOTOR':'ENGINE',GB:'GEARBOX',FD:'FRONT '+SHORT[cfg.dF],RD:(L.rl?L.rl+' · ':'REAR ')+SHORT[cfg.dR],CC:'CENTRE '+(CENTRE[cfg.cen].short||SHORT[cfg.cen])},lock={FD:cfg.lk.f,RD:cfg.lk.r,CC:cfg.lk.c};
  for(const n in L.n){const[x,y]=L.n[n],w=(n==='ENG'?1.0:n==='RD'&&L.rl?1.45:n==='FD'?.7:.9)*s,h=.34*s;const iceOn=n==='ENG'&&(cfg.hy&&cfg.box.type==='hyb'?o.hy?.ice:!cfg.eng.ev);c.fillStyle='#191c20';c.strokeStyle=lock[n]?col['--atf']:iceOn?col['--atf2']:'#8d969f';c.lineWidth=lock[n]?3:1.5;rr(c,X(x),Y(y),w,h,4);c.fill();c.stroke();c.fillStyle=col['--ink'];c.font='10px "Courier New",monospace';c.fillText(lab[n]+(lock[n]?' · LOCK':''),X(x),Y(y)+3.5)}
  // electric parts: motor and battery
  if(cfg.hy){const mid=['mid','awdMid'].includes(sel('cLay')),bp=[-.5,mid?.5:-.45],bw=.85*s,bh=.7*s,b=o.bat,soc=b?b.soc:0,pw=b?b.P:0;
    if(cfg.box.type==='hyb'){const mp=[-.5,L.n.ENG[1]-.42],tm=Math.abs(o.hy?.Tm||0);c.fillStyle='#191c20';c.strokeStyle=tm>1?col['--blue']:'#8d969f';c.lineWidth=tm>1?3:1.5;rr(c,X(mp[0]),Y(mp[1]),.9*s,.34*s,4);c.fill();c.stroke();
      c.fillStyle=col['--ink'];c.font='10px "Courier New",monospace';c.fillText('MOTOR '+Math.round(cfg.hy.kW)+' kW',X(mp[0]),Y(mp[1])+3.5)}
    c.fillStyle='#191c20';c.strokeStyle=pw<-500?'#3fb950':pw>500?col['--blue']:'#8d969f';c.lineWidth=pw?3:1.5;rr(c,X(bp[0]),Y(bp[1]),bw,bh,4);c.fill();c.stroke();
    c.fillStyle=soc<.2?col['--atf']:soc<.4?'#e3a81c':'#3fb950';c.globalAlpha=.55;c.fillRect(X(bp[0])-bw/2+3,Y(bp[1])+bh/2-3-(bh-6)*soc,bw-6,(bh-6)*soc);c.globalAlpha=1;
    c.fillStyle=col['--ink'];c.font='10px "Courier New",monospace';c.fillText('BATTERY '+cfg.hy.kWh.toFixed(cfg.hy.kWh<10?1:0)+' kWh',X(bp[0]),Y(bp[1])-4);c.font='700 14px Arial,sans-serif';c.fillText(Math.round(soc*100)+'%',X(bp[0]),Y(bp[1])+14);c.font='10px "Courier New",monospace';c.fillText((pw>0?'-':pw<0?'+':'')+Math.abs(Math.round(pw/1000))+' kW',X(bp[0]),Y(bp[1])+27)}
  // heads-up text
  c.textAlign='left';c.fillStyle=col['--atf2'];c.font='400 54px Georgia,serif';const sw=c.measureText(Math.round(o.kmh)).width;c.fillText(Math.round(o.kmh),24,64);c.font='700 13px Arial,sans-serif';c.fillStyle=col['--dim'];c.fillText('km/h',24+sw+8,64);
  c.font='11px "Courier New",monospace';c.fillText(`${cfg.box.type==='hyb'?(o.hy.ice?fmt(o.E)+' rpm engine':'engine off')+' · '+o.hy.mode+(o.hy.gear?' · gear '+o.hy.gear:''):fmt(o.E)+' rpm'+(cfg.eng.ev?'':' · ')+(cfg.box.type==='step'?'gear '+o.g:cfg.box.type==='cvt'?'ratio '+(o.ratio/cfg.box.fd/(cfg.lk.low?2.72:1)).toFixed(2):'')}${cfg.lk.low?' · LOW RANGE':''}${o.sh?' · shifting':''}${o.cut?' · rev limiter':''}`,24,86);
  c.fillText(`${(o.a/G).toFixed(2)} g${t100?` · 0 to 100 km/h in ${t100.toFixed(1)} s`:''}`,24,104);c.textAlign='center'}
const kW=x=>Math.round(Math.max(0,x)/1000);
function hyRows(o){const r=[],b=o.bat,h=o.hy,km=o.dist/1000;
  if(b){const hh=cfg.hy;r.push(['Battery charge',(b.soc*100).toFixed(1)+'% · '+(b.soc*hh.kWh).toFixed(2)+' kWh left','big'],['Battery power',(b.P>0?'discharging ':b.P<0?'charging ':'idle ')+Math.abs(Math.round(b.P/1000))+' kW · '+(Math.abs(b.P)/1000/hh.kWh).toFixed(1)+' C'],['Battery limits','discharge '+kW(b.dis)+' kW · charge '+kW(b.chg)+' kW'])}
  if(h)r.push(['Drive mode',h.mode+(h.ice?' · engine on':' · engine off'),'txt'],['Motor',Math.round(h.Tm)+' Nm at the motor shaft'],['Engine power',kW(h.Pe)+' kW'],['Generator or MG1 (electric)',Math.round(h.Pg/1000)+' kW']);
  if(!cfg.eng.ev)r.push(['Fuel used',(o.fuel/745).toFixed(2)+' L'],['Fuel economy',km>.2?(o.fuel/745/km*100).toFixed(1)+' L/100 km':'–']);
  if(b&&km>.2)r.push(['Battery use',((cfg.hy.soc0-b.soc)*cfg.hy.kWh/km*100).toFixed(1)+' kWh/100 km (net)']);
  return r}
export function carFrame(dt){
  if(!car)return;if(!S.paused){const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;for(let i=0;i<n;i++)stepCar(car,h,{...U,radius:U.turn?1/(U.turn/100/9):0});if(car.v<.2){t=0;t100=null}else t+=dt;if(t100==null&&car.out.kmh>=100)t100=t;ph+=car.out.E*dt*.01*(car.out.Tw>5?1:0)}
  draw();if(c3)c3.update({L:LAYOUT[sel('cLay')],WP,cfg,mid:['mid','awdMid'].includes(sel('cLay')),layKey:sel('cLay'),mu:U.mu},car,S.paused?0:dt);ui+=dt;if(ui<.1)return;ui=0;
  const o=car.out,sp=o.spin||[1,1,1,1],spinning=['FL','FR','RL','RR'].filter((_,i)=>sp[i]>1.04);
  $('cread').innerHTML=[['Speed',Math.round(o.kmh)+' km/h','big'],['Engine',fmt(o.E)+' rpm'],['Acceleration',(o.a/G).toFixed(2)+' g'],['Torque to the rear',Math.round(o.rear*100)+'%'],['Torque at the wheels',fmt(o.T.reduce((a,b)=>a+b,0))+' Nm'],
    ['Wheel torque',`FL ${fmt(o.T[0])} · FR ${fmt(o.T[1])} · RL ${fmt(o.T[2])} · RR ${fmt(o.T[3])} Nm`,'txt'],['Spinning',spinning.length?spinning.join(', '):'none','txt'],['Driveline bind',Math.round(o.bind*100)+'% speed mismatch'],['0 to 100 km/h',t100?t100.toFixed(1)+' s':'–'],['Power: engine and motor',kW(o.loss.crank)+' kW'],...hyRows(o),['Lost in the driveline',kW(o.loss.driveline)+' kW ('+Math.round((1-o.loss.eta)*100)+'%)'],['Air drag at this speed',kW(o.loss.aero)+' kW'],['Rolling resistance',kW(o.loss.roll)+' kW'],['Slope',kW(o.loss.grade)+' kW'],['Tyre radius, front / rear',(o.rA[0]*1000).toFixed(0)+' / '+(o.rA[2]*1000).toFixed(0)+' mm'],['Air density',o.rho.toFixed(3)+' kg/m³']].map(r=>`<div class="${r[2]||''}"><small>${r[0]}</small><b>${r[1]}</b></div>`).join('')}
