import { sounds } from './patches.js?h=3fe9c8a8a1a37b76';
import { decodeSampleBytes, normalizeSample } from './wav.js?h=9b5c3663a114006f';
import { audioEvents, music } from '../core/bridge.js?h=680d3db0c957a147';

function setBallSample(i,buffer,name='sample.wav',reset=true){
 if(!buffer||!buffer.length)return null;
 music.silenceBall(i);
 const sound=sounds[i];sound.sample=normalizeSample(buffer);sound.sampleName=name;sound.type='sample';
 if(reset){Object.assign(sound.sampler,{start:0,end:1,length:0});audioEvents.resetViewport(i);}
 return sound.sample;
}

// Places a decoded buffer in one DRUM slot; the slot's playback window resets.
function setDrumSample(i,slot,buffer,name='sample'){
 const sound=sounds[i];
 if(!buffer||!buffer.length){sound.drumSamples[slot]=null;sound.drum.slots[slot].name='';return null;}
 const sample=normalizeSample(buffer),s=sound.drum.slots[slot];
 sound.drumSamples[slot]=sample;s.name=String(name).replace(/\.[^.]+$/,'');Object.assign(s,{start:0,end:1,length:0});delete s.gated;
 audioEvents.resetViewport(i);return sample;
}

// SLICE: all twelve slots reference one normalized buffer; only their
// start/end windows differ (boundaries from audio/sample-analysis.js). Slot
// tuning, volume, ADSR and the octave settings are kept. Nothing is copied.
function sliceBaseName(name){return String(name||'sample').replace(/\.[^.]+$/,'').replace(/ \[\d+\]$/,'');}

function setDrumSlices(i,buffer,name,boundaries,normalized=false){
 if(!buffer||!buffer.length||boundaries?.length!==13)return null;
 music.silenceBall(i);
 const sound=sounds[i],sample=normalized?buffer:normalizeSample(buffer),base=sliceBaseName(name);
 sound.drum.slots.forEach((s,slot)=>{
  sound.drumSamples[slot]=sample;s.name=`${base} [${slot+1}]`;
  Object.assign(s,{start:boundaries[slot],end:boundaries[slot+1],length:0});delete s.gated;
 });
 audioEvents.resetViewport(i);return sample;
}

async function loadSample(i,file){
 const buffer=await decodeSampleBytes(await file.arrayBuffer());return setBallSample(i,buffer,file.name||'sample.wav');
}

export { setBallSample, setDrumSample, setDrumSlices, sliceBaseName, loadSample };
