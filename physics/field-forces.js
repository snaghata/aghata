import { changes } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { shapePoints } from '../geometry/deformation.js?h=587ae78c5fa0de7f';
import { densePoints, shapeCentre } from '../geometry/strokes.js?h=a18e3dee765ce0a6';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { brush } from '../model/brush.js?h=0e4901824a4e96dc';
import { currentShapes } from '../model/scene.js?h=d219b17088bd9ddc';
import { constrain } from './ball-body.js?h=5e594af2a9c963f7';
import { wallImpulse } from './wall-motion.js?h=131ba21c6298e19c';

function applyBombOrVacuum(point,vacuum){
  const amount=brush.strength*.065*(W/8),sign=vacuum?-1:1;if(!amount)return;
  const deform=(p,ball=false)=>{
    const dx=p.x-point.x,dy=p.y-point.y,d=Math.hypot(dx,dy),safe=Math.max(d,ball?30:24);
    const force=amount/(ball?.6+d/(W/8)*.35:.45+d/(W/8)*.42)*sign;
    const movement=vacuum?Math.max(-d,force):force;
    return {x:dx/safe*movement,y:dy/safe*movement};
  };
  for(const shape of currentShapes()){
    if(shape.points.length<2)continue;
    // Pinned and jointed shapes stay rigid (bending would open their joints).
    if(shape.pin||shape.joints?.length){const center=shapeCentre(shape),f=deform(center);wallImpulse(shape,center,f.x*20,f.y*20);continue;}
    shape.points=densePoints(shapePoints(shape),shape.closed,26).map(p=>{const f=deform(p);return{x:clamp(p.x+f.x,0,W),y:clamp(p.y+f.y,0,H)};});for(const c of shape.cutouts||[]){const f=deform(c);c.x+=f.x;c.y+=f.y;}
  }
  for(const ball of ballState.balls){if(!ball.enabled||ball.playMode==='playhead')continue;const f=deform(ball,true);ball.x+=f.x;ball.y+=f.y;ball.vx+=f.x*3;ball.vy+=f.y*3;constrain(ball);}
  changes.field=true;
}

export { applyBombOrVacuum };
