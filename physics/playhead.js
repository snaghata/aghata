import { changes, music } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { distanceToSegment, wrapCoordinate } from '../geometry/primitives.js?h=f53e9012af41e496';
import { pathGeometry, pathPose, playheadLine } from '../geometry/routes.js?h=865b4df3c307c3aa';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { clock, beatPhase } from '../core/clock.js?h=f308c7178a31a26e';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { loopBeats } from '../model/timing.js?h=9eebb925a2d246d4';
import { clearPairContacts, constrain, radius } from './ball-body.js?h=214752e05a5a4f43';
import { checkPlayheadNotes, releasePlayheadContacts } from './playhead-notes.js?h=ffbd343cc7c65a85';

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
 head.index=index;head.geometry=geometry;head.distance=position;head.travel=cycleOffset(ball,index,position);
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
 const head=ball.head={index:0,distance:direction>0?0:geometry?.total||0,direction,returning:false,geometry,travel:0,angle:0,dx:0,dy:0,vx:0,vy:0,contacts:new Map(),pairs:new Set(),batBalls:new Set(),batWalls:new Map(),angularVelocity:0};
 const pose=geometry&&pathPose(geometry,head.distance,direction);
 if(pose){ball.x=pose.x;ball.y=pose.y;head.angle=pose.angle;}
 ball.vx=ball.vy=0;ball.physicsScale=1;
}

function setBallPlayMode(index,mode){
 const ball=ballState.balls[index];if(ball.playMode===mode)return;
 releasePlayheadContacts(ball);music.silenceBall(index);clearPairContacts(ball);ball.poopContacts.clear();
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

// One full traversal of all routes, in route units: pingpong covers each
// route forth and back; loop and forward cover each once.
const cycleCache=new WeakMap();
function routeLengths(ball){
 let count=0;for(const route of ball.paths)count+=(Array.isArray(route)?route:route.points).length;
 const cached=cycleCache.get(ball);
 if(cached&&cached.paths===ball.paths&&cached.mode===ball.pathMode&&cached.count===count&&cached.first===ball.paths[0])return cached.lengths;
 const lengths=ball.paths.map(route=>pathGeometry(route,ball.pathMode).total*(ball.pathMode==='pingpong'?2:1));
 cycleCache.set(ball,{paths:ball.paths,mode:ball.pathMode,count,first:ball.paths[0],lengths});return lengths;
}

function routeCycle(ball){let total=0;for(const length of routeLengths(ball))total+=length;return total;}

// Distance already travelled in the cycle when standing at `distance` on
// route `index` moving forwards (used when routes are edited).
function cycleOffset(ball,index,distance){
 const lengths=routeLengths(ball);let before=0;for(let i=0;i<index;i++)before+=lengths[i]||0;
 const total=pathGeometry(ball.paths[index],ball.pathMode).total,direction=ball.settings.direction<0?-1:1;
 return before+(direction>0?distance:total-distance);
}

// SYNC: the cycle position follows the master clock's phase within the loop
// value. Tempo changes alter only the rate (the phase is continuous). If the
// head is behind (sync just enabled, loop value or route changed) it catches
// up at up to three times the nominal rate; if ahead it runs at half rate.
function syncedTravel(ball,head){
 const cycle=routeCycle(ball);if(!(cycle>0))return 0;
 const period=loopBeats(ball.settings),nominal=cycle*Math.max(0,clock.beats-clock.previous)/period;
 const target=beatPhase(period)*cycle,behind=((target-(head.travel||0))%cycle+cycle)%cycle;
 if(behind>cycle/2)return nominal*.5;
 return behind<=nominal*3?behind:nominal*3;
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
 let remaining=head.held?0:ball.settings.sync?syncedTravel(ball,head):ball.settings.speed*2*dt,transitions=0,jumped=false;
 const speed=remaining/dt,cycle=ball.settings.sync?routeCycle(ball):0;
 while(remaining>1e-8&&transitions++<64){
  const distanceToEnd=head.direction>0?head.geometry.total-head.distance:head.distance;
  const travel=Math.min(remaining,distanceToEnd);head.distance+=travel*head.direction;remaining-=travel;head.travel=(head.travel||0)+travel;
  if(distanceToEnd>travel+1e-8)break;
  if(ball.pathMode==='pingpong'&&(!head.returning||ball.paths.length===1)){head.direction*=-1;head.returning=!head.returning;}
  else if(ball.pathMode==='loop'&&ball.paths.length===1&&head.geometry.closed){head.distance=head.direction>0?0:head.geometry.total;}
  else{nextPlayheadPath(ball,head);jumped=true;}
 }
 if(cycle>0)head.travel%=cycle;
 const pose=pathPose(head.geometry,head.distance,head.direction);if(!pose)return;
 // A small damped offset responds to other balls, then returns to the route.
 const wallBat=['bat+','pin'].includes(ball.batMode),stiffness=wallBat?65+30*scene.batReturnForce:105,damping=Math.exp(-(wallBat?1.65*Math.sqrt(stiffness):9)*dt);head.vx=(head.vx-stiffness*head.dx*dt)*damping;head.vy=(head.vy-stiffness*head.dy*dt)*damping;
 head.dx+=head.vx*dt;head.dy+=head.vy*dt;
 const limit=wallBat?Math.max(150,radius(ball)*4):radius(ball)*.55,offset=Math.hypot(head.dx,head.dy);if(offset>limit){head.dx*=limit/offset;head.dy*=limit/offset;head.vx*=.3;head.vy*=.3;}
 const turn=wrapCoordinate(pose.angle-head.angle+Math.PI/2,Math.PI)-Math.PI/2,previousAngle=head.angle;head.angle=jumped?pose.angle:head.angle+turn*(1-Math.exp(-dt/.045));head.angularVelocity=jumped?0:(head.angle-previousAngle)/dt;if(jumped)head.previousLine=null;ball.x=clamp(pose.x+head.dx,0,W);ball.y=clamp(pose.y+head.dy,0,H);
 ball.vx=jumped?Math.cos(pose.angle)*speed:(ball.x-oldX)/dt;ball.vy=jumped?Math.sin(pose.angle)*speed:(ball.y-oldY)/dt;ball.physicsScale=1;
 ball.rollDirection=pose.angle*180/Math.PI;checkPlayheadNotes(ball,index,shapes);
}

export { dragPlayhead, releasePlayhead, routeCycle, placePlayheadOnRoute, replacePlayheadPaths, resetPlayhead, setBallPlayMode, setPlayheadPathMode, setPlayheadDirection, nextPlayheadPath, advancePlayhead };
