import { changes, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W, clamp, clone } from '../core/constants.js?h=cac072f25f71f353';
import { loadSelectionControls } from './selection.js?h=218b92acbf94af28';
import { editorState, gridStep } from './state.js?h=9a2180734713b99e';
import { clipWallByBite } from '../geometry/cutting.js?h=8c392e7d1bbe14c6';
import { distanceToSegment } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { normalizePlayheadPaths, pathGeometry, routeClosed, routePoints } from '../geometry/routes.js?h=acde7b73df32be02';
import { pointBounds } from '../geometry/strokes.js?h=abf440ebc037a1dc';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { rememberPlayheadPaths } from '../model/history.js?h=e4c4b96dca2cff9c';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { placePlayheadOnRoute, replacePlayheadPaths, resetPlayhead } from '../physics/playhead.js?h=3e5fef22a7f5df21';

function appendPlayheadPath(index,points){
 const [path]=normalizePlayheadPaths([points]);if(!path)return false;
 const ball=ballState.balls[index];rememberPlayheadPaths(index);ball.paths.push(path);if(ball.paths.length===1)resetPlayhead(ball);changes.field=true;return true;
}

function closestVisibleRoute(point,tolerance=15){
 if(!scene.routesVisible)return null;
 let best=null,minimum=tolerance;
 for(const [ballIndex,ball] of ballState.balls.entries()){
  if(ball.playMode!=='playhead')continue;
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

function setRoutesVisible(visible){scene.routesVisible=visible;changes.field=true;}
function clearPlayheadPaths(index){
 const ball=ballState.balls[index];if(!ball.paths.length)return false;
 rememberPlayheadPaths(index);replacePlayheadPaths(ball,[]);changes.field=true;return true;
}

export { setRoutesVisible, clearPlayheadPaths, appendPlayheadPath, closestVisibleRoute, startRouteMove, movePlayheadRoute, erasePlayheadCircle };
