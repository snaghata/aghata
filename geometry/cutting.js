import { shapePoints } from './deformation.js?h=587ae78c5fa0de7f';
import { distanceToSegment, segmentOutsideCircle } from './primitives.js?h=d83686ab54ef48a9';
import { insideBaseShape, rawShapeSegments, shapeSegments } from './strokes.js?h=abf440ebc037a1dc';
import { reassignJoints } from './joint-frames.js?h=7c11887084f1ccac';

function samePoint(a,b){return a&&b&&Math.hypot(a.x-b.x,a.y-b.y)<.06;}

function clipWallByBite(shape,center,r){
 const pts=shape.points;if(pts.length<2)return {changed:false,shapes:[shape]};
 const segments=shapeSegments(shape),runs=[];let run=[],changed=false,eaten=0;
 const add=p=>{if(!samePoint(run.at(-1),p))run.push(p);};const flush=()=>{if(run.length>1)runs.push(run);run=[];};
 for(const [a,b] of segments){const cut=segmentOutsideCircle(a,b,center,r+shape.stroke/2);if(cut.inside){changed=true;const outside=cut.intervals.reduce((sum,[lo,hi])=>sum+hi-lo,0);eaten+=Math.hypot(b.x-a.x,b.y-a.y)*(1-outside);}
  for(const [lo,hi] of cut.intervals){const p={x:a.x+(b.x-a.x)*lo,y:a.y+(b.y-a.y)*lo},q={x:a.x+(b.x-a.x)*hi,y:a.y+(b.y-a.y)*hi};if(run.length&&!samePoint(run.at(-1),p))flush();add(p);add(q);if(hi<.999999)flush();}
  if(cut.inside&&cut.intervals.length===0)flush();
 }
 flush();if(!changed)return{changed:false,shapes:[shape]};
 if(shape.closed&&runs.length>1&&samePoint(runs.at(-1).at(-1),runs[0][0])){const last=runs.pop();runs[0]=last.concat(runs[0].slice(1));}
 const pieces=runs.filter(points=>points.length>1).map(points=>({...shape,points,closed:false,filled:false,cutouts:undefined,pin:undefined,text:undefined}));
 if(shape.pin&&Math.hypot(shape.pin.x-center.x,shape.pin.y-center.y)>r){
  const owner=pieces.find(piece=>piece.points.some((p,i)=>i>0&&(distanceToSegment(shape.pin,piece.points[i-1],p)?.distance??Infinity)<.1));
  if(owner)owner.pin={...shape.pin};
 }
 if(shape.joints?.length)reassignJoints(shape,pieces,(piece,anchor)=>Math.hypot(anchor.x-center.x,anchor.y-center.y)>r+shape.stroke/2&&piece.points.some((p,i)=>i>0&&(distanceToSegment(anchor,piece.points[i-1],p)?.distance??Infinity)<=shape.stroke/2+2));
 return {changed:true,eaten,shapes:pieces};
}

function eraseFilled(shape,p,r){
 if(!insideBaseShape(p,shape)&&!rawShapeSegments(shape).some(([a,b])=>{const hit=distanceToSegment(p,a,b);return hit&&hit.distance<=r+shape.stroke/2;}))return {changed:false,shapes:[shape]};
 const points=shapePoints(shape);if(points.every(q=>Math.hypot(q.x-p.x,q.y-p.y)+shape.stroke/2<=r))return {changed:true,shapes:[]};
 const cutouts=shape.cutouts||[];
 if(cutouts.some(c=>Math.hypot(c.x-p.x,c.y-p.y)+r<=c.r))return {changed:false,shapes:[shape]};
 const remainder={...shape,points:points.map(q=>({...q})),cutouts:[...cutouts.filter(c=>Math.hypot(c.x-p.x,c.y-p.y)+c.r>r),{x:p.x,y:p.y,r}]};
 if(remainder.pin&&Math.hypot(remainder.pin.x-p.x,remainder.pin.y-p.y)<=r)delete remainder.pin;
 if(shape.joints?.length)reassignJoints(shape,[remainder],(piece,anchor)=>Math.hypot(anchor.x-p.x,anchor.y-p.y)>r);
 return {changed:true,shapes:[remainder]};
}

export { samePoint, clipWallByBite, eraseFilled };
