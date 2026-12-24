import { LIBRARY_DB } from './sample-library.js?h=6a1a810813ef8108';

// One file with every saved sound on this device: the sample library
// (samples, recordings, kits and their audio), instrument presets with their
// samples, and Aghata's local settings. Restoring adds what is missing, so a
// backup can be loaded into a device that already has its own sounds.
const PRESET_DB='aghata-samples-v1',PRESET_STORAGE='aghata-instrument-presets-v1',FORMAT='aghata-sounds';

function openDb(name,upgrade){
 return new Promise((resolve,reject)=>{const request=indexedDB.open(name,1);request.onupgradeneeded=()=>upgrade(request.result);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
}
const openLibraryDb=()=>openDb(LIBRARY_DB,db=>{db.createObjectStore('samples',{keyPath:'id',autoIncrement:true});db.createObjectStore('kits',{keyPath:'id',autoIncrement:true});db.createObjectStore('audio');});
const openPresetDb=()=>openDb(PRESET_DB,db=>db.createObjectStore('samples'));
const done=request=>new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
const finished=tx=>new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('storage aborted'));});

function toBase64(bytes){
 if(!bytes)return null;const view=ArrayBuffer.isView(bytes)?new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength):new Uint8Array(bytes);
 let text='';for(let i=0;i<view.length;i+=0x8000)text+=String.fromCharCode.apply(null,view.subarray(i,i+0x8000));return btoa(text);
}
function fromBase64(text){const raw=atob(text),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes.buffer;}

async function readStore(db,name){
 const tx=db.transaction(name,'readonly'),store=tx.objectStore(name);
 const [keys,values]=await Promise.all([done(store.getAllKeys()),done(store.getAll())]);return keys.map((key,i)=>[key,values[i]]);
}

async function exportSounds(){
 const library=await openLibraryDb(),presetDb=await openPresetDb();
 try{
  const samples=await readStore(library,'samples'),kits=await readStore(library,'kits'),audio=await readStore(library,'audio'),presetAudio=await readStore(presetDb,'samples');
  const local={};for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key.startsWith('aghata'))local[key]=localStorage.getItem(key);}
  return {format:FORMAT,version:1,created:new Date().toISOString(),
   samples:samples.map(([,v])=>v),kits:kits.map(([,v])=>v),audio:audio.map(([k,v])=>[k,toBase64(v)]),
   presetAudio:presetAudio.map(([k,v])=>[k,toBase64(v)]),localStorage:local};
 }finally{library.close();presetDb.close();}
}

// A name that is taken gets the next free number: "K", "K 2", "K 3".
function freeName(name,taken){let next=name;for(let n=2;taken.has(next);n++)next=`${name} ${n}`;return next;}
// The same sound, possibly numbered by an earlier restore.
function sameName(name,original){return name===original||name.startsWith(original+' ')&&/^\d+$/.test(name.slice(original.length+1));}

// Returns counts of what was added.
async function importSounds(data){
 if(data?.format!==FORMAT)throw Error('not a sound backup');
 const audio=new Map(data.audio||[]),added={samples:0,kits:0,presets:0};
 const library=await openLibraryDb();
 try{
  const tx=library.transaction(['samples','kits','audio'],'readwrite'),s=tx.objectStore('samples'),k=tx.objectStore('kits'),a=tx.objectStore('audio');
  const ready=finished(tx);
  const haveSamples=await done(s.getAll()),haveKits=await done(k.getAll());
  for(const entry of data.samples||[]){
   if(haveSamples.some(e=>e.name===entry.name&&e.created===entry.created))continue;
   const bytes=audio.get('sample:'+entry.id);if(!bytes)continue;
   const {id,...meta}=entry,newId=await done(s.add(meta));a.put(fromBase64(bytes),'sample:'+newId);added.samples++;
  }
  for(const entry of data.kits||[]){
   if(haveKits.some(e=>sameName(e.name,entry.name)&&e.created===entry.created))continue;
   const {id,...rest}=entry;
   // Kits are found by name; a different kit with the same name keeps both.
   const name=freeName(rest.name,new Set(haveKits.map(e=>e.name)));
   if(name!==rest.name){rest.name=name;if(rest.kit)rest.kit={...rest.kit,name};}
   const newId=await done(k.add(rest));haveKits.push(rest);
   for(let slot=0;slot<12;slot++){const bytes=audio.get('kit:'+id+':'+slot);if(bytes)a.put(fromBase64(bytes),'kit:'+newId+':'+slot);}
   added.kits++;
  }
  await ready;
 }finally{library.close();}
 const local=data.localStorage||{};
 await importPresets(local[PRESET_STORAGE],new Map(data.presetAudio||[]),added);
 for(const [key,value] of Object.entries(local))if(key!==PRESET_STORAGE&&(localStorage.getItem(key)==null||key==='aghata-current'))localStorage.setItem(key,value);
 return added;
}

// Presets are found by name and type, a sampler preset's WAV by name. A
// different sound under a taken name is added with a number.
async function importPresets(text,audio,added){
 let mine=[],theirs=[];
 try{mine=JSON.parse(localStorage.getItem(PRESET_STORAGE)||'[]');}catch{}
 try{theirs=JSON.parse(text||'[]');}catch{}
 const db=await openPresetDb();
 try{
  const stored=new Map(await readStore(db,'samples')),puts=[];
  const wav=p=>p.sound?.type!=='sample'?null:toBase64(stored.get(p.name));
  for(const entry of theirs){
   const type=entry.sound?.type,bytes=type==='sample'?audio.get(entry.name)||null:null,content=JSON.stringify([entry.sound,entry.gate]);
   const same=mine.filter(p=>p.sound?.type===type&&sameName(p.name,entry.name));
   if(same.some(p=>JSON.stringify([p.sound,p.gate])===content&&wav(p)===bytes))continue;
   const name=freeName(entry.name,new Set(same.map(p=>p.name)));
   if(bytes){const raw=fromBase64(bytes);stored.set(name,raw);puts.push([raw,name]);}
   mine.push({...entry,name});added.presets++;
  }
  // Audio first: a full storage must not leave presets without their sample.
  const tx=db.transaction('samples','readwrite'),store=tx.objectStore('samples'),ready=finished(tx);
  for(const [raw,name] of puts)store.put(raw,name);
  await ready;
 }finally{db.close();}
 if(added.presets)localStorage.setItem(PRESET_STORAGE,JSON.stringify(mine));
}

export { exportSounds, importSounds };
