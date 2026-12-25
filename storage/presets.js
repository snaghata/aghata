import { silenceBall } from '../audio/engine.js?h=d3fe72546b87d01a';
import { normalizeEnvelope } from '../audio/envelope.js?h=7a615115ef94fbcc';
import { makeSamplerSettings, makeSound, readInstrument } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { updateSamplerSound } from '../audio/sampler.js?h=606b3dcdfc9bfca5';
import { decodeSampleBytes, normalizeSample, sampleWav } from '../audio/wav.js?h=9b5c3663a114006f';
import { audioEvents } from '../core/bridge.js?h=680d3db0c957a147';
import { clamp, clone } from '../core/constants.js?h=cac072f25f71f353';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { serializeSounds } from './sounds.js?h=af9ae7a8b26a3a16';

function openSampleStore(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('aghata-samples-v1',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('samples');
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
}

async function sampleStore(mode,action){
 const db=await openSampleStore();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('samples',mode),request=action(tx.objectStore('samples'));
  tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('storage aborted'));
 });}finally{db.close();}
}

function storePresetSample(name,buffer){return sampleStore('readwrite',store=>buffer?store.put(sampleWav(buffer),name):store.delete(name));}

function readPresetSample(name){return sampleStore('readonly',store=>store.get(name));}

const PRESET_STORAGE='aghata-instrument-presets-v1';

function readPresets(){try{return JSON.parse(localStorage.getItem(PRESET_STORAGE)||'[]');}catch{return [];}}

// The ball's current sound as a preset entry (without its sample).
function presetEntry(ball,name,gate){const {drum,drumWavs,...sound}=serializeSounds()[ball];return {name,sound,gate,created:Date.now()};}

// Stores an entry under its name and type, replacing an older one; a sampler
// sound's audio (an AudioBuffer, or WAV bytes) goes to the sample store.
async function addInstrumentPreset(entry,sample){
 if(entry.sound.type==='sample'){
  const bytes=sample instanceof ArrayBuffer?sample:ArrayBuffer.isView(sample)?sample.buffer.slice(sample.byteOffset,sample.byteOffset+sample.byteLength):null;
  const buffer=bytes?await decodeSampleBytes(bytes):sample;
  await storePresetSample(entry.name,buffer||null);
 }
 const presets=readPresets().filter(p=>p.name!==entry.name||p.sound?.type!==entry.sound.type);
 presets.push({...entry,created:entry.created||Date.now()});localStorage.setItem(PRESET_STORAGE,JSON.stringify(presets));
}

async function saveInstrumentPreset(ball,name,gate){
 const entry=presetEntry(ball,name,gate);readInstrument(ball).name=name;
 await addInstrumentPreset(entry,entry.sound.type==='sample'?readInstrument(ball).sample:null);
}

async function loadInstrumentPreset(ball,name){
 const sound=readInstrument(ball),entry=readPresets().find(p=>p.name===name&&p.sound?.type===sound.type);
 if(!entry)return false;
 return applyInstrumentPreset(ball,entry,entry.sound.type==='sample'?await readPresetSample(name):null);
}

// Also used for SAMULIS SOUNDS presets, whose sample comes with the file.
async function applyInstrumentPreset(ball,entry,sampleBytes){
 const sound=readInstrument(ball),name=entry.name;
 if(!entry.sound||entry.sound.type!==sound.type)return false;
 const buffer=entry.sound.type==='sample'&&sampleBytes?await decodeSampleBytes(sampleBytes):null;
 silenceBall(ball);
 if(entry.sound.type==='sample'){
  sound.sample=buffer?normalizeSample(buffer):null;sound.sampleName=entry.sound.sampleName||'';
  sound.sampler={...makeSamplerSettings(),...clone(entry.sound.sampler||{})};sound.sampler.env=normalizeEnvelope(sound.sampler.env);
  audioEvents.resetViewport(ball);updateSamplerSound(ball,'lfoRate');updateSamplerSound(ball,'lfoWave');
 }else{
  const {sample,sampler,sampleName,drum,drumSamples}=sound;
  Object.assign(sound,makeSound(),clone(entry.sound),{sample,sampler,sampleName,drum,drumSamples});sound.env=normalizeEnvelope(sound.env);
 }
 ballState.balls[ball].settings.gate=clamp(entry.gate??420,10,10000);sound.name=name;
 return true;
}

// Removes one saved sound (name and type); a sampler sound's WAV goes too.
async function deleteInstrumentPreset(name,type){
 localStorage.setItem(PRESET_STORAGE,JSON.stringify(readPresets().filter(p=>!(p.name===name&&p.sound?.type===type))));
 if(type==='sample'&&!readPresets().some(p=>p.name===name&&p.sound?.type==='sample'))await storePresetSample(name,null);
}

export { addInstrumentPreset, presetEntry, deleteInstrumentPreset, saveInstrumentPreset, loadInstrumentPreset, applyInstrumentPreset, openSampleStore, sampleStore, storePresetSample, readPresetSample, PRESET_STORAGE, readPresets };
