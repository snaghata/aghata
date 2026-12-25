import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { wrapCoordinate } from './primitives.js?h=d83686ab54ef48a9';

// Playhead routes belong to the instrument, independently of drawing banks.
function routePoints(route){return Array.isArray(route)?route:route.points;}

function routeClosed(route,mode){return mode==='loop'&&!route.open;}

function normalizePlayheadPaths(paths){
 if(!Array.isArray(paths))return [];
 const result=[];
 for(const route of paths){
  if(!route||!Array.isArray(routePoints(route)))continue;
  const points=routePoints(route).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)).map(p=>({x:clamp(p.x,0,W),y:clamp(p.y,0,H)}));
  if(points.length>=2&&points.some(p=>Math.hypot(p.x-points[0].x,p.y-points[0].y)>1))result.push({points,open:Boolean(route.open)});
 }
 return result;
}

function pathGeometry(route,mode){
 const points=routePoints(route),closed=routeClosed(route,mode),segments=[];let total=0;
 for(let i=1;i<points.length+(closed?1:0);i++){
  const a=points[i-1],b=points[i%points.length],length=Math.hypot(b.x-a.x,b.y-a.y);
  if(length>.001){segments.push({a,b,length,start:total});total+=length;}
 }
 return {segments,total,closed};
}

function pathPoint(geometry,distance,direction=1){
 const segments=geometry.segments;if(!segments.length)return null;
 const segment=segments.find(s=>direction>0?distance<s.start+s.length:distance<=s.start+s.length)||segments.at(-1),t=clamp((distance-segment.start)/segment.length,0,1);
 return {x:segment.a.x+(segment.b.x-segment.a.x)*t,y:segment.a.y+(segment.b.y-segment.a.y)*t,angle:Math.atan2(segment.b.y-segment.a.y,segment.b.x-segment.a.x)+(direction<0?Math.PI:0)};
}

function pathPose(geometry,distance,direction){
 const point=pathPoint(geometry,distance,direction);if(!point)return null;
 // A short, symmetric look-ahead softens corners without changing the route's
 // timing, endpoints, or direction of travel.
 const span=geometry.closed?Math.min(18,geometry.total/5):Math.min(18,distance,geometry.total-distance);
 if(span<.001)return point;
 const at=d=>geometry.closed?wrapCoordinate(d,geometry.total):clamp(d,0,geometry.total);
 const before=pathPoint(geometry,at(distance-span)),after=pathPoint(geometry,at(distance+span));
 const dx=after.x-before.x,dy=after.y-before.y;
 return {x:.65*point.x+.175*(before.x+after.x),y:.65*point.y+.175*(before.y+after.y),angle:Math.hypot(dx,dy)>.001?Math.atan2(dy,dx)+(direction<0?Math.PI:0):point.angle};
}

function playheadLine(ball){
 const angle=ball.head?.angle||0,half=ball.settings.headSize*W/(2*463.0137),dx=-Math.sin(angle)*half,dy=Math.cos(angle)*half;
 return [{x:ball.x-dx,y:ball.y-dy},{x:ball.x+dx,y:ball.y+dy}];
}

export { routePoints, routeClosed, normalizePlayheadPaths, pathGeometry, pathPoint, pathPose, playheadLine };
