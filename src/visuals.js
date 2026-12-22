import {S} from './state.js';
import {$, TAU, isDrive, posTag, slow} from './util.js';

export function frameView(v,dt){
  const st=v.st,kk=S.paused?0:slow()*dt;v.extra.dt=dt;
  for(const key in st.w)v.ang[key]=(v.ang[key]||0)+st.w[key]/60*TAU*kk;
  for(const s of v.spins)s.obj.rotation.x=(v.ang[s.key]||0)+s.phase;
  for(const id in v.packs){const c=v.packs[id],e=st.press[id]??(id==='LC'?0:0),gap=.045*(1-e)+.01,n=c.plates.length;
    c.plates.forEach((q,i)=>{q.p.position.x=c.dir*(.37-i*(.055+gap))});c.piston.position.x=c.dir*(.37-(n-1)*(.055+gap)-.1);
    c.fric.forEach(mm=>{mm.emissive.setHex(0xff3b20);mm.emissiveIntensity=e*.9})}
  for(const id in v.dogs){const e=st.press[id]||0;v.dogs[id].gb.position.x=.06+.3*(1-e)}
  if(v.sub.length){const s=1+.5*v.expl;for(const q of v.sub)q.m.position.set(q.x,q.y*s,q.z*s);for(const p of v.plates){p.m.position.x=p.x*(1+2.2*v.expl);p.m.scale.set(1,s,s)}}
  v.model.frame&&v.model.frame(v,st);
  v.arrow?.update(dt);
}
export function updateFlow(v){
  const m=v.model,pth=new Set($('tPF').checked?m.flowParts(v.st.pos,v.st)||[]:[]);
  for(const id in v.parts){if(id==='case')continue;const hit=pth.has(id);v.parts[id].meshes.forEach(mm=>{if(!mm.material.emissive)return;mm.material.emissive.setHex(hit?0xff3010:0);mm.material.emissiveIntensity=hit?.16:0})}
  v.anchors.forEach(a=>a.el.classList.toggle('on',pth.has(a.id)));v.flowSig=flowSig(v);
}
export const flowSig=v=>v.model.fam==='cont'?v.st.pos+(v.st.md||'')+(v.st.ice||'')+(v.st.ev||'')+(v.st.sync?'s':'')+(v.st.series?'r':'')+(v.st.E>50?'e':'')+(v.st.w?.MG1>=0?'g':''):v.st.pos+(v.model.hybrid?v.st.force:'');
export const tagOf=v=>v.model.fam==='cont'?(v.st.vg&&isDrive(v.st.pos)?(v.model.key.startsWith('ehev')?'S+':'M')+v.st.vg:v.model.key==='etech'&&isDrive(v.st.pos)?(v.st.series?'SER':v.st.ice&&v.st.ice!=='0'?'E'+v.st.ice+'/M'+(v.st.ev||'-'):'EV'+(v.st.ev||'')):v.model.key==='ehev'&&isDrive(v.st.pos)?(v.st.md==='Engine'?'ENG':v.st.md==='Hybrid'?'HYB':'EV'):v.model.key==='ths'&&isDrive(v.st.pos)?(v.st.E>50?'HYB':'EV'):posTag(v.st.pos)):posTag(v.st.pos);
