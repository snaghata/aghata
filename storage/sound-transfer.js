import { drumSharedSlots } from '../audio/drum-kit.js?h=f53f73627fecb76b';
import { bytesToBase64, sampleWav } from '../audio/wav.js?h=9b5c3663a114006f';
import { addInstrumentPreset, deleteInstrumentPreset, readPresets, readPresetSample } from './presets.js?h=f640f2ada3064be9';
import { addLibrarySample, deleteLibraryKit, deleteLibrarySample, readLibraryKit, readLibrarySample, saveLibraryKit } from './sample-library.js?h=6a1a810813ef8108';
import { readSamulisKit, readSamulisPreset, readSamulisSample } from './samulis-sounds.js?h=1d8ff28f13174723';

// Moving sounds between KAARNAS SOUNDS (this device) and SAMULIS SOUNDS (the
// app's samulis/ folder). Only the Mac's local server (work/serve.py) can
// write the folder; the hosted app answers no to samulisWritable(), and there
// the menus offer no dragging or deleting of SAMULIS SOUNDS at all.
// Files: kits .aghatakit, presets "<name> (synth|sampler).aghatapreset", samples .wav.
const url=path=>new URL(path,document.baseURI);
let writable=null;

async function samulisWritable(){
 if(writable===null){try{const r=await fetch(url('__samulis/ping'),{method:'POST',cache:'no-store'});writable=r.ok&&(await r.json()).ok===true;}catch{writable=false;}}
 return writable;
}

function safeName(name){return String(name).replace(/[\\/:*?"<>|]+/g,'-').replace(/^\.+/,'').trim()||'sound';}

async function post(action,file,body){
 const r=await fetch(url(`__samulis/${action}?file=${encodeURIComponent(file)}`),{method:'POST',body,cache:'no-store'});
 const data=await r.json().catch(()=>({}));if(!r.ok||!data.ok)throw Error(data.error||'samulis write failed');return file;
}

function writeSamulisKit(name,kit,buffers){
 const shared=drumSharedSlots(buffers),wavs=buffers.map((buffer,slot)=>buffer&&shared?.[slot]==null?bytesToBase64(sampleWav(buffer)):null);
 const data={format:'aghata-kit',name,created:Date.now(),kit:JSON.parse(JSON.stringify({...kit,name})),...(shared?{shared}:{}),wavs};
 return post('save',`${safeName(name)}.aghatakit`,JSON.stringify(data));
}

// entry: {name,sound,gate}; sampleBytes: WAV bytes of a sampler sound.
function writeSamulisPreset(entry,sampleBytes){
 const data={format:'aghata-preset',name:entry.name,created:Date.now(),sound:entry.sound,gate:entry.gate,...(sampleBytes?{sample:bytesToBase64(sampleBytes)}:{})};
 return post('save',`${safeName(entry.name)} (${entry.sound?.type==='sample'?'sampler':'synth'}).aghatapreset`,JSON.stringify(data));
}

function writeSamulisSample(name,buffer){return post('save',`${safeName(name)}.wav`,sampleWav(buffer));}

function deleteSamulis(entry){return post('delete',entry.file);}

// own: {kind:'kit',id,name} | {kind:'preset',name,type} | {kind:'sample',id,name}.
async function moveToSamulis(own){
 if(!await samulisWritable())throw Error('SAMULIS SOUNDS can be written on the Mac only');
 if(own.kind==='kit'){const data=await readLibraryKit(own.id);if(!data)throw Error('missing');await writeSamulisKit(data.name,data.kit,data.buffers);await deleteLibraryKit(own.id);}
 else if(own.kind==='preset'){
  const entry=readPresets().find(p=>p.name===own.name&&p.sound?.type===own.type);if(!entry)throw Error('missing');
  const bytes=own.type==='sample'?await readPresetSample(own.name):null;
  await writeSamulisPreset(entry,bytes?(bytes instanceof ArrayBuffer?bytes:new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength)):null);await deleteInstrumentPreset(own.name,own.type);
 }else{const buffer=await readLibrarySample(own.id);if(!buffer)throw Error('missing');await writeSamulisSample(own.name,buffer);await deleteLibrarySample(own.id);}
}

// A SAMULIS entry ({file,type,name,...}) into this device's library (Mac only).
async function moveToKaarna(entry){
 if(!await samulisWritable())throw Error('SAMULIS SOUNDS can be moved on the Mac only');
 if(entry.type==='kit'){const data=await readSamulisKit(entry);await saveLibraryKit(data.name,data.kit,data.buffers);}
 else if(entry.type==='preset'){const {entry:preset,sampleBytes}=await readSamulisPreset(entry);await addInstrumentPreset(preset,sampleBytes);}
 else{const buffer=await readSamulisSample(entry);if(!buffer)throw Error('missing');await addLibrarySample({name:entry.name,kind:'saved',project:''},buffer);}
 await deleteSamulis(entry);return 'moved';
}

export { safeName, samulisWritable, writeSamulisKit, writeSamulisPreset, writeSamulisSample, deleteSamulis, moveToSamulis, moveToKaarna };
