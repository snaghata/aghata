import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { wrapCoordinate } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { HIT_SIZE_MAX } from '../model/ball-size.js?h=627060de06989935';

// Older v1 projects can still contain sizes below the new control minimum.
// A playhead's ball (not its bat) has one fixed size.
const PLAYHEAD_SIZE=23;

function radius(ball){return clamp(ball.playMode==='playhead'?PLAYHEAD_SIZE:ball.settings.size,4,HIT_SIZE_MAX)*W/(2*463.0137);}

function ballSoftness(ball){return clamp(ball.settings.bouncy/10,0,1);}

function advanceBallShape(ball,dt){
 if(hasSoftContact(ball))return;
 const softness=ballSoftness(ball);
 if(!softness){ball.squash=0;ball.squashVelocity=0;ball.squashDrive=0;ball.squashHold=0;return;}
 ball.squashHold=Math.max(0,(ball.squashHold||0)-dt);
 if(!ball.squashHold)ball.squashDrive=0;
 const stiffness=390-330*softness,damping=20-16.5*softness,target=ball.squashDrive||0;
 ball.squashVelocity=((ball.squashVelocity||0)+(target-(ball.squash||0))*stiffness*dt)*Math.exp(-damping*dt);
 ball.squash=clamp((ball.squash||0)+ball.squashVelocity*dt,-.25,.63);
 if(!target&&Math.abs(ball.squash)<.0005&&Math.abs(ball.squashVelocity)<.005){ball.squash=0;ball.squashVelocity=0;}
}

function edgeContactMap(ball){return ball.edgeContacts??={x:null,y:null};}

function hasSoftContact(ball){const contacts=edgeContactMap(ball);return Boolean(contacts.x||contacts.y||ball.drawnContact||ball.pairContacts?.size);}

function detachPairContact(contact){
 contact.a.pairContacts?.delete(contact);contact.b.pairContacts?.delete(contact);
}

function clearPairContacts(ball){
 for(const contact of ball.pairContacts||[])detachPairContact(contact);
 ball.pairRecovery=0;
}

function edgeBoundary(axis,r,side){return side<0?r:(axis==='x'?W:H)-r;}

function maxCompression(ball){return radius(ball)*.64*ballSoftness(ball)**.8;}

function edgeCompression(ball,axis){
 const contact=edgeContactMap(ball)[axis];if(!contact)return 0;
 const r=radius(ball),boundary=edgeBoundary(axis,r,contact.side);
 return clamp(contact.side*(ball[axis]-boundary)/r,0,.64);
}

function constrain(ball,preserveContact=false){
 const r=radius(ball),contacts=edgeContactMap(ball);
 if(!preserveContact){
  ball.drawnContact=null;ball.wallContact=null;clearPairContacts(ball);ball.flightDistance=0;
  ball.squash=0;ball.squashDrive=0;ball.squashHold=0;ball.squashVelocity=0;
 }
 if(scene.warp){ball.x=wrapCoordinate(ball.x,W);ball.y=wrapCoordinate(ball.y,H);contacts.x=contacts.y=null;return;}
 for(const axis of ['x','y']){
  const velocity=axis==='x'?'vx':'vy',limit=axis==='x'?W:H,contact=contacts[axis];
  if(preserveContact&&contact&&ballSoftness(ball)>0){
   const boundary=edgeBoundary(axis,r,contact.side),depth=contact.side*(ball[axis]-boundary);
   if(depth<0)contacts[axis]=null;
   else{
    const cap=maxCompression(ball);
    if(depth>cap)ball[axis]=boundary+contact.side*cap;
    continue;
   }
  }else contacts[axis]=null;
  if(ball[axis]<r){ball[axis]=r;ball[velocity]=Math.abs(ball[velocity]);}
  if(ball[axis]>limit-r){ball[axis]=limit-r;ball[velocity]=-Math.abs(ball[velocity]);}
 }
}

function beginPairRecovery(ball,nx,ny){
 ball.flightDistance=0;ball.pairRecovery=.85;ball.pairRecoveryAngle=Math.atan2(ny,nx);
}

function recoverBallSpeed(ball,dt){
 const speed=Math.hypot(ball.vx,ball.vy),normalSpeed=200;
 if(hasSoftContact(ball)){ball.bounceBoost=1+((ball.bounceBoost??1)-1)*Math.exp(-2.2*dt);return;}
 const recovering=ball.pairRecovery>0;
 const regularRate=4/(1+.65*ballSoftness(ball)**2),recoveryRate=recovering&&speed<normalSpeed?1.8:regularRate;
 const recovered=normalSpeed+(speed-normalSpeed)*Math.exp(-recoveryRate*dt);
 if(speed>.001){ball.vx*=recovered/speed;ball.vy*=recovered/speed;}
 else{
  const direction=recovering?ball.pairRecoveryAngle:Math.atan2(ball.anchor.vy,ball.anchor.vx);
  ball.vx=Math.cos(direction)*(recovering?recovered:normalSpeed);ball.vy=Math.sin(direction)*(recovering?recovered:normalSpeed);
 }
 ball.pairRecovery=Math.max(0,(ball.pairRecovery||0)-dt);
 ball.bounceBoost=1+((ball.bounceBoost??1)-1)*Math.exp(-2.2*dt);
}

// SPEED 0: no propulsion. The ball keeps its physical velocity (inertia),
// rolls out slowly and is moved by gravity, magnets and collisions.
const FREE_FRICTION=.35,FREE_RESTITUTION=.6,REST_IMPACT=60;
function coastBall(ball,dt){
 const damp=Math.exp(-FREE_FRICTION*dt);ball.vx*=damp;ball.vy*=damp;
 if(Math.hypot(ball.vx,ball.vy)<.5){ball.vx=0;ball.vy=0;}
 ball.pairRecovery=0;
 ball.bounceBoost=1+((ball.bounceBoost??1)-1)*Math.exp(-2.2*dt);
}
// A free ball that meets a surface slower than this rests on it silently,
// so a ball lying on a wall under gravity does not chatter.
function restingImpact(ball,impact){return Boolean(ball.freeRolling)&&impact<REST_IMPACT;}
function restitution(ball){return ball.freeRolling?FREE_RESTITUTION:1;}

function moveBallToPoint(ball,point){
 ball.x=point.x;ball.y=point.y;constrain(ball);
 ball.anchor={x:ball.x,y:ball.y,vx:ball.vx,vy:ball.vy};
}

export { moveBallToPoint, radius, ballSoftness, advanceBallShape, edgeContactMap, hasSoftContact, detachPairContact, clearPairContacts, edgeBoundary, maxCompression, edgeCompression, constrain, beginPairRecovery, recoverBallSpeed, coastBall, restingImpact, restitution };
