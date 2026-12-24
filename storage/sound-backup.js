import { LIBRARY_DB } from './sample-library.js?h=ad9de648c4edaad6';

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
   if(haveKits.some(e=>e.name===entry.name&&e.created===entry.created))continue;
   const {id,...rest}=entry;
   // Kits are found by name; a different kit with the same name keeps both.
   if(haveKits.some(e=>e.name===rest.name)){rest.name+=' 2';if(rest.kit)rest.kit.name=rest.name;}
   const newId=await done(k.add(rest));
   for(let slot=0;slot<12;slot++){const bytes=audio.get('kit:'+id+':'+slot);if(bytes)a.put(fromBase64(bytes),'kit:'+newId+':'+slot);}
   added.kits++;
  }
  await ready;
 }finally{library.close();}
 const presetDb=await openPresetDb();
 try{
  const tx=presetDb.transaction('samples','readwrite'),store=tx.objectStore('samples'),ready=finished(tx);
  const have=new Set(await done(store.getAllKeys()));
  for(const [key,bytes] of data.presetAudio||[])if(bytes&&!have.has(key))store.put(fromBase64(bytes),key);
  await ready;
 }finally{presetDb.close();}
 const local=data.localStorage||{};
 for(const [key,value] of Object.entries(local)){
  if(key===PRESET_STORAGE){
   let mine=[];try{mine=JSON.parse(localStorage.getItem(key)||'[]');}catch{}
   let theirs=[];try{theirs=JSON.parse(value||'[]');}catch{}
   for(const p of theirs)if(!mine.some(m=>m.name===p.name&&m.sound?.type===p.sound?.type)){mine.push(p);added.presets++;}
   localStorage.setItem(key,JSON.stringify(mine));
  }else if(localStorage.getItem(key)==null||key==='aghata-current')localStorage.setItem(key,value);
 }
 return added;
}

export { exportSounds, importSounds };
