import { sounds } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { audioEvents } from '../core/bridge.js?h=680d3db0c957a147';
import { editorState } from '../editing/state.js?h=f5a00ade96c986d5';
import { drawingsAfterVisit } from '../physics/turtle.js?h=476e5f3fa1a7e782';
import { projectData, restoreProject } from './projects.js?h=97feca9b42459a2d';

// The open project survives a reload: iPadOS may drop a web app from memory
// at any time. The drawing and settings are one JSON text; each sample is
// stored once, as raw audio, and written only when it is new. Saving waits for
// a quiet moment after the user's input, so it never runs during a stroke.
const DB='aghata-autosave-v1',ATTEMPTS='aghata-autosave-attempts';
const QUIET_MS=2000,OVERDUE_MS=15000,CATCH_UP_MS=400;

const bufferIds=new WeakMap(),pointers=new Set();
let ready=false,timer=null,lastSave=0,saving=null,again=false,warned=false,lastText='';

function openStore(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB,1);
  request.onupgradeneeded=()=>{request.result.createObjectStore('state');request.result.createObjectStore('audio');};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
}

// Runs action(state,audio) in one transaction: all of a save, or none of it.
async function transaction(mode,action){
 const db=await openStore();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(['state','audio'],mode);let result;
  tx.oncomplete=()=>resolve(result);tx.onerror=tx.onabort=()=>reject(tx.error||Error('autosave aborted'));
  action(tx.objectStore('state'),tx.objectStore('audio'),value=>{result=value;});
 });}finally{db.close();}
}

function bufferId(buffer){
 if(!buffer)return null;
 let id=bufferIds.get(buffer);
 if(!id){id=`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;bufferIds.set(buffer,id);}
 return id;
}

function packBuffer(buffer){return {rate:buffer.sampleRate,channels:Array.from({length:buffer.numberOfChannels},(_,ch)=>buffer.getChannelData(ch).slice())};}

function unpackBuffer(id,saved){
 if(!saved)return null;
 const buffer=new AudioBuffer({numberOfChannels:saved.channels.length,length:saved.channels[0].length,sampleRate:saved.rate});
 saved.channels.forEach((data,ch)=>buffer.copyToChannel(data,ch));bufferIds.set(buffer,id);return buffer;
}

async function writeAutosave(){
 const buffers=new Map(),keep=buffer=>{const id=bufferId(buffer);if(id)buffers.set(id,buffer);return id;};
 const audio=sounds.map(sound=>({sample:keep(sound.sample),drumSamples:sound.drumSamples.map(keep)}));
 const text=JSON.stringify({project:projectData(false,drawingsAfterVisit()||undefined),audio});
 if(text===lastText)return;
 await transaction('readwrite',(state,store)=>{
  // Another tab may have removed audio that this one stored earlier.
  const request=store.getAllKeys();
  request.onsuccess=()=>{
   const stored=new Set(request.result);
   for(const key of stored)if(!buffers.has(key))store.delete(key);
   for(const [id,buffer] of buffers)if(!stored.has(id))store.put(packBuffer(buffer),id);
   state.put(text,'project');
  };
 });
 lastText=text;
}

function saveNow(){
 clearTimeout(timer);timer=null;
 if(!ready)return Promise.resolve();
 if(saving){again=true;return saving;}
 lastSave=performance.now();
 saving=writeAutosave().then(()=>{warned=false;},()=>{if(!warned)audioEvents.status?.('autosave failed – use SAVE');warned=true;})
  .finally(()=>{saving=null;if(again){again=false;scheduleAutosave();}});
 return saving;
}

function scheduleAutosave(){
 if(!ready)return;
 clearTimeout(timer);
 timer=setTimeout(()=>{if(editorState.draft||(pointers.size&&performance.now()-lastSave<60000))scheduleAutosave();else saveNow();},performance.now()-lastSave>OVERDUE_MS?CATCH_UP_MS:QUIET_MS);
}

function noteInput(event){
 if(event.type==='pointerdown')pointers.add(event.pointerId);else pointers.delete(event.pointerId);
 scheduleAutosave();
}

function attempts(){try{return Number(localStorage.getItem(ATTEMPTS))||0;}catch{return 0;}}
function setAttempts(count){try{if(count)localStorage.setItem(ATTEMPTS,String(count));else localStorage.removeItem(ATTEMPTS);}catch{}}

// A project that stops the app from starting is set aside after two tries
// (key 'unopened'), so the app always opens.
async function restoreAutosave(){
 let restored=false;
 try{
  const saved=await transaction('readonly',(state,store,done)=>{
   const request=state.get('project');
   request.onsuccess=()=>{
    if(!request.result)return;
    const keys=store.getAllKeys(),values=store.getAll();
    values.onsuccess=()=>done({text:request.result,audio:new Map(keys.result.map((key,i)=>[key,values.result[i]]))});
   };
  });
  if(saved){
   const tries=attempts();
   try{
    if(tries>=2)throw Error('the saved project did not open');
    setAttempts(tries+1);
    const data=JSON.parse(saved.text),opened=new Map();
    const open=id=>{if(!id)return null;if(!opened.has(id))opened.set(id,unpackBuffer(id,saved.audio.get(id)));return opened.get(id);};
    const buffers=data.audio.map(sound=>({sample:open(sound.sample),drumSamples:sound.drumSamples.map(open)}));
    editorState.draft=null;restoreProject(data.project,buffers);restored=true;
    setTimeout(()=>setAttempts(0),3000);
   }catch(error){
    console.warn('Autosave was not opened',error);
    await transaction('readwrite',(state,store)=>{state.put({text:saved.text,audio:saved.audio},'unopened');state.delete('project');store.clear();});
    setAttempts(0);audioEvents.status?.('last project could not be opened');
   }
  }
 }catch(error){console.warn('Autosave unavailable',error);}
 ready=true;
 for(const type of ['pointerdown','pointerup','pointercancel'])window.addEventListener(type,noteInput,{capture:true,passive:true});
 for(const type of ['keyup','change'])window.addEventListener(type,scheduleAutosave,{capture:true,passive:true});
 window.addEventListener('pointerup',()=>navigator.storage?.persist?.().catch(()=>{}),{once:true});
 return restored;
}

function autosaveClosing(){setAttempts(0);pointers.clear();return saveNow();}

export { restoreAutosave, scheduleAutosave, saveNow, autosaveClosing };
