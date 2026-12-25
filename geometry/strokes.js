import { H, W } from '../core/constants.js?h=cac072f25f71f353';
import { shapePoints, wallMotion } from './deformation.js?h=587ae78c5fa0de7f';
import { rebaseJoints } from './joint-frames.js?h=7c11887084f1ccac';
import { distanceToSegment, segmentClosest, segmentsWithin, segmentIntersectsRect, segmentOutsideCircle, wrapCoordinate } from './primitives.js?h=d83686ab54ef48a9';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';

// All callers treat offsets and segment arrays as read-only geometry views.
const zeroOffsets=[{x:0,y:0}];
// There are only sixteen visible edge combinations and nine collision images.
// Share their immutable coordinate values instead of allocating them per query.
const edgeOffsets=Array.from({length:16},(_,mask)=>{
 const xs=[0],ys=[0];if(mask&1)xs.push(W);if(mask&2)xs.push(-W);
 if(mask&4)ys.push(H);if(mask&8)ys.push(-H);
 return xs.flatMap(x=>ys.map(y=>({x,y})));
});
const allCollisionOffsets=[-W,0,W].flatMap(x=>[-H,0,H].map(y=>({x,y})));
const restSegmentCache=new WeakMap();

function wrappedDelta(n,size){return scene.warp?n-Math.round(n/size)*size:n;}

function wrapOffsets(bounds,padding=0){
 if(!scene.warp||!bounds)return zeroOffsets;
 let mask=0;
 if(bounds.minX-padding<0)mask|=1;
 if(bounds.maxX+padding>W)mask|=2;
 if(bounds.minY-padding<0)mask|=4;
 if(bounds.maxY+padding>H)mask|=8;
 return edgeOffsets[mask];
}

// Point objects can repeat in a stroke; a rigid transform moves each one once.
// The list is kept until the points change, because walls move many times a frame.
const uniqueCache=new WeakMap();
function uniquePoints(shape){
 const {points,cutouts}=shape,cached=uniqueCache.get(shape);
 if(cached&&cached.points===points&&cached.length===points.length&&cached.first===points[0]&&cached.last===points[points.length-1]&&cached.cutouts===cutouts&&cached.cutoutLength===(cutouts?.length||0))return cached.list;
 const list=[...new Set([...points,...(cutouts||[])])];
 uniqueCache.set(shape,{points,length:points.length,first:points[0],last:points[points.length-1],cutouts,cutoutLength:cutouts?.length||0,list});return list;
}

function translateShape(shape,dx,dy){
 const list=uniquePoints(shape);
 for(let i=0;i<list.length;i++){const p=list[i];p.x+=dx;p.y+=dy;}
 if(shape.pin){shape.pin.x+=dx;shape.pin.y+=dy;}
}

function wrapWall(shape){
 const center=shape.pin||shapeCentre(shape);
 translateShape(shape,wrapCoordinate(center.x,W)-center.x,wrapCoordinate(center.y,H)-center.y);
}

function rawShapeSegments(shape){
 const points=shapePoints(shape),rest=points===shape.points;
 const cached=rest?restSegmentCache.get(shape):null;
 // Rigid transforms change the coordinates of the same point objects, so the
 // cached segment references remain valid. Topology changes replace the points
 // array (or append vertices); flexed geometry is always rebuilt.
 if(cached&&cached.points===points&&cached.length===points.length&&cached.closed===shape.closed){
  // Also tolerate callers replacing a vertex in place without resizing the array.
  const segments=cached.segments;
  let same=points.length<2||segments[0][0]===points[0];
  for(let i=1;same&&i<points.length;i++)same=segments[i-1][1]===points[i];
  if(same)return segments;
 }
 const segments=[];
 for(let i=1;i<points.length;i++)segments.push([points[i-1],points[i]]);
 if(shape.closed&&points.length>2)segments.push([points.at(-1),points[0]]);
 if(rest)restSegmentCache.set(shape,{points,length:points.length,closed:shape.closed,segments});
 return segments;
}

function shapeSegments(shape){
 let segments=rawShapeSegments(shape);
 if(!shape.cutouts?.length)return segments;
 for(const cut of shape.cutouts){
  segments=segments.flatMap(([a,b])=>segmentOutsideCircle(a,b,cut,cut.r).intervals.map(([lo,hi])=>[{x:a.x+(b.x-a.x)*lo,y:a.y+(b.y-a.y)*lo},{x:a.x+(b.x-a.x)*hi,y:a.y+(b.y-a.y)*hi}]));
 }
 return segments;
}

function insideBaseShape(p,shape){let inside=false,pts=shapePoints(shape);for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}

function insideShape(p,shape){return insideBaseShape(p,shape)&&!(shape.cutouts||[]).some(c=>Math.hypot(p.x-c.x,p.y-c.y)<c.r);}

function extendBounds(bounds,shape,pad){
 const motion=wallMotion.get(shape),flex=motion?.points===shape.points?motion.flex:null,points=shape.points;
 let {minX,minY,maxX,maxY}=bounds;
 for(let i=0;i<points.length;i++){
  const p=points[i],x=flex?p.x+flex[i].x:p.x,y=flex?p.y+flex[i].y:p.y;
  if(x-pad<minX)minX=x-pad;if(x+pad>maxX)maxX=x+pad;
  if(y-pad<minY)minY=y-pad;if(y+pad>maxY)maxY=y+pad;
 }
 bounds.minX=minX;bounds.minY=minY;bounds.maxX=maxX;bounds.maxY=maxY;
}

function pointBounds(shapes,includeStroke=false){
 const bounds={minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity};
 for(const shape of shapes)extendBounds(bounds,shape,includeStroke?shape.stroke/2:0);
 return Number.isFinite(bounds.minX)?bounds:null;
}

function withinBounds(point,bounds,offset,pad){
 return !bounds||(point.x>=bounds.minX+offset.x-pad&&point.x<=bounds.maxX+offset.x+pad&&point.y>=bounds.minY+offset.y-pad&&point.y<=bounds.maxY+offset.y+pad);
}

function transformShapes(shapes,kind){
  const bounds=pointBounds(shapes);if(!bounds)return;
  const cx=(bounds.minX+bounds.maxX)/2,cy=(bounds.minY+bounds.maxY)/2;
  const transform=p=>kind==='flipH'?{x:2*cx-p.x,y:p.y}:kind==='flipV'?{x:p.x,y:2*cy-p.y}:{x:cx-(p.y-cy),y:cy+(p.x-cx)};for(const shape of shapes){rebaseJoints(shape,()=>{shape.points=shape.points.map(transform);},transform);if(shape.cutouts)shape.cutouts=shape.cutouts.map(c=>({...transform(c),r:c.r}));if(shape.pin)shape.pin=transform(shape.pin);}
}

function densePoints(points,closed,spacing=24){
  if(points.length<2)return points;
  const result=[{...points[0]}];
  for(let i=1;i<points.length+(closed?1:0);i++){
    const a=points[i-1],b=points[i%points.length],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/spacing));
    for(let j=1;j<=n;j++){
      if(closed&&i===points.length&&j===n)break;
      result.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n});
    }
  }
  return result;
}

function shapeContact(ball,shape,r,bounds=undefined){
  let hit=null;const limit=r+shape.stroke/2,margin=limit+1e-8;
  if(bounds===undefined)bounds=scene.warp||shape.cutouts?.length||shape.points.length>=8?pointBounds([shape]):null;
  const offsets=wrapOffsets(bounds,limit);
  let segments=null;
  for(const offset of offsets){
   if(!withinBounds(ball,bounds,offset,margin))continue;
   const query=offset.x||offset.y?{x:ball.x-offset.x,y:ball.y-offset.y}:ball;
   segments??=shapeSegments(shape);
   for(const [a,b] of segments){
    // Outside this conservative rectangle a segment cannot reach the ball.
    // Keep the exact existing closest-point calculation for every candidate.
    if(query.x<Math.min(a.x,b.x)-margin||query.x>Math.max(a.x,b.x)+margin||query.y<Math.min(a.y,b.y)-margin||query.y>Math.max(a.y,b.y)+margin)continue;
    const candidate=distanceToSegment(query,a,b);
    if(candidate&&candidate.distance<=limit&&(!hit||candidate.distance<hit.distance))hit=candidate;
   }
  }
  return hit;
}

function overlapsMaterial(ball,shape,r){
 const bounds=pointBounds([shape]);
 if(shape.closed&&wrapOffsets(bounds).some(offset=>withinBounds(ball,bounds,offset,0)&&insideShape({x:ball.x-offset.x,y:ball.y-offset.y},shape)))return true;
 return Boolean(shapeContact(ball,shape,r,bounds));
}

const solidWall=shape=>shape.material==='note'||shape.material==='mute';

function shapeCentre(shape){
  const points=shape.points;let x=0,y=0;
  for(let i=0;i<points.length;i++){x+=points[i].x;y+=points[i].y;}
  return {x:x/points.length,y:y/points.length};
}

// The deepest contact of two strokes. The second stroke is laid out as numbers
// (ends, then bounds) with bounds for every eight segments, so parts that cannot
// be closer than the best contact so far are passed over without objects.
const BLOCK=8;
let ends=new Float64Array(8*256),blocks=new Float64Array(4*32);
function layOut(segments,offset){
 const n=segments.length;
 if(ends.length<n*8){ends=new Float64Array(n*16);blocks=new Float64Array(4*Math.ceil(n*2/BLOCK));}
 for(let start=0,block=0;start<n;start+=BLOCK,block+=4){
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(let j=start,k=start*8;j<n&&j<start+BLOCK;j++,k+=8){
   const c=segments[j][0],d=segments[j][1],cx=c.x+offset.x,cy=c.y+offset.y,dx=d.x+offset.x,dy=d.y+offset.y;
   const x0=cx<dx?cx:dx,x1=cx<dx?dx:cx,y0=cy<dy?cy:dy,y1=cy<dy?dy:cy;
   ends[k]=cx;ends[k+1]=cy;ends[k+2]=dx;ends[k+3]=dy;ends[k+4]=x0;ends[k+5]=x1;ends[k+6]=y0;ends[k+7]=y1;
   if(x0<minX)minX=x0;if(x1>maxX)maxX=x1;if(y0<minY)minY=y0;if(y1>maxY)maxY=y1;
  }
  blocks[block]=minX;blocks[block+1]=maxX;blocks[block+2]=minY;blocks[block+3]=maxY;
 }
}

function strokeContact(segmentsA,segmentsB,pad,offset={x:0,y:0}){
 const n=segmentsB.length;layOut(segmentsB,offset);
 let best=null,reach=pad,margin=pad;
 for(let i=0;i<segmentsA.length;i++){
  const a=segmentsA[i][0],b=segmentsA[i][1],minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x),minY=Math.min(a.y,b.y),maxY=Math.max(a.y,b.y);
  for(let start=0,block=0;start<n;start+=BLOCK,block+=4){
   if(maxX+margin<blocks[block]||blocks[block+1]+margin<minX||maxY+margin<blocks[block+2]||blocks[block+3]+margin<minY)continue;
   const last=Math.min(n,start+BLOCK);
   for(let j=start,k=start*8;j<last;j++,k+=8){
    if(maxX+margin<ends[k+4]||ends[k+5]+margin<minX||maxY+margin<ends[k+6]||ends[k+7]+margin<minY)continue;
    const cx=ends[k],cy=ends[k+1],dx=ends[k+2],dy=ends[k+3];
    if(!segmentsWithin(a,b,cx,cy,dx,dy,reach))continue;
    const c={x:cx,y:cy},d={x:dx,y:dy},contact=segmentClosest(a,b,c,d);
    if(contact.distance<=pad&&(!best||contact.distance<best.distance)){
     best={...contact,depth:pad-contact.distance,wallDX:d.x-c.x,wallDY:d.y-c.y,offset};
     if(contact.distance<.00001)return best;
     reach=contact.distance;margin=Math.min(pad,reach+.001);
    }
   }
  }
 }
 return best;
}

function strokeNormal(contact,centerA,centerB,relative,previous){
 if(contact.distance>.0001)return {x:(contact.b.x-contact.a.x)/contact.distance,y:(contact.b.y-contact.a.y)/contact.distance};
 if(previous)return previous;
 const len=Math.hypot(contact.wallDX,contact.wallDY);
 let nx=len>.001?-contact.wallDY/len:1,ny=len>.001?contact.wallDX/len:0;
 const along=relative.x*nx+relative.y*ny,side=(centerB.x-centerA.x)*nx+(centerB.y-centerA.y)*ny;
 if(Math.abs(along)>1?along<0:side<0){nx=-nx;ny=-ny;}
 return {x:nx,y:ny};
}

function collisionOffsets(){return scene.warp?allCollisionOffsets:zeroOffsets;}

function shapeHasFill(shape){return shape.closed&&(shape.filled||['sand','ice','teleport','delay'].includes(shape.material));}

function shapeIntersectsRect(shape,rect){
 const pad=shape.stroke/2,expanded={minX:rect.minX-pad,minY:rect.minY-pad,maxX:rect.maxX+pad,maxY:rect.maxY+pad};
 if(shapeSegments(shape).some(([a,b])=>segmentIntersectsRect(a,b,expanded)))return true;
 if(!shapeHasFill(shape))return false;
 return [{x:rect.minX,y:rect.minY},{x:rect.minX,y:rect.maxY},{x:rect.maxX,y:rect.minY},{x:rect.maxX,y:rect.maxY}].some(p=>insideShape(p,shape));
}

export { uniquePoints, wrappedDelta, wrapOffsets, translateShape, wrapWall, rawShapeSegments, shapeSegments, insideBaseShape, insideShape, pointBounds, transformShapes, densePoints, shapeContact, overlapsMaterial, solidWall, shapeCentre, strokeContact, strokeNormal, collisionOffsets, shapeHasFill, shapeIntersectsRect };
