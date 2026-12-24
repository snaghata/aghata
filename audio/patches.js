import { makeDrumKit } from './drum-kit.js?h=f53f73627fecb76b';
import { normalizeEnvelope } from './envelope.js?h=7a615115ef94fbcc';
import { secondWave, sineWave } from './oscillator.js?h=bb458175414a7742';

const makeSamplerSettings=()=>({
 start:0,end:1,length:0,reverse:false,tuning:0,lfoRate:4,lfoWave:0,lfoReset:false,
 lfoMove:0,lfoLength:0,lfoTune:0,envCut:0,envTune:0,cutoff:12000,resonance:.5,
 env:[{x:0,y:0},{x:.07,y:1},{x:.17,y:.8},{x:.72,y:.8},{x:1,y:0}]
});

const makeSound=()=>({type:'synth',wave1:sineWave(),wave2:secondWave(),oct1:0,oct2:0,level1:.7,level2:.25,noiseType:0,noiseLevel:0,noiseToCutoff:false,lfoRate:4,lfoWave:0,lfo1:0,lfo2:0,lfoCut:0,lfoRes:0,env1:0,env2:0,envCut:0,envLfo:0,detune:0,cutoff:12000,resonance:.5,env:[{x:0,y:0},{x:.07,y:1},{x:.17,y:.8},{x:.72,y:.8},{x:1,y:0}],sample:null,sampleName:'',sampler:makeSamplerSettings(),name:'',drum:makeDrumKit(),drumSamples:Array(12).fill(null)});

// Default channels: 1 sampler, 2 synth, 3 DRUM.
const DEFAULT_TYPES=['sample','synth','drum'];
const sounds=Array.from({length:3},(_,i)=>({...makeSound(),type:DEFAULT_TYPES[i]}));

// Read-only by convention: settings edits go through audio/parameters.js.
function readInstrument(ball){return sounds[ball];}

// The original waveform defaults come from actual SVG path sampling at boot.
// Store a separate copy for each instrument so drawing one cannot edit another.
let artworkEnvelope=null;

// A sampler as the app starts with it, with the artwork's envelope.
function factorySampler(){const s=makeSamplerSettings();if(artworkEnvelope)s.env=normalizeEnvelope(artworkEnvelope);return s;}

function initializeArtworkDefaults(points,wave1,wave2){
 artworkEnvelope=points;
 for(const sound of sounds){
  sound.env=normalizeEnvelope(points);sound.sampler.env=normalizeEnvelope(points);
  sound.wave1=wave1.slice();sound.wave2=wave2.slice();
 }
}

export { readInstrument, factorySampler, initializeArtworkDefaults, makeSamplerSettings, makeSound, sounds };
