import { normalizeDrumKit } from '../audio/drum-kit.js?h=f53f73627fecb76b';
import { silenceBall } from '../audio/engine.js?h=88ebcc54be4c89e4';
import { normalizeEnvelope } from '../audio/envelope.js?h=7a615115ef94fbcc';
import { factorySampler, makeSound, sounds } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { updateSamplerSound } from '../audio/sampler.js?h=606b3dcdfc9bfca5';
import { changes, music } from '../core/bridge.js?h=680d3db0c957a147';
import { ballAppearance, setBallAppearance } from '../model/ball-appearance.js?h=0ff5469020a4ef90';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { normalizeLoopSettings } from '../model/timing.js?h=9eebb925a2d246d4';
import { clearPairContacts, constrain } from '../physics/ball-body.js?h=7bbda63c5e1120d1';
import { currentColors, saveTheme, setColors } from './preferences.js?h=7a6f949326b115bf';
import { resetPlayhead, setBallPlayMode } from '../physics/playhead.js?h=3e5fef22a7f5df21';
import { releasePlayheadContacts } from '../physics/playhead-notes.js?h=5df397da5ee2ec47';

// The user's own defaults (Aghata menu, DEFAULTS): settings only, never audio
// or anything that belongs to one sample or drawing. Used when the app starts
// without a project and by NEW; opening a project, sound or kit ignores them.
// A category that was never saved keeps the factory settings.
const STORAGE='aghata-defaults-v1';
const SAMPLE_REGION=['start','end','length'],SOUND_ONLY=['type','name','sample','sampleName','sampler','drum','drumSamples'];
const copy=value=>JSON.parse(JSON.stringify(value));
const omit=(object,keys)=>Object.fromEntries(Object.entries(object).filter(([key])=>!keys.includes(key)));

function readDefaults(){try{const saved=JSON.parse(localStorage.getItem(STORAGE)||'{}');return saved&&typeof saved==='object'?saved:{};}catch{return {};}}

// Values of the saved object that have the template's type; the rest stay.
function accept(template,saved){
 const result={};
 for(const [key,value] of Object.entries(template)){
  const own=saved?.[key];if(typeof own!==typeof value||Array.isArray(own)!==Array.isArray(value))continue;
  if(typeof own==='number'&&!Number.isFinite(own))continue;
  if(Array.isArray(value)&&typeof value[0]==='number'&&(own.length!==value.length||!own.every(Number.isFinite)))continue;
  result[key]=copy(own);
 }
 if(result.env)result.env=normalizeEnvelope(result.env);
 return result;
}

// The selected ball's instrument, or the first ball that plays this one.
function sourceBall(type){
 const selected=ballState.selectedBall;if(sounds[selected].type===type)return selected;
 const other=sounds.findIndex(sound=>sound.type===type);return other<0?selected:other;
}

const collect={
 sampler(){const ball=sourceBall('sample');return {settings:omit(sounds[ball].sampler,SAMPLE_REGION),gate:ballState.balls[ball].settings.gate};},
 synth(){const ball=sourceBall('synth');return {settings:omit(sounds[ball],SOUND_ONLY),gate:ballState.balls[ball].settings.gate};},
 drum(){const kit=sounds[sourceBall('drum')].drum;return {layers:kit.layers,slots:kit.slots.map(slot=>omit(slot,['name','gated',...SAMPLE_REGION]))};},
 colors:currentColors,
 // The gate is an instrument setting (SAMPLER and SYNTH panels).
 balls(){return ballState.balls.map((ball,i)=>({settings:omit(ball.settings,['gate']),enabled:ball.enabled,playMode:ball.playMode,batMode:ball.batMode,pathMode:ball.pathMode,noteMode:ball.noteMode,appearance:ballAppearance[i]}));}
};

function saveDefaults(category){
 const saved=readDefaults();saved[category]=copy(collect[category]());
 localStorage.setItem(STORAGE,JSON.stringify(saved));
}

// Sampler settings for a bare sample: the factory's with the user's on top.
function defaultSampler(){const base=factorySampler();return Object.assign(base,accept(omit(base,SAMPLE_REGION),readDefaults().sampler?.settings));}

function setGate(type,gate){if(Number.isFinite(gate))sounds.forEach((sound,i)=>{if(sound.type===type)ballState.balls[i].settings.gate=Math.max(10,Math.min(10000,gate));});}

function applyBalls(saved){
 const choice=(value,choices,fallback)=>choices.includes(value)?value:fallback;
 ballState.balls.forEach((ball,i)=>{
  const own=saved[i];if(!own||typeof own!=='object')return;
  Object.assign(ball.settings,accept(omit(ball.settings,['gate']),own.settings));normalizeLoopSettings(ball.settings,ball.settings);
  ball.batMode=choice(own.batMode,['off','bat','bat+','pin'],ball.batMode);ball.pathMode=choice(own.pathMode,['loop','forward','pingpong'],ball.pathMode);
  ball.noteMode=choice(own.noteMode,['trigger','gate'],ball.noteMode);setBallAppearance(i,own.appearance);
  setBallPlayMode(i,choice(own.playMode,['hit','playhead'],ball.playMode));
  if(own.enabled===false){releasePlayheadContacts(ball);clearPairContacts(ball);silenceBall(i);}
  ball.enabled=own.enabled!==false;
  if(ball.playMode==='playhead')resetPlayhead(ball);constrain(ball);music.setBallVolume?.(i);
 });
 changes.field=changes.balls=true;
}

// Loaded samples keep their audio, name and region; only settings change.
function applyDefaults(){
 const saved=readDefaults();
 if(Array.isArray(saved.balls))applyBalls(saved.balls);
 if(saved.sampler||saved.synth||saved.drum)sounds.forEach((_,i)=>silenceBall(i));
 if(saved.sampler){
  sounds.forEach((sound,i)=>{Object.assign(sound.sampler,accept(omit(sound.sampler,SAMPLE_REGION),saved.sampler.settings));if(sound.type==='sample')sound.name='';updateSamplerSound(i,'lfoRate');updateSamplerSound(i,'lfoWave');});
  setGate('sample',saved.sampler.gate);
 }
 if(saved.synth){
  const template={...omit(makeSound(),SOUND_ONLY),wave1Edited:true,wave2Edited:true,envEdited:true};
  for(const sound of sounds){
   for(const key of ['wave1Edited','wave2Edited','envEdited'])delete sound[key];
   Object.assign(sound,accept(template,saved.synth.settings));if(sound.type==='synth')sound.name='';
  }
  setGate('synth',saved.synth.gate);
 }
 if(saved.drum)for(const sound of sounds){
  const own=normalizeDrumKit({layers:saved.drum.layers,slots:saved.drum.slots});
  sound.drum.layers=own.layers;sound.drum.slots.forEach((slot,k)=>{const {tuning,volume,env}=own.slots[k];Object.assign(slot,{tuning,volume,env});delete slot.gated;});
 }
}

// Only NEW takes the user's own palette: at start-up the colours last used on
// this device stay.
function applyDefaultColors(){const saved=readDefaults().colors;if(saved&&typeof saved==='object'){setColors(saved);saveTheme();}}

export { applyDefaults, applyDefaultColors, defaultSampler, saveDefaults };
