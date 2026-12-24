import { W } from '../core/constants.js?h=cac072f25f71f353';
import { routeTools } from '../editing/drawing.js?h=966f5066cffc56eb';
import { beginFieldGesture, endFieldGesture, moveFieldGesture } from '../editing/field-editor.js?h=e067a210a68e452f';
import { editorState } from '../editing/state.js?h=f5a00ade96c986d5';
import { brush } from '../model/brush.js?h=0e4901824a4e96dc';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { awaken, drawingInputAllowed } from './controls.js?h=c0199d23154dc5df';
import { world } from './coordinates.js?h=5eb520c557ca7699';
import { svg } from './svg.js?h=02bc7a6934c5b6a0';

// Tap targets in screen pixels: a fingertip covers far more than a pen tip.
const PICK_PX={touch:22,pen:9,mouse:7};

function pickRadius(e,h){
 const width=h.getBoundingClientRect().width,perPixel=width?W/width:1;
 return Math.max(12,(PICK_PX[e.pointerType]??9)*perPixel);
}

function bindField(v){
 const f=v.field,h=svg('rect',{x:f.x,y:f.y,width:f.w,height:f.h,class:'hit',role:'application','aria-label':'Drawing field'});v.hits.prepend(h);
 h.addEventListener('pointerdown',e=>{
  if(editorState.draft||!drawingInputAllowed(e))return;e.preventDefault();awaken();if(scene.drawBank<0&&!routeTools.includes(brush.tool)&&brush.tool!=='select')return;
  h.setPointerCapture(e.pointerId);beginFieldGesture(world(e),e.pointerId,pickRadius(e,h));
 });
 h.addEventListener('pointermove',e=>{
  if(!editorState.draft||editorState.draft.id!==e.pointerId||(!editorState.draft.route&&editorState.draft.routeErase===undefined&&!editorState.draft.routeMove&&!editorState.draft.shape&&!editorState.draft.ball&&editorState.draft.bank!==scene.drawBank))return;e.preventDefault();moveFieldGesture(world(e));
 });
 const end=e=>{
  if(!editorState.draft||editorState.draft.id!==e.pointerId)return;
  endFieldGesture(e.type==='pointerup'?world(e):null,e.type);
 };
 h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);h.addEventListener('lostpointercapture',end);
}

export { bindField };
