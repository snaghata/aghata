import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { wallShapes } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { advanceSequence } from '../model/sequencer.js?h=657adca1bf33b45c';
import { detachPairContact } from './ball-body.js?h=7bbda63c5e1120d1';
import { collideBallPair, collidePlayheadPair } from './ball-pairs.js?h=e78c8857b8a9be8d';
import { batAgainstBall, batAgainstWalls } from './bat.js?h=55895831d5e653f4';
import { checkDroppingContacts } from './droppings.js?h=96a309a9f9369a1c';
import { advanceHitBall } from './hit-ball.js?h=1b87bac210cd8fda';
import { applyWallGravity } from './gravity.js?h=2792350831be3fef';
import { updateDelaySends } from './delay-send.js?h=f17d06c17a7c3550';
import { applyMagnet } from './magnets.js?h=f5680263ce023458';
import { advancePlayhead, resetPlayhead } from './playhead.js?h=3e5fef22a7f5df21';
import { advanceWallPhysics } from './wall-collisions.js?h=2194c72251fd31c2';

function advancePhysics(dt){
  const shapes=wallShapes(),droppings=shapes.filter(shape=>shape.material==='poop');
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
