import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { normalizeEnvelope } from './envelope.js?h=148278b7d92317e9';

// DRUM instrument state. Twelve sample slots (one per pitch class) are shared
// by the three keyboard octaves; each octave (LOW / MID / HIGH) has its own
// tuning, reverse and decay multiplier. Audio buffers live in
// sound.drumSamples (runtime only), never inside the serializable kit.
const DRUM_SLOTS=12,DRUM_LAYERS=3,DRUM_BASE=36;

const drumLayerNames=['LOW','MID','HIGH'];

const defaultDrumEnvelope=[{x:0,y:0},{x:.0738,y:1},{x:.1778,y:.84},{x:.7467,y:.84},{x:1,y:0}];

function makeDrumLayer(){return {tuning:0,reverse:false,decay:100};}

function makeDrumSlot(){return {name:'',tuning:0,volume:100,start:0,end:1,length:0,env:normalizeEnvelope(defaultDrumEnvelope)};}

function makeDrumKit(){return {name:'',layers:Array.from({length:DRUM_LAYERS},makeDrumLayer),slots:Array.from({length:DRUM_SLOTS},makeDrumSlot)};}

// The 36 note colours: pitch class picks the slot, the octave picks the layer.
function drumIndex(note){
 const n=Math.round(Number(note)||0);
 return {slot:((n%12)+12)%12,layer:clamp(Math.floor((n-DRUM_BASE)/12),0,DRUM_LAYERS-1)};
}

// A ball's octave setting shifts the layer relative to its default octave
// (+1 = 0 shift) and wraps LOW → MID → HIGH → LOW, so every setting stays playable.
const DRUM_OCTAVE_ORIGIN=1;
function drumShiftedIndex(note,octave){
 const index=drumIndex(note),shift=Math.round(Number(octave)||0)-DRUM_OCTAVE_ORIGIN;
 return {slot:index.slot,layer:(((index.layer+shift)%DRUM_LAYERS)+DRUM_LAYERS)%DRUM_LAYERS};
}

function drumNote(slot,layer){return DRUM_BASE+clamp(layer,0,2)*12+clamp(slot,0,11);}

function normalizeDrumKit(kit){
 const base=makeDrumKit(),source=kit&&typeof kit==='object'?kit:{};
 const number=(value,fallback,min,max)=>Number.isFinite(value)?clamp(value,min,max):fallback;
 base.name=typeof source.name==='string'?source.name:'';
 base.layers=base.layers.map((layer,i)=>{const l=source.layers?.[i]||{};return {tuning:number(l.tuning,0,-24,24),reverse:Boolean(l.reverse),decay:number(l.decay,100,10,400)};});
 base.slots=base.slots.map((slot,i)=>{
  const s=source.slots?.[i]||{},start=number(s.start,0,0,1),end=number(s.end,1,start,1);
  return {name:typeof s.name==='string'?s.name:'',tuning:number(s.tuning,0,-24,24),volume:number(s.volume,100,0,100),start,end:end>start?end:1,length:number(s.length,0,0,1),env:normalizeEnvelope(s.env||defaultDrumEnvelope)};
 });
 return base;
}

// SLICE slots share one buffer. Storage writes it once: shared[k] names the
// earlier slot holding slot k's audio (null when the slot has its own).
function drumSharedSlots(buffers){
 const shared=buffers.map((buffer,slot)=>{const first=buffer?buffers.indexOf(buffer):-1;return first>=0&&first<slot?first:null;});
 return shared.some(index=>index!==null)?shared:null;
}

function restoreDrumSharing(buffers,shared){
 if(!Array.isArray(shared))return buffers;
 return buffers.map((buffer,slot)=>{const from=shared[slot];return Number.isInteger(from)&&from>=0&&from<slot&&buffers[from]?buffers[from]:buffer;});
}

// Playback parameters for one trigger, combining sample and octave settings.
function drumVoiceSettings(kit,slot,layer){
 const s=kit.slots[slot],l=kit.layers[layer];
 return {start:s.start,end:s.end,length:s.length,env:s.env,volume:s.volume/100,tuning:s.tuning+l.tuning,reverse:l.reverse,decayScale:l.decay/100};
}

export { DRUM_SLOTS, DRUM_LAYERS, DRUM_BASE, drumLayerNames, defaultDrumEnvelope, makeDrumLayer, makeDrumSlot, makeDrumKit, drumIndex, drumNote, normalizeDrumKit, drumVoiceSettings, drumShiftedIndex, drumSharedSlots, restoreDrumSharing };
