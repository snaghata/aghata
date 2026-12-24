import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { edgeCompression, edgeContactMap, radius } from './ball-body.js?h=214752e05a5a4f43';

// Read-only presentation coordinates. The renderer never needs contact objects,
// springs, pair references or wall velocities. Callers reuse their output objects.
function contactSlip(ball,contact,tangentVelocity){
 const tangent=tangentVelocity*(ball.physicsScale??1);
 return contact?tangent/Math.max(.001,Math.hypot(tangent,contact.impact)):0;
}

function readBoundaryContact(ball,out){
 const dx=edgeCompression(ball,'x'),dy=edgeCompression(ball,'y');
 if(dx<.0005&&dy<.0005)return null;
 const contacts=edgeContactMap(ball),r=radius(ball),bounds=out.bounds??={};
 bounds.left=ball.x/r;bounds.right=(W-ball.x)/r;
 bounds.top=ball.y/r;bounds.bottom=(H-ball.y)/r;
 out.dx=dx;out.dy=dy;out.sideX=contacts.x?.side;out.sideY=contacts.y?.side;
 out.angle=0;out.limits=bounds;out.tip=false;
 out.slip=dx?contactSlip(ball,contacts.x,ball.vy):contactSlip(ball,contacts.y,ball.vx);
 return out;
}

function readDrawnContact(ball,out){
 const contact=ball.drawnContact;
 if(!contact||contact.depth/radius(ball)<.0005)return null;
 const depth=clamp(contact.depth/radius(ball),0,.64),angle=Math.atan2(-contact.ny,-contact.nx);
 out.dx=depth;out.dy=0;out.sideX=1;out.sideY=0;out.angle=angle;
 out.limits=null;out.tip=contact.tip;
 out.slip=contactSlip(ball,contact,-ball.vx*Math.sin(angle)+ball.vy*Math.cos(angle));
 return out;
}

function readPairContact(ball,out){
 let strongest=null,depth=0;
 for(const contact of ball.pairContacts||[]){
  const compression=contact.depth*(ball===contact.a?contact.shareA:contact.shareB)/radius(ball);
  if(compression>depth){depth=compression;strongest=contact;}
 }
 if(!strongest||depth<.0005)return null;
 const sign=ball===strongest.a?1:-1;
 out.dx=clamp(depth,0,.64);out.dy=0;out.sideX=1;out.sideY=0;
 out.angle=Math.atan2(sign*strongest.ny,sign*strongest.nx);out.limits=null;out.tip=false;out.slip=0;
 return out;
}

// Render interpolation. Physics runs in fixed 1/120 s steps and a display
// frame gets one, two or three of them, so drawing the newest step made the
// motion (and the rolling derived from it) hitch whenever the count changed.
// The loop snapshots each ball before a step and reports how far real time
// is into the next one; the picture is blended between the two steps (one
// step, ≤ 8.3 ms, behind physics). Visual only: physics, audio and collision
// geometry keep using the real state. Preallocated; no per-frame objects.
const PI2=2*Math.PI;
const previous=Array.from({length:3},()=>({x:0,y:0,roll:0,head:0,valid:false}));
let blend=1;
function rememberBallVisuals(){
 const balls=ballState.balls;
 for(let i=0;i<previous.length;i++){
  const ball=balls[i],p=previous[i];
  if(!ball){p.valid=false;continue;}
  p.x=ball.x;p.y=ball.y;p.roll=ball.rollPhase||0;p.head=ball.head?.angle||0;p.valid=true;
 }
}
// alpha: 0–1 of a step since the newest physics state; 1 shows it as is.
function setVisualBlend(alpha){blend=alpha;}
function lerpCoordinate(from,to,t,size){
 let delta=to-from;
 if(scene.warp){delta-=size*Math.round(delta/size);}
 const value=to-(1-t)*delta;
 return scene.warp?value-size*Math.floor(value/size):value;
}
function lerpAngle(from,to,t){
 const delta=((to-from)%PI2+3*Math.PI)%PI2-Math.PI;
 return to-(1-t)*delta;
}

function readBallVisual(index,out){
 const ball=ballState.balls[index],contact=out.contactData??={};
 out.x=ball.x;out.y=ball.y;out.radius=radius(ball);out.enabled=ball.enabled;
 out.playMode=ball.playMode;out.color=ball.color;
 out.squash=ball.settings.bouncy>0?(ball.squash||0):0;out.squashAngle=ball.squashAngle;
 out.rollPhase=ball.rollPhase||0;out.rollDirection=ball.rollDirection||0;
 out.headAngle=ball.head?.angle||0;out.headSize=ball.settings.headSize;
 out.contact=ball.playMode==='playhead'?null:
  readBoundaryContact(ball,contact)||readDrawnContact(ball,contact)||readPairContact(ball,contact);
 // A pressed ball stays at its physical place so the flattened face meets
 // the wall; a drag, teleport or loop return (a long jump) is not blended.
 const p=previous[index];
 if(blend<1&&p?.valid&&!out.contact){
  const t=blend,jump=Math.max(out.radius*2,40);
  const dx=scene.warp?Math.abs(((ball.x-p.x)%W+W*1.5)%W-W*.5):Math.abs(ball.x-p.x);
  const dy=scene.warp?Math.abs(((ball.y-p.y)%H+H*1.5)%H-H*.5):Math.abs(ball.y-p.y);
  if(dx<jump&&dy<jump){
   out.x=lerpCoordinate(p.x,ball.x,t,W);out.y=lerpCoordinate(p.y,ball.y,t,H);
   out.rollPhase=((lerpAngle(p.roll,out.rollPhase,t)%PI2)+PI2)%PI2;
   if(ball.head)out.headAngle=lerpAngle(p.head,out.headAngle,t);
  }
 }
 return out;
}

function readBallColor(index){return ballState.balls[index].color;}

export { rememberBallVisuals, setVisualBlend, readBallVisual, readBallColor, readBoundaryContact, readDrawnContact, readPairContact };
