import { changes, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W, clone } from '../core/constants.js?h=cac072f25f71f353';
import { deleteAt, eraseAt, newDraft, pinAt, routeTools, updateDraft } from './drawing.js?h=966f5066cffc56eb';
import { appendPlayheadPath, closestVisibleRoute, erasePlayheadCircle, movePlayheadRoute, setPathVisibility, startRouteMove } from './route-editor.js?h=7f41e82df45bd1c9';
import { beginSelectionRotation, closestShape, loadSelectionControls, moveSelection, rotateSelection, selectedShapes, updateMarquee } from './selection.js?h=baa89be1f7dbe59a';
import { editorState, snapDrawingPoint } from './state.js?h=f5a00ade96c986d5';
import { selectionRect } from '../geometry/primitives.js?h=f53e9012af41e496';
import { insideShape, pointBounds, wrappedDelta } from '../geometry/strokes.js?h=99927a141af06378';
import { jointConnected } from '../geometry/joint-frames.js?h=7c11887084f1ccac';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { brush } from '../model/brush.js?h=0e4901824a4e96dc';
import { rememberDrawing } from '../model/history.js?h=379fe9bc529e3934';
import { currentShapes, scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { moveBallToPoint, radius } from '../physics/ball-body.js?h=8eaac944f06b1515';
import { dragPlayhead, releasePlayhead } from '../physics/playhead.js?h=6070e5221f26a240';
import { applyBombOrVacuum } from '../physics/field-forces.js?h=50d208f0b135ffd5';
import { beginTurtleDrag, dragTurtle, endTurtleDrag, turtleContains } from '../physics/turtle.js?h=11feba72f4d6a3f1';

// pick: tap tolerance in world units for select/delete, chosen by the UI
// from the input type and on-screen scale (a finger needs a wider target).
function beginFieldGesture(p,pointerId,pick=12){
const t=brush.tool;editorState.draft={id:pointerId,start:p,previous:p,tool:t,bank:scene.drawBank};
  if(routeTools.includes(t)){const ball=ballState.balls[ballState.selectedBall];if(ball.playMode!=='playhead'){editorState.draft=null;return;}setPathVisibility(ball,true);uiUpdates.table();if(t==='playheadPath'){editorState.draft.route=[snapDrawingPoint(p)];editorState.draft.routeBall=ballState.selectedBall;}else{editorState.draft.routeErase=ballState.selectedBall;eraseAt(p,erasePlayheadCircle);}changes.field=true;return;}
  if(t==='pin'){pinAt(p);return;}
  if(t==='delete'){deleteAt(p,Math.max(15,pick));return;}
  if(t==='select'){
   const rotate=beginSelectionRotation(p,pick);if(rotate){editorState.draft.rotate=rotate;changes.field=true;return;}
   const ball=ballState.balls.find(b=>b.enabled&&Math.hypot(wrappedDelta(b.x-p.x,W),wrappedDelta(b.y-p.y,H))<=radius(b)+14);if(ball){if(ball.playMode==='playhead')uiActions.selectBall(ballState.balls.indexOf(ball));editorState.draft.ball=ball;return;}
   if(turtleContains(p)){editorState.draft.turtleOffset=beginTurtleDrag(p);return;}
   const route=closestVisibleRoute(p);if(route){startRouteMove(route);return;}
   const index=closestShape(p,pick),shape=currentShapes()[index];
   if(shape){
    if(!editorState.selection.has(shape)){editorState.selection.clear();editorState.selection.add(shape);}
    // Joined shapes always move together with the dragged ones.
    const shapes=jointConnected(selectedShapes(),currentShapes());editorState.draft.move=shapes.map(shape=>({shape,points:clone(shape.points),cutouts:shape.cutouts?clone(shape.cutouts):null,pin:shape.pin?{...shape.pin}:null}));editorState.draft.bounds=pointBounds(editorState.draft.move.map(item=>({...item.shape,points:item.points})));loadSelectionControls();
   }else{editorState.draft.priorSelection=new Set(editorState.selection);editorState.selection.clear();editorState.draft.marquee=selectionRect(p,p);loadSelectionControls();}
   changes.field=true;return;
  }
  if(t==='eraser'){eraseAt(p);return;}
  if(t==='fill'){
   const candidates=currentShapes();let i=candidates.length-1;
   while(i>=0&&!(candidates[i].closed&&insideShape(p,candidates[i])))i--;
   if(i<0)i=closestShape(p);
   if(i>=0){rememberDrawing();const s=currentShapes()[i];s.material=brush.material;s.note=brush.note;s.filled=true;changes.field=true;}return;
  }
  if(t==='vacuum'||t==='bomb'){if(currentShapes().length&&brush.strength>0)rememberDrawing();applyBombOrVacuum(p,t==='vacuum');return;}
  editorState.selection.clear();editorState.draft.start=snapDrawingPoint(p);editorState.draft.shape=newDraft(editorState.draft.start);updateDraft(p);
}

function moveFieldGesture(p){
  if(editorState.draft.route){const q=snapDrawingPoint(p),previous=editorState.draft.route.at(-1);if(Math.hypot(q.x-previous.x,q.y-previous.y)>2)editorState.draft.route.push(q);changes.field=true;}
  else if(editorState.draft.routeErase!==undefined)eraseAt(p,erasePlayheadCircle);
  else if(editorState.draft.routeMove)movePlayheadRoute(p);
  else if(editorState.draft.rotate)rotateSelection(p);
  else if(editorState.draft.ball){const ball=editorState.draft.ball;if(ball.playMode==='playhead')dragPlayhead(ball,p);else moveBallToPoint(ball,p);changes.balls=true;}
  else if(editorState.draft.turtleOffset)dragTurtle(p,editorState.draft.turtleOffset);
  else if(editorState.draft.move)moveSelection(p);
  else if(editorState.draft.marquee)updateMarquee(p);
  else if(editorState.draft.tool==='eraser')eraseAt(p);
  else if(editorState.draft.tool==='vacuum'||editorState.draft.tool==='bomb'){if(Math.hypot(p.x-editorState.draft.previous.x,p.y-editorState.draft.previous.y)>=32){applyBombOrVacuum(p,editorState.draft.tool==='vacuum');editorState.draft.previous=p;}}
  else updateDraft(p);
}

function finishStroke(draft,p,type){
 const s=draft.shape;if(type==='pointerup')updateDraft(p);
 if(s.points.length<2)return;
 if(draft.tool==='pencilFill'){if(s.points.length<3){s.closed=false;s.filled=false;}}
 else if(draft.tool==='pencil'&&s.points.length>3&&Math.hypot(s.points[0].x-s.points.at(-1).x,s.points[0].y-s.points.at(-1).y)<24)s.closed=true;
 rememberDrawing(false,draft.bank);scene.banks[draft.bank].push(s);
}

function endFieldGesture(p,type){
  // A stroke belongs to the drawing it began in, even if the sequencer has
  // moved on. Its undo step is recorded only when the stroke is kept.
  if(editorState.draft.shape)finishStroke(editorState.draft,p,type);
  else if(editorState.draft.route){
   if(type==='pointerup'){const snapped=snapDrawingPoint(p),last=editorState.draft.route.at(-1);if(Math.hypot(snapped.x-last.x,snapped.y-last.y)>1)editorState.draft.route.push(snapped);appendPlayheadPath(editorState.draft.routeBall,editorState.draft.route);uiUpdates.balls();}
  }else if(editorState.draft.routeMove){if(type==='pointerup')movePlayheadRoute(p);}
  else if(editorState.draft.routeErase!==undefined){if(type==='pointerup')eraseAt(p,erasePlayheadCircle);}
  else if(editorState.draft.bank===scene.drawBank){
   if(type==='pointerup'){
    if(editorState.draft.rotate)rotateSelection(p);
    else if(editorState.draft.marquee){updateMarquee(p);loadSelectionControls();}else if(editorState.draft.move)moveSelection(p);
   }else if(editorState.draft.marquee){editorState.selection=editorState.draft.priorSelection;loadSelectionControls();}
  }
  if(editorState.draft.ball)releasePlayhead(editorState.draft.ball);
  if(editorState.draft.turtleOffset)endTurtleDrag();editorState.draggedShapes.clear();editorState.draft=null;changes.field=true;
}

export { beginFieldGesture, moveFieldGesture, endFieldGesture };
