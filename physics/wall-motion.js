import { changes } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { editorState } from '../editing/state.js?h=9a2180734713b99e';
import { motionFor, shapePoints, wallMotion } from '../geometry/deformation.js?h=587ae78c5fa0de7f';
import { jointAnchor, rebaseJoints } from '../geometry/joint-frames.js?h=7c11887084f1ccac';
import { cross2, distanceToSegment } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { densePoints, insideShape, pointBounds, rawShapeSegments, shapeCentre, solidWall, translateShape, uniquePoints, wrapWall } from '../geometry/strokes.js?h=abf440ebc037a1dc';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { constrain } from './ball-body.js?h=7bbda63c5e1120d1';

// Free (unpinned) walls are 2D rigid bodies. Mass is the existing mobility
// (inverse mass = (10-anchor)/10); the inertia per unit mass, the centre of
// mass and the reach come from the drawn geometry. They are computed once per
// point array and then follow the rigid transform, so the points themselves
// are only translated and rotated, never reshaped.
const ANGULAR_DAMPING=1.6,EDGE_RESTITUTION=.25,WALL_FRICTION=.3,MIN_INERTIA=625,MAX_OMEGA=10;
const regionMaterials=new Set(['sand','ice','teleport','delay']);

function massProperties(shape){
 const points=shape.points,o=points[0],n=points.length;
 if(shape.closed&&n>2&&(shape.filled||regionMaterials.has(shape.material))){
  // Filled polygon: area centroid and polar second moment.
  let area=0,cx=0,cy=0,second=0;
  for(let i=0;i<n;i++){
   const a=points[i],b=points[(i+1)%n],ax=a.x-o.x,ay=a.y-o.y,bx=b.x-o.x,by=b.y-o.y,c=ax*by-bx*ay;
   area+=c;cx+=(ax+bx)*c;cy+=(ay+by)*c;second+=c*(ax*ax+ax*bx+bx*bx+ay*ay+ay*by+by*by);
  }
  if(Math.abs(area)>2){cx/=3*area;cy/=3*area;return {ox:cx,oy:cy,inertia:second/(6*area)-(cx*cx+cy*cy)};}
 }
 // Stroke: uniform mass along the drawn line.
 let total=0,cx=0,cy=0,second=0;const count=shape.closed&&n>2?n:n-1;
 for(let i=0;i<count;i++){
  const a=points[i],b=points[(i+1)%n],ax=a.x-o.x,ay=a.y-o.y,bx=b.x-o.x,by=b.y-o.y,length=Math.hypot(bx-ax,by-ay);
  total+=length;cx+=length*(ax+bx)/2;cy+=length*(ay+by)/2;second+=length*(ax*ax+ax*bx+bx*bx+ay*ay+ay*by+by*by)/3;
 }
 if(!total)return {ox:0,oy:0,inertia:MIN_INERTIA};
 cx/=total;cy/=total;return {ox:cx,oy:cy,inertia:second/total-(cx*cx+cy*cy)};
}

function rigidBody(shape){
 const motion=motionFor(shape),points=shape.points,first=points[0],last=points[points.length-1];
 const body=motion.body;
 // The first-to-last vector rotates with the body; any other change (flip,
 // in-place edit) invalidates the cached frame.
 if(body&&body.closed===shape.closed&&body.filled===shape.filled&&body.material===shape.material&&body.length===points.length&&Math.abs(last.x-first.x-body.lx)<.01&&Math.abs(last.y-first.y-body.ly)<.01)return body;
 const props=massProperties(shape);let reach=0;
 for(const p of points)reach=Math.max(reach,Math.hypot(p.x-first.x-props.ox,p.y-first.y-props.oy));
 return motion.body={closed:shape.closed,filled:shape.filled,material:shape.material,length:points.length,ox:props.ox,oy:props.oy,inertia:Math.max(MIN_INERTIA,props.inertia),reach,lx:last.x-first.x,ly:last.y-first.y};
}

function centreOfMass(shape){const body=rigidBody(shape),first=shape.points[0];return {x:first.x+body.ox,y:first.y+body.oy};}

function wallCentre(shape){return shape.pin?shapeCentre(shape):centreOfMass(shape);}

function wallReach(shape){return shape.pin?0:rigidBody(shape).reach;}

function rotateWall(shape,angle,pivot){
 if(!angle)return;
 const cos=Math.cos(angle),sin=Math.sin(angle),px=pivot.x,py=pivot.y,list=uniquePoints(shape);
 for(let i=0;i<list.length;i++){const p=list[i],x=p.x-px,y=p.y-py;p.x=px+x*cos-y*sin;p.y=py+x*sin+y*cos;}
 const motion=wallMotion.get(shape);
 for(const f of motion?.flex||[]){
  const x=f.x,vx=f.vx;f.x=x*cos-f.y*sin;f.y=x*sin+f.y*cos;f.vx=vx*cos-f.vy*sin;f.vy=vx*sin+f.vy*cos;
 }
 const body=motion?.body;
 if(body&&motion.points===shape.points){const ox=body.ox,lx=body.lx;body.ox=ox*cos-body.oy*sin;body.oy=ox*sin+body.oy*cos;body.lx=lx*cos-body.ly*sin;body.ly=lx*sin+body.ly*cos;}
 changes.field=true;
}

// Resolve the field edges as rigid contacts: push the body back inside and
// apply a restitution impulse at the touching point(s).
function edgeImpulse(shape,point,nx,ny){
 const v=wallVelocityAt(shape,point),into=v.x*nx+v.y*ny;if(into>=0)return;
 const k=wallEffectiveInverse(shape,point,nx,ny);if(k<1e-9)return;
 const j=-(1+EDGE_RESTITUTION)*into/k;wallImpulse(shape,point,nx*j,ny*j);
}

function keepWallInside(shape){
 const motion=wallMotion.get(shape),flex=motion?.points===shape.points?motion.flex:null,points=shape.points;
 if(!flex){
  // Fast path: a rigid wall entirely inside the field needs no work.
  let inside=true;for(let i=0;i<points.length;i++){const p=points[i];if(p.x<0||p.x>W||p.y<0||p.y>H){inside=false;break;}}
  if(inside)return;
 }
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 const lowX=i=>Math.min(points[i].x,flex?points[i].x+flex[i].x:Infinity),highX=i=>Math.max(points[i].x,flex?points[i].x+flex[i].x:-Infinity);
 const lowY=i=>Math.min(points[i].y,flex?points[i].y+flex[i].y:Infinity),highY=i=>Math.max(points[i].y,flex?points[i].y+flex[i].y:-Infinity);
 for(let i=0;i<points.length;i++){minX=Math.min(minX,lowX(i));maxX=Math.max(maxX,highX(i));minY=Math.min(minY,lowY(i));maxY=Math.max(maxY,highY(i));}
 const dx=maxX-minX>W?0:minX<0?-minX:maxX>W?W-maxX:0,dy=maxY-minY>H?0:minY<0?-minY:maxY>H?H-maxY:0;
 if(!dx&&!dy)return;
 // A flat face touches along several points; their mean is the contact point.
 function contact(test){let x=0,y=0,n=0;for(let i=0;i<points.length;i++)if(test(i)){x+=points[i].x;y+=points[i].y;n++;}return n?{x:x/n,y:y/n}:null;}
 const side={left:dx>0?contact(i=>lowX(i)<minX+.5):null,right:dx<0?contact(i=>highX(i)>maxX-.5):null,top:dy>0?contact(i=>lowY(i)<minY+.5):null,bottom:dy<0?contact(i=>highY(i)>maxY-.5):null};
 translateShape(shape,dx,dy);
 for(const p of Object.values(side))if(p){p.x+=dx;p.y+=dy;}
 if(side.left)edgeImpulse(shape,side.left,1,0);if(side.right)edgeImpulse(shape,side.right,-1,0);
 if(side.top)edgeImpulse(shape,side.top,0,1);if(side.bottom)edgeImpulse(shape,side.bottom,0,-1);
}

// Anchor 0–10 maps to the wall's inverse mass (mobility) on an exponential
// curve: each Anchor step multiplies the mass by the same factor, so the whole
// range is usable. 0 = 1 (lightest, as before), 5 ≈ .09, 8 ≈ .015, 10 = locked.
function anchorMobility(anchor){const free=clamp((10-(anchor??10))/10,0,1);return free&&(100**free-1)/99;}

function setWarp(enabled){
 scene.warp=Boolean(enabled);
 for(const ball of ballState.balls)constrain(ball);
 if(!scene.warp)for(const bank of scene.banks)for(const shape of bank){
  if(!solidWall(shape)||shape.pin||!shape.points.length)continue;
  const b=pointBounds([shape]);
  if(!b)continue;
  const shift=(min,max,limit)=>max-min>limit?(limit-min-max)/2:min<0?-min:max>limit?limit-max:0;
  translateShape(shape,shift(b.minX,b.maxX,W),shift(b.minY,b.maxY,H));
 }
 changes.field=true;
}

function applyWallImpact(shape,hit,incoming){
  if(editorState.draggedShapes.has(shape))return;
  const movable=anchorMobility(shape.anchor),elastic=clamp((shape.bouncy||0)/10,0,1);
  if(elastic)flexMotion(shape);
  if(shape.pin){const dot=incoming.x*hit.nx+incoming.y*hit.ny;wallImpulse(shape,{x:hit.qx,y:hit.qy},hit.nx*dot*5,hit.ny*dot*5);}
  else if(movable){
    // Normal impulse at the actual contact point. The ball's own approach keeps
    // the previous gain (a head-on hit through the centre of mass gives the wall
    // 5 × the ball's normal speed). The wall's own approach (translation and
    // rotation at that point) only rebounds with restitution, so a spinning
    // wall cannot gain energy from repeated hits.
    const point={x:hit.qx,y:hit.qy},nx=hit.nx,ny=hit.ny,into=incoming.x*nx+incoming.y*ny;
    if(into<0){
      const wallV=wallVelocityAt(shape,point),ballNormal=incoming.x*nx+incoming.y*ny+wallV.x*nx+wallV.y*ny,approach=-into;
      const driven=clamp(-ballNormal,0,approach),k=wallEffectiveInverse(shape,point,nx,ny);
      const jn=driven*10*movable/(movable+k)+(approach-driven)*(1+EDGE_RESTITUTION)/k;
      let jx=-nx*jn,jy=-ny*jn;
      const tx=incoming.x-into*nx,ty=incoming.y-into*ny,slide=Math.hypot(tx,ty);
      if(slide>1e-6){
        // Coulomb friction drags the wall along the sliding direction, at most
        // until the contact point stops sliding.
        const ux=tx/slide,uy=ty/slide,jt=Math.min(WALL_FRICTION*jn,slide/wallEffectiveInverse(shape,point,ux,uy));
        jx+=ux*jt;jy+=uy*jt;
      }
      wallImpulse(shape,point,jx,jy);
    }
  }
  if(elastic)flexWall(shape,{x:hit.qx,y:hit.qy},incoming);
}

// A bouncy wall is densified once and given per-point flex state.
function flexMotion(shape){
  let motion=motionFor(shape);
  if(!motion.flex){
    if(motion.densifiedLength!==shape.points.length||motion.densifiedClosed!==shape.closed){
      const old=motion;rebaseJoints(shape,()=>{shape.points=densePoints(shape.points,shape.closed,20);});
      motion=motionFor(shape);motion.vx=old.vx;motion.vy=old.vy;motion.omega=old.omega;
      motion.densifiedLength=shape.points.length;motion.densifiedClosed=shape.closed;
    }
    motion.flex=shape.points.map(()=>({x:0,y:0,vx:0,vy:0}));
  }
  return motion;
}

// Dent a bouncy wall around point along incoming (the hitter's velocity
// relative to the wall): used by ball hits and by bat+ playhead lines.
function flexWall(shape,point,incoming){
  const elastic=clamp((shape.bouncy||0)/10,0,1);if(!elastic||editorState.draggedShapes.has(shape))return;
  const motion=flexMotion(shape),radius=60+50*elastic;
  shape.points.forEach((p,i)=>{
    const f=motion.flex[i],distance=Math.hypot(p.x+f.x-point.x,p.y+f.y-point.y),local=Math.max(0,1-distance/radius)**2;
    f.vx+=incoming.x*6*elastic*local;f.vy+=incoming.y*6*elastic*local;
  });
}

function advanceWalls(shapes,dt){
  for(const shape of shapes){
    const motion=wallMotion.get(shape);
    if(!motion||motion.points!==shape.points||shape.material==='poop'||!shape.points.length||editorState.draggedShapes.has(shape))continue;
    if((shape.anchor??10)>=10){motion.vx=0;motion.vy=0;motion.omega=0;}
    if(shape.pin){
      motion.vx=motion.vy=0;
      if(Math.abs(motion.omega)>.001){rotatePinnedWall(shape,motion.omega*dt);motion.omega*=Math.exp(-1.6*dt);}
    }else{
      const moving=Math.hypot(motion.vx,motion.vy)>.02,spinning=Math.abs(motion.omega)>.001;
      if(moving||spinning){
        // Rigid step: rotate about the centre of mass, then translate.
        if(spinning)rotateWall(shape,motion.omega*dt,centreOfMass(shape));
        translateShape(shape,motion.vx*dt,motion.vy*dt);
        if(scene.warp)wrapWall(shape);else keepWallInside(shape);
        const damp=Math.exp(-4*dt);motion.vx*=damp;motion.vy*=damp;
        motion.omega=Math.abs(motion.omega)>.001?motion.omega*Math.exp(-ANGULAR_DAMPING*dt):0;
        changes.field=true;
      }
    }
    if(motion.flex){
      const limit=70*clamp((shape.bouncy||0)/10,0,1),damp=Math.exp(-11*dt);let active=false;
      const held=shape.joints?.length?shape.joints.map(joint=>jointAnchor(shape,joint)).filter(Boolean):null,reach=(shape.stroke||0)/2+1.5;
      for(let i=0;i<motion.flex.length;i++){
        const f=motion.flex[i],rest=shape.points[i];
        if(shape.pin&&Math.hypot(rest.x-shape.pin.x,rest.y-shape.pin.y)<.01){f.x=f.y=f.vx=f.vy=0;continue;}
        if(held&&held.some(a=>Math.hypot(rest.x-a.x,rest.y-a.y)<=reach)){f.x=f.y=f.vx=f.vy=0;continue;}
        f.vx=(f.vx-350*f.x*dt)*damp;f.vy=(f.vy-350*f.y*dt)*damp;
        f.x+=f.vx*dt;f.y+=f.vy*dt;
        const distance=Math.hypot(f.x,f.y);
        if(distance>limit){const scale=limit/distance;f.x*=scale;f.y*=scale;f.vx*=.35;f.vy*=.35;}
        // Stop an elastic point's outward deflection at the boundary, keeping
        // its displacement parallel to the impact rather than clipping the path.
        const fx=clamp(rest.x+f.x,0,W)-rest.x,fy=clamp(rest.y+f.y,0,H)-rest.y;
        let ratio=1;if(Math.abs(f.x)>.0001)ratio=Math.min(ratio,Math.max(0,fx/f.x));if(Math.abs(f.y)>.0001)ratio=Math.min(ratio,Math.max(0,fy/f.y));
        if(!scene.warp&&!shape.pin&&ratio<1){f.x*=ratio;f.y*=ratio;f.vx*=.25;f.vy*=.25;}
        if(limit>0&&(Math.hypot(f.x,f.y)>.025||Math.hypot(f.vx,f.vy)>.1))active=true;
      }
      if(!active)motion.flex=null;
      changes.field=true;
    }
  }
}

function wallMobility(shape){return editorState.draggedShapes.has(shape)?0:anchorMobility(shape.anchor);}

function wallAngularInertia(shape){
 const motion=motionFor(shape);if(motion.inertia!==undefined)return motion.inertia;
 const pin=shape.pin;let total=0,inertia=0;
 for(const [a,b] of rawShapeSegments(shape)){
  const ax=a.x-pin.x,ay=a.y-pin.y,bx=b.x-pin.x,by=b.y-pin.y,length=Math.hypot(b.x-a.x,b.y-a.y);
  inertia+=length*(ax*ax+ay*ay+ax*bx+ay*by+bx*bx+by*by)/3;total+=length;
 }
 return motion.inertia=Math.max(625,total?inertia/total:625);
}

function wallVelocityAt(shape,point){
 const motion=wallMotion.get(shape);if(!motion||motion.points!==shape.points||!wallMobility(shape))return {x:0,y:0};
 if(shape.pin)return {x:-motion.omega*(point.y-shape.pin.y),y:motion.omega*(point.x-shape.pin.x)};
 const c=centreOfMass(shape);
 return {x:motion.vx-motion.omega*(point.y-c.y),y:motion.vy+motion.omega*(point.x-c.x)};
}

function wallImpulse(shape,point,x,y){
 const mobility=wallMobility(shape);if(!mobility)return;
 const motion=motionFor(shape);
 if(shape.pin){
  const torque=cross2(point.x-shape.pin.x,point.y-shape.pin.y,x,y);
  motion.omega=clamp(motion.omega+torque*mobility/wallAngularInertia(shape),-10,10);motion.vx=motion.vy=0;
 }else{
  const body=rigidBody(shape),c=centreOfMass(shape);
  motion.vx+=x*mobility;motion.vy+=y*mobility;
  motion.omega=clamp(motion.omega+cross2(point.x-c.x,point.y-c.y,x,y)*mobility/body.inertia,-MAX_OMEGA,MAX_OMEGA);
 }
}

// Gravity is an acceleration: the same velocity change for every mass. A
// free wall falls, a pinned one swings about its pin (torque at the centre of
// mass); a fixed wall (mobility 0) stays put.
function wallGravity(shape,gx,gy,dt){
 const mobility=wallMobility(shape);if(!mobility||!shape.points?.length)return;
 wallImpulse(shape,centreOfMass(shape),gx*dt/mobility,gy*dt/mobility);
}

// Repeated impulses at the wall's own centre (magnets): the same result as
// wallImpulse(shape,wallCentre(shape),x,y), with the lookups made once.
function centrePusher(shape){
 const mobility=wallMobility(shape);if(!mobility)return null;
 const motion=motionFor(shape);
 if(!shape.pin){rigidBody(shape);return {mobility,push(x,y){motion.vx+=x*mobility;motion.vy+=y*mobility;}};}
 const point=shapeCentre(shape),lx=point.x-shape.pin.x,ly=point.y-shape.pin.y,inertia=wallAngularInertia(shape);
 return {mobility,push(x,y){motion.omega=clamp(motion.omega+cross2(lx,ly,x,y)*mobility/inertia,-10,10);motion.vx=motion.vy=0;}};
}

function rotatePinnedWall(shape,angle){if(shape.pin)rotateWall(shape,angle,shape.pin);}

function pinDrawnShape(shape,point){
 const points=shapePoints(shape).map(p=>({...p}));shape.points=points;
 // A pin on a stroke becomes a real vertex so elastic deformation cannot
 // move the attachment point away from the bearing.
 if(!(shape.closed&&(shape.filled||['sand','ice','teleport','delay'].includes(shape.material))&&insideShape(point,shape))){
  let nearest=null;
  for(let i=1;i<points.length+(shape.closed?1:0);i++){
   const hit=distanceToSegment(point,points[i-1],points[i%points.length]);
   if(hit&&(!nearest||hit.distance<nearest.distance))nearest={...hit,index:i};
  }
  if(nearest){
   point={x:nearest.qx,y:nearest.qy};
   if(!points.some(p=>Math.hypot(p.x-point.x,p.y-point.y)<.01))points.splice(nearest.index,0,{...point});
  }
 }
 shape.pin={...point};if(scene.warp)wrapWall(shape);wallMotion.delete(shape);changes.field=true;
}

function unpinDrawnShape(shape){delete shape.pin;wallMotion.delete(shape);changes.field=true;}

function wallEffectiveInverse(shape,point,nx,ny){
 const mobility=wallMobility(shape);if(!mobility)return 0;
 if(!shape.pin){const c=centreOfMass(shape),lever=cross2(point.x-c.x,point.y-c.y,nx,ny);return mobility*(1+lever*lever/rigidBody(shape).inertia);}
 const lever=cross2(point.x-shape.pin.x,point.y-shape.pin.y,nx,ny);
 return mobility*lever*lever/wallAngularInertia(shape);
}

function wallContactCorrection(shape,point,nx,ny,correction){
 const mobility=wallMobility(shape);if(!mobility||!correction)return;
 if(shape.pin){const lever=cross2(point.x-shape.pin.x,point.y-shape.pin.y,nx,ny);rotatePinnedWall(shape,clamp(lever*mobility*correction/wallAngularInertia(shape),-.10,.10));return;}
 // Split the correction between translation and rotation like an impulse.
 const c=centreOfMass(shape),lever=cross2(point.x-c.x,point.y-c.y,nx,ny);
 rotateWall(shape,clamp(lever*mobility*correction/rigidBody(shape).inertia,-.10,.10),c);
 let dx=nx*mobility*correction,dy=ny*mobility*correction;
 if(!scene.warp){const bounds=pointBounds([shape]);if(bounds){dx=clamp(dx,-bounds.minX,W-bounds.maxX);dy=clamp(dy,-bounds.minY,H-bounds.maxY);}}
 translateShape(shape,dx,dy);if(scene.warp)wrapWall(shape);changes.field=true;
}

// The 2×2 inverse-mass matrix at a point: the velocity change there per unit
// impulse (pinned: rotation about the pin only; free: translation + rotation).
function wallInverseMatrix(shape,point){
 const mobility=wallMobility(shape);if(!mobility)return [0,0,0];
 if(shape.pin){const rx=point.x-shape.pin.x,ry=point.y-shape.pin.y,k=mobility/wallAngularInertia(shape);return [k*ry*ry,-k*rx*ry,k*rx*rx];}
 const c=centreOfMass(shape),rx=point.x-c.x,ry=point.y-c.y,k=mobility/rigidBody(shape).inertia;
 return [mobility+k*ry*ry,-k*rx*ry,mobility+k*rx*rx];
}

// Positional counterpart of wallImpulse: moves the body as an impulse
// (x, y) at `point` would change its velocity, without adding velocity.
function wallDisplace(shape,point,x,y){
 const mobility=wallMobility(shape);if(!mobility)return;
 if(shape.pin){rotatePinnedWall(shape,clamp(cross2(point.x-shape.pin.x,point.y-shape.pin.y,x,y)*mobility/wallAngularInertia(shape),-.2,.2));return;}
 const c=centreOfMass(shape);
 rotateWall(shape,clamp(cross2(point.x-c.x,point.y-c.y,x,y)*mobility/rigidBody(shape).inertia,-.2,.2),c);
 translateShape(shape,x*mobility,y*mobility);changes.field=true;
}

function wallIsMoving(shape){
 const motion=wallMotion.get(shape);return Boolean(motion&&motion.points===shape.points&&(Math.hypot(motion.vx,motion.vy)>.02||Math.abs(motion.omega)>.001||motion.flex));
}

export { centrePusher, anchorMobility, centreOfMass, wallCentre, wallReach, rotateWall, setWarp, applyWallImpact, flexWall, advanceWalls, wallMobility, wallAngularInertia, wallVelocityAt, wallImpulse, rotatePinnedWall, pinDrawnShape, unpinDrawnShape, wallEffectiveInverse, wallContactCorrection, wallInverseMatrix, wallDisplace, wallIsMoving , wallGravity };
