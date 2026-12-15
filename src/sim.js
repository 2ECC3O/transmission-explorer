import {S} from './state.js';
import {emit} from './bus.js';
import {$, clamp, lerp, ease, isDrive} from './util.js';
import {wheelOf} from './models/continuous.js';
import {updateFlow} from './visuals.js';

export function newState(m,eng){const fam=m.fam,pos=fam==='cont'?'D':(m.positions.includes('3')&&m.positions.length>9?'3':'2');
  const st={pos,E:fam==='cont'?eng.idle:1800,eng,mode:'engine',shift:null,press:{},lock:0,sel:0,pawl:0,out:0,T:1800,w:{},demo:false,v:50,thr:.3,r:2.5,force:'Auto'};
  (m.elements||[]).forEach(e=>st.press[e.id]=m.apply?.[pos]?.includes(e.id)?1:0);return st}
const sameDir=(a,b)=>isDrive(a)&&isDrive(b)&&((a==='R')===(b==='R'));
export function requestShift(v,to){
  const st=v.st,m=v.model;if(to===st.pos&&!st.shift)return;
  if(m.fam==='cont'){st.pos=to;if(v.id==='L'&&S.mode==='explore')emit('ui');updateFlow(v);return}
  if(st.shift)endShift(v);
  const from=st.pos,dd=sameDir(from,to);
  st.shift={from,to,t:0,dd,out0:st.out,E0:st.E,E1:dd?clamp(st.E*m.ratioAbs(to)/m.ratioAbs(from),st.eng.idle,st.eng.red):st.E,p0:{...st.press}};
  st.pos=to;if(v.id==='L'&&S.mode==='explore')emit('ui');updateFlow(v);
}
function endShift(v){const s=v.st.shift;if(!s)return;if(s.dd&&v.st.mode==='engine'){v.st.E=s.E1;if(v.id==='L'&&S.mode==='explore')emit('rpm',Math.round(s.E1))}v.st.shift=null}
const mix=(a,b,k)=>{const o={};for(const key in a)o[key]=lerp(a[key],b[key]??a[key],k);return o};
export function sim(v,dt,shDur){
  const st=v.st,m=v.model,eng=st.eng,s=st.shift;
  if(m.fam==='cont'){v.extra.dt=dt;m.update(v,st,dt,S.mode==='compare'?{v:S.roadV,thr:S.throttle==='full'?1:.25}:{v:st.v,thr:st.thr},shDur);return}
  if(s){s.t+=dt/shDur;if(st.hold&&m.fam==='step')s.t=Math.min(s.t,.5);const t=Math.min(1,s.t);// hold: freeze mid-overlap, both clutches part applied
    for(const e of m.elements){const a=s.p0[e.id]||0,b=m.apply[s.to].includes(e.id)?1:0;st.press[e.id]=b>a?lerp(a,b,ease(clamp((t-.3)/.5,0,1))):lerp(a,b,ease(clamp((t-.05)/.5,0,1)))}
  }else for(const e of m.elements)st.press[e.id]=m.apply[st.pos].includes(e.id)?1:0;
  if(m.selector){const tg=st.pos==='R'?1:isDrive(st.pos)?0:st.sel;st.sel=s?st.sel+(tg-st.sel)*clamp(s.t/.3,0,1):tg}
  const lockT=m.tc&&$('tLU').checked&&m.lockG.includes(st.pos)&&!s&&(st.mode==='road'?S.roadV>8:st.E>1200);
  st.lock=clamp(st.lock+(lockT?1:-1)*dt/Math.max(.3,shDur*.35),0,1);
  st.pawl=clamp(st.pawl+(st.pos==='P'&&!s?1:-1)*dt*2,0,1);
  const k=s?ease(clamp((Math.min(1,s.t)-.28)/.6,0,1)):1,slipR=m.tc?lerp(.95,1,st.lock):1;
  let out,T,w;
  if(st.mode==='road'){
    const wheel=wheelOf(S.roadV,eng);out=wheel*m.fdS;
    if(s&&isDrive(s.from)){const Ta=out*m.ratio(s.from),Tb=out*m.ratio(s.to);T=lerp(Ta,Tb,k);w=mix(m.solve(s.from,out,Ta,st.sel),m.solve(s.to,out,Tb,st.sel),k)}
    else{T=out*m.ratio(st.pos);w=m.solve(st.pos,out,T,st.sel)}
    st.E=Math.max(eng.idle,Math.abs(T)/slipR);
  }else if(s&&s.dd){out=s.out0;const Ta=out*m.ratio(s.from),Tb=out*m.ratio(s.to);T=lerp(Ta,Tb,k);st.E=lerp(s.E0,s.E1,k);w=mix(m.solve(s.from,out,Ta,st.sel),m.solve(s.to,out,Tb,st.sel),k)}
  else{const srC=!m.tc?1:isDrive(st.pos)?Math.min(.93,.5+(st.E-eng.idle)/4200):.97;T=st.E*lerp(srC,1,st.lock);
    if(s){const k2=ease(clamp((Math.min(1,s.t)-.35)/.55,0,1)),oA=s.out0,oB=isDrive(s.to)?T/m.ratio(s.to):0;out=lerp(oA,oB,k2);w=mix(m.solve(s.from,oA,T,st.sel),m.solve(s.to,oB,T,st.sel),k2)}
    else{out=isDrive(st.pos)?T/m.ratio(st.pos):0;w=m.solve(st.pos,out,T,st.sel)}}
  if(s&&s.t>=1)endShift(v);
  st.out=out;st.T=Math.abs(T);w.E=st.E;w.ST=st.T/st.E>.85?st.T*.97:0;m.adjust?.(st,w);st.w=w;
}
export function wheelTorque(v){const st=v.st,m=v.model;if(m.fam==='cont')return m.wheelTq(st);if(!isDrive(st.pos))return 0;const sr=st.T/st.E,tr=m.tc&&sr<.85?lerp(2,1,sr/.85):1;return((m.engineOn?.(st)??true?st.eng.tq(st.E)*tr*m.ratioAbs(st.pos)*Math.abs(m.fdS):0)+(m.motorTq?.(st)||0))}
export function convText(v){const st=v.st,m=v.model;if(!m.tc)return m.clutchText(st);const sr=st.T/st.E;return st.lock>.95?'Locked up · no slip':sr<.85?`Multiplying torque · ${Math.round((1-sr)*100)}% slip`:`Coupling · ${Math.round((1-sr)*100)}% slip · stator freewheels`}
export const nGears=m=>m.positions.length-3;
export function autoGear(v){
  const st=v.st,m=v.model;if(m.fam!=='step'||st.shift||!isDrive(st.pos)||st.pos==='R')return;
  const n=nGears(m),g=+st.pos,eng=st.eng,upR=S.throttle==='full'?eng.up:eng.light,Ein=gg=>wheelOf(S.roadV,eng)*Math.abs(m.fdS)*m.ratioAbs(String(gg));
  if(g<n&&Ein(g)>upR)requestShift(v,String(g+1));
  else if(g>1&&Ein(g-1)<upR*.92&&(S.throttle==='full'||Ein(g)<eng.idle+350))requestShift(v,String(g-1));
}
export function gearFor(v,speed){const m=v.model,eng=v.st.eng,upR=S.throttle==='full'?eng.up:eng.light,n=nGears(m);let g=1;while(g<n&&wheelOf(speed,eng)*Math.abs(m.fdS)*m.ratioAbs(String(g))>upR)g++;return String(g)}
