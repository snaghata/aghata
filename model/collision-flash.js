import { ballState } from './balls.js?h=7b3601d915f3b083';
import { preferences } from './preferences.js?h=d40609dfaa13c3c5';

// COLLISION FLASH is visual only: physics reports a collision, the ball
// renderer reads the flash's age. One flash per ball; a hit during the first
// part of a running flash does not restart it, so simultaneous contacts
// (corner, pair plus wall) never stack or flicker.
const FLASH_MS=420,RESTART_MS=100;
const flashStart=new Float64Array(3).fill(-1e9);

function flashBall(ball){
 if(!preferences.collisionFlash)return;
 const i=ballState.balls.indexOf(ball);if(i<0)return;
 const now=performance.now();
 if(now-flashStart[i]>=RESTART_MS)flashStart[i]=now;
}

// Flash age 0–1, or -1 when none is showing.
function readFlash(i,now){
 const age=(now-flashStart[i])/FLASH_MS;
 return age>=0&&age<1?age:-1;
}

export { flashBall, readFlash, FLASH_MS };
