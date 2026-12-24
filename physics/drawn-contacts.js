import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { shapePoints } from '../geometry/deformation.js?h=587ae78c5fa0de7f';
import { shapeContact, solidWall } from '../geometry/strokes.js?h=99927a141af06378';
import { ballHit } from '../model/music.js?h=9fb74e44ef19b07f';
import { ballSoftness, constrain, hasSoftContact, maxCompression, radius, restingImpact, restitution } from './ball-body.js?h=214752e05a5a4f43';
import { beginCompression, releaseBallShape, stepCompression, tangentMotion } from './springs.js?h=2ab512c44aaf25fd';
import { applyWallImpact, wallVelocityAt } from './wall-motion.js?h=bc7ce3061e34dbd7';

// A drawn wall contact follows the closest point of the actual stroke,
// including an endpoint or a wall which is itself moving or flexing.
function finishDrawnContact(ball,contact){
 ball.drawnContact=null;
 ball.squash=0;
 if(!hasSoftContact(ball))releaseBallShape(ball,contact,contact.nx,contact.ny);
 const bounce=clamp((contact.shape.bouncy||0)/10,0,1);
 ball.bounceBoost=Math.max(ball.bounceBoost,1+4.5*bounce);
}

function wallTip(shape,hit){
 if(shape.closed)return false;
 const points=shapePoints(shape);
 return [points[0],points.at(-1)].some(p=>p&&Math.hypot(p.x-hit.qx,p.y-hit.qy)<.01);
}

function advanceDrawnSpring(ball,contact,hit,depth,dt,scale){
 const {nx,ny}=hit,r=radius(ball);
 // Includes the wall's own rotation at the contact point.
 const wallV=wallVelocityAt(contact.shape,{x:hit.qx,y:hit.qy});
 const vx=ball.vx*scale-wallV.x,vy=ball.vy*scale-wallV.y,normal=vx*nx+vy*ny;
 const tx=vx-normal*nx,ty=vy-normal*ny;
 const step=stepCompression(ball,contact,depth,-normal,dt);
 const {factor:tangentFactor,time:tangentTime}=tangentMotion(ball,Math.hypot(tx,ty),step);
 const freeTime=dt-step.elapsed;
 const normalTravel=depth-step.depth-step.into*freeTime;
 ball.x+=wallV.x*dt+nx*normalTravel+tx*(tangentTime+tangentFactor*freeTime);
 ball.y+=wallV.y*dt+ny*normalTravel+ty*(tangentTime+tangentFactor*freeTime);
 ball.vx=(wallV.x-nx*step.into+tx*tangentFactor)/scale;
 ball.vy=(wallV.y-ny*step.into+ty*tangentFactor)/scale;
 if(step.released){
  finishDrawnContact(ball,contact);
 }else{
  const nearest=shapeContact(ball,contact.shape,r+.05);
  if(!nearest){
   finishDrawnContact(ball,contact);
  }else{
   // Follow curved strokes as the contact point moves around them.
   const adjustment=r+contact.shape.stroke/2-nearest.distance-step.depth;
   ball.x+=nearest.nx*adjustment;ball.y+=nearest.ny*adjustment;
   contact.nx=nearest.nx;contact.ny=nearest.ny;contact.depth=step.depth;
   contact.tip=wallTip(contact.shape,nearest);
   ball.squash=step.depth/r;ball.squashAngle=Math.atan2(nearest.ny,nearest.nx)*180/Math.PI;
  }
 }
 constrain(ball,true);
}

function advanceDrawnContact(ball,shapes,dt,scale){
 const contact=ball.drawnContact;
 if(!contact)return false;
 const hit=shapes.includes(contact.shape)&&solidWall(contact.shape)&&shapeContact(ball,contact.shape,radius(ball)+.05);
 if(!hit||!ballSoftness(ball)||contact.radius!==radius(ball)){
  finishDrawnContact(ball,contact);
  return false;
 }
 if(!scale)return true;
 const depth=clamp(radius(ball)+contact.shape.stroke/2-hit.distance,0,maxCompression(ball));
 advanceDrawnSpring(ball,contact,hit,depth,dt,scale);
 return true;
}

function collideDrawnWalls(ball,index,shapes,dt,scale){
 let touching=ball.drawnContact?.shape||null;
 for(const shape of shapes){
  if(!solidWall(shape)||shape===touching)continue;
  const r=radius(ball),hit=shapeContact(ball,shape,r);if(!hit)continue;
  const wallV=wallVelocityAt(shape,{x:hit.qx,y:hit.qy});
  const dot=(ball.vx-wallV.x/scale)*hit.nx+(ball.vy-wallV.y/scale)*hit.ny;if(dot>=0)continue;
  const penetration=r+shape.stroke/2-hit.distance,impact=-dot*scale;
  const incoming={x:ball.vx*scale-wallV.x,y:ball.vy*scale-wallV.y};
  const remaining=clamp(penetration/Math.max(.001,impact),0,dt);
  const travel=ball.flightDistance+Math.hypot(incoming.x,incoming.y)*(dt-remaining);
  if(restingImpact(ball,impact)){
   // Rest on the wall: push out, drop the normal velocity, no note.
   ball.x+=hit.nx*(penetration+.001);ball.y+=hit.ny*(penetration+.001);
   ball.vx-=dot*hit.nx;ball.vy-=dot*hit.ny;constrain(ball,true);touching=shape;break;
  }
  const spring=!hasSoftContact(ball)?beginCompression(ball,impact,travel):null;
  ball.hitThisStep=true;
  if(ball.wallContact!==shape&&!ball.cooldown){ballHit(index,shape,1,hit.qx);ball.cooldown=.055;}
  applyWallImpact(shape,hit,incoming);
  if(spring){
   // Move back to the moment the uncompressed ball touched the wall.
   // Integrate the remaining fraction of this step through the spring.
   const tx=incoming.x+impact*hit.nx,ty=incoming.y+impact*hit.ny;
   ball.x+=hit.nx*penetration-(tx+wallV.x)*remaining;
   ball.y+=hit.ny*penetration-(ty+wallV.y)*remaining;
   const contact={...spring,shape,nx:hit.nx,ny:hit.ny,depth:0,tip:wallTip(shape,hit)};
   ball.drawnContact=contact;
   advanceDrawnSpring(ball,contact,hit,0,remaining,scale);
  }else{
   ball.x+=hit.nx*(penetration+.001);ball.y+=hit.ny*(penetration+.001);
   const e=1+restitution(ball);ball.vx-=e*dot*hit.nx;ball.vy-=e*dot*hit.ny;
   const bounce=clamp((shape.bouncy||0)/10,0,1);
   ball.bounceBoost=Math.max(ball.bounceBoost,1+4.5*bounce);
   constrain(ball,true);
  }
  touching=shape;
  break;
 }
 ball.wallContact=touching;
}

export { finishDrawnContact, wallTip, advanceDrawnSpring, advanceDrawnContact, collideDrawnWalls };
