import {on} from './bus.js';
import {S} from './state.js';
import {$, TAU, clamp, ease, LS, isDrive, posTag, posName, fmt, slow} from './util.js';
import {applyCase, applyExplode} from './render/view.js';
import {ENG} from './engines.js';
import {MODELS, NAMES, PARTS} from './models/index.js';
import {requestShift, wheelTorque, convText, nGears, gearFor} from './sim.js';
import {updateFlow} from './visuals.js';
import {loadModel, VL, VR, VIEWS} from './views.js';
import {drawCompare} from './compare.js';
import {carInit} from './carui.js';

export const sE=$('sE'),sT=$('sT'),sS=$('sS'),sX=$('sX'),sV=$('sV');
const txOpts=sel=>sel.innerHTML=Object.entries(NAMES).map(([k,n])=>`<option value="${k}">${n}</option>`).join('');
[$('txL'),$('txR')].forEach(txOpts);
const opt=o=>Object.entries(o).map(([k,n])=>`<option value="${k}">${n}</option>`).join('');
$('txSel').innerHTML=`<optgroup label="Transmissions">${opt(NAMES)}</optgroup><optgroup label="Parts around them">${opt(PARTS)}</optgroup>`;
function fillEngines(sel,list,cur){sel.innerHTML=list.map(e=>`<option value="${e.id}">${e.name}</option>`).join('');sel.value=cur.id}
export function readList(v){const m=v.model,st=v.st,w=st.w;if(m.fam==='cont')return m.readouts(st);
  const D=w.D||0;return[[m.engName?.(st)||'Engine',fmt(st.E)],[m.inName,fmt(w[m.inKey]||0)],[m.midName,fmt(w[m.midKey]||0)],[m.outName,fmt(w[m.outKey]||0)],['Driveshafts (wheel rpm)',fmt(D)+(Math.abs(D)>1?(D>0?' fwd':' rev'):''),'big'],['Road speed, est.',(Math.abs(D)*TAU*st.eng.tyre*60/1000).toFixed(0)+' km/h'],
    ['Overall ratio',isDrive(st.pos)?(m.ratioAbs(st.pos)*Math.abs(m.fdS)).toFixed(2)+':1':'–'],['Wheel torque at full throttle, est.',isDrive(st.pos)?fmt(wheelTorque(v))+' Nm':'–','big'],[m.tc?'Torque converter':'Clutches',convText(v),'txt']]}
export function barsList(v){const m=v.model,st=v.st;if(m.fam==='cont')return m.bars(st);
  const b=m.elements.map(e=>[e.name,st.press[e.id]||0]);if(m.tc)b.push(['Lock-up',st.lock]);if(m.selector)b.push(['Selector',st.sel,st.sel>.5?'Rev':'4th']);return b}
function chartOf(m){if(Array.isArray(m.chart.rows))return{cols:m.chart.cols,rows:m.chart.rows};return{cols:m.chart.cols,rows:m.positions.map(p=>[posTag(p),...m.chart.rows[p]])}}
const chartCur=v=>v.model.chart.cur?v.model.chart.cur(v.st):posTag(v.st.pos);
const flowOf=v=>v.model.fam==='cont'||v.model.flowText?v.model.flowText(v.st):v.model.flow[v.st.pos];
function renderPanel(){
  const v=VL,m=v.model,st=v.st;document.body.dataset.fam=m.fam;
  st.x||(st.x={});(m.sliders||[]).forEach(s=>st.x[s.id]??=s.val);(m.toggles||[]).forEach(t=>st.x[t.id]??=0);
  $('txSel').value=m.key;fillEngines($('engSel'),ENG[m.key],st.eng);
  $('lever').innerHTML=m.positions.map(p=>`<button data-g="${p}" aria-pressed="${p===st.pos}">${posTag(p)}</button>`).join('');
  $('modes').innerHTML=(m.modes||[]).map(x=>`<button data-m="${x}" aria-pressed="${(st.force||'Auto')===x}">${x}</button>`).join('')+(m.paddle?'<button data-pd="-1" aria-label="Paddle downshift" title="Paddle downshift (− key)">− Down</button><button data-pd="1" aria-label="Paddle upshift" title="Paddle upshift (+ key)">Up +</button>':'');
  $('read').innerHTML=readList(v).map((r,i)=>`<div class="${r[2]||''}"><small>${r[0]}</small><b id="rd${i}">${r[1]}</b></div>`).join('');
  $('bars').innerHTML=barsList(v).map((b,i)=>`<div><span>${b[0]}</span><i id="bi${i}"></i><em id="be${i}">0%</em></div>`).join('');
  const xs=st.x;
  $('xs').innerHTML=(m.sliders||[]).map(s=>`<label class="sl fc"><span>${s.label} <output id="xo_${s.id}"></output></span><input type="range" data-x="${s.id}" min="${s.min}" max="${s.max}" step="${s.step}" value="${xs[s.id]}"></label>`).join('')+(m.toggles||[]).map(t=>`<label class="tg fc"><input type="checkbox" data-t="${t.id}" ${xs[t.id]?'checked':''}> ${t.label}</label>`).join('');
  (m.sliders||[]).forEach(s=>$('xo_'+s.id).textContent=s.fmt(xs[s.id]));$('lever').hidden=$('levH').hidden=m.positions.length<2;
  if(m.fam==='step'){sE.min=st.eng.idle;sE.max=st.eng.red;sE.value=Math.round(st.E)}else{$('sVc').value=st.v;$('sThr').value=Math.round(st.thr*100);$('sRpm').max=st.eng.red;$('sRpm').value=st.rpmT||0;$('rpmRow').hidden=!m.rpmTarget;$('holdB').hidden=!m.holdShift;$('lockB').hidden=!m.lockKey}
  $('holdB').hidden=!(m.holdShift||m.fam==='step');$('holdB').title=m.fam==='step'?'Freeze the next shift halfway, with the old and new clutch both part applied. Press again to let it finish.':'Stop the next shift just before the dog slides in. Only the e-motor drives while the HSG matches engine speed.';
  const c=chartOf(m);$('chartH').textContent=m.fam==='cont'?'What each part does in each mode':'What\'s applied in each position';
  $('chart').innerHTML='<thead><tr><th>'+(m.fam==='cont'&&m.key!=='cvt'?'Mode':'Position')+'</th>'+c.cols.map(x=>`<th>${x}</th>`).join('')+'</tr></thead><tbody>'+c.rows.map(r=>`<tr data-p="${r[0]}">${r.map(x=>`<td>${x==='●'?'<span class="dot" aria-label="applied"></span>':x==='(●)'?'(<span class="dot" aria-label="engine braking only"></span>)':x}</td>`).join('')}</tr>`).join('')+'</tbody>';
  $('steps').innerHTML=m.steps.map(([h,t])=>`<li><b>${h}</b>${t}</li>`).join('');$('note').textContent=m.note;$('lede').textContent=m.lede;
  updateUI();
}
export function updateUI(){
  const v=VL,m=v.model,st=v.st;
  document.querySelectorAll('#lever button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.g===st.pos));
  $('lockB').textContent=(VL.st.force||'Auto')==='Auto'?'Lock current action':'Unlock (Auto)';$('holdB').classList.toggle('on',!!VL.st.hold);$('holdB').setAttribute('aria-pressed',!!VL.st.hold);
  document.querySelectorAll('#modes button').forEach(b=>b.dataset.pd?b.hidden=!(m.paddle&&st.force===m.paddleMode):b.setAttribute('aria-pressed',(st.force||'Auto')===b.dataset.m));
  readList(v).forEach((r,i)=>{const b=$('rd'+i);if(b)b.previousElementSibling.textContent=r[0]});
  const f=flowOf(v);$('flowH').textContent='Power flow: '+(m.fam==='cont'&&isDrive(st.pos)?st.modeTxt||posName(st.pos):posName(st.pos));
  $('flow').innerHTML=f.steps.map(s=>`<li class="${f.key.some(k=>s.includes(k))?'k':''}">${s}</li>`).join('');$('flowNote').textContent=f.note;
  const cur=chartCur(v);document.querySelectorAll('#chart tbody tr').forEach(r=>r.classList.toggle('cur',r.dataset.p===cur));
}
export function setMode(h){
  const key=h.replace('#','');
  if(key==='compare'){S.mode='compare'}else if(key==='car'){S.mode='car'}else{S.mode='explore';if(MODELS[key])S.exploreKey=key}
  document.body.dataset.mode=S.mode;$('tabCar').setAttribute('aria-current',S.mode==='car'?'page':'false');$('stL').hidden=S.mode==='car';$('stC').hidden=S.mode!=='car';$('stC3').hidden=S.mode!=='car';
  $('tabE').setAttribute('aria-current',S.mode==='explore'?'page':'false');$('tabC').setAttribute('aria-current',S.mode==='compare'?'page':'false');
  $('tabE').href='#'+S.exploreKey;$('stR').hidden=S.mode!=='compare';
  S.cmpDemo=false;$('demo2').classList.remove('on');$('demo').classList.remove('on');
  if(S.mode==='car'){carInit();$('lede').textContent='Build a whole car. Pick the engine, gearbox, layout, differentials and centre system, lock what you like, then drive it on tarmac, ice or with two wheels in the air.'}
  else if(S.mode==='compare'){loadModel(VL,S.cmpKeys[0]);loadModel(VR,S.cmpKeys[1]);
    VIEWS.forEach(v=>{v.st.demo=false;v.st.shift=null;v.st.mode='road';if(v.model.fam==='step'){v.st.pos=gearFor(v,S.roadV);v.model.elements.forEach(e=>v.st.press[e.id]=v.model.apply[v.st.pos].includes(e.id)?1:0)}else v.st.pos='D';updateFlow(v)});
    $('txL').value=S.cmpKeys[0];$('txR').value=S.cmpKeys[1];fillEngines($('engL'),ENG[S.cmpKeys[0]],VL.st.eng);fillEngines($('engR'),ENG[S.cmpKeys[1]],VR.st.eng);
    $('hL').textContent=VL.model.short;$('hR').textContent=VR.model.short;
    $('lede').textContent='Any two transmissions at the same road speed. Compare how often each shifts, how far engine speed drops, how hybrids and CVTs decouple engine speed from road speed, and what reaches the wheels.';
    document.body.dataset.fam='both';drawCompare();
  }else{loadModel(VL,S.exploreKey);const st=VL.st;st.demo=false;
    if(st.mode==='road'){st.mode='engine';st.shift=null;if(VL.model.fam==='step'&&(!isDrive(st.pos)))st.pos='2'}
    renderPanel();updateFlow(VL)}
}
addEventListener('hashchange',()=>setMode(location.hash||'#'+S.exploreKey));
$('txSel').addEventListener('change',()=>{location.hash='#'+$('txSel').value});
$('lever').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;VL.st.demo=false;$('demo').classList.remove('on');requestShift(VL,b.dataset.g)});
$('modes').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.pd){VL.model.paddle(VL.st,+b.dataset.pd);return}VL.st.force=b.dataset.m;VL.st.vgMan=false;if(VL.model.refreshOnMode)renderPanel();else updateUI()});
$('xs').addEventListener('input',e=>{const t=e.target,st=VL.st,m=VL.model;if(t.dataset.x){st.x[t.dataset.x]=+t.value;$('xo_'+t.dataset.x).textContent=m.sliders.find(s=>s.id===t.dataset.x).fmt(+t.value)}else if(t.dataset.t)st.x[t.dataset.t]=t.checked?1:0});
addEventListener('keydown',e=>{const m=VL.model;if(!m.paddle||VL.st.force!==m.paddleMode||e.target.closest('input,select,textarea'))return;if(e.key==='-'||e.key===','){m.paddle(VL.st,-1)}else if(e.key==='+'||e.key==='='||e.key==='.'){m.paddle(VL.st,1)}});
$('engSel').addEventListener('change',()=>{const v=VL,st=v.st;st.eng=ENG[v.model.key].find(x=>x.id===$('engSel').value);st.E=clamp(st.E,st.eng.idle,st.eng.red);if(v.model.fam==='step'){sE.min=st.eng.idle;sE.max=st.eng.red;sE.value=Math.round(st.E)}});
const cmpLoad=()=>{S.cmpKeys=[$('txL').value,$('txR').value];setMode('#compare')};
$('txL').addEventListener('change',cmpLoad);
$('txR').addEventListener('change',cmpLoad);
$('engL').addEventListener('change',()=>{VL.st.eng=ENG[VL.model.key].find(x=>x.id===$('engL').value);drawCompare()});
$('engR').addEventListener('change',()=>{VR.st.eng=ENG[VR.model.key].find(x=>x.id===$('engR').value);drawCompare()});
$('demo').addEventListener('click',()=>{const v=VL,st=v.st;st.demo=!st.demo;$('demo').classList.toggle('on',st.demo);if(!st.demo)return;if(S.paused)togglePause();
  if(v.model.fam==='cont'){if(st.v>=175)st.v=0;st.thr=1;$('sThr').value=100;if(!isDrive(st.pos)||st.pos==='R')requestShift(v,'D');return}
  const n=nGears(v.model);if(!isDrive(st.pos)||st.pos==='R'||+st.pos===n){st.E=st.eng.idle+250;requestShift(v,'1')}});
$('demo2').addEventListener('click',()=>{S.cmpDemo=!S.cmpDemo;$('demo2').classList.toggle('on',S.cmpDemo);if(S.cmpDemo){if(S.roadV>=195)S.roadV=0;sV.value=S.roadV;setTh('full');if(S.paused)togglePause()}});
const togglePause=()=>{S.paused=!S.paused;$('pause').textContent=$('pause2').textContent=$('pause3').textContent=S.paused?'Play':'Pause'};
$('pause3').addEventListener('click',()=>togglePause());
$('pause').addEventListener('click',togglePause);
$('pause2').addEventListener('click',togglePause);
$('pause').textContent=$('pause2').textContent=S.paused?'Play':'Pause';
sE.addEventListener('input',()=>{if(!VL.st.shift){VL.st.demo=false;$('demo').classList.remove('on')}});
$('sVc').addEventListener('input',()=>{VL.st.v=+$('sVc').value;VL.st.demo=false;$('demo').classList.remove('on')});
$('sRpm').addEventListener('input',()=>{VL.st.rpmT=+$('sRpm').value});
$('lockB').addEventListener('click',()=>{const st=VL.st;st.force=st.force&&st.force!=='Auto'?'Auto':VL.model.lockKey(st);updateUI()});
$('holdB').addEventListener('click',()=>{const st=VL.st;st.hold=!st.hold;$('holdB').setAttribute('aria-pressed',st.hold);$('holdB').classList.toggle('on',st.hold)});
$('sThr').addEventListener('input',()=>{VL.st.thr=+$('sThr').value/100});
sV.addEventListener('input',()=>{S.roadV=+sV.value;S.cmpDemo=false;$('demo2').classList.remove('on')});
const setTh=t=>{S.throttle=t;$('thF').setAttribute('aria-pressed',t==='full');$('thL').setAttribute('aria-pressed',t==='light');drawCompare()};
$('thF').addEventListener('click',()=>setTh('full'));
$('thL').addEventListener('click',()=>setTh('light'));
sX.addEventListener('input',()=>{$('oX').textContent=sX.value+'%';VIEWS.forEach(v=>{if(!v.model)return;v.expl=ease(+sX.value/100);applyExplode(v)})});
sS.addEventListener('input',()=>$('oS').textContent=(+sS.value).toFixed(1)+' s');
const showT=()=>{const s=slow();$('oT').textContent=s>=.1?s.toFixed(2)+'×':'1/'+Math.round(1/s)+'×'};
sT.addEventListener('input',showT);
showT();
$('cv').addEventListener('change',()=>{S.caseMode=$('cv').value;VIEWS.forEach(v=>v.model&&applyCase(v))});
$('tPF').addEventListener('change',()=>VIEWS.forEach(v=>v.model&&updateFlow(v)));
$('tLB').addEventListener('change',()=>VIEWS.forEach(v=>v.layer.style.display=$('tLB').checked?'':'none'));
$('resetL').addEventListener('click',()=>VIEWS.forEach(v=>{if(!v.model)return;v.saved={};LS.set(v.labKey,{});v.anchors.forEach(a=>a.off=null)}));
on('ui',updateUI);
on('rpm',x=>{sE.value=x});
