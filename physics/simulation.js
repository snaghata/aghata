import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { currentShapes } from '../model/scene.js?h=d219b17088bd9ddc';
import { advanceSequence } from '../model/sequencer.js?h=ea171e9d3f20b8a5';
import { detachPairContact } from './ball-body.js?h=5e594af2a9c963f7';
import { collideBallPair, collidePlayheadPair } from './ball-pairs.js?h=90483b6cd5dff396';
import { batAgainstBall, batAgainstWalls } from './bat.js?h=79958b463ccf9c29';
import { checkDroppingContacts } from './droppings.js?h=94cdb150a2cd059e';
import { advanceHitBall } from './hit-ball.js?h=76ddf843a4837283';
import { applyWallGravity } from './gravity.js?h=49cd5a7860c7d1e2';
import { updateDelaySends } from './delay-send.js?h=948bffe46ab60f25';
import { applyMagnet } from './magnets.js?h=1315f230bc684db7';
import { advancePlayhead, resetPlayhead } from './playhead.js?h=87cf66e9491ee83c';
import { advanceWallPhysics } from './wall-collisions.js?h=4909bb8ef7afdc3e';

function advancePhysics(dt){
  const shapes=currentShapes(),droppings=shapes.filter(shape=>shape.material==='poop');
  for(const ball of ballState.balls)for(const contact of ball.pairContacts||[]){
   if(!ballState.balls.includes(contact.a)||!ballState.balls.includes(contact.b)||!contact.a.enabled||!contact.b.enabled||contact.a.settings.ghost||contact.b.settings.ghost)detachPairContact(contact);
  }
  for(const ball of ballState.balls)if(ball.playMode==='playhead'&&!ball.head)resetPlayhead(ball);
  applyMagnet(shapes,dt);
  applyWallGravity(shapes,dt);
  advanceWallPhysics(shapes,dt);
  for(let i=0;i<ballState.balls.length;i++){
    const b=ballState.balls[i];if(!b.enabled)continue;
    if(b.playMode==='playhead'){advancePlayhead(b,i,shapes,dt);batAgainstWalls(b,shapes);checkDroppingContacts(b,i,droppings);continue;}
    advanceHitBall(b,i,shapes,dt);
    checkDroppingContacts(b,i,droppings);
  }
  for(let i=0;i<ballState.balls.length;i++)for(let j=i+1;j<ballState.balls.length;j++){
   const a=ballState.balls[i],b=ballState.balls[j];
   if(a.playMode==='playhead'||b.playMode==='playhead'){collidePlayheadPair(a,b);if(a.playMode==='playhead')batAgainstBall(a,b);if(b.playMode==='playhead')batAgainstBall(b,a);}
   else collideBallPair(a,b,dt);
  }
  updateDelaySends(ballState.balls,shapes);
  advanceSequence(dt);
}

export { advancePhysics };
