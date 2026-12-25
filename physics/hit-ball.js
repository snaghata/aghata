import { music } from '../core/bridge.js?h=680d3db0c957a147';
import { crossedBeat } from '../core/clock.js?h=c7f69338a7e50b35';
import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { wrapCoordinate } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { overlapsMaterial, shapeCentre, solidWall, wrappedDelta } from '../geometry/strokes.js?h=abf440ebc037a1dc';
import { flashBall } from '../model/collision-flash.js?h=954852af8490c177';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { loopBeats } from '../model/timing.js?h=9eebb925a2d246d4';
import { advanceBallShape, ballSoftness, constrain, edgeBoundary, edgeContactMap, hasSoftContact, maxCompression, radius, recoverBallSpeed, coastBall, restingImpact, restitution } from './ball-body.js?h=7bbda63c5e1120d1';
import { FREE_MAX_SPEED, gravity, gravityActive } from './gravity.js?h=2792350831be3fef';
import { advanceDrawnContact, collideDrawnWalls } from './drawn-contacts.js?h=5ac90dfc8ee0acb6';
import { checkGhostNotes } from './playhead-notes.js?h=5df397da5ee2ec47';
import { beginCompression, releaseBallShape, stepCompression, tangentMotion } from './springs.js?h=653a1414baaf04e5';

function advanceFieldAxis(ball,axis,dt,scale){
 const contacts=edgeContactMap(ball),velocityKey=axis==='x'?'vx':'vy',other=axis==='x'?'y':'x',otherVelocity=axis==='x'?'vy':'vx';
 const limit=axis==='x'?W:H,r=radius(ball),softness=ballSoftness(ball);
 if(!scale)return;
 let position=ball[axis],velocity=ball[velocityKey]*scale,remaining=dt,contact=contacts[axis];
 if(contact&&(!softness||contact.radius!==r||contact.side*(position-edgeBoundary(axis,r,contact.side))<-.00001))contact=null;
 if(!contact){
  position=clamp(position,r,limit-r);
  const proposed=position+velocity*remaining;
  if(proposed>=r&&proposed<=limit-r){ball[axis]=proposed;contacts[axis]=null;return;}
  const side=proposed<r?-1:1,boundary=edgeBoundary(axis,r,side),impact=side*velocity;
  const hitTime=clamp((boundary-position)/velocity,0,remaining);
  const approach=ball.flightDistance+Math.hypot(ball.vx,ball.vy)*scale*hitTime;
  if(restingImpact(ball,impact)){ball[axis]=boundary;ball[velocityKey]=0;contacts[axis]=null;return;}
  remaining-=hitTime;position=boundary;ball.hitThisStep=true;
  const spring=beginCompression(ball,impact,approach);
  if(!spring){
   velocity=-velocity*restitution(ball);ball[axis]=clamp(position+velocity*remaining,r,limit-r);ball[velocityKey]=velocity/scale;contacts[axis]=null;return;
  }
  contact={...spring,side};
 }
 const {side}=contact,boundary=edgeBoundary(axis,r,side);
 const depth=clamp(side*(position-boundary),0,maxCompression(ball));
 const step=stepCompression(ball,contact,depth,side*velocity,remaining);
 // Do not damp the other normal when two edges catch the ball at a corner.
 const otherLimit=other==='x'?W:H,otherEnd=ball[other]+ball[otherVelocity]*scale*remaining;
 if(!contacts[other]&&otherEnd>=r&&otherEnd<=otherLimit-r)
  ball[otherVelocity]*=tangentMotion(ball,Math.abs(ball[otherVelocity])*scale,step).factor;
 velocity=side*step.into;
 if(step.released){
  ball[axis]=clamp(boundary+velocity*(remaining-step.elapsed),r,limit-r);
  contacts[axis]=null;
  if(!hasSoftContact(ball))releaseBallShape(ball,contact,axis==='x'?-side:0,axis==='y'?-side:0);
 }else{
  ball[axis]=boundary+side*step.depth;
  contacts[axis]=contact;
 }
 ball[velocityKey]=velocity/scale;
}

function advanceBallMotion(ball,dt,scale){
 if(scene.warp){ball.x=wrapCoordinate(ball.x+ball.vx*scale*dt,W);ball.y=wrapCoordinate(ball.y+ball.vy*scale*dt,H);return;}
 advanceFieldAxis(ball,'x',dt,scale);advanceFieldAxis(ball,'y',dt,scale);
}

function advanceHitBall(b,i,shapes,dt){
    const r=radius(b);advanceBallShape(b,dt);
    b.cooldown=Math.max(0,b.cooldown-dt);b.teleportCooldown=Math.max(0,b.teleportCooldown-dt);
    // Position Looper: SYNC returns on the master clock's grid, otherwise
    // after the ball's own interval in seconds.
    if(scene.looper.running&&b.settings.loopEnabled){
     let back=false;
     if(scene.looper.sync){b.returnElapsed=0;back=crossedBeat(loopBeats(b.settings));}
     else{b.returnElapsed+=dt;const duration=b.settings.loopSeconds;if(b.returnElapsed>=duration){b.returnElapsed%=duration;back=true;}}
     if(back){b.passing?.clear();Object.assign(b,b.anchor);b.bounceBoost=1;b.squash=0;b.squashVelocity=0;b.edgeContacts={x:null,y:null};constrain(b);}
    }else b.returnElapsed=0;
    let materialSpeed=1,targetBend=0;
    for(const shape of shapes){
      if(shape.material==='poop'||shape.material==='delay'||solidWall(shape)||!overlapsMaterial(b,shape,r))continue;
      if(shape.material==='sand'){materialSpeed*=.72;targetBend=-scene.pbAmount;}
      else if(shape.material==='ice'){materialSpeed*=1.28;targetBend=scene.pbAmount;}
      else if(shape.material==='teleport'&&!b.teleportCooldown){
        const other=shapes.find(s=>s!==shape&&s.material==='teleport');
        if(other){Object.assign(b,shapeCentre(other));b.edgeContacts={x:null,y:null};constrain(b);b.teleportCooldown=.6;}
      }
    }
    b.bend+=(targetBend-b.bend)*(1-Math.exp(-dt/Math.max(.001,scene.pbGlide/1000)));
    if(Math.abs(b.bend-targetBend)<.001)b.bend=targetBend;
    music.setPitchBend(i,b.bend);
    // SPEED is propulsion, not velocity. Above 0 the velocity is held at the
    // normal speed and scaled by SPEED (as before); at 0 the ball is free:
    // its velocity is physical, nothing restores it and nothing locks it.
    const free=b.settings.speed<=0;
    if(free!==Boolean(b.freeRolling)){
     // Keep the physical velocity across the switch; a ball that was
     // already standing still (an older project at SPEED 0) starts at rest.
     if(free){const was=b.physicsScale||0;b.vx*=was;b.vy*=was;}
     b.freeRolling=free;
    }
    if(free)coastBall(b,dt);else recoverBallSpeed(b,dt);
    let scale=(free?1:b.settings.speed/100)*materialSpeed*b.bounceBoost;
    if(gravityActive()&&scale>0){b.vx+=gravity.x*dt/scale;b.vy+=gravity.y*dt/scale;}
    const magnitude=Math.hypot(b.vx,b.vy);
    if(free){
     // Terminal speed: above FREE_MAX_SPEED (physical) the excess decays
     // quickly like air drag; 1.25× is a hard ceiling. Keeps tilted warp
     // worlds from accelerating without end.
     const physical=magnitude*scale;
     if(physical>FREE_MAX_SPEED){const target=Math.min(FREE_MAX_SPEED*1.25,FREE_MAX_SPEED+(physical-FREE_MAX_SPEED)*Math.exp(-8*dt));b.vx*=target/physical;b.vy*=target/physical;}
    }
    else scale=Math.min(scale,600/Math.max(.001,magnitude));
    b.physicsScale=scale;const oldX=b.x,oldY=b.y,wasContact=hasSoftContact(b);
    b.hitThisStep=false;
    // GHOST+: nothing drawn is in the way, only the field's edges and balls.
    const through=b.settings.ghostPlus&&!b.settings.ghost;
    const advanced=!through&&advanceDrawnContact(b,shapes,dt,scale);
    if(!advanced)advanceBallMotion(b,dt,scale);
    if(scale&&!through)collideDrawnWalls(b,i,shapes,dt,scale);
    if(b.hitThisStep)flashBall(b);
    const dx=wrappedDelta(b.x-oldX,W),dy=wrappedDelta(b.y-oldY,H),travel=Math.hypot(dx,dy);
    if(wasContact||hasSoftContact(b)||b.hitThisStep)b.flightDistance=0;
    else b.flightDistance+=travel;
    if(travel>.001){b.rollPhase=((b.rollPhase||0)+travel/r)%(2*Math.PI);b.rollDirection=Math.atan2(dy,dx)*180/Math.PI;}
    if(through)checkGhostNotes(b,i,shapes);

}

export { advanceFieldAxis, advanceBallMotion, advanceHitBall };
