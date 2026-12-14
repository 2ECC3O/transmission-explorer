import {S} from './state.js';
import {$, TAU, ORD, fmt} from './util.js';
import {wheelOf} from './models/continuous.js';
import {nGears} from './sim.js';
import {VL, VR, VIEWS} from './views.js';

const COL=['#ff3b30','#4aa3ff'];
function curve(v){const m=v.model,eng=v.st.eng;
  if(m.fam==='cont'){const pts=[];for(let s=0;s<=220;s+=2)pts.push([s,m.steadyRpm(s,S.throttle==='full'?1:.25,eng)]);return{pts,lab:pts.at(-1)}}
  const n=nGears(m),upR=S.throttle==='full'?eng.up:eng.light,kmh=(E,g)=>E/(Math.abs(m.fdS)*m.ratioAbs(String(g)))/60*TAU*eng.tyre*3.6,pts=[];let E0=eng.idle;
  for(let g=1;g<=n;g++){const top=g<n?upR:eng.red;let v0=kmh(E0,g),v1=kmh(top,g),E1=top;if(v1>220){E1=top*220/v1;v1=220}pts.push([v0,E0],[v1,E1]);if(v1>=220)break;if(g<n)E0=upR*m.ratioAbs(String(g+1))/m.ratioAbs(String(g))}
  return{pts,lab:pts[1]}}
export function drawCompare(){
  if(S.mode!=='compare'||!VL.model||!VR.model)return;const svg=$('rpmChart'),W=svg.clientWidth||800,H=340,L=52,R=16,Tp=14,B=36,maxE=8000,maxV=220;
  const X=s=>L+s/maxV*(W-L-R),Y=E=>Tp+(1-E/maxE)*(H-Tp-B);
  let h='';for(let E=0;E<=maxE;E+=1000)h+=`<line x1="${L}" x2="${W-R}" y1="${Y(E)}" y2="${Y(E)}" stroke="#2c3138"/><text x="${L-8}" y="${Y(E)+4}" text-anchor="end">${E/1000}k</text>`;
  for(let s=0;s<=maxV;s+=40)h+=`<text x="${X(s)}" y="${H-12}" text-anchor="middle">${s}</text>`;
  h+=`<text x="${W-R}" y="${H-12}" text-anchor="end">km/h</text><text x="${L}" y="${Tp-2}">rpm</text>`;
  VIEWS.forEach((v,i)=>{const c=COL[i],cv=curve(v);const d=cv.pts.map((p,j)=>`${j?'L':'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
    h+=`<path d="${d}" fill="none" stroke="${c}" stroke-width="2.5"/><text class="t" x="${Math.min(X(cv.lab[0])+8,W-200)}" y="${Y(cv.lab[1])+(i?18:-10)}" fill="${c}">${v.model.short}</text>`});
  h+=`<line id="vMark" y1="${Tp}" y2="${H-B}" stroke="#e9ecef" stroke-dasharray="4 4"/><circle id="d0" r="6" fill="${COL[0]}"/><circle id="d1" r="6" fill="${COL[1]}"/>`;
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=h;svg._X=X;svg._Y=Y;
  $('cmpH').textContent=`Engine speed against road speed, ${S.throttle==='full'?'full':'light'} throttle`;
  const stepVs=VIEWS.filter(v=>v.model.fam==='step'),mx=Math.max(1,...stepVs.map(v=>v.model.ratioAbs('1')*Math.abs(v.model.fdS))),gmax=Math.max(0,...stepVs.map(v=>nGears(v.model)));const rows=[];
  for(let g=1;g<=gmax;g++){rows.push(`<div><span>${ORD[g-1]||g+'th'}</span><p>${VIEWS.map((v,i)=>{const m=v.model;if(m.fam!=='step')return '';if(g>nGears(m))return `<span>${m.short} —</span>`;const r=m.ratioAbs(String(g))*Math.abs(m.fdS);return `<i style="width:${(r/mx*100).toFixed(1)}%;background:${COL[i]}"></i><span>${m.short} ${r.toFixed(2)}:1</span>`}).join('')}</p></div>`)}
  VIEWS.forEach((v,i)=>{if(v.model.fam==='cont'){const s=v.model.spec(v.st.eng);rows.push(`<div><span>—</span><p><span style="color:${COL[i]}">${v.model.short}: ${s.gears}${s.low!=='–'?` · ${s.low} to ${s.top}`:''}</span></p></div>`)}});
  $('ratios').innerHTML=rows.join('')||'<p class="small">Neither transmission has fixed gears.</p>';
  const spec=v=>{const m=v.model,e=v.st.eng,lt=e.diesel?1700:2100;
    if(m.fam==='cont'){const s=m.spec(e);const r100=m.steadyRpm(100,.25,e);return[s.gears,s.spread,s.low,s.top,r100>50?fmt(r100):'0 (engine off, EV)',s.drop,e.name.split(' · ')[0]]}
    const n=nGears(m),fd=Math.abs(m.fdS),top=m.ratioAbs(String(n)),r1=m.ratioAbs('1');let g=1;while(g<n&&wheelOf(100,e)*fd*m.ratioAbs(String(g))>lt)g++;
    let drop=0;for(let k=1;k<n;k++)drop+=e.up*(1-m.ratioAbs(String(k+1))/m.ratioAbs(String(k)));
    return[n,(r1/top).toFixed(2)+':1',(r1*fd).toFixed(1)+':1',(top*fd).toFixed(2)+':1',fmt(wheelOf(100,e)*fd*m.ratioAbs(String(g)))+` (${ORD[g-1]})`,fmt(drop/(n-1))+' rpm',e.name.split(' · ')[0]]};
  const a=spec(VL),b=spec(VR),lab=['Forward gears','Ratio spread','Overall lowest','Overall top','Engine rpm at 100 km/h, light throttle','Average rpm drop per full-throttle upshift','Engine'];
  $('specT').innerHTML=`<thead><tr><th></th><th class="h">${VL.model.short}</th><th class="a">${VR.model.short}</th></tr></thead><tbody>`+lab.map((l,i)=>`<tr><td>${l}</td><td>${a[i]}</td><td>${b[i]}</td></tr>`).join('')+'</tbody>';
}
const chartRO=new ResizeObserver(()=>drawCompare());
chartRO.observe($('rpmChart'));
