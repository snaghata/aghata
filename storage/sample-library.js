import { drumSharedSlots, restoreDrumSharing } from '../audio/drum-kit.js?h=60cb442af62a91a3';
import { decodeSampleBytes, sampleWav } from '../audio/wav.js?h=d71b0d9e1fb84ec1';

// Global (not per project) library in IndexedDB. Metadata stores are read for
// lists; audio bytes live in their own store and are read only when a sample
// or kit is loaded, so the library is never held in memory as audio.
const LIBRARY_DB='aghata-library-v1';

function openLibrary(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(LIBRARY_DB,1);
  request.onupgradeneeded=()=>{const db=request.result;db.createObjectStore('samples',{keyPath:'id',autoIncrement:true});db.createObjectStore('kits',{keyPath:'id',autoIncrement:true});db.createObjectStore('audio');};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
}

async function libraryTransaction(stores,mode,action){
 const db=await openLibrary();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(stores,mode);let result;
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('storage aborted'));
  const fail=error=>{try{tx.abort();}catch{}reject(error);};
  try{Promise.resolve(action(Object.fromEntries(stores.map(name=>[name,tx.objectStore(name)])),value=>{result=value;})).catch(fail);}
  catch(error){fail(error);}
 });}finally{db.close();}
}

const requestValue=request=>new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});

// Sample entries: {id,name,kind:'saved'|'recorded',project,created}.
async function addLibrarySample(meta,buffer){
 const bytes=sampleWav(buffer);
 return libraryTransaction(['samples','audio'],'readwrite',async(s,done)=>{
  const id=await requestValue(s.samples.add({name:meta.name,kind:meta.kind||'saved',project:meta.project||'',created:Date.now()}));
  s.audio.put(bytes,'sample:'+id);done(id);
 });
}

function listLibrarySamples(){return libraryTransaction(['samples'],'readonly',async(s,done)=>done(await requestValue(s.samples.getAll())));}

function audioBytes(bytes){return ArrayBuffer.isView(bytes)?bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength):bytes;}

async function readLibrarySample(id){
 const bytes=await libraryTransaction(['audio'],'readonly',async(s,done)=>done(await requestValue(s.audio.get('sample:'+id))));
 return bytes?decodeSampleBytes(audioBytes(bytes)):null;
}

// Kits: {id,name,created,kit} with the 12 slot WAVs under 'kit:<id>:<slot>'.
// Saving a kit under an existing name replaces it.
// A SLICE buffer shared by several slots is stored once (entry.shared).
async function saveLibraryKit(name,kit,buffers){
 const shared=drumSharedSlots(buffers),wavs=buffers.map((buffer,slot)=>buffer&&shared?.[slot]==null?sampleWav(buffer):null);
 return libraryTransaction(['kits','audio'],'readwrite',async(s,done)=>{
  const existing=(await requestValue(s.kits.getAll())).find(entry=>entry.name===name);
  const entry={name,created:Date.now(),kit:JSON.parse(JSON.stringify({...kit,name})),...(shared?{shared}:{})};if(existing)entry.id=existing.id;
  const id=await requestValue(s.kits.put(entry));
  wavs.forEach((bytes,slot)=>{if(bytes)s.audio.put(bytes,'kit:'+id+':'+slot);else s.audio.delete('kit:'+id+':'+slot);});
  done(id);
 });
}

async function listLibraryKits(){
 const kits=await libraryTransaction(['kits'],'readonly',async(s,done)=>done(await requestValue(s.kits.getAll())));
 return kits.map(({id,name,created})=>({id,name,created}));
}

async function readLibraryKit(id){
 const data=await libraryTransaction(['kits','audio'],'readonly',async(s,done)=>{
  const entry=await requestValue(s.kits.get(id));if(!entry){done(null);return;}
  const audio=await Promise.all(Array.from({length:12},(_,slot)=>requestValue(s.audio.get('kit:'+id+':'+slot))));
  done({entry,audio});
 });
 if(!data)return null;
 const buffers=[];
 for(let slot=0;slot<data.audio.length;slot++){
  const bytes=data.audio[slot];data.audio[slot]=null;
  buffers.push(bytes?await decodeSampleBytes(audioBytes(bytes)):null);
 }
 return {kit:data.entry.kit,name:data.entry.name,buffers:restoreDrumSharing(buffers,data.entry.shared)};
}

// Recordings are named Recorded1, Recorded2 … across all projects.
const RECORDED_COUNTER='aghata-recorded-count-v1';

async function nextRecordedName(){
 let count=Number(localStorage.getItem(RECORDED_COUNTER))||0;
 try{for(const entry of await listLibrarySamples()){const n=/^Recorded(\d+)$/.exec(entry.name);if(n)count=Math.max(count,Number(n[1]));}}catch{}
 count+=1;try{localStorage.setItem(RECORDED_COUNTER,String(count));}catch{}
 return 'Recorded'+count;
}

// Deleting removes the entry and its audio for good.
function deleteLibrarySample(id){return libraryTransaction(['samples','audio'],'readwrite',(s,done)=>{s.samples.delete(id);s.audio.delete('sample:'+id);done(true);});}

function deleteLibraryKit(id){return libraryTransaction(['kits','audio'],'readwrite',(s,done)=>{s.kits.delete(id);for(let slot=0;slot<12;slot++)s.audio.delete('kit:'+id+':'+slot);done(true);});}

export { deleteLibrarySample, deleteLibraryKit, LIBRARY_DB, addLibrarySample, listLibrarySamples, readLibrarySample, saveLibraryKit, listLibraryKits, readLibraryKit, nextRecordedName };
