import {TAU, clamp} from '../util.js';

// Honda S+ Shift-style virtual gears: R = engine rpm per wheel rpm for each step. Auto shifts unless a paddle was used (st.vgMan).
export function vGear(st,w,thr,eng,R,dt,shDur){let g=st.vg||1;st.vgT=Math.max(0,(st.vgT||0)-dt);const E=k=>w*R[k-1],up=thr>=.5?eng.up:eng.light+400,lo=eng.idle+300;
  if(st.vgReq){const t=clamp(g+st.vgReq,1,R.length);st.vgReq=0;if(E(t)<=eng.red){g=t;st.vgMan=true;st.vgT=shDur*.6}}
  while(g<R.length&&E(g)>eng.red){g++;st.vgT=shDur*.6} // rev limiter: never wait on the cooldown
  if(st.vgT<=0){let t=g;if(st.vgMan){if(E(t)>eng.red&&t<R.length)t++;else if(t>1&&E(t)<eng.idle+100)t--}
    else{if(t<R.length&&E(t)>up)t++;else if(t>1&&(E(t)<lo||thr>=.5&&E(t-1)<up*.92))t--}
    if(t!==g){g=t;st.vgT=shDur*.6}}
  st.vg=g;return g}
export const wheelOf=(spd,eng)=>spd/3.6/(TAU*eng.tyre)*60;
export const approach=(cur,tg,dt,tau)=>cur+(tg-cur)*Math.min(1,dt/Math.max(.05,tau));
export const pumpPress=(st,id,tg,dt,shDur)=>{st.press[id]=approach(st.press[id]||0,tg,dt,shDur*.3)};
function contEnginePower(st,E){return st.eng.tq(E)*E*TAU/60}
