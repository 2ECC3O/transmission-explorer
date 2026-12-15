import {S} from './state.js';
import {$, clamp, isDrive, posName, fmt} from './util.js';
import {layoutLabels} from './render/view.js';
import {MODELS} from './models/index.js';
import {requestShift, sim, wheelTorque, nGears, autoGear} from './sim.js';
import {frameView, updateFlow, flowSig, tagOf} from './visuals.js';
import {loadModel, VL, VR, VIEWS} from './views.js';
import {sE, sS, sV, readList, barsList, updateUI, setMode} from './ui.js';
import {carFrame} from './carui.js';

let last=performance.now(),uiT=0;
const setBar=(i,val,txt)=>{const el=$('bi'+i),em=$('be'+i);if(el)el.style.setProperty('--w',clamp(val,0,1)*100+'%');if(em)em.textContent=txt??Math.round(val*100)+'%'};
function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;const shDur=+sS.value;
  if(S.mode==='car')carFrame(dt);
  else if(!S.paused&&VL.model){
    if(S.mode==='compare'){if(S.cmpDemo){S.roadV=Math.min(200,S.roadV+15/shDur*dt);sV.value=S.roadV;if(S.roadV>=200){S.cmpDemo=false;$('demo2').classList.remove('on')}}VIEWS.forEach(autoGear)}
    else{const v=VL,st=v.st,m=v.model;
      if(m.fam==='cont'){if(st.demo){st.v=Math.min(180,st.v+15/shDur*dt);$('sVc').value=st.v;if(st.v>=180){st.demo=false;$('demo').classList.remove('on')}}}
      else{const n=nGears(m);
        if(st.demo&&!st.shift&&isDrive(st.pos)&&st.pos!=='R'){st.E=Math.min(st.eng.red,st.E+900*dt*2.5/shDur);sE.value=Math.round(st.E);
          if(st.E>st.eng.up&&+st.pos<n)requestShift(v,String(+st.pos+1));else if(+st.pos===n&&st.E>st.eng.up*.85){st.demo=false;$('demo').classList.remove('on')}}
        if(!st.demo&&!st.shift)st.E=+sE.value}}
  }
  for(const v of VIEWS){if(!v.model||v.stage.hidden||!v.W)continue;if(!S.paused)sim(v,dt,shDur);frameView(v,dt);if(flowSig(v)!==v.flowSig){updateFlow(v);if(v===VL&&S.mode==='explore')updateUI()}v.ctl.update();v.renderer.render(v.scene,v.cam);if($('tLB').checked)layoutLabels(v)}
  uiT+=dt;if(uiT>.1&&VL.model&&S.mode!=='car'){uiT=0;
    if(S.mode==='compare'){$('oV').textContent=Math.round(S.roadV)+' km/h';
      const c=VIEWS.map(v=>[tagOf(v),fmt(v.st.E),fmt(v.st.w.D||0),fmt(wheelTorque(v))+' Nm',v.model.fam==='cont'?v.model.cmpNote(v.st):v.model.tc?(v.st.lock>.95?'Locked':'Slipping'):'Clutch '+(v.st.press.K1>.5?'K1':'K2')]);
      $('cmpT').innerHTML=['Gear or mode','Engine rpm','Driveshaft rpm','Wheel torque, full throttle','Note'].map((l,i)=>`<tr><td>${l}</td><td>${c[0][i]}</td><td>${c[1][i]}</td></tr>`).join('');
      VIEWS.forEach(v=>{const h=v.stage.querySelector('.hud');h.querySelector('.g').textContent=tagOf(v);h.querySelector('.n').textContent=v.model.short+' · '+(v.model.fam==='cont'?v.st.modeTxt||'':posName(v.st.pos));h.querySelector('.m').textContent=fmt(v.st.E)+' rpm';h.querySelector('.e').textContent=v.st.eng.name.split(' · ')[0]});
      const svg=$('rpmChart');if(svg._X){const x=svg._X(S.roadV),vm=$('vMark');if(vm){vm.setAttribute('x1',x);vm.setAttribute('x2',x)}VIEWS.forEach((v,i)=>{const d=$('d'+i);if(d){d.setAttribute('cx',x);d.setAttribute('cy',svg._Y(v.st.E))}})}
    }else{const v=VL,st=v.st;readList(v).forEach((r,i)=>{const el=$('rd'+i);if(el)el.textContent=r[1]});barsList(v).forEach((b,i)=>setBar(i,b[1],b[2]));
      if(v.model.fam==='step')$('oE').textContent=fmt(st.E)+' rpm';else{$('oVc').textContent=Math.round(st.v)+' km/h';$('oThr').textContent=Math.round(st.thr*100)+'%';$('oRpm').textContent=st.rpmT?fmt(st.rpmT)+' rpm':'Auto'}
      const h=v.stage.querySelector('.hud');h.querySelector('.g').textContent=tagOf(v);h.querySelector('.n').textContent=v.model.short+' · '+(v.model.fam==='cont'?st.modeTxt||'':posName(st.pos))}
  }
  requestAnimationFrame(frame);
}
setMode(location.hash||'#honda5');
requestAnimationFrame(frame);
window.__tx={VL,VR,MODELS,loadModel,setMode,requestShift,sim};
