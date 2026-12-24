import { music } from '../core/bridge.js?h=680d3db0c957a147';
import { W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { ballState } from './balls.js?h=7b3601d915f3b083';
import { scene } from './scene.js?h=d219b17088bd9ddc';

function normalizeScale(notes){
 const pitches=Array.isArray(notes)?[...new Set(notes.filter(n=>Number.isInteger(n)&&n>=0&&n<12))].sort((a,b)=>a-b):[];
 return pitches.length?pitches:Array.from({length:12},(_,i)=>i);
}

function quantizeNote(note){
 const pitches=scene.scale;if(pitches.length===12)return note;
 for(let distance=0;distance<=12;distance++){
  const lower=note-distance,upper=note+distance;
  if(pitches.includes(((lower%12)+12)%12))return lower;
  if(pitches.includes(((upper%12)+12)%12))return upper;
 }
 return note;
}

// MIDI-style loudness of a wall's note, 0–127.
function wallVelocity(shape){return clamp(shape.velocity??100,0,127);}

// Reused per call: the voice reads it synchronously.
const hitOptions={octave:0,pan:0};

// Hit balls pan by the actual contact point's horizontal field position.
function ballHit(i,shape,volume=1,x=null){if(shape.material==='poop'){music.turtleSound('kak',volume);return;}if(shape.material==='mute')return;const ball=ballState.balls[i];hitOptions.octave=ball.settings.octave;hitOptions.pan=clamp(((x??ball.x)/W)*2-1,-1,1);music.noteOn(i,shape.note+ball.settings.octave*12,wallVelocity(shape)/127,ball.settings.gate,false,1,hitOptions);}

export { normalizeScale, quantizeNote, wallVelocity, ballHit };
