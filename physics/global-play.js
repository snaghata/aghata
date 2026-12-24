import { changes, setTransportRunning, transport } from '../core/bridge.js?h=680d3db0c957a147';
import { resetClock } from '../core/clock.js?h=f308c7178a31a26e';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { sequenceState, startSequencer } from '../model/sequencer.js?h=ea171e9d3f20b8a5';
import { constrain } from './ball-body.js?h=214752e05a5a4f43';
import { resetPlayhead } from './playhead.js?h=8da2ef9a7837b9d1';

function returnToSavedPosition(ball){
 if(!ball.anchor)return;
 Object.assign(ball,ball.anchor);ball.returnElapsed=0;ball.bounceBoost=1;ball.squash=0;ball.squashVelocity=0;ball.edgeContacts={x:null,y:null};constrain(ball);
}

// Global PLAY: physics runs, and every synced function starts together from
// beat 0 of the master clock. Unsynced functions keep their own state.
function startGlobalPlay(){
 resetClock();setTransportRunning(true);
 for(const ball of ballState.balls){
  if(ball.playMode==='playhead'&&ball.settings.sync)resetPlayhead(ball);
  else if(ball.playMode==='hit'&&scene.looper.running&&scene.looper.sync&&ball.settings.loopEnabled)returnToSavedPosition(ball);
 }
 if(!sequenceState.seq.free)startSequencer(true);
 changes.field=true;
}

// Stop pauses the shared transport; the next PLAY restarts synced functions
// from the beginning.
function stopGlobalPlay(){setTransportRunning(false);}

function toggleGlobalPlay(){if(transport.running)stopGlobalPlay();else startGlobalPlay();}

// SAVE POS: the current position and velocity of every hit ball becomes the
// position the Position Looper returns to.
function saveLooperPositions(){
 for(const ball of ballState.balls)if(ball.playMode==='hit')ball.anchor={x:ball.x,y:ball.y,vx:ball.vx,vy:ball.vy};
}

function toggleLooper(){
 const looper=scene.looper;looper.running=!looper.running;
 const hits=ballState.balls.filter(ball=>ball.playMode==='hit');
 if(looper.running&&!hits.some(ball=>ball.settings.loopEnabled))for(const ball of hits)ball.settings.loopEnabled=true;
 if(looper.running)for(const ball of hits)ball.returnElapsed=0;
}

function toggleLooperSync(){scene.looper.sync=!scene.looper.sync;for(const ball of ballState.balls)ball.returnElapsed=0;}

export { startGlobalPlay, stopGlobalPlay, toggleGlobalPlay, saveLooperPositions, toggleLooper, toggleLooperSync };
