import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { currentShapes } from '../model/scene.js?h=d219b17088bd9ddc';
import { advanceSequence } from '../model/sequencer.js?h=ea171e9d3f20b8a5';
import { detachPairContact } from './ball-body.js?h=8eaac944f06b1515';
import { collideBallPair, collidePlayheadPair } from './ball-pairs.js?h=8d5b6b1f9c30a9a0';
import { batAgainstBall, batAgainstWalls } from './bat.js?h=b1a8565467160746';
import { checkDroppingContacts } from './droppings.js?h=3192275f336c3e49';
import { advanceHitBall } from './hit-ball.js?h=831bb49291866c3d';
import { applyWallGravity } from './gravity.js?h=ae2198ff2cdf548d';
import { updateDelaySends } from './delay-send.js?h=24feb1757dbdb985';
import { applyMagnet } from './magnets.js?h=eaa580493bf37057';
import { advancePlayhead, resetPlayhead } from './playhead.js?h=6070e5221f26a240';
import { advanceWallPhysics } from './wall-collisions.js?h=8f82b3b50fd3ed12';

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
