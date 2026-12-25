import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { updateDrumFilter } from './drum-filter.js?h=e291812d856652fe';
import { silenceBall } from './engine.js?h=88ebcc54be4c89e4';
import { MAX_RELEASE_START } from './envelope.js?h=7a615115ef94fbcc';
import { smoothWaveSeam, smoothWaveSpan } from './oscillator.js?h=bb458175414a7742';
import { sounds } from './patches.js?h=3fe9c8a8a1a37b76';
import { sampleMinimumWidth, setSampleBoundary, setSampleMove } from './sample-region.js?h=e1e26a0cb5fa6125';
import { normalizeEnvelope } from './envelope.js?h=7a615115ef94fbcc';
import { updateSamplerSound } from './sampler.js?h=606b3dcdfc9bfca5';
import { updateLiveSound } from './synth.js?h=1c46ea05a3fc9cec';

// UI parameters are expressed in the patch's native units. Only controls
// that supported live modulation in 32b update the active audio nodes.
function setSynthParameter(ball,key,value,live=true){
 sounds[ball][key]=value;
 if(live)updateLiveSound(ball,key);
}

// `span` gives the drawn index range; it is softened before the seam is joined.
function setSynthWaveform(ball,key,raw,span=null){
 const sound=sounds[ball];sound[key]=smoothWaveSeam(span?smoothWaveSpan(raw,span.from,span.to):raw);
 sound[key+'Edited']=true;updateLiveSound(ball,key);
}

// slot: the DRUM slot, or the octave for 'drumLayer'.
function editEnvelopePoint(ball,type,index,x,y,slot=0){
 if(index===0)return;
 const sound=sounds[ball],arr=type==='drum'?sound.drum.slots[slot].env:type==='drumLayer'?sound.drum.layers[slot].env:type==='sample'?sound.sampler.env:sound.env;
 if(index===4)arr[4].x=clamp(x,arr[3].x,1);
 else{
  const max=index===3?Math.min(MAX_RELEASE_START,arr[4].x):arr[index+1].x-.012;
  arr[index].x=clamp(x,arr[index-1].x+.012,max);
  if(index===2||index===3)arr[2].y=arr[3].y=clamp(y,0,1);
 }
 if(type==='synth')sound.envEdited=true;
}

function setSamplerParameter(ball,key,value,live=true){
 sounds[ball].sampler[key]=value;
 if(live)updateSamplerSound(ball,key);
}

function setSamplerKnob(ball,key,value){
 const s=sounds[ball].sampler;
 if(key==='move')setSampleMove(s,value);
 else if(key==='length')s.length=value/100;
 else if(key!=='gate')s[key]=value;
 updateSamplerSound(ball,key);
}

// A pencil gesture is anchored to its initial region; repeated moves must
// not accumulate rounding errors or change the loop's original boundary.
function editSampleSelection(ball,gesture,value){
 applySampleGesture(sounds[ball].sampler,gesture,value,ball);
 updateSamplerSound(ball,gesture.key);
}

// Shared by the sampler and the drum slots: source is a ball index or a buffer.
function applySampleGesture(s,gesture,value,source){
 Object.assign(s,{start:gesture.start,end:gesture.end,length:gesture.length});
 if(gesture.key==='move'){
  const width=gesture.end-gesture.start;
  s.start=clamp(gesture.start+value-gesture.origin,0,1-width);s.end=s.start+width;
 }else if(gesture.key==='paint'){
  // New region between the anchor and the pencil, to either side.
  const min=sampleMinimumWidth(source),anchor=clamp(gesture.origin,0,1),to=clamp(value,0,1);
  if(to>=anchor){s.start=Math.min(anchor,1-min);s.end=Math.max(to,s.start+min);}
  else{s.end=Math.max(anchor,min);s.start=Math.min(to,s.end-min);}
 }else setSampleBoundary(s,gesture.key,gesture.boundary+value-gesture.origin,source);
}

function setInstrumentType(ball,type){sounds[ball].type=type;silenceBall(ball);}

// DRUM: per-sample (slot) settings are shared by the three octaves; per-octave
// (layer) settings are tuning, reverse, the octave envelope and the filter (−1…1).
function setDrumSlotParameter(ball,slot,key,value){
 const s=sounds[ball].drum.slots[slot];
 if(key==='move')setSampleMove(s,value);
 else if(key==='length')s.length=clamp(value/100,0,1);
 else if(key==='tuning')s.tuning=clamp(value,-24,24);
 else if(key==='volume')s.volume=clamp(value,0,100);
 else if(key==='env')s.env=normalizeEnvelope(value);
}

function setDrumLayerParameter(ball,layer,key,value){
 const l=sounds[ball].drum.layers[layer];
 if(key==='tuning')l.tuning=clamp(value,-24,24);
 else if(key==='filter'){l.filter=clamp(value,-1,1);updateDrumFilter(ball,layer);}
 else if(key==='reverse')l.reverse=Boolean(value);
}

function editDrumSelection(ball,slot,gesture,value){
 const sound=sounds[ball];applySampleGesture(sound.drum.slots[slot],gesture,value,sound.drumSamples[slot]);
}

export { setSynthParameter, setSynthWaveform, editEnvelopePoint, setSamplerParameter, setSamplerKnob, editSampleSelection, applySampleGesture, setInstrumentType, setDrumSlotParameter, setDrumLayerParameter, editDrumSelection };
