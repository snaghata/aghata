import { H, W } from '../core/constants.js?h=cac072f25f71f353';
import { farthestIndex, frameJoint, jointAnchor, jointState, rebaseJoints } from '../geometry/joint-frames.js?h=7c11887084f1ccac';
import { distanceToSegment } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { insideShape } from '../geometry/strokes.js?h=abf440ebc037a1dc';
import { wrappedDelta } from '../geometry/strokes.js?h=abf440ebc037a1dc';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { wallDisplace, wallImpulse, wallInverseMatrix, wallVelocityAt } from './wall-motion.js?h=9e0be9c209f26965';

// Joints connect two or more drawn objects at one point that moves with them
// (a background pin is separate: shape.pin). Each member stores the anchor in
// its own frame (geometry/joint-frames.js); members sharing an id form one
// joint. The solver reuses the rigid-body impulse model of wall-motion.js:
// an inelastic velocity constraint before integration and a positional
// projection after it, iterated until the members coincide (< 0.001 px), so
// joints never separate, drift or add energy.
const VELOCITY_ITERATIONS=6,POSITION_ITERATIONS=16;
const groupCache=new WeakMap();

function jointGroups(shapes){
 let count=0;for(const shape of shapes)count+=shape.joints?.length||0;
 if(!count)return null;
 const cached=groupCache.get(shapes);
 if(cached&&cached.version===jointState.version&&cached.count===count&&cached.length===shapes.length)return cached.groups;
 const byId=new Map();
 for(const shape of shapes)for(const joint of shape.joints||[]){let list=byId.get(joint.id);if(!list)byId.set(joint.id,list=[]);list.push({shape,joint});}
 const groups=[...byId.values()].filter(list=>list.length>1);
 groupCache.set(shapes,{version:jointState.version,count,length:shapes.length,groups});return groups;
}

function sharesJoint(a,b){
 if(!a.joints?.length||!b.joints?.length)return false;
 for(const j of a.joints)for(const k of b.joints)if(j.id===k.id)return true;return false;
}

function separation(a,b){
 const dx=b.x-a.x,dy=b.y-a.y;
 return scene.warp?{x:wrappedDelta(dx,W),y:wrappedDelta(dy,H)}:{x:dx,y:dy};
}

// Solve K·P = -r for the 2×2 symmetric K = KA + KB.
function solve(shapeA,pointA,shapeB,pointB,rx,ry){
 const a=wallInverseMatrix(shapeA,pointA),b=wallInverseMatrix(shapeB,pointB);
 const kxx=a[0]+b[0],kxy=a[1]+b[1],kyy=a[2]+b[2],det=kxx*kyy-kxy*kxy,trace=kxx+kyy;
 if(trace<1e-12)return null;
 if(det>1e-9*trace*trace)return {x:-(kyy*rx-kxy*ry)/det,y:-(kxx*ry-kxy*rx)/det};
 // Singular (e.g. two pins in line): constrain along the residual only.
 const length=Math.hypot(rx,ry);if(length<1e-12)return null;
 const nx=rx/length,ny=ry/length,k=nx*(kxx*nx+kxy*ny)+ny*(kxy*nx+kyy*ny);if(k<1e-12)return null;
 return {x:-nx*length/k,y:-ny*length/k};
}

function solveJointVelocities(shapes){
 const groups=jointGroups(shapes);if(!groups)return;
 for(let iteration=0;iteration<VELOCITY_ITERATIONS;iteration++)for(const group of groups){
  const base=group[0],pointA=jointAnchor(base.shape,base.joint);if(!pointA)continue;
  for(let k=1;k<group.length;k++){
   const member=group[k],pointB=jointAnchor(member.shape,member.joint);if(!pointB)continue;
   const va=wallVelocityAt(base.shape,pointA),vb=wallVelocityAt(member.shape,pointB);
   const p=solve(base.shape,pointA,member.shape,pointB,vb.x-va.x,vb.y-va.y);if(!p)continue;
   wallImpulse(member.shape,pointB,p.x,p.y);wallImpulse(base.shape,pointA,-p.x,-p.y);
  }
 }
}

function projectJoints(shapes){
 const groups=jointGroups(shapes);if(!groups)return;
 for(let iteration=0;iteration<POSITION_ITERATIONS;iteration++){
  let worst=0;
  for(const group of groups){
   const base=group[0];
   for(let k=1;k<group.length;k++){
    const member=group[k],pointA=jointAnchor(base.shape,base.joint),pointB=jointAnchor(member.shape,member.joint);if(!pointA||!pointB)continue;
    const error=separation(pointA,pointB),size=Math.hypot(error.x,error.y);worst=Math.max(worst,size);if(size<.0005)continue;
    const p=solve(base.shape,pointA,member.shape,pointB,error.x,error.y);if(!p)continue;
    wallDisplace(member.shape,pointB,p.x,p.y);wallDisplace(base.shape,pointA,-p.x,-p.y);
   }
  }
  if(worst<.001)break;
 }
}

function jointNear(shapes,point,radius){
 for(const group of jointGroups(shapes)||[]){
  const p=jointAnchor(group[0].shape,group[0].joint);if(!p)continue;
  const d=separation(point,p);if(Math.hypot(d.x,d.y)<=radius)return group;
 }
 return null;
}

// The joint becomes a real vertex of each stroke (as a background pin does),
// so the elastic (bouncy) flex, which is held at zero there, cannot open it.
function addJointVertex(shape,point){
 const points=shape.points;
 if(shape.closed&&shape.filled&&insideShape(point,shape))return;
 let nearest=null;
 for(let i=1;i<points.length+(shape.closed?1:0);i++){const hit=distanceToSegment(point,points[i-1],points[i%points.length]);if(hit&&(!nearest||hit.distance<nearest.distance))nearest={...hit,index:i};}
 if(!nearest||points.some(p=>Math.hypot(p.x-nearest.qx,p.y-nearest.qy)<.5))return;
 rebaseJoints(shape,()=>{shape.points=[...points.slice(0,nearest.index),{x:nearest.qx,y:nearest.qy},...points.slice(nearest.index)];});
}

function createJoint(shapes,point){
 const id=`j${Date.now().toString(36)}${Math.random().toString(36).slice(2,6)}`;let joined=0;
 for(const shape of shapes){addJointVertex(shape,point);const joint=frameJoint(shape,id,point);if(joint){(shape.joints??=[]).push(joint);joined++;}}
 jointState.version++;return joined;
}

function removeJoint(group){
 const id=group[0].joint.id;
 for(const {shape} of group){shape.joints=shape.joints.filter(joint=>joint.id!==id);if(!shape.joints.length)delete shape.joints;}
 jointState.version++;
}

function jointPoints(shapes){return (jointGroups(shapes)||[]).map(group=>jointAnchor(group[0].shape,group[0].joint)).filter(Boolean);}

function normalizeJoints(shape){
 if(!Array.isArray(shape.joints)){delete shape.joints;return;}
 shape.joints=shape.joints.filter(j=>j&&typeof j.id==='string'&&Number.isInteger(j.i)&&j.i>0&&j.i<shape.points.length&&Number.isFinite(j.lx)&&Number.isFinite(j.ly));
 if(!shape.joints.length)delete shape.joints;jointState.version++;
}

function jointsChanged(){jointState.version++;}

export { jointGroups, sharesJoint, solveJointVelocities, projectJoints, jointNear, createJoint, removeJoint, jointPoints, normalizeJoints, jointsChanged, farthestIndex };
