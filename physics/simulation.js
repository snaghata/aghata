import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { currentShapes } from '../model/scene.js?h=d219b17088bd9ddc';
import { advanceSequence } from '../model/sequencer.js?h=ea171e9d3f20b8a5';
import { detachPairContact } from './ball-body.js?h=214752e05a5a4f43';
import { collideBallPair, collidePlayheadPair } from './ball-pairs.js?h=f19a56c7e91f2ecf';
import { batAgainstBall, batAgainstWalls } from './bat.js?h=667ff8b9702bca21';
import { checkDroppingContacts } from './droppings.js?h=0cd246c7d8092842';
import { advanceHitBall } from './hit-ball.js?h=105cb1ca4ebbb4a8';
import { applyWallGravity } from './gravity.js?h=309fb6a946ebfa33';
import { updateDelaySends } from './delay-send.js?h=cc3b36afdd59c24b';
import { applyMagnet } from './magnets.js?h=52957f4040ac3b38';
import { advancePlayhead, resetPlayhead } from './playhead.js?h=e710ea3d93ce871e';
import { advanceWallPhysics } from './wall-collisions.js?h=883ee9e335377fd6';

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
