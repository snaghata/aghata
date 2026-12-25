import { changes, music } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { distanceToSegment, wrapCoordinate } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { pathGeometry, pathPose, playheadLine } from '../geometry/routes.js?h=acde7b73df32be02';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { clock, beatPhase } from '../core/clock.js?h=c7f69338a7e50b35';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { loopBeats } from '../model/timing.js?h=9eebb925a2d246d4';
import { clearPairContacts, constrain, radius } from './ball-body.js?h=7bbda63c5e1120d1';
import { checkPlayheadNotes, releasePlayheadContacts } from './playhead-notes.js?h=5df397da5ee2ec47';

function placePlayheadOnRoute(ball){
 const head=ball.head,pose=head?.geometry&&pathPose(head.geometry,head.distance,head.direction);
 if(!pose)return;
 ball.x=clamp(pose.x+head.dx,0,W);ball.y=clamp(pose.y+head.dy,0,H);head.angle=pose.angle;
}

// Keep the active route and its position when another route is cut; if it is
// cut itself, continue from the nearest point of the surviving fragments.
function replacePlayheadPaths(ball,paths){
 const head=ball.head,active=ball.paths[head?.index??0];ball.paths=paths;
 if(ball.playMode!=='playhead')return;
 if(!head||!paths.length){resetPlayhead(ball);return;}
 const index=paths.indexOf(active);
 if(index>=0){head.index=index;return;}
 const nearest=nearestOnRoutes(ball,ball);
 if(!nearest){resetPlayhead(ball);return;}
 releasePlayheadContacts(ball);head.pairs.clear();head.batBalls.clear();head.batWalls.clear();putHeadOnRoute(ball,nearest);
}

// The nearest point of any of the ball's routes to `point`.
function nearestOnRoutes(ball,point){
 let nearest=null;
 ball.paths.forEach((route,index)=>{
  const geometry=pathGeometry(route,ball.pathMode);
  for(const segment of geometry.segments){
   const hit=distanceToSegment(point,segment.a,segment.b);
   if(hit&&(!nearest||hit.distance<nearest.distance))nearest={index,geometry,distance:hit.distance,position:segment.start+Math.hypot(hit.qx-segment.a.x,hit.qy-segment.a.y)};
  }
 });
 return nearest;
}

function putHeadOnRoute(ball,{index,geometry,position}){
 const head=ball.head;
 head.index=index;head.geometry=geometry;head.distance=position;
 head.dx=head.dy=head.vx=head.vy=0;placePlayheadOnRoute(ball);
}

// Dragging: with routes the ball slides along the nearest one, without any it
// moves freely. It does not travel by itself while it is held.
function dragPlayhead(ball,point){
 if(!ball.head)resetPlayhead(ball);
 const head=ball.head,nearest=nearestOnRoutes(ball,point);head.held=true;
 if(!nearest){ball.x=point.x;ball.y=point.y;constrain(ball);return;}
 if(nearest.index!==head.index)releasePlayheadContacts(ball);
 head.direction=ball.settings.direction<0?-1:1;head.returning=false;putHeadOnRoute(ball,nearest);
}
function releasePlayhead(ball){if(ball.head)ball.head.held=false;}

function resetPlayhead(ball){
 releasePlayheadContacts(ball);
 const direction=ball.settings.direction<0?-1:1,geometry=ball.paths.length?pathGeometry(ball.paths[0],ball.pathMode):null;
 const head=ball.head={index:0,distance:direction>0?0:geometry?.total||0,direction,returning:false,geometry,angle:0,dx:0,dy:0,vx:0,vy:0,contacts:new Map(),pairs:new Set(),batBalls:new Set(),batWalls:new Map(),angularVelocity:0};
 const pose=geometry&&pathPose(geometry,head.distance,direction);
 if(pose){ball.x=pose.x;ball.y=pose.y;head.angle=pose.angle;}
 ball.vx=ball.vy=0;ball.physicsScale=1;
}

function setBallPlayMode(index,mode){
 const ball=ballState.balls[index];if(ball.playMode===mode)return;
 releasePlayheadContacts(ball);music.silenceBall(index);clearPairContacts(ball);ball.poopContacts.clear();ball.passing?.clear();
 ball.bend=0;music.setPitchBend(index,0);ball.playMode=mode;ball.drawnContact=null;ball.wallContact=null;ball.edgeContacts={x:null,y:null};ball.squash=0;
 if(mode==='playhead')resetPlayhead(ball);
 else{ball.head=null;const angle=ball.rollDirection*Math.PI/180;ball.vx=Math.cos(angle)*200;ball.vy=Math.sin(angle)*200;constrain(ball);}
 changes.field=true;
}

function setPlayheadPathMode(ball,mode){
 if(ball.pathMode===mode)return;ball.pathMode=mode;if(mode==='loop')for(const route of ball.paths)if(!Array.isArray(route))route.open=false;resetPlayhead(ball);changes.field=true;
}

function setPlayheadDirection(ball,direction){
 if(ball.settings.direction===direction)return;
 ball.settings.direction=direction;if(ball.head){ball.head.direction*=-1;ball.head.angle+=Math.PI;}
}

// The way travelled on one route before the next begins: pingpong covers it
// forth and back.
function traversal(geometry,mode){return geometry.total*(mode==='pingpong'?2:1);}

// The average traversal of the ball's routes, in route units.
function meanTraversal(ball){
 if(!ball.paths.length)return 0;
 return ball.paths.reduce((sum,route)=>sum+traversal(pathGeometry(route,ball.pathMode),ball.pathMode),0)/ball.paths.length;
}

// SYNC: every route takes exactly the loop value, whatever its length, and so
// starts on the loop value's grid. The part of the current route that is done
// follows the master clock's phase; tempo changes alter only the rate (the
// phase is continuous). Returns the part (0–1) to travel in this step. If the
// head is behind (sync just enabled, loop value or route changed) it catches
// up at up to three times the nominal rate; if ahead it runs at half rate.
function syncedPart(ball,head){
 const total=head.geometry.total,outwards=ball.settings.direction<0?total-head.distance:head.distance;
 const done=(head.returning?2*total-outwards:outwards)/traversal(head.geometry,ball.pathMode);
 const period=loopBeats(ball.settings),nominal=Math.max(0,clock.beats-clock.previous)/period;
 const behind=((beatPhase(period)-done)%1+1)%1;
 if(behind>.5)return nominal*.5;
 return Math.min(behind,nominal*3);
}

function nextPlayheadPath(ball,head){
 releasePlayheadContacts(ball);
 head.index=(head.index+1)%ball.paths.length;head.geometry=pathGeometry(ball.paths[head.index],ball.pathMode);
 head.direction=ball.settings.direction<0?-1:1;head.returning=false;head.distance=head.direction>0?0:head.geometry.total;
}

function advancePlayhead(ball,index,shapes,dt){
 const head=ball.head;if(!head?.geometry?.total)return;
 head.previousLine=playheadLine(ball);
 const oldX=ball.x,oldY=ball.y;
 // Synced, `remaining` is a part of a route and `scale` that route's length.
 const synced=ball.settings.sync;
 let remaining=head.held?0:synced?syncedPart(ball,head):ball.settings.speed*2*dt,speed=synced?0:remaining/dt,transitions=0,jumped=false;
 while(remaining>1e-8&&transitions++<64){
  const distanceToEnd=head.direction>0?head.geometry.total-head.distance:head.distance;
  const scale=synced?traversal(head.geometry,ball.pathMode):1,travel=Math.min(remaining*scale,distanceToEnd);head.distance+=travel*head.direction;remaining-=travel/scale;if(synced)speed+=travel/dt;
  if(distanceToEnd>travel+1e-8)break;
  if(ball.pathMode==='pingpong'&&(!head.returning||ball.paths.length===1)){head.direction*=-1;head.returning=!head.returning;}
  else if(ball.pathMode==='loop'&&ball.paths.length===1&&head.geometry.closed){head.distance=head.direction>0?0:head.geometry.total;}
  else{nextPlayheadPath(ball,head);jumped=true;}
 }
 const pose=pathPose(head.geometry,head.distance,head.direction);if(!pose)return;
 // A small damped offset responds to other balls, then returns to the route.
 const wallBat=['bat+','pin'].includes(ball.batMode),stiffness=wallBat?65+30*scene.batReturnForce:105,damping=Math.exp(-(wallBat?1.65*Math.sqrt(stiffness):9)*dt);head.vx=(head.vx-stiffness*head.dx*dt)*damping;head.vy=(head.vy-stiffness*head.dy*dt)*damping;
 head.dx+=head.vx*dt;head.dy+=head.vy*dt;
 const limit=wallBat?Math.max(150,radius(ball)*4):radius(ball)*.55,offset=Math.hypot(head.dx,head.dy);if(offset>limit){head.dx*=limit/offset;head.dy*=limit/offset;head.vx*=.3;head.vy*=.3;}
 const turn=wrapCoordinate(pose.angle-head.angle+Math.PI/2,Math.PI)-Math.PI/2,previousAngle=head.angle;head.angle=jumped?pose.angle:head.angle+turn*(1-Math.exp(-dt/.045));head.angularVelocity=jumped?0:(head.angle-previousAngle)/dt;if(jumped)head.previousLine=null;ball.x=clamp(pose.x+head.dx,0,W);ball.y=clamp(pose.y+head.dy,0,H);
 ball.vx=jumped?Math.cos(pose.angle)*speed:(ball.x-oldX)/dt;ball.vy=jumped?Math.sin(pose.angle)*speed:(ball.y-oldY)/dt;ball.physicsScale=1;
 ball.rollDirection=pose.angle*180/Math.PI;checkPlayheadNotes(ball,index,shapes);
}

export { dragPlayhead, releasePlayhead, meanTraversal, placePlayheadOnRoute, replacePlayheadPaths, resetPlayhead, setBallPlayMode, setPlayheadPathMode, setPlayheadDirection, nextPlayheadPath, advancePlayhead };
