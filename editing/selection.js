import { changes, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W, clamp, clone } from '../core/constants.js?h=cac072f25f71f353';
import { editorState, gridStep } from './state.js?h=9a2180734713b99e';
import { selectionRect } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { jointConnected, rebaseJoints, remapJointIds } from '../geometry/joint-frames.js?h=7c11887084f1ccac';
import { insideShape, pointBounds, shapeContact, shapeHasFill, shapeIntersectsRect, transformShapes, wrapOffsets, wrapWall } from '../geometry/strokes.js?h=abf440ebc037a1dc';
import { brush } from '../model/brush.js?h=2a9c62c15b909230';
import { rememberDrawing } from '../model/history.js?h=e4c4b96dca2cff9c';
import { currentShapes, scene, isOverlay } from '../model/scene.js?h=f5fa828e4dc1cbea';

function selectedShapes(){return currentShapes().filter(shape=>editorState.selection.has(shape));}

// The parameter controls show the selection's own values (editing/parameters.js).
function loadSelectionControls(){uiUpdates.common();}

function closestShape(p,tolerance=65,shapes=currentShapes()){
 let best=-1,min=tolerance;
 // Text on top lies above everything else, whenever it was written.
 const order=shapes.map((_,i)=>i);if(shapes.some(isOverlay))order.sort((a,b)=>isOverlay(shapes[a])-isOverlay(shapes[b])||a-b);
 for(const i of order.reverse()){const shape=shapes[i];if(shapeHasFill(shape)&&wrapOffsets(scene.warp?pointBounds([shape]):null).some(offset=>insideShape({x:p.x-offset.x,y:p.y-offset.y},shape)))return i;
  const hit=shapeContact(p,shape,min);if(hit){const distance=Math.max(0,hit.distance-shape.stroke/2);if(distance<min){best=i;min=distance;}}
 }
 return best;
}

function updateMarquee(p){
 const rect=selectionRect(editorState.draft.start,p);editorState.draft.marquee=rect;
 if(Math.hypot(rect.maxX-rect.minX,rect.maxY-rect.minY)<4)editorState.selection.clear();
 else editorState.selection=new Set(currentShapes().filter(shape=>shapeIntersectsRect(shape,rect)));
 changes.field=true;
}

function moveSelection(p){
 const rawX=p.x-editorState.draft.start.x,rawY=p.y-editorState.draft.start.y,dx=scene.grid?Math.round(rawX/gridStep())*gridStep():rawX,dy=scene.grid?Math.round(rawY/gridStep())*gridStep():rawY;
 if(!editorState.draft.recorded&&Math.hypot(dx,dy)<4)return;
 if(!editorState.draft.recorded){rememberDrawing();editorState.draft.recorded=true;editorState.draggedShapes=new Set(editorState.draft.move.map(item=>item.shape));}
 const b=editorState.draft.bounds,shiftX=scene.warp?dx:clamp(dx,-b.minX,W-b.maxX),shiftY=scene.warp?dy:clamp(dy,-b.minY,H-b.maxY);
 for(const {shape,points,cutouts,pin} of editorState.draft.move){if(!currentShapes().includes(shape))continue;shape.points=points.map(q=>({x:q.x+shiftX,y:q.y+shiftY}));if(cutouts)shape.cutouts=cutouts.map(c=>({x:c.x+shiftX,y:c.y+shiftY,r:c.r}));if(pin)shape.pin={x:pin.x+shiftX,y:pin.y+shiftY};if(scene.warp)wrapWall(shape);}
 changes.field=true;
}

// Rotation handle: a knob on a short stem above the selection's bounds
// (below them when there is no room above). World units.
const HANDLE_OFFSET=52,HANDLE_RADIUS=17;
function rotationHandle(bounds){
 if(!bounds)return null;
 const cx=(bounds.minX+bounds.maxX)/2,cy=(bounds.minY+bounds.maxY)/2;
 let y=bounds.minY-HANDLE_OFFSET,edgeY=bounds.minY;
 if(y<HANDLE_RADIUS){y=bounds.maxY+HANDLE_OFFSET;edgeY=bounds.maxY;}
 return {x:cx,y,edgeY,cx,cy,r:HANDLE_RADIUS};
}

// Starts a rotation when p is on the handle; joined shapes turn along.
function beginSelectionRotation(p,pick=12){
 const shapes=selectedShapes();if(!shapes.length)return null;
 const handle=rotationHandle(pointBounds(shapes,true));
 if(!handle||Math.hypot(p.x-handle.x,p.y-handle.y)>handle.r+pick)return null;
 const angle=Math.atan2(p.y-handle.cy,p.x-handle.cx);
 return {cx:handle.cx,cy:handle.cy,last:angle,total:0,applied:0,recorded:false,shapes:jointConnected(shapes,currentShapes())};
}

// Turns about the bounds' centre as fixed at the start. With the grid on
// the angle snaps to 15° steps.
function rotateSelection(p){
 const r=editorState.draft.rotate,angle=Math.atan2(p.y-r.cy,p.x-r.cx);
 let step=angle-r.last;step-=2*Math.PI*Math.round(step/(2*Math.PI));r.total+=step;r.last=angle;
 const target=scene.grid?Math.round(r.total/(Math.PI/12))*(Math.PI/12):r.total,delta=target-r.applied;
 if(!r.recorded){if(Math.abs(target)<.01)return;rememberDrawing();r.recorded=true;editorState.draggedShapes=new Set(r.shapes);}
 if(Math.abs(delta)<1e-9)return;
 const c=Math.cos(delta),s=Math.sin(delta),turn=q=>({x:r.cx+(q.x-r.cx)*c-(q.y-r.cy)*s,y:r.cy+(q.x-r.cx)*s+(q.y-r.cy)*c});
 for(const shape of r.shapes){
  if(!currentShapes().includes(shape))continue;
  rebaseJoints(shape,()=>{shape.points=shape.points.map(turn);},turn);
  if(shape.cutouts)shape.cutouts=shape.cutouts.map(q=>({...turn(q),r:q.r}));
  if(shape.pin)shape.pin=turn(shape.pin);
  if(scene.warp)wrapWall(shape);
 }
 r.applied=target;changes.field=true;
}

// Long press on the arrow tool: everything drawn on the current drawing.
function selectAllShapes(){
 if(scene.drawBank<0)return 0;
 editorState.selection=new Set(currentShapes());loadSelectionControls();changes.field=true;
 return editorState.selection.size;
}

function applySelectionOperation(name){
 const shapes=selectedShapes();
 if(name==='copy'){
  if(shapes.length)editorState.clipboard=clone(shapes);
 }else if(name==='paste'){
  if(editorState.clipboard?.length&&scene.drawBank>=0){
   rememberDrawing();const pasted=clone(editorState.clipboard);
   remapJointIds(pasted);
   for(const shape of pasted){
    shape.points=shape.points.map(p=>({x:p.x+24,y:p.y+24}));
    for(const c of shape.cutouts||[]){c.x+=24;c.y+=24;}
    if(shape.pin){shape.pin.x+=24;shape.pin.y+=24;}
   }
   currentShapes().push(...pasted);editorState.selection=new Set(pasted);loadSelectionControls();
  }
 }else if(shapes.length){rememberDrawing();transformShapes(jointConnected(shapes,currentShapes()),name);}
 changes.field=true;
}

export { applySelectionOperation, selectedShapes, loadSelectionControls, closestShape, updateMarquee, moveSelection, rotationHandle, beginSelectionRotation, rotateSelection, selectAllShapes };
