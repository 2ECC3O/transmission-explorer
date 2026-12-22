import {buildHonda} from './honda5.js';
import {buildAisin} from './aisin8.js';
import {buildAisinPHEV} from './aisin8p.js';
import {buildZF8, buildZF8p, buildZF9, buildF10} from './planetary.js';
import {buildPDK} from './pdk7.js';
import {buildTHS} from './ths.js';
import {buildEHEV, buildEHEV2} from './ehev.js';
import {buildCVT} from './cvt.js';
import {buildRenault} from './etech.js';
import {buildEngine} from './engine.js';
import {buildDiff} from './diff.js';
import {buildAWD} from './awd.js';

export const MODELS={f10:buildF10,etech:buildRenault,honda5:buildHonda,aisin8:buildAisin,aisin8p:buildAisinPHEV,zf8:buildZF8,zf8p:buildZF8p,zf9:buildZF9,pdk7:buildPDK,ths:buildTHS,ehev:buildEHEV,ehev2:buildEHEV2,cvt:buildCVT,engine:buildEngine,diff:buildDiff,awd:buildAWD};
export const NAMES={honda5:'Honda 5-speed automatic',aisin8:'Aisin TG-81SC 8-speed (Volvo)',aisin8p:'Aisin 8-speed plug-in hybrid (Volvo T8 layout)',zf8:'ZF 8HP 8-speed',zf8p:'ZF 8P plug-in hybrid 8-speed',zf9:'ZF 9HP 9-speed',pdk7:'Porsche 7-speed PDK',ths:'Toyota e-CVT (hybrid)',ehev:'Honda e:HEV (two-motor hybrid)',ehev2:'Honda e:HEV, two engine gears (CR-V)',cvt:'Belt CVT (Honda City)',etech:'Renault E-Tech dog box (Symbioz)',f10:'Ford 10R80 10-speed'};
export const PARTS={engine:'Piston engine',diff:'Differential (open, limited slip, Torsen, locked)',awd:'AWD centre diff and coupling'};
