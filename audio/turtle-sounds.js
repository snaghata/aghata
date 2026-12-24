import { audioRuntime, resumeAudio } from './context.js?h=c35d209509450bc6';
import { decodePcmWave } from './wav.js?h=9b5c3663a114006f';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { preferences } from '../model/preferences.js?h=d40609dfaa13c3c5';

const turtleAudio=new Map();

const turtleMasters=new Map();

const ROUSK_SAMPLES=['rousk1','rousk2','rousk3','rousk4','rousk5'];
// Footsteps, one sample per leg (assets/kilpikonna/kave1–4.wav), one shared volume.
const KAVE_SAMPLES=['kave1','kave2','kave3','kave4'];

let rouskOrder=[];

let previousRousk=null;

function setRouskChoice(value){
 const choice=ROUSK_SAMPLES.includes(value)?value:'random';
 if(preferences.rouskChoice!==choice){preferences.rouskChoice=choice;rouskOrder=[];}
}

function chooseRouskSample(){
 if(preferences.rouskChoice!=='random'){
  previousRousk=preferences.rouskChoice;
  return previousRousk;
 }
 // Shuffle all five before each cycle, avoiding the same sample twice
 // in succession even across the boundary between two cycles.
 if(!rouskOrder.length){
  rouskOrder=ROUSK_SAMPLES.slice();
  for(let i=rouskOrder.length-1;i>0;i--){
   const j=Math.floor(Math.random()*(i+1));
   [rouskOrder[i],rouskOrder[j]]=[rouskOrder[j],rouskOrder[i]];
  }
  if(rouskOrder[0]===previousRousk)
   [rouskOrder[0],rouskOrder[1]]=[rouskOrder[1],rouskOrder[0]];
 }
 previousRousk=rouskOrder.shift();
 return previousRousk;
}

function turtleMaster(kind,context){let master=turtleMasters.get(kind);if(!master){master=context.createGain();master.gain.value=preferences.turtleVolumes[kind]??1;master.connect(context.destination);turtleMasters.set(kind,master);}return master;}

function updateTurtleVolume(kind){const master=turtleMasters.get(kind);if(master&&audioRuntime.context)master.gain.setTargetAtTime(preferences.turtleVolumes[kind],audioRuntime.context.currentTime,.015);}

function loadTurtleSound(kind){
 const context=audioRuntime.context;if(!context)return Promise.resolve(null);
 const previous=turtleAudio.get(kind),now=performance.now();
 if(previous?.buffer)return Promise.resolve(previous.buffer);
 if(previous?.pending)return previous.pending;
 if(previous?.failedAt&&now-previous.failedAt<500)return Promise.resolve(null);
 const entry={buffer:null,pending:null,failedAt:0};turtleAudio.set(kind,entry);
 entry.pending=fetch(`assets/kilpikonna/${kind}.wav`,{cache:'no-store'}).then(response=>{if(!response.ok)throw Error('sample unavailable');return response.arrayBuffer();})
  .then(bytes=>context.decodeAudioData(bytes.slice(0)).catch(()=>decodePcmWave(context,bytes)))
  .then(buffer=>{entry.buffer=buffer;return buffer;}).catch(()=>{entry.failedAt=performance.now();return null;}).finally(()=>{entry.pending=null;});
 return entry.pending;
}

function playTurtleSound(kind,volume=1){
 const group=KAVE_SAMPLES.includes(kind)?'kave':kind;
 if(!['kak','rousk','kave'].includes(group)||preferences.turtleVolumes[group]===0)return Promise.resolve(null);
 const context=resumeAudio();if(!context)return Promise.resolve(null);
 const sample=kind==='rousk'?chooseRouskSample():kind;
 const play=buffer=>{
  if(!buffer||context.state!=='running')return null;
  const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;gain.gain.value=(group==='kak'?.7:group==='kave'?.35:.4)*clamp(volume,0,1);
  source.connect(gain).connect(turtleMaster(group,context));source.onended=()=>{source.disconnect();gain.disconnect();};source.start();return source;
 };
 const available=turtleAudio.get(sample)?.buffer;
 if(available&&context.state==='running')return Promise.resolve(play(available));
 return loadTurtleSound(sample).then(buffer=>{if(!buffer)return null;if(context.state==='running')return play(buffer);return context.resume().then(()=>play(buffer)).catch(()=>null);});
}

export { turtleAudio, turtleMasters, ROUSK_SAMPLES, KAVE_SAMPLES, rouskOrder, previousRousk, setRouskChoice, chooseRouskSample, turtleMaster, updateTurtleVolume, loadTurtleSound, playTurtleSound };
