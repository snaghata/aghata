import { audioRuntime } from '../audio/context.js?h=c35d209509450bc6';
import { readInstrument } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { enabled as diagnosticsEnabled, recordFrame } from './diagnostics.js?h=970b4265cc948b10';
import { advanceClock } from './clock.js?h=f308c7178a31a26e';
import { updateSamplerPlayback } from '../audio/sampler.js?h=606b3dcdfc9bfca5';
import { changes, transport, uiUpdates } from './bridge.js?h=680d3db0c957a147';
import { loadSelectionControls } from '../editing/selection.js?h=b8d09e1f946dae62';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { sequenceState } from '../model/sequencer.js?h=ea171e9d3f20b8a5';
import { rememberBallVisuals, setVisualBlend } from '../physics/visual-state.js?h=30e374921225b406';
import { advancePhysics } from '../physics/simulation.js?h=9d1f556ddae87407';
import { advanceTurtle } from '../physics/turtle.js?h=b5b6aaf0a28b84fe';
import { renderShapes } from '../render/field.js?h=84e5a8e86a0921f1';
import { renderTurtle } from '../render/turtle.js?h=95ebf0c04d80d2c7';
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
