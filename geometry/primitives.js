import { clamp } from '../core/constants.js?h=cac072f25f71f353';

function wrapCoordinate(n,size){return ((n%size)+size)%size;}

// A zero-length segment (a tapped pencil dot) is a point: its distance is
// measured to that point, so dots can be selected, moved and hit.
function distanceToSegment(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;if(len<.001){const rx=p.x-a.x,ry=p.y-a.y,d=Math.hypot(rx,ry);return {distance:d,nx:d>.001?rx/d:0,ny:d>.001?ry/d:-1,qx:a.x,qy:a.y};}const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/len,0,1),qx=a.x+t*dx,qy=a.y+t*dy;const rx=p.x-qx,ry=p.y-qy,d=Math.hypot(rx,ry);return {distance:d,nx:d>.001?rx/d:-dy/Math.sqrt(len),ny:d>.001?ry/d:dx/Math.sqrt(len),qx,qy};}

function segmentPairDistance(a,b,c,d){
 const cross=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
 const ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b);
 const overlap=(a,b,c,d)=>Math.max(Math.min(a,b),Math.min(c,d))<=Math.min(Math.max(a,b),Math.max(c,d));
 if(ab1*ab2<=0&&cd1*cd2<=0&&overlap(a.x,b.x,c.x,d.x)&&overlap(a.y,b.y,c.y,d.y))return 0;
 return Math.min(distanceToSegment(a,c,d)?.distance??Infinity,distanceToSegment(b,c,d)?.distance??Infinity,distanceToSegment(c,a,b)?.distance??Infinity,distanceToSegment(d,a,b)?.distance??Infinity,Math.hypot(a.x-c.x,a.y-c.y));
}

/* Wall hinges and optional rigid-body contacts. Angles and velocities are in world units. */
function cross2(ax,ay,bx,by){return ax*by-ay*bx;}

function pointSegmentSquared(px,py,ax,ay,bx,by){
 const dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy;let x=ax,y=ay;
 if(len>=.001){let t=((px-ax)*dx+(py-ay)*dy)/len;t=t<0?0:t>1?1:t;x=ax+t*dx;y=ay+t*dy;}
 return (px-x)**2+(py-y)**2;
}

// Whether two segments can be within reach of each other. A cheap test without
// objects, slightly generous, so segmentClosest decides every close case.
function segmentsWithin(a,b,cx,cy,dx,dy,reach){
 const limit=reach*reach*1.000001+1e-6;
 if(pointSegmentSquared(a.x,a.y,cx,cy,dx,dy)<=limit||pointSegmentSquared(b.x,b.y,cx,cy,dx,dy)<=limit)return true;
 if(pointSegmentSquared(cx,cy,a.x,a.y,b.x,b.y)<=limit||pointSegmentSquared(dx,dy,a.x,a.y,b.x,b.y)<=limit)return true;
 const rx=b.x-a.x,ry=b.y-a.y,sx=dx-cx,sy=dy-cy,det=cross2(rx,ry,sx,sy);
 if(Math.abs(det)<=1e-8)return false;
 const t=cross2(cx-a.x,cy-a.y,sx,sy)/det,u=cross2(cx-a.x,cy-a.y,rx,ry)/det;
 return t>=0&&t<=1&&u>=0&&u<=1;
}

// The closest point of a stroke: the first of the nearest segments, as
// distanceToSegment gives it. Farther segments are passed over without objects.
function nearestOnSegments(p,segments){
 let nearest=null,limit=Infinity;
 for(let i=0;i<segments.length;i++){
  const a=segments[i][0],b=segments[i][1];
  if(pointSegmentSquared(p.x,p.y,a.x,a.y,b.x,b.y)>limit)continue;
  const hit=distanceToSegment(p,a,b);
  if(!nearest||hit.distance<nearest.distance){nearest=hit;limit=hit.distance*hit.distance*1.000001+1e-6;}
 }
 return nearest;
}

// Closest points on two finite stroke segments, including a true crossing.
function segmentClosest(a,b,c,d){
 const rx=b.x-a.x,ry=b.y-a.y,sx=d.x-c.x,sy=d.y-c.y,det=cross2(rx,ry,sx,sy);
 if(Math.abs(det)>1e-8){
  const t=cross2(c.x-a.x,c.y-a.y,sx,sy)/det,u=cross2(c.x-a.x,c.y-a.y,rx,ry)/det;
  if(t>=0&&t<=1&&u>=0&&u<=1){const p={x:a.x+rx*t,y:a.y+ry*t};return {a:p,b:{...p},distance:0};}
 }
 let best={a,b:c,distance:Math.hypot(a.x-c.x,a.y-c.y)};
 for(const p of [a,b]){const hit=distanceToSegment(p,c,d);if(hit&&hit.distance<best.distance)best={a:p,b:{x:hit.qx,y:hit.qy},distance:hit.distance};}
 for(const p of [c,d]){const hit=distanceToSegment(p,a,b);if(hit&&hit.distance<best.distance)best={a:{x:hit.qx,y:hit.qy},b:p,distance:hit.distance};}
 return best;
}

function segmentBoundsOverlap(a,b,c,d,pad){
 return Math.max(a.x,b.x)+pad>=Math.min(c.x,d.x)&&Math.max(c.x,d.x)+pad>=Math.min(a.x,b.x)&&Math.max(a.y,b.y)+pad>=Math.min(c.y,d.y)&&Math.max(c.y,d.y)+pad>=Math.min(a.y,b.y);
}

function shapeBoundsOverlap(a,b,offset,pad=0){
 return a.maxX+pad>=b.minX+offset.x&&b.maxX+offset.x+pad>=a.minX&&a.maxY+pad>=b.minY+offset.y&&b.maxY+offset.y+pad>=a.minY;
}

function segmentOutsideCircle(a,b,center,r){
 const dx=b.x-a.x,dy=b.y-a.y,px=a.x-center.x,py=a.y-center.y,aa=dx*dx+dy*dy;
 if(aa<1e-9)return {inside:Math.hypot(px,py)<r,intervals:[]};
 const bb=2*(px*dx+py*dy),cc=px*px+py*py-r*r,disc=bb*bb-4*aa*cc,cuts=[0,1];
 if(disc>0){const d=Math.sqrt(disc);for(const n of [(-bb-d)/(2*aa),(-bb+d)/(2*aa)])if(n>1e-7&&n<1-1e-7)cuts.push(n);}
 cuts.sort((x,y)=>x-y);let inside=false,intervals=[];
 for(let i=1;i<cuts.length;i++){const lo=cuts[i-1],hi=cuts[i],mid=(lo+hi)/2,cut=Math.hypot(px+dx*mid,py+dy*mid)<r-1e-6;if(cut){if((hi-lo)*Math.sqrt(aa)>.02)inside=true;}else intervals.push([lo,hi]);}
 return {inside,intervals};
}

function selectionRect(a,b){return {minX:Math.min(a.x,b.x),minY:Math.min(a.y,b.y),maxX:Math.max(a.x,b.x),maxY:Math.max(a.y,b.y)};}

function segmentIntersectsRect(a,b,rect){
 let low=0,high=1;
 for(const [axis,min,max] of [['x',rect.minX,rect.maxX],['y',rect.minY,rect.maxY]]){
  const delta=b[axis]-a[axis];
  if(Math.abs(delta)<1e-8){if(a[axis]<min||a[axis]>max)return false;continue;}
  const t1=(min-a[axis])/delta,t2=(max-a[axis])/delta;
  low=Math.max(low,Math.min(t1,t2));high=Math.min(high,Math.max(t1,t2));if(low>high)return false;
 }
 return true;
}

export { segmentsWithin, nearestOnSegments, wrapCoordinate, distanceToSegment, segmentPairDistance, cross2, segmentClosest, segmentBoundsOverlap, shapeBoundsOverlap, segmentOutsideCircle, selectionRect, segmentIntersectsRect };
