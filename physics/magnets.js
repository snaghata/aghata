import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { nearestOnSegments } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { shapeCentre, shapeSegments, solidWall, wrappedDelta } from '../geometry/strokes.js?h=a18e3dee765ce0a6';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { preferences } from '../model/preferences.js?h=49163d8c1f01b730';
import { centrePusher, wallImpulse } from './wall-motion.js?h=131ba21c6298e19c';

// Strength between two magnets; positive pulls them together, negative pushes
// them apart. 'poles': opposite signs attract and equal signs repel, scaled by
// both values (±10 and ∓10 gives the full ±20 of the sum model). 'sum': the
// signed values add, so +10 and −10 cancel.
// A ball's speed is limited, so a straight scale already caught every ball at 2
// and left nothing to hear or see from 3 to 10. The curve spreads the effect
// over the whole range; ±10 keeps its full strength.
function magnetForce(value){return Math.sign(value)*10*(Math.abs(value)/10)**1.5;}
function pairForce(first,second){return preferences.magnetModel==='sum'?first+second:-first*second/5;}
function magnetPair(a,b){return pairForce(magnetForce(a),magnetForce(b));}

function applyMagnet(shapes,dt){
 const enabled=ballState.balls.filter(b=>b.enabled&&b.settings.magnet),walls=shapes.filter(shape=>solidWall(shape)&&shape.magnet&&shape.points.length).map(shape=>({shape,centre:shapeCentre(shape),force:magnetForce(shape.magnet),pusher:centrePusher(shape)}));
 const mass=b=>clamp(100/Math.max(1,b.settings.weight),.1,10);
 const wallPull=(mobility,d,strength)=>clamp(strength*1200*mobility*dt/(.25+(d/200)**2),-144,144)/mobility;
 // Only two nonzero magnets interact (strength from magnetPair).
 for(let i=0;i<enabled.length;i++)for(let j=i+1;j<enabled.length;j++){
  const a=enabled[i],b=enabled[j],strength=magnetPair(a.settings.magnet,b.settings.magnet);if(!strength)continue;
  const dx=wrappedDelta(b.x-a.x,W),dy=wrappedDelta(b.y-a.y,H),d=Math.max(36,Math.hypot(dx,dy)),force=strength*400*dt/(.28+(d/200)**2);
  applyBallMagnetImpulse(a,dx/d*force*mass(a),dy/d*force*mass(a));
  applyBallMagnetImpulse(b,-dx/d*force*mass(b),-dy/d*force*mass(b));
 }
 for(const {shape,pusher} of walls){
  let segments=null;
  for(const ball of enabled){
   if(ball.playMode==='playhead')continue;
   const strength=magnetPair(shape.magnet,ball.settings.magnet);if(!strength)continue;
   segments??=shapeSegments(shape);
   const nearest=nearestOnSegments(ball,segments);
   if(!nearest)continue;
   const dx=nearest.qx-ball.x,dy=nearest.qy-ball.y,d=Math.max(36,nearest.distance),force=strength*400*mass(ball)*dt/(.28+(d/200)**2);
   ball.vx+=dx/d*force;ball.vy+=dy/d*force;
   if(pusher){const impulse=wallPull(pusher.mobility,d,strength);wallImpulse(shape,{x:nearest.qx,y:nearest.qy},-dx/d*impulse,-dy/d*impulse);}
  }
 }
 for(let i=0;i<walls.length;i++)for(let j=i+1;j<walls.length;j++){
  const a=walls[i],b=walls[j];if(!a.pusher&&!b.pusher)continue;
  const strength=pairForce(a.force,b.force);if(!strength)continue;
  const dx=wrappedDelta(b.centre.x-a.centre.x,W),dy=wrappedDelta(b.centre.y-a.centre.y,H),d=Math.max(28,Math.hypot(dx,dy));
  if(a.pusher){const impulse=wallPull(a.pusher.mobility,d,strength);a.pusher.push(dx/d*impulse,dy/d*impulse);}
  if(b.pusher){const impulse=wallPull(b.pusher.mobility,d,strength);b.pusher.push(-dx/d*impulse,-dy/d*impulse);}
 }
}

function applyBallMagnetImpulse(ball,x,y){
 if(ball.playMode==='playhead'){if(ball.head){ball.head.vx+=x*.12;ball.head.vy+=y*.12;}return;}
 ball.vx+=x;ball.vy+=y;
}

export { magnetPair, applyMagnet, applyBallMagnetImpulse };
