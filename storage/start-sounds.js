import { sounds } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { normalizeDrumKit } from '../audio/drum-kit.js?h=f53f73627fecb76b';
import { setBallSample } from '../audio/sample-files.js?h=078ae3af66a9ba33';
import { audioEvents } from '../core/bridge.js?h=680d3db0c957a147';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { applyDrumKit, loadDrumKit } from './drum-kits.js?h=5d36a5e282962b1a';
import { applyInstrumentPreset, loadInstrumentPreset, readPresets } from './presets.js?h=77d38f956d84b730';
import { defaultSampler } from './defaults.js?h=af0f743030d3da9b';
import { listLibraryKits, listLibrarySamples, readLibraryKit, readLibrarySample } from './sample-library.js?h=6a1a810813ef8108';
import { listSamulisSounds, readSamulisKit, readSamulisPreset, readSamulisSample } from './samulis-sounds.js?h=1d8ff28f13174723';

// An app that opens with an empty drawing gets a random sampler sound and a
// random drum kit from both boxes (KAARNA's own and SAMULI's). Only a sound
// that is still in a box, and unedited, gives way: a recording, an edited
// sound or an own file that was never saved stays.
const STORAGE='aghata-start-sounds-v1';

// Rounded: Safari reads the artwork's envelope a hair differently each time.
const text=value=>JSON.stringify(value,(key,v)=>typeof v==='number'?Math.round(v*1000)/1000:v);
const signature={sample:sound=>text([sound.sampleName,sound.sampler]),drum:sound=>text(sound.drum)};
const loaded={sample:sound=>Boolean(sound.sample),drum:sound=>sound.drumSamples.some(Boolean)};

function earlier(){try{return JSON.parse(localStorage.getItem(STORAGE))||{};}catch{return {};}}

function remember(values){try{localStorage.setItem(STORAGE,JSON.stringify({...earlier(),...values}));}catch{}}

// A preset from an earlier start must not leave its settings on this sample.
function plainSample(ball,buffer,name){
 if(!buffer)return null;
 sounds[ball].sampler=defaultSampler();sounds[ball].name='';return setBallSample(ball,buffer,name);
}

// The rows of both boxes: name and kind, how to load one, and for a kit the
// settings it has right after loading.
async function choices(type){
 const own=job=>job.catch(()=>[]),samuli=await listSamulisSounds();
 if(type==='drum')return [
  ...(await own(listLibraryKits())).map(kit=>({name:kit.name,kit:()=>readLibraryKit(kit.id),load:ball=>loadDrumKit(ball,kit.id)})),
  ...samuli.filter(e=>e.type==='kit').map(e=>({name:e.name,kit:()=>readSamulisKit(e),load:async ball=>applyDrumKit(ball,await readSamulisKit(e))}))];
 return [
  ...readPresets().filter(p=>p.sound?.type==='sample').map(p=>({name:p.name,load:ball=>loadInstrumentPreset(ball,p.name)})),
  ...(await own(listLibrarySamples())).filter(e=>e.kind!=='recorded').map(e=>({name:e.name,plain:true,load:async ball=>plainSample(ball,await readLibrarySample(e.id),e.name)})),
  ...samuli.filter(e=>e.type==='preset'&&e.soundType==='sample').map(e=>({name:e.name,load:async ball=>{const {entry,sampleBytes}=await readSamulisPreset(e);return applyInstrumentPreset(ball,entry,sampleBytes);}})),
  ...samuli.filter(e=>e.type==='sample').map(e=>({name:e.name,plain:true,load:async ball=>plainSample(ball,await readSamulisSample(e),e.name)}))];
}

async function untouched(type,sound,list){
 if(earlier()[type]===signature[type](sound))return true;
 if(type==='sample')return !sound.name&&list.some(row=>row.plain&&row.name===sound.sampleName)&&text(sound.sampler)===text(defaultSampler());
 for(const row of list)if(row.name===sound.drum.name){
  const data=await row.kit().catch(()=>null);
  if(data&&text(normalizeDrumKit({...data.kit,name:data.name}))===text(sound.drum))return true;
 }
 return false;
}

async function loadRandom(type){
 const ball=sounds.findIndex(sound=>sound.type===type);if(ball<0)return;
 const sound=sounds[ball],before=signature[type](sound);
 const list=await choices(type);
 if(loaded[type](sound)&&!await untouched(type,sound,list))return;
 // A file that does not open is passed over.
 for(let tries=0;tries<4&&list.length;tries++){
  const [row]=list.splice(Math.floor(Math.random()*list.length),1);
  if(sound.type!==type||signature[type](sound)!==before)return;
  try{if(!await row.load(ball)||!loaded[type](sound))continue;}catch{continue;}
  remember({[type]:signature[type](sound)});
  audioEvents.instrumentChanged();return;
 }
}

async function loadStartSounds(){
 if(scene.banks.some(shapes=>shapes?.length))return;
 // The ball order before 36k: the synth moves to ball 2, the sampler to 1.
 if(!earlier().order&&sounds.map(s=>s.type).join()==='synth,sample,drum'){[sounds[0],sounds[1]]=[sounds[1],sounds[0]];audioEvents.instrumentChanged();}
 remember({order:true});
 await Promise.all([loadRandom('sample'),loadRandom('drum')]);
}

export { loadStartSounds };
