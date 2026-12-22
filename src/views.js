import {makeFlowArrow} from './render/flowArrow.js';
import * as THREE from 'three';
import {$, ease, LS} from './util.js';
import {makeView, applyCase} from './render/view.js';
import {ENG} from './engines.js';
import {MODELS} from './models/index.js';
import {newState} from './sim.js';
import {updateFlow} from './visuals.js';

function resetView(v){
  v.root.traverse(o=>{if(o.isMesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(mm=>mm.dispose())}});
  v.scene.remove(v.root);v.root=new THREE.Group();v.scene.add(v.root);
  v.anchors.forEach(a=>{a.el.remove();a.ln.remove();a.dot.remove()});
  Object.assign(v,{parts:{},spins:[],anchors:[],roots:[],packs:{},dogs:{},sub:[],plates:[],ang:{},extra:{},case:null,arrow:null,caseM:null,tcAxisZ:undefined,fit:undefined,real:null,pawl:null});
  v.stage.querySelector('.info').style.display='none';
}
export function loadModel(v,key,engId){
  if(v.key===key&&v.model){if(engId&&v.st.eng.id!==engId){v.st.eng=ENG[key].find(e=>e.id===engId)||v.st.eng}return}
  resetView(v);v.key=key;v.labKey='txlab:'+key;v.saved=LS.get(v.labKey)||{};
  const m=v.model=MODELS[key](v);v.arrow=m.flowPaths?makeFlowArrow(v):null;
  v.st=newState(m,ENG[key].find(e=>e.id===engId)||ENG[key][0]);
  v.cam.position.set(...m.cam);v.ctl.target.set(...m.target);v.center.set(...m.target);v.ctl.update();
  v.expl=ease(+$('sX').value/100);applyCase(v);updateFlow(v);
  const ld=v.stage.querySelector('.ld');if(ld)ld.remove();
}
export const VL=makeView('L',$('stL'),[-6,9,21],[3.6,.2,0]),VR=makeView('R',$('stR'),[-6,9,21],[3.6,.2,0]),VIEWS=[VL,VR];
