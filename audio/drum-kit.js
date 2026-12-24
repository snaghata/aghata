import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { envelopeLevelAt, envelopeTiming, normalizeEnvelope } from './envelope.js?h=7a615115ef94fbcc';

// DRUM instrument state. Twelve sample slots (one per pitch class) are shared
// by the three keyboard octaves; each octave (LOW / MID / HIGH) has its own
// tuning, reverse, envelope and filter (−1 lowpass … 0 off … 1 highpass). Audio buffers live in
// sound.drumSamples (runtime only), never inside the serializable kit.
const DRUM_SLOTS=12,DRUM_LAYERS=3,DRUM_BASE=36;

const drumLayerNames=['LOW','MID','HIGH'];

// A sound: at once at full level, no fall, 0.1 s release. An octave: the same
// with the longest release, which changes nothing.
const defaultDrumEnvelope=[{x:0,y:0},{x:.012,y:1},{x:.1778,y:1},{x:.7467,y:1},{x:.784,y:0}];
const neutralDrumEnvelope=[{x:0,y:0},{x:.012,y:1},{x:.1778,y:1},{x:.7467,y:1},{x:1,y:0}];
// The default of kits before 36m.
const oldDrumEnvelope=[{x:0,y:0},{x:.0738,y:1},{x:.1778,y:.84},{x:.7467,y:.84},{x:1,y:0}];

function isNeutralDrumEnvelope(env){return env[1].x<=.0125&&env[2].y>=.999&&env[4].x-env[3].x>=.2532;}

function makeDrumLayer(){return {tuning:0,reverse:false,filter:0,env:normalizeEnvelope(neutralDrumEnvelope)};}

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

const sameEnvelope=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((p,i)=>Math.abs(p.x-b[i].x)<.002&&Math.abs(p.y-b[i].y)<.002);

function scaledDecay(env,scale){return normalizeEnvelope(env.map((p,i)=>i===2?{x:Math.min(env[3].x-.012,env[1].x+(p.x-env[1].x)*Math.sqrt(scale)),y:p.y}:p));}

// The old octave DECAY multiplied the decay time of every sound in its
// octave. The sounds are shared by the octaves, so one octave's multiplier
// goes into the sound envelopes and the others get the octave envelope whose
// product with them comes closest to the old level over time.
const MIGRATE_TIMES=Array.from({length:24},(_,i)=>.003*1000**(i/23));
function migrateDecay(kit,scales){
 if(scales.every(scale=>scale===1))return;
 const named=kit.slots.filter(s=>s.name),envs=[];
 for(const {env} of named)if(env[2].y<.999&&!envs.some(e=>sameEnvelope(e,env)))envs.push(env);
 if(!envs.length)return;
 const levels=env=>{const t=envelopeTiming(env);return MIGRATE_TIMES.map(time=>envelopeLevelAt({...t,now:0},time));};
 const targets=scales.map(scale=>envs.map(env=>{const t=envelopeTiming(env);return MIGRATE_TIMES.map(time=>envelopeLevelAt({...t,decay:t.decay*scale,now:0},time));}));
 const candidates=[{env:null,level:MIGRATE_TIMES.map(()=>1)}];
 for(let sustain=0;sustain<1;sustain+=.05)for(let i=0;i<10;i++){const env=normalizeEnvelope([{x:0,y:0},{x:.012,y:1},{x:.012+.03*1.4**i,y:sustain},{x:.7467,y:sustain},{x:1,y:0}]);candidates.push({env,level:levels(env)});}
 let best=null;
 for(const scale of new Set(scales)){
  const bases=envs.map(env=>levels(scaledDecay(env,scale)));let total=0;
  const layers=targets.map(wanted=>{
   let choice=null,neutral=null;
   for(const c of candidates){
    let error=0;for(let e=0;e<bases.length;e++)for(let t=0;t<c.level.length;t++)error+=(bases[e][t]*c.level[t]-wanted[e][t])**2;
    // The neutral envelope (first) stays unless another is clearly closer.
    if(!choice||error<choice.error&&error<neutral*.8)choice={error,env:c.env};
    neutral??=error;
   }
   total+=choice.error;return choice.env;
  });
  if(!best||total<best.total)best={total,scale,layers};
 }
 for(const slot of kit.slots)slot.env=scaledDecay(slot.env,best.scale);
 kit.layers.forEach((layer,i)=>{if(best.layers[i])layer.env=best.layers[i];});
}

function normalizeDrumKit(kit){
 const base=makeDrumKit(),source=kit&&typeof kit==='object'?kit:{};
 const number=(value,fallback,min,max)=>Number.isFinite(value)?clamp(value,min,max):fallback;
 base.name=typeof source.name==='string'?source.name:'';
 base.layers=base.layers.map((layer,i)=>{const l=source.layers?.[i]||{};return {tuning:number(l.tuning,0,-24,24),reverse:Boolean(l.reverse),filter:number(l.filter,0,-1,1),env:normalizeEnvelope(l.env||neutralDrumEnvelope)};});
 // Kits before 36m have an octave DECAY instead of the envelopes.
 const old=Boolean(source.layers?.some?.(l=>l&&!l.env&&Number.isFinite(l.decay)));
 base.slots=base.slots.map((slot,i)=>{
  const s=source.slots?.[i]||{},start=number(s.start,0,0,1),end=number(s.end,1,start,1);
  // An empty slot that still has the old default envelope gets the new one.
  const env=normalizeEnvelope(old&&!s.name&&sameEnvelope(s.env,oldDrumEnvelope)?defaultDrumEnvelope:s.env||defaultDrumEnvelope);
  return {name:typeof s.name==='string'?s.name:'',tuning:number(s.tuning,0,-24,24),volume:number(s.volume,100,0,100),start,end:end>start?end:1,length:number(s.length,0,0,1),env,...(s.gated===true||old&&s.name?{gated:true}:{})};
 });
 if(old)migrateDecay(base,source.layers.map(l=>number(l?.decay,100,10,400)/100));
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
 return {start:s.start,end:s.end,length:s.length,env:s.env,volume:s.volume/100,tuning:s.tuning+l.tuning,reverse:l.reverse,gated:s.gated===true,layerEnv:l.env};
}

export { isNeutralDrumEnvelope, DRUM_SLOTS, DRUM_LAYERS, DRUM_BASE, drumLayerNames, defaultDrumEnvelope, makeDrumLayer, makeDrumSlot, makeDrumKit, drumIndex, drumNote, normalizeDrumKit, drumVoiceSettings, drumShiftedIndex, drumSharedSlots, restoreDrumSharing };
