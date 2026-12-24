import { changes, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W, clamp, clone } from '../core/constants.js?h=cac072f25f71f353';
import { loadSelectionControls } from './selection.js?h=baa89be1f7dbe59a';
import { editorState, gridStep } from './state.js?h=f5a00ade96c986d5';
import { clipWallByBite } from '../geometry/cutting.js?h=8a6f4f4b6be42860';
import { distanceToSegment } from '../geometry/primitives.js?h=f53e9012af41e496';
import { normalizePlayheadPaths, pathGeometry, routeClosed, routePoints } from '../geometry/routes.js?h=865b4df3c307c3aa';
import { pointBounds } from '../geometry/strokes.js?h=99927a141af06378';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { rememberPlayheadPaths } from '../model/history.js?h=379fe9bc529e3934';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { placePlayheadOnRoute, replacePlayheadPaths, resetPlayhead } from '../physics/playhead.js?h=6070e5221f26a240';

function appendPlayheadPath(index,points){
 const [path]=normalizePlayheadPaths([points]);if(!path)return false;
 const ball=ballState.balls[index];rememberPlayheadPaths(index);ball.paths.push(path);if(ball.paths.length===1)resetPlayhead(ball);changes.field=true;return true;
}

function closestVisibleRoute(point,tolerance=15){
 let best=null,minimum=tolerance;
 for(const [ballIndex,ball] of ballState.balls.entries()){
  if(ball.playMode!=='playhead'||!ball.pathsVisible)continue;
  for(const [routeIndex,route] of ball.paths.entries()){
   const geometry=pathGeometry(route,ball.pathMode);
   for(const segment of geometry.segments){
    const hit=distanceToSegment(point,segment.a,segment.b);
    if(hit&&hit.distance<minimum){minimum=hit.distance;best={ballIndex,routeIndex,route};}
   }
  }
 }
 return best;
}

function startRouteMove(hit){
 const points=routePoints(hit.route);uiActions.selectBall(hit.ballIndex);editorState.selection.clear();loadSelectionControls();
 editorState.draft.routeMove={...hit,original:clone(points),bounds:pointBounds([{points}])};changes.field=true;
}

function movePlayheadRoute(p){
 const move=editorState.draft.routeMove,ball=ballState.balls[move.ballIndex];if(ball.paths[move.routeIndex]!==move.route)return;
 const rawX=p.x-editorState.draft.start.x,rawY=p.y-editorState.draft.start.y,dx=scene.grid?Math.round(rawX/gridStep())*gridStep():rawX,dy=scene.grid?Math.round(rawY/gridStep())*gridStep():rawY;
 if(!editorState.draft.recorded&&Math.hypot(dx,dy)<4)return;
 if(!editorState.draft.recorded){rememberPlayheadPaths(move.ballIndex);editorState.draft.recorded=true;}
 const b=move.bounds,x=clamp(dx,-b.minX,W-b.maxX),y=clamp(dy,-b.minY,H-b.maxY);
 const points=routePoints(move.route);for(let i=0;i<points.length;i++){points[i].x=move.original[i].x+x;points[i].y=move.original[i].y+y;}
 if(ball.head?.index===move.routeIndex){ball.head.geometry=pathGeometry(move.route,ball.pathMode);placePlayheadOnRoute(ball);uiUpdates.balls();}
 changes.field=true;
}

function erasePlayheadCircle(p,r){
 const index=editorState.draft.routeErase,ball=ballState.balls[index],remaining=[];let changed=false;
 for(const route of ball.paths){
  const shape={points:routePoints(route),closed:routeClosed(route,ball.pathMode),stroke:4};
  const clipped=clipWallByBite(shape,p,r);
  if(!clipped.changed){remaining.push(route);continue;}
  changed=true;
  // Surviving pieces stay open even in Loop mode so the erased gap does not
  // immediately reappear. Selecting Loop again explicitly closes them.
  remaining.push(...normalizePlayheadPaths(clipped.shapes.map(piece=>({points:piece.points,open:true}))));
 }
 if(!changed)return;
 if(!editorState.draft.recorded){rememberPlayheadPaths(index);editorState.draft.recorded=true;}
 replacePlayheadPaths(ball,remaining);uiUpdates.balls();changes.field=true;
}

function setPathVisibility(ball,visible){ball.pathsVisible=visible;changes.field=true;}
function clearPlayheadPaths(index){
 const ball=ballState.balls[index];if(!ball.paths.length)return false;
 rememberPlayheadPaths(index);replacePlayheadPaths(ball,[]);changes.field=true;return true;
}

export { setPathVisibility, clearPlayheadPaths, appendPlayheadPath, closestVisibleRoute, startRouteMove, movePlayheadRoute, erasePlayheadCircle };
