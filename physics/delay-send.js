import { music } from '../core/bridge.js?h=680d3db0c957a147';
import { overlapsMaterial } from '../geometry/strokes.js?h=99927a141af06378';
import { radius } from './ball-body.js?h=8eaac944f06b1515';

// A ball (hit or playhead) over a drawn DELAY texture opens its channel's
// delay send; leaving it closes the send. Only changes reach the audio.
function updateDelaySends(balls,shapes){
 let textures=null;
 for(let i=0;i<balls.length;i++){
  const ball=balls[i];let open=false;
  if(ball.enabled){textures??=shapes.filter(shape=>shape.material==='delay');open=textures.length>0&&textures.some(shape=>overlapsMaterial(ball,shape,radius(ball)));}
  if(open!==Boolean(ball.delaySend)){ball.delaySend=open;music.setDelaySend?.(i,open);}
 }
}

export { updateDelaySends };
