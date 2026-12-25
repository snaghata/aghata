import { changes, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W, clone } from '../core/constants.js?h=cac072f25f71f353';
import { deleteAt, eraseAt, newDraft, pinAt, routeTools, updateDraft } from './drawing.js?h=d07c23dfaab52e0a';
import { appendPlayheadPath, closestVisibleRoute, erasePlayheadCircle, movePlayheadRoute, setRoutesVisible, startRouteMove } from './route-editor.js?h=74b9770bdd860d92';
import { beginSelectionRotation, closestShape, loadSelectionControls, moveSelection, rotateSelection, selectedShapes, updateMarquee } from './selection.js?h=218b92acbf94af28';
import { editorState, snapDrawingPoint } from './state.js?h=9a2180734713b99e';
import { distanceToSegment, selectionRect } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { insideShape, pointBounds, wrappedDelta } from '../geometry/strokes.js?h=abf440ebc037a1dc';
import { jointConnected } from '../geometry/joint-frames.js?h=7c11887084f1ccac';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { brush } from '../model/brush.js?h=2a9c62c15b909230';
import { rememberDrawing } from '../model/history.js?h=e4c4b96dca2cff9c';
import { currentShapes, scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { moveBallToPoint, radius } from '../physics/ball-body.js?h=7bbda63c5e1120d1';
import { dragPlayhead, releasePlayhead } from '../physics/playhead.js?h=3e5fef22a7f5df21';
import { applyBombOrVacuum } from '../physics/field-forces.js?h=99389d7eb85aaf39';
import { beginTurtleDrag, dragTurtle, endTurtleDrag, turtleContains } from '../physics/turtle.js?h=75b3069db189a8f5';

// pick: tap tolerance in world units for select/delete, chosen by the UI
// from the input type and on-screen scale (a finger needs a wider target).
function beginFieldGesture(p,pointerId,pick=12){
const t=brush.tool;editorState.draft={id:pointerId,start:p,previous:p,tool:t,bank:scene.drawBank};
  if(routeTools.includes(t)){const ball=ballState.balls[ballState.selectedBall];if(ball.playMode!=='playhead'){editorState.draft=null;return;}setRoutesVisible(true);uiUpdates.table();if(t==='playheadPath'){editorState.draft.route=[snapDrawingPoint(p)];editorState.draft.routeBall=ballState.selectedBall;}else{editorState.draft.routeErase=ballState.selectedBall;eraseAt(p,erasePlayheadCircle);}changes.field=true;return;}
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
   while(i>=0&&!((candidates[i].closed||nearlyClosed(candidates[i]))&&insideShape(p,candidates[i])))i--;
   const inside=i>=0;if(!inside)i=closestShape(p);
   if(i>=0){rememberDrawing();const s=currentShapes()[i];if(inside)s.closed=true;s.material=brush.material;s.note=brush.note;s.filled=true;changes.field=true;}return;
  }
  if(t==='vacuum'||t==='bomb'){if(currentShapes().length&&brush.strength>0)rememberDrawing();applyBombOrVacuum(p,t==='vacuum');return;}
  editorState.selection.clear();editorState.draft.start=snapDrawingPoint(p);editorState.draft.shape=newDraft(editorState.draft.start);updateDraft(p);
}

// The Pencil reports more often than the screen updates. Of the places passed
// since the last update a PEN stroke keeps those where it bends (more than
// BEND units off the straight way), so quick small curves stay round without
// extra points on straight parts.
const BEND=.6;
function keepBends(draft,p,between){
 if(draft.tool!=='pencil'||!draft.shape||scene.grid>0)return;
 for(const q of between)if(distanceToSegment(q,draft.shape.points.at(-1),p).distance>BEND)updateDraft(q);
}

function moveFieldGesture(p,between=[]){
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
  else{keepBends(editorState.draft,p,between);updateDraft(p);}
}

// A PEN stroke always stays open, however near its ends are. Only FILL,
// tapped inside a loop whose ends (almost) meet, closes it to an area.
function nearlyClosed(shape){const a=shape.points[0],b=shape.points.at(-1);return shape.points.length>3&&Math.hypot(a.x-b.x,a.y-b.y)<24;}

function finishStroke(draft,p,type){
 const s=draft.shape;if(type==='pointerup')updateDraft(p);
 if(s.points.length<2)return;
 if(draft.tool==='pencilFill'){if(s.points.length<3){s.closed=false;s.filled=false;}}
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
