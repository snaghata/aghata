import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';

// Shared musical timeline. It advances with the fixed physics step, whose time
// source is the display frame time kept in step with the Web Audio clock (core/loop.js), so the Position Looper,
// playheads and sequencer read one beat position and cannot drift apart.
// Tempo changes alter only the rate of advance, never the position.
const clock={beats:0,previous:0};

function advanceClock(dt){clock.previous=clock.beats;clock.beats+=dt*scene.tempo/60;}

function resetClock(){clock.beats=clock.previous=0;}

// True when this step crossed a multiple of `period` beats.
function crossedBeat(period){return period>0&&Math.floor(clock.beats/period+1e-9)>Math.floor(clock.previous/period+1e-9);}

function beatPhase(period){return period>0?((clock.beats/period)%1+1)%1:0;}

// The next grid line strictly after the current position.
function nextGridBeat(period){return period>0?(Math.floor(clock.beats/period+1e-9)+1)*period:clock.beats;}

export { clock, advanceClock, resetClock, crossedBeat, beatPhase, nextGridBeat };
