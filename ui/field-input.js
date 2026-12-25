import { uiActions } from '../core/bridge.js?h=680d3db0c957a147';
import { W } from '../core/constants.js?h=cac072f25f71f353';
import { routeTools } from '../editing/drawing.js?h=d07c23dfaab52e0a';
import { beginFieldGesture, endFieldGesture, moveFieldGesture } from '../editing/field-editor.js?h=5a03d941580c68d6';
import { editorState } from '../editing/state.js?h=9a2180734713b99e';
import { brush } from '../model/brush.js?h=2a9c62c15b909230';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { awaken, drawingInputAllowed } from './controls.js?h=814169bd6dd020c0';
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
  if(brush.tool==='text'){e.preventDefault();textPointer=e.pointerId;return;}
  if(editorState.draft||!drawingInputAllowed(e))return;e.preventDefault();awaken();if(scene.drawBank<0&&!routeTools.includes(brush.tool)&&brush.tool!=='select')return;
  h.setPointerCapture(e.pointerId);beginFieldGesture(world(e),e.pointerId,pickRadius(e,h));
 });
 h.addEventListener('pointermove',e=>{
  if(!editorState.draft||editorState.draft.id!==e.pointerId||(!editorState.draft.route&&editorState.draft.routeErase===undefined&&!editorState.draft.routeMove&&!editorState.draft.shape&&!editorState.draft.ball&&editorState.draft.bank!==scene.drawBank))return;e.preventDefault();
  // Safari may not report the places in between; the stroke then has one per frame.
  const passed=brush.tool==='pencil'&&editorState.draft.shape?e.getCoalescedEvents?.()||[]:[];
  moveFieldGesture(world(e),passed.slice(0,-1).map(q=>world(q)));
 });
 const end=e=>{
  if(!editorState.draft||editorState.draft.id!==e.pointerId)return;
  endFieldGesture(e.type==='pointerup'?world(e):null,e.type);
 };
 // TEXT opens when the tap ends (Safari shows its keyboard only then), also
 // for a finger: placing text is not drawing.
 let textPointer=null;
 h.addEventListener('pointerup',e=>{if(textPointer===e.pointerId){textPointer=null;if(brush.tool==='text')uiActions.openText(world(e));}});
 h.addEventListener('pointercancel',()=>{textPointer=null;});
 h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);h.addEventListener('lostpointercapture',end);
}

export { bindField };
