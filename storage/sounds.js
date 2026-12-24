import { resumeAudio } from '../audio/context.js?h=c35d209509450bc6';
import { drumSharedSlots, normalizeDrumKit, restoreDrumSharing } from '../audio/drum-kit.js?h=f53f73627fecb76b';
import { normalizeEnvelope } from '../audio/envelope.js?h=7a615115ef94fbcc';
import { makeSamplerSettings, makeSound, sounds } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { updateSamplerSound } from '../audio/sampler.js?h=fa78205b5d63d4c7';
import { base64ToBytes, bytesToBase64, decodePcmWave, normalizeSample, sampleWav } from '../audio/wav.js?h=9b5c3663a114006f';
import { audioEvents, music } from '../core/bridge.js?h=680d3db0c957a147';

// Projects embed every sample they use (sampler and all DRUM slots), so a
// project opens identically even if the global library later changes.
// A buffer shared by SLICE slots is embedded once; drumShared points the
// other slots at it (older readers see those slots as empty, not broken).
function serializeDrumSamples(drumSamples){
 const shared=drumSharedSlots(drumSamples);
 return {drumWavs:drumSamples.map((buffer,slot)=>buffer&&shared?.[slot]==null?bytesToBase64(sampleWav(buffer)):null),...(shared?{drumShared:shared}:{})};
}

function serializeSounds(includeSamples=false){
 return sounds.map(p=>{const {sample,drumSamples,...data}=p;return {...data,...(includeSamples&&sample?{sampleWav:bytesToBase64(sampleWav(sample))}:{}),...(includeSamples&&drumSamples.some(Boolean)?serializeDrumSamples(drumSamples):{})};});
}

function decodeWav(encoded){return encoded?normalizeSample(decodePcmWave(resumeAudio(),base64ToBytes(encoded))):null;}

// Decode and normalize before touching the running instrument. A corrupt
// sampler payload must not leave the project half loaded. Legacy missing
// DRUM slots remain empty, including individual damaged embedded drum WAVs.
// saved: {sample,drumSamples} already decoded (autosave), instead of WAVs.
function prepareSound(p,saved=null){
 const {sampleWav:encoded,sampler,drum,drumWavs,drumShared,...data}=p;
 const sample=saved?saved.sample:decodeWav(encoded),sound={...makeSound(),...data,sample};
 sound.drum=normalizeDrumKit(drum);
 sound.drumSamples=saved?saved.drumSamples:restoreDrumSharing(Array.from({length:12},(_,slot)=>{try{return decodeWav(drumWavs?.[slot]);}catch{return null;}}),drumShared);
 if(!['synth','sample','drum'].includes(sound.type))sound.type='synth';
 sound.sampler={...makeSamplerSettings(),...sampler};
 sound.sampler.env=normalizeEnvelope(sound.sampler.env);sound.env=normalizeEnvelope(sound.env);
 return sound;
}

function applySound(i,sound){
 music.silenceBall(i);Object.assign(sounds[i],sound);
 audioEvents.resetViewport(i);updateSamplerSound(i,'lfoRate');updateSamplerSound(i,'lfoWave');
}

function prepareSounds(saved,buffers=null){return saved.slice(0,3).map((p,i)=>prepareSound(p,buffers?.[i]));}
function applyRestoredSounds(saved){saved.forEach((sound,i)=>applySound(i,sound));}

export { serializeSounds, prepareSounds, applyRestoredSounds };
