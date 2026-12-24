import { solidWall } from '../geometry/strokes.js?h=99927a141af06378';
import { wallGravity } from './wall-motion.js?h=9213f5d27207b455';

// GYRO GRAVITY: one global acceleration in the drawing plane (layout units/s²
// along the field axes), set from the iPad's tilt by ui/tilt.js. It is zero
// when the feature is off or the iPad lies flat. Hit balls read it in
// advanceHitBall; movable walls get it here. Playheads and fixed walls never.
const gravity={x:0,y:0};
// Terminal speed of a free (SPEED 0) ball, layout units/s.
const FREE_MAX_SPEED=900;

function setGravityVector(x,y){gravity.x=Number.isFinite(x)?x:0;gravity.y=Number.isFinite(y)?y:0;}

function gravityActive(){return gravity.x!==0||gravity.y!==0;}

function applyWallGravity(shapes,dt){
 if(!gravityActive())return;
 for(const shape of shapes)if(solidWall(shape))wallGravity(shape,gravity.x,gravity.y,dt);
}

export { FREE_MAX_SPEED, gravity, setGravityVector, gravityActive, applyWallGravity };
