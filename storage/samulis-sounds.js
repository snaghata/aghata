import { restoreDrumSharing } from '../audio/drum-kit.js?h=f53f73627fecb76b';
import { decodeSampleBytes } from '../audio/wav.js?h=9b5c3663a114006f';

// SAMULIS SOUNDS: ready-made sounds shipped in the app's samulis/ folder.
// samulis/index.json lists every file ({file,type,name,created,soundType});
// work/release.py writes it. Types: 'sample' (an audio file), 'kit'
// (.aghatakit) and 'preset' (.aghatapreset). The list is fetched network
// first, so new files appear as soon as the folder is updated online.
const base=()=>new URL('samulis/',document.baseURI);

async function listSamulisSounds(){
 try{
  const response=await fetch(new URL('index.json',base()),{cache:'no-cache'});if(!response.ok)return [];
  const list=await response.json();
  return Array.isArray(list)?list.filter(e=>e&&typeof e.file==='string'&&!e.file.includes('..')&&typeof e.name==='string'):[];
 }catch{return [];}
}

async function fetchFile(entry){
 const response=await fetch(new URL(entry.file.split('/').map(encodeURIComponent).join('/'),base()));
 if(!response.ok)throw Error('sound unavailable');return response;
}

function base64Bytes(text){const raw=atob(text),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes.buffer;}

async function readSamulisSample(entry){return decodeSampleBytes(await (await fetchFile(entry)).arrayBuffer());}

// A kit file: {format:'aghata-kit',name,created,kit,shared?,wavs:[base64|null ×12]}.
async function readSamulisKit(entry){
 const data=await (await fetchFile(entry)).json(),buffers=[];
 for(const wav of data.wavs||[])buffers.push(wav?await decodeSampleBytes(base64Bytes(wav)):null);
 while(buffers.length<12)buffers.push(null);
 return {kit:data.kit,name:data.name||entry.name,buffers:restoreDrumSharing(buffers,data.shared)};
}

// A preset file: {format:'aghata-preset',name,created,sound,gate,sample?:base64}.
async function readSamulisPreset(entry){
 const data=await (await fetchFile(entry)).json();
 return {entry:{name:data.name||entry.name,sound:data.sound,gate:data.gate},sampleBytes:data.sample?base64Bytes(data.sample):null};
}

export { listSamulisSounds, readSamulisSample, readSamulisKit, readSamulisPreset };
