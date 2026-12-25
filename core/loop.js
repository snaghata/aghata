import { audioRuntime } from '../audio/context.js?h=c35d209509450bc6';
import { readInstrument } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { enabled as diagnosticsEnabled, recordFrame } from './diagnostics.js?h=970b4265cc948b10';
import { advanceClock } from './clock.js?h=c7f69338a7e50b35';
import { updateSamplerPlayback } from '../audio/sampler.js?h=606b3dcdfc9bfca5';
import { changes, transport, uiUpdates } from './bridge.js?h=680d3db0c957a147';
import { loadSelectionControls } from '../editing/selection.js?h=218b92acbf94af28';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { sequenceState } from '../model/sequencer.js?h=657adca1bf33b45c';
import { rememberBallVisuals, setVisualBlend } from '../physics/visual-state.js?h=482f8ce1dc4c2ae4';
import { advancePhysics } from '../physics/simulation.js?h=5845b482ccfe36cf';
import { advanceTurtle } from '../physics/turtle.js?h=75b3069db189a8f5';
import { renderShapes } from '../render/field.js?h=910b5cfa35a6cbf9';
import { renderTurtle } from '../render/turtle.js?h=7d6c346c29fa1aa9';
import { viewState } from '../ui/session.js?h=2aaf0cef49ae6621';

let prev=0;

let acc=1/240;

let lastBank=scene.drawBank;

let lastStep=sequenceState.seq.step;

let lastAudio=null;

let audioDrift=0;

const STEP=1/120;

// Physics advances with the display's frame time, which is even from frame to
// frame. The Web Audio clock advances in coarse quanta (5 ms or more), so using
// it directly gave some frames one or three physics steps instead of two and
// fast objects juddered. The audio clock still leads: any drift between the two
// is folded back in gently, so musical time follows the audio output.
function frameDelta(t){
 const frame=Math.min(.05,Math.max(0,(t-(prev||t))/1000)),context=audioRuntime.context;prev=t;
 if(context?.state!=='running'){lastAudio=null;audioDrift=0;return frame;}
 const now=context.currentTime;
 if(lastAudio===null){lastAudio=now;audioDrift=0;acc=STEP/2;return frame;}
 audioDrift+=now-lastAudio-frame;lastAudio=now;
 // After a stall (hidden tab, long frame) the gap is dropped, not replayed.
 if(Math.abs(audioDrift)>.1)audioDrift=0;
 const correction=Math.max(-.001,Math.min(.001,audioDrift*.05));audioDrift-=correction;
 return Math.max(0,frame+correction);
}

function tick(t){
 const dt=frameDelta(t),start=diagnosticsEnabled?performance.now():0;
 let steps=0;
 if(transport.running){
  acc+=dt;
  while(acc>=STEP){rememberBallVisuals();advanceClock(STEP);advanceTurtle(STEP);advancePhysics(STEP);acc-=STEP;steps++;}
  // Draw between the last two steps: even motion whatever the step count.
  setVisualBlend(acc/STEP);
 }else{acc=STEP/2;setVisualBlend(1);}
 const physicsEnd=diagnosticsEnabled?performance.now():0;
 if(transport.running||changes.balls){changes.balls=false;uiUpdates.balls();}
 if(lastBank!==scene.drawBank||lastStep!==sequenceState.seq.step){
  if(lastBank!==scene.drawBank)loadSelectionControls();
  lastBank=scene.drawBank;lastStep=sequenceState.seq.step;changes.field=true;uiUpdates.sequence();uiUpdates.drawingSelection?.();
 }
 if(changes.field)renderShapes(viewState.current);
 renderTurtle(viewState.current);
 updateSamplerPlayback();
 if(viewState.current.mode==='advanced'&&readInstrument(ballState.selectedBall).type==='sample')uiUpdates.samplerWaveform(viewState.current);
 if(diagnosticsEnabled)recordFrame(t,physicsEnd-start,performance.now()-physicsEnd,steps,audioRuntime.activeVoiceCount);
 requestAnimationFrame(tick);
}

function startLoop(){requestAnimationFrame(tick);}

export { prev, acc, lastBank, lastStep, tick, startLoop };
