import { stopPreview } from '../audio/preview.js?h=a56d4d65a8612364';
import { readInstrument } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { recording, startSampleRecording, stopSampleRecording } from '../audio/recording.js?h=469858a6cb4b1fcc';
import { sliceBoundaries } from '../audio/sample-analysis.js?h=cccdc903a1b9f184';
import { loadSample, setDrumSample, setDrumSlices } from '../audio/sample-files.js?h=078ae3af66a9ba33';
import { decodeSampleBytes } from '../audio/wav.js?h=9b5c3663a114006f';
import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { preferences } from '../model/preferences.js?h=49163d8c1f01b730';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { projectInfo } from '../storage/projects.js?h=6853310c14350fd1';
import { addLibrarySample, deleteLibrarySample, listLibrarySamples, nextRecordedName, readLibrarySample } from '../storage/sample-library.js?h=6a1a810813ef8108';
import { listSamulisSounds, readSamulisSample } from '../storage/samulis-sounds.js?h=1d8ff28f13174723';
import { askNewName, loadingBoxes, renderSoundBoxes, resetSaveTarget, saveTarget } from './sound-lists.js?h=3aef5b62e8acfa31';
import { deleteSamulis, moveToKaarna, moveToSamulis, samulisWritable, writeSamulisSample } from '../storage/sound-transfer.js?h=07006f4ebd17bf4c';
import { drumSelection } from './drum-selection.js?h=4637c2f96cfc1236';
import { $, placeMenu } from './svg.js?h=02bc7a6934c5b6a0';

// SLICE is an editor mode, not kit data: turning it off keeps the regions.
const drumSlice={enabled:false};

// Splits one buffer over all twelve slots with the current SLICE METHOD.
// The analysis runs once here and never during playback.
function sliceIntoSlots(ball,buffer,name,normalized){
 return setDrumSlices(ball,buffer,name,sliceBoundaries(buffer,preferences.sliceMethod),normalized);
}

// Turning SLICE on slices the sample in the C slot (whatever note is
// selected): imported, library and recorded samples alike.
function toggleDrumSlice(){
 drumSlice.enabled=!drumSlice.enabled;
 if(drumSlice.enabled){
  const ball=ballState.selectedBall,sound=readInstrument(ball),source=sound.drumSamples[0];
  if(source){sliceIntoSlots(ball,source,sound.drum.slots[0].name,true);uiUpdates.status(`SLICE ${preferences.sliceMethod.toUpperCase()}: 12 regions`);}
  else uiUpdates.status('SLICE on: no sample in C');
 }else uiUpdates.status('SLICE off');
 uiUpdates.drum?.();
}

// REC records into the selected slot, or with SLICE over all twelve slots;
// the take is named Recorded<n>. It is kept with the kit (SAVE KIT) and goes
// to the library only when saved with FILE › SAVE. Leading silence is
// already trimmed.
function toggleDrumRecording(){
 if(recording){stopSampleRecording();return;}
 const ball=ballState.selectedBall,{slot}=drumSelection(),slice=drumSlice.enabled;
 startSampleRecording(ball,async buffer=>{
  const name=await nextRecordedName();
  if(slice)sliceIntoSlots(ball,buffer,name,false);else setDrumSample(ball,slot,buffer,name);
  uiUpdates.drum?.();uiUpdates.status(slice?`${name} sliced to 12`:`${name} recorded`);
 });
}

// FILE: LOAD (audio files from the device) and SAVE (a named copy of the
// current slot sample) side by side, then the KAARNAS / SAMULIS SOUNDS boxes.
function hideDrumFileMenu(){stopPreview();$('drum-file-menu').hidden=true;}

async function loadIntoSlot(read,name){
 const ball=ballState.selectedBall,{slot}=drumSelection();
 try{const buffer=await read();if(!buffer)throw Error('missing');setDrumSample(ball,slot,buffer,name);hideDrumFileMenu();uiUpdates.drum?.();uiUpdates.status(name);}
 catch{uiUpdates.status('could not load sample');}
}

async function refreshDrumFileMenu(){
 const boxes=$('drum-file-list');if(!boxes.childElementCount)loadingBoxes(boxes);
 const [samuli,library,writable]=await Promise.all([listSamulisSounds(),listLibrarySamples().catch(()=>[]),samulisWritable()]);
 const transfer=async(job,name,box)=>{try{await job;uiUpdates.status(`${name} moved to ${box}`);}catch{uiUpdates.status('could not move');}await refreshDrumFileMenu();};
 renderSoundBoxes(boxes,{
  // Old automatic recordings (kind 'recorded') stay stored but are not listed.
  own:library.filter(e=>e.kind!=='recorded').map(e=>({name:e.name,created:e.created,action:()=>loadIntoSlot(()=>readLibrarySample(e.id),e.name),preview:()=>readLibrarySample(e.id),remove:async()=>{try{await deleteLibrarySample(e.id);uiUpdates.status(`${e.name} deleted`);}catch{uiUpdates.status('could not delete');}await refreshDrumFileMenu();},...(writable?{move:()=>transfer(moveToSamulis({kind:'sample',id:e.id,name:e.name}),e.name,'SAMULIS SOUNDS')}:{})})),
  samuli:samuli.filter(e=>e.type==='sample').map(e=>({name:e.name,created:e.created,action:()=>loadIntoSlot(()=>readSamulisSample(e),e.name),preview:()=>readSamulisSample(e),...(writable?{move:()=>transfer(moveToKaarna(e),e.name,'KAARNAS SOUNDS'),remove:async()=>{try{await deleteSamulis(e);uiUpdates.status(`${e.name} deleted`);}catch{uiUpdates.status('could not delete');}await refreshDrumFileMenu();}}:{})}))
 },{own:'no saved samples',samuli:'no samples yet'});
 placeMenu($('drum-file-menu'));
}

function openDrumFileMenu(anchor){
 const menu=$('drum-file-menu');if(!menu.hidden){hideDrumFileMenu();return;}
 $('drum-file-list').replaceChildren();resetSaveTarget($('drum-save-target'),false);samulisWritable().then(w=>resetSaveTarget($('drum-save-target'),w));menu.hidden=false;placeMenu(menu,anchor);refreshDrumFileMenu();
}

// Audio files from the device (LOAD) or dropped from Finder: the first goes
// to the selected slot, further files to the following slots.
async function importDrumFiles(files){
 const audio=[...files].filter(f=>f.type.startsWith('audio/')||/\.(wav|aif|aiff|mp3|m4a|aac|ogg|flac|caf)$/i.test(f.name));
 if(!audio.length){uiUpdates.status('no audio file');return;}
 const ball=ballState.selectedBall,{slot}=drumSelection();let loaded=0;
 for(const [k,file] of audio.entries()){
  if(slot+k>=12)break;
  try{const buffer=await decodeSampleBytes(await file.arrayBuffer());if(buffer&&setDrumSample(ball,slot+k,buffer,file.name))loaded++;}catch{}
 }
 hideDrumFileMenu();uiUpdates.drum?.();
 uiUpdates.status(loaded?(loaded===1?audio[0].name:`${loaded} samples`):'could not load sample');
}

// Drag and drop from the computer onto the DRUM panel (into its slots) or
// the SAMPLER panel (the selected ball's sample).
function bindSampleDrop(){
 // By position: the hit layer lies above the panel artwork.
 const panelAt=e=>{
  for(const panel of document.querySelectorAll('[data-panel="drum"],[data-panel="sampler"]')){
   if(!panel.isConnected||getComputedStyle(panel).display==='none'||panel.closest('svg')?.style.display==='none')continue;
   const r=panel.getBoundingClientRect();if(r.width&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)return panel.getAttribute('data-panel');
  }
  return null;
 };
 const hasFiles=e=>[...(e.dataTransfer?.types||[])].includes('Files');
 document.addEventListener('dragover',e=>{if(!hasFiles(e))return;e.preventDefault();e.dataTransfer.dropEffect=panelAt(e)?'copy':'none';});
 document.addEventListener('drop',async e=>{
  if(!hasFiles(e))return;e.preventDefault();const panel=panelAt(e);if(!panel)return;
  const files=[...e.dataTransfer.files];
  if(panel==='drum'){await importDrumFiles(files);return;}
  const file=files.find(f=>f.type.startsWith('audio/')||/\.(wav|aif|aiff|mp3|m4a|aac|ogg|flac|caf)$/i.test(f.name));if(!file)return;
  try{await loadSample(ballState.selectedBall,file);uiUpdates.sound();uiUpdates.status(file.name);}catch{uiUpdates.status('could not load sample');}
 });
}

function bindDrumFileMenuEvents(){
 $('drum-file-import').onclick=()=>$('drum-file-input').click();
 $('drum-file-input').onchange=async e=>{const files=[...e.target.files];e.target.value='';if(files.length)await importDrumFiles(files);};
 bindSampleDrop();
 $('drum-file-save').onclick=async()=>{
  const ball=ballState.selectedBall,{slot}=drumSelection(),sound=readInstrument(ball),buffer=sound.drumSamples[slot];
  if(!buffer){uiUpdates.status('no sample');return;}
  const samuli=saveTarget($('drum-save-target'))==='samuli';
  const taken=samuli?(await listSamulisSounds()).filter(e=>e.type==='sample'):(await listLibrarySamples().catch(()=>[])).filter(e=>e.kind!=='recorded');
  const name=askNewName('Sample name',taken.map(e=>e.name),sound.drum.slots[slot].name||'sample');if(!name)return;
  try{if(samuli)await writeSamulisSample(name,buffer);else await addLibrarySample({name,kind:'saved',project:projectInfo.name},buffer);sound.drum.slots[slot].name=name;uiUpdates.drum?.();await refreshDrumFileMenu();uiUpdates.status(samuli?'sample saved to SAMULIS SOUNDS':'sample saved');}
  catch{uiUpdates.status('could not save sample');}
 };
 document.addEventListener('pointerdown',e=>{const menu=$('drum-file-menu');if(!menu.hidden&&!menu.contains(e.target)&&e.target.getAttribute?.('aria-label')!=='Drum FILE')hideDrumFileMenu();});
}

export { drumSlice, toggleDrumSlice, toggleDrumRecording, openDrumFileMenu, hideDrumFileMenu, refreshDrumFileMenu, bindDrumFileMenuEvents, importDrumFiles };
