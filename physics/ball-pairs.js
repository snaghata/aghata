import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { wrappedDelta } from '../geometry/strokes.js?h=99927a141af06378';
import { ballSoftness, beginPairRecovery, constrain, detachPairContact, hasSoftContact, radius } from './ball-body.js?h=214752e05a5a4f43';
import { flashBall } from '../model/collision-flash.js?h=c2eee6b6dc9cbff6';
import { releaseBallShape, solveCompression } from './springs.js?h=2ab512c44aaf25fd';

// Two deformable balls share one normal contact spring. Their individual
// softness controls how much of the compression each body takes, while
// weight apportions the normal and tangential impulses in world velocity.
function pairCapacity(ball){return radius(ball)*.64*ballSoftness(ball)**.38;}

function beginPairCompression(a,b,nx,ny,impact){
 const ca=pairCapacity(a),cb=pairCapacity(b),cap=ca+cb;
 if(!cap||impact<.001)return null;
 const softness=(ballSoftness(a)+ballSoftness(b))/2;
 const duration=(.065+.66*softness**.65)*(radius(a)+radius(b))/(W*20/463.0137);
 const travelled=(a.flightDistance+b.flightDistance)/2;
 const flight=.45+.55*(1-Math.exp(-travelled/(1.6*Math.min(radius(a),radius(b)))));
 const fast=clamp((impact-220)/280,0,1),approach=flight+(1-flight)*fast*fast*(3-2*fast);
 const peak=cap*Math.tanh(impact*duration/(Math.PI*cap))*approach;
 if(peak<.015)return null;
 const damping=.04+.055*softness*peak/cap,phase=Math.atan2(1,damping);
 const omega=impact*Math.sin(phase)*Math.exp(-damping*phase)/peak;
 return {a,b,nx,ny,cap,shareA:ca/cap,shareB:cb/cap,peak,omega,damping,impact,depth:0};
}

function pairInverseMass(ball){return (ball.physicsScale??0)>0?1/Math.max(1,ball.settings.weight):0;}

function pairImpulse(a,b,nx,ny,normalImpulse,tangentImpulse,ia,ib){
 const ax=(nx*normalImpulse-ny*tangentImpulse)*ia,ay=(ny*normalImpulse+nx*tangentImpulse)*ia;
 const bx=(nx*normalImpulse-ny*tangentImpulse)*ib,by=(ny*normalImpulse+nx*tangentImpulse)*ib;
 if(ia){a.vx-=ax/a.physicsScale;a.vy-=ay/a.physicsScale;}
 if(ib){b.vx+=bx/b.physicsScale;b.vy+=by/b.physicsScale;}
}

function pairPosition(a,b,nx,ny,correction,ia,ib){
 const total=ia+ib;
 if(!total)return;
 a.x-=nx*correction*ia/total;a.y-=ny*correction*ia/total;
 b.x+=nx*correction*ib/total;b.y+=ny*correction*ib/total;
 constrain(a,true);constrain(b,true);
}

function finishPairCompression(contact){
 const {a,b,nx,ny,peak,shareA,shareB}=contact;
 detachPairContact(contact);
 for(const [ball,x,y,share] of [[a,-nx,-ny,shareA],[b,nx,ny,shareB]]){
  beginPairRecovery(ball,x,y);
  if(!hasSoftContact(ball)&&share>0)releaseBallShape(ball,{peak:peak*share},x,y);
 }
}

function collideBallPair(a,b,dt){
 let contact=[...(a.pairContacts||[])].find(c=>c.a===a&&c.b===b);
 if(!a.enabled||!b.enabled||a.settings.ghost||b.settings.ghost){if(contact)detachPairContact(contact);return;}
 const rr=radius(a)+radius(b),dx=wrappedDelta(b.x-a.x,W),dy=wrappedDelta(b.y-a.y,H),d=Math.hypot(dx,dy),depth=rr-d;
 if(!contact&&depth<0)return;
 const nx=d>.0001?dx/d:contact?.nx??1,ny=d>.0001?dy/d:contact?.ny??0;
 const ia=pairInverseMass(a),ib=pairInverseMass(b),total=ia+ib;
 if(!total){if(contact)detachPairContact(contact);return;}
 const avx=a.vx*(a.physicsScale??0),avy=a.vy*(a.physicsScale??0),bvx=b.vx*(b.physicsScale??0),bvy=b.vy*(b.physicsScale??0);
 const into=(avx-bvx)*nx+(avy-bvy)*ny;
 let elapsed=dt;
 if(!contact){
  if(into<=0){if(depth>0)pairPosition(a,b,nx,ny,depth,ia,ib);return;}
  elapsed=clamp(depth/into,0,dt);flashBall(a);flashBall(b);
  contact=beginPairCompression(a,b,nx,ny,into);
  a.flightDistance=0;b.flightDistance=0;
  if(!contact){
   pairImpulse(a,b,nx,ny,1.85*into/total,0,ia,ib);
   pairPosition(a,b,nx,ny,Math.max(0,depth),ia,ib);
   beginPairRecovery(a,-nx,-ny);beginPairRecovery(b,nx,ny);return;
  }
  (a.pairContacts??=new Set()).add(contact);(b.pairContacts??=new Set()).add(contact);
 }
 contact.nx=nx;contact.ny=ny;
 const capA=pairCapacity(a),capB=pairCapacity(b);contact.cap=capA+capB;
 if(contact.cap<=.00001){detachPairContact(contact);if(depth>0)pairPosition(a,b,nx,ny,depth,ia,ib);return;}
 contact.shareA=capA/contact.cap;contact.shareB=capB/contact.cap;
 const step=solveCompression(contact.cap,contact,contact.depth,into,elapsed);
 const relativeTangent=-(avx-bvx)*ny+(avy-bvy)*nx;
 const normalImpulse=(into-step.into)/total;
 const friction=Math.sign(relativeTangent)*Math.min(Math.abs(relativeTangent),.04*step.normalImpulse)/total;
 pairImpulse(a,b,nx,ny,normalImpulse,friction,ia,ib);
 const separation=step.released?Math.max(0,-step.into)*(elapsed-step.elapsed):0;
 pairPosition(a,b,nx,ny,depth-step.depth+separation,ia,ib);
 contact.depth=step.depth;
 if(step.released)finishPairCompression(contact);
}

function collidePlayheadPair(a,b){
 const heads=[a,b].filter(ball=>ball.playMode==='playhead'),hit=heads.length===1?(heads[0]===a?b:a):null;
 if(!a.enabled||!b.enabled||hit?.settings.ghost){a.head?.pairs.delete(b);b.head?.pairs.delete(a);return;}
 const dx=wrappedDelta(b.x-a.x,W),dy=wrappedDelta(b.y-a.y,H),distance=Math.hypot(dx,dy),depth=radius(a)+radius(b)-distance;
 if(depth<=0){a.head?.pairs.delete(b);b.head?.pairs.delete(a);return;}
 const nx=distance>.001?dx/distance:1,ny=distance>.001?dy/distance:0,already=a.head?.pairs.has(b)||b.head?.pairs.has(a);
 const scaleA=a.playMode==='playhead'?1:a.physicsScale||0,scaleB=b.playMode==='playhead'?1:b.physicsScale||0;
 const into=(a.vx*scaleA-b.vx*scaleB)*nx+(a.vy*scaleA-b.vy*scaleB)*ny;
 if(!already){flashBall(a);flashBall(b);}
 for(const [ball,other,sign] of [[a,b,-1],[b,a,1]]){
  if(ball.playMode==='playhead'){
   if(!ball.head)continue;ball.head.pairs.add(other);
   const impulse=depth*.12+(!already&&into>0?into*.24:0);ball.head.vx+=sign*nx*impulse;ball.head.vy+=sign*ny*impulse;
  }else if(ball.physicsScale>0){
   if(!already&&into>0){ball.vx+=sign*nx*into*1.6/ball.physicsScale;ball.vy+=sign*ny*into*1.6/ball.physicsScale;beginPairRecovery(ball,sign*nx,sign*ny);}
   ball.x+=sign*nx*depth;ball.y+=sign*ny*depth;constrain(ball,true);
  }
 }
}

export { pairCapacity, beginPairCompression, pairInverseMass, pairImpulse, pairPosition, finishPairCompression, collideBallPair, collidePlayheadPair };
