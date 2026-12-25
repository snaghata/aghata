import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { distanceToSegment, shapeBoundsOverlap } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { playheadLine } from '../geometry/routes.js?h=acde7b73df32be02';
import { collisionOffsets, pointBounds, shapeCentre, shapeSegments, strokeContact, strokeNormal, wrappedDelta } from '../geometry/strokes.js?h=abf440ebc037a1dc';
import { beginPairRecovery, constrain, radius } from './ball-body.js?h=7bbda63c5e1120d1';
import { flexWall, wallContactCorrection, wallEffectiveInverse, wallImpulse, wallVelocityAt } from './wall-motion.js?h=9e0be9c209f26965';

const batBallEnabled=ball=>ball.playMode==='playhead'&&['bat','bat+'].includes(ball.batMode);

function batVelocityAt(ball,point){
 const omega=ball.head?.angularVelocity||0;
 const x=ball.vx-omega*(point.y-ball.y),y=ball.vy+omega*(point.x-ball.x),speed=Math.hypot(x,y),scale=Math.min(1,1000/Math.max(.001,speed));return {x:x*scale,y:y*scale};
}

function batLineSweep(ball){
 const current=playheadLine(ball),previous=ball.head?.previousLine;if(!previous)return [current];
 const travel=Math.max(...current.map((p,i)=>Math.hypot(p.x-previous[i].x,p.y-previous[i].y))),steps=clamp(Math.ceil(travel/5),1,16),lines=[current];
 for(let i=steps-1;i>0;i--){const t=i/steps;lines.push(current.map((p,j)=>({x:previous[j].x+(p.x-previous[j].x)*t,y:previous[j].y+(p.y-previous[j].y)*t})));}
 return lines;
}

function batAgainstBall(bat,other){
 const head=bat.head;if(!head)return;
 if(!bat.enabled||!other.enabled||!batBallEnabled(bat)||(other.playMode==='hit'&&other.settings.ghost)){head.batBalls.delete(other);return;}
 const lines=batLineSweep(bat),query={x:bat.x+wrappedDelta(other.x-bat.x,W),y:bat.y+wrappedDelta(other.y-bat.y,H)},limit=radius(other)+2.5,already=head.batBalls.has(other);
 let hit=distanceToSegment(query,...lines[0]),depth=hit?limit-hit.distance:-1;
 const currentDepth=Math.max(0,depth);
 if(depth<=0&&!already){for(const line of lines.slice(1)){const candidate=distanceToSegment(query,...line);if(candidate&&candidate.distance<limit){hit=candidate;depth=limit-candidate.distance;break;}}}
 if(depth<=0){head.batBalls.delete(other);return;}
 head.batBalls.add(other);
 // The normal ball bodies already interact through their own contact model.
 if(Math.hypot(query.x-bat.x,query.y-bat.y)<radius(bat)+radius(other))return;
 const point={x:hit.qx,y:hit.qy},v=batVelocityAt(bat,point),scale=other.playMode==='playhead'?1:other.physicsScale||0;
 const into=(v.x-other.vx*scale)*hit.nx+(v.y-other.vy*scale)*hit.ny;
 if(!already&&into>0){
  head.vx-=hit.nx*into*.28;head.vy-=hit.ny*into*.28;
  if(other.playMode==='playhead'&&other.head){other.head.vx+=hit.nx*into*.55;other.head.vy+=hit.ny*into*.55;}
  else if(scale){other.vx+=hit.nx*1.6*into/scale;other.vy+=hit.ny*1.6*into/scale;beginPairRecovery(other,hit.nx,hit.ny);}
 }
 if(other.playMode==='playhead'&&other.head){other.head.vx+=hit.nx*currentDepth*.35;other.head.vy+=hit.ny*currentDepth*.35;}
 else if(scale&&currentDepth){other.x+=hit.nx*(currentDepth+.05);other.y+=hit.ny*(currentDepth+.05);constrain(other,true);}
}

function batAgainstWalls(ball,shapes){
 const head=ball.head;if(!head?.geometry)return;
 if(!['bat+','pin'].includes(ball.batMode)){head.batWalls.clear();return;}
 const previous=head.batWalls,contacts=new Map(),offsets=collisionOffsets();
 const lines=batLineSweep(ball),points=lines.flat(),lineBounds={minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),minY:Math.min(...points.map(p=>p.y)),maxY:Math.max(...points.map(p=>p.y))};
 for(const shape of shapes){
  if(shape.material==='poop'||(ball.batMode==='pin'&&!shape.pin))continue;
  const bounds=pointBounds([shape],true);if(!bounds)continue;
  for(const offset of offsets){
   if(!shapeBoundsOverlap(lineBounds,bounds,offset,2.5))continue;
   const segments=shapeSegments(shape),pad=shape.stroke/2+2.5;let hit=strokeContact([lines[0]],segments,pad,offset);
   const current=Boolean(hit);if(!hit&&!previous.has(shape)){for(const line of lines.slice(1)){hit=strokeContact([line],segments,pad,offset);if(hit)break;}}if(!hit)continue;
   const point={x:hit.b.x-offset.x,y:hit.b.y-offset.y},v=batVelocityAt(ball,hit.a),wallV=wallVelocityAt(shape,point),relative={x:v.x-wallV.x,y:v.y-wallV.y},center=shapeCentre(shape);
   const normal=strokeNormal(hit,ball,{x:center.x+offset.x,y:center.y+offset.y},relative,previous.get(shape)),nx=normal.x,ny=normal.y;
   contacts.set(shape,normal);const inverse=wallEffectiveInverse(shape,point,nx,ny),total=1+inverse,into=relative.x*nx+relative.y*ny;
   if(!previous.has(shape)&&into>0){
    const impulse=1.3*into/total;head.vx-=nx*impulse;head.vy-=ny*impulse;wallImpulse(shape,point,nx*impulse,ny*impulse);
    // A bouncy wall dents where the bat strikes, as under a ball hit.
    flexWall(shape,point,relative);
   }
   const correction=(current?Math.max(0,hit.depth-.1):0)*.65/total;
   head.dx-=nx*correction;head.dy-=ny*correction;
   head.vx-=nx*hit.depth*.65;head.vy-=ny*hit.depth*.65;
   wallContactCorrection(shape,point,nx,ny,correction);break;
  }
 }
 head.batWalls=contacts;
}

function setBatMode(ball,mode){
 ball.batMode=mode;ball.head?.batBalls.clear();ball.head?.batWalls.clear();
}

export { setBatMode, batBallEnabled, batVelocityAt, batLineSweep, batAgainstBall, batAgainstWalls };
