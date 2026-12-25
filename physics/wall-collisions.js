import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { wallMotion } from '../geometry/deformation.js?h=587ae78c5fa0de7f';
import { shapeBoundsOverlap } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { collisionOffsets, pointBounds, shapeCentre, shapeSegments, solidWall, strokeContact, strokeNormal } from '../geometry/strokes.js?h=a18e3dee765ce0a6';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { projectJoints, sharesJoint, solveJointVelocities } from './joints.js?h=4b289475a6e311f2';
import { advanceWalls, flexWall, wallContactCorrection, wallEffectiveInverse, wallImpulse, wallIsMoving, wallMobility, wallReach, wallVelocityAt } from './wall-motion.js?h=131ba21c6298e19c';

// Only segments inside the other wall's padded bounds can touch it, so the
// pairwise segment test runs on the overlap region instead of whole walls.
function segmentsNear(segments,bounds,offset,pad){
 const minX=bounds.minX+offset.x-pad,maxX=bounds.maxX+offset.x+pad,minY=bounds.minY+offset.y-pad,maxY=bounds.maxY+offset.y+pad,near=[];
 for(let i=0;i<segments.length;i++){const segment=segments[i],a=segment[0],b=segment[1];if(Math.max(a.x,b.x)<minX||Math.min(a.x,b.x)>maxX||Math.max(a.y,b.y)<minY||Math.min(a.y,b.y)>maxY)continue;near.push(segment);}
 return near;
}

function collideWalls(shapes){
 const entries=shapes.filter(shape=>solidWall(shape)&&shape.points.length>1).map(shape=>({shape,bounds:pointBounds([shape],true),center:shapeCentre(shape),moving:wallIsMoving(shape),mobility:wallMobility(shape),segments:null}));
 const offsets=collisionOffsets();
 for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){
  const a=entries[i],b=entries[j];if((!a.moving&&!b.moving)||(!a.mobility&&!b.mobility)||sharesJoint(a.shape,b.shape))continue;
  for(const offset of offsets){
   if(!shapeBoundsOverlap(a.bounds,b.bounds,offset))continue;
   a.segments??=shapeSegments(a.shape);b.segments??=shapeSegments(b.shape);
   const pad=(a.shape.stroke+b.shape.stroke)/2,nearA=segmentsNear(a.segments,b.bounds,offset,pad);if(!nearA.length)continue;
   const nearB=segmentsNear(b.segments,a.bounds,{x:-offset.x,y:-offset.y},pad);if(!nearB.length)continue;
   const hit=strokeContact(nearA,nearB,pad,offset);if(!hit)continue;
   const pointA=hit.a,pointB={x:hit.b.x-offset.x,y:hit.b.y-offset.y},va=wallVelocityAt(a.shape,pointA),vb=wallVelocityAt(b.shape,pointB),relative={x:va.x-vb.x,y:va.y-vb.y};
   const normal=strokeNormal(hit,a.center,{x:b.center.x+offset.x,y:b.center.y+offset.y},relative),nx=normal.x,ny=normal.y;
   const ia=wallEffectiveInverse(a.shape,pointA,nx,ny),ib=wallEffectiveInverse(b.shape,pointB,nx,ny),total=ia+ib;if(total<.0001)continue;
   const into=relative.x*nx+relative.y*ny;
   if(into>0){const impulse=1.5*into/total;wallImpulse(a.shape,pointA,-nx*impulse,-ny*impulse);wallImpulse(b.shape,pointB,nx*impulse,ny*impulse);
    // Bouncy walls dent against each other, each along the other's approach.
    flexWall(a.shape,pointA,{x:-relative.x,y:-relative.y});flexWall(b.shape,pointB,relative);}
   const correction=Math.max(0,hit.depth-.2)*.62/total;
   wallContactCorrection(a.shape,pointA,-nx,-ny,correction);wallContactCorrection(b.shape,pointB,nx,ny,correction);
   // Corrected geometry must be refreshed before interacting with another wall.
   for(const entry of [a,b]){entry.bounds=pointBounds([entry.shape],true);entry.center=shapeCentre(entry.shape);entry.segments=null;entry.moving=wallIsMoving(entry.shape);}
   break;
  }
 }
}

function advanceWallPhysics(shapes,dt){
 if(!scene.wallCollisions){solveJointVelocities(shapes);advanceWalls(shapes,dt);projectJoints(shapes);return;}
 let fastest=0;for(const shape of shapes){
  const motion=wallMotion.get(shape);if(!motion||!wallIsMoving(shape)||!wallMobility(shape))continue;
  let speed=Math.hypot(motion.vx,motion.vy);
  if(shape.pin&&Math.abs(motion.omega)>.001){let reach=0;for(const p of shape.points)reach=Math.max(reach,Math.hypot(p.x-shape.pin.x,p.y-shape.pin.y));speed=Math.abs(motion.omega)*reach;}
  else if(!shape.pin&&Math.abs(motion.omega)>.001)speed+=Math.abs(motion.omega)*wallReach(shape);
  fastest=Math.max(fastest,speed);
 }
 const steps=clamp(Math.ceil(fastest*dt/4),1,12);
 for(let i=0;i<steps;i++){solveJointVelocities(shapes);advanceWalls(shapes,dt/steps);if(fastest>.02)collideWalls(shapes);projectJoints(shapes);}
}

export { collideWalls, advanceWallPhysics };
