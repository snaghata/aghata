import { stopPreview } from '../audio/preview.js?h=203934c8f22f4f51';
import { readInstrument } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { setInstrumentType } from '../audio/parameters.js?h=c4e46bc9e3086816';
import { setBallSample } from '../audio/sample-files.js?h=078ae3af66a9ba33';
import { decodeSampleBytes, sampleWav } from '../audio/wav.js?h=9b5c3663a114006f';
import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { applyDrumKit, loadDrumKit, saveDrumKit } from '../storage/drum-kits.js?h=0d0f0891b3bc634a';
import { applyInstrumentPreset, deleteInstrumentPreset, loadInstrumentPreset, presetEntry, readPresetSample, readPresets, saveInstrumentPreset } from '../storage/presets.js?h=f640f2ada3064be9';
import { deleteLibraryKit, deleteLibrarySample, listLibraryKits, listLibrarySamples, readLibrarySample } from '../storage/sample-library.js?h=6a1a810813ef8108';
import { listSamulisSounds, readSamulisKit, readSamulisPreset, readSamulisSample } from '../storage/samulis-sounds.js?h=1d8ff28f13174723';
import { askNewName, loadingBoxes, renderSoundBoxes, resetSaveTarget, saveTarget } from './sound-lists.js?h=68dd6f952282a6af';
import { deleteSamulis, moveToKaarna, moveToSamulis, samulisWritable, writeSamulisKit, writeSamulisPreset } from '../storage/sound-transfer.js?h=f591614c3b908005';
import { viewState } from './session.js?h=2aaf0cef49ae6621';
import { $, placeMenu } from './svg.js?h=02bc7a6934c5b6a0';

// Instrument menu: SYNTH | SAMPLER | DRUM, the current sound or kit name with
// SAVE SOUND / SAVE KIT, and two scrolling boxes: KAARNAS SOUNDS (saved on
// this device) and SAMULIS SOUNDS (the samulis/ folder). SAMPLER also lists
// single samples, with LOAD / SAVE WAV for files. DRUM lists whole kits only;
// single drum samples live in the editor's FILE.
function downloadSample(ball){
 const sound=readInstrument(ball);if(!sound.sample){uiUpdates.status('no sample');return;}
 const blob=new Blob([sampleWav(sound.sample)],{type:'audio/wav'}),url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=(sound.sampleName||'sample').replace(/\.[^.]+$/,'')+'.wav';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}

let menuBall=0;

function currentName(sound){return sound.type==='drum'?sound.drum.name:sound.name;}

const nameSort=(a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true});

async function refreshPresetMenu(){
 const ball=menuBall,sound=readInstrument(ball),type=sound.type,name=currentName(sound);
 for(const button of document.querySelectorAll('#sound-menu .menu-types button'))button.setAttribute('aria-pressed',String(button.dataset.type===type));
 $('sound-name').textContent=name||(type==='drum'?'unsaved kit':'unsaved sound');
 $('sound-save').textContent=type==='drum'?'SAVE KIT':'SAVE SOUND';
 $('sample-menu-actions').hidden=type!=='sample';$('sample-export').disabled=!sound.sample;
 const boxes=$('sound-list');const what=type==='drum'?'KITS':'SOUNDS';if(!boxes.childElementCount)loadingBoxes(boxes,what);
 const [samuli,kits,samples,writable]=await Promise.all([listSamulisSounds(),type==='drum'?listLibraryKits().catch(()=>[]):[],type==='sample'?listLibrarySamples().catch(()=>[]):[],samulisWritable()]);
 if(readInstrument(ball).type!==type||menuBall!==ball)return;
 const items={own:[],samuli:[]};
 // Dragging between the boxes moves a sound, only on the Mac (work/serve.py):
 // elsewhere SAMULIS SOUNDS can be played but not dragged or deleted.
 const toSamuli=own=>writable?()=>transferred(moveToSamulis(own),own.name,`SAMULIS ${what}`):undefined;
 const samuliExtras=e=>writable?{move:()=>transferred(moveToKaarna(e),e.name,`KAARNAS ${what}`),remove:()=>removed(deleteSamulis(e),e.name)}:{};
 if(type==='drum'){
  items.own=kits.map(kit=>({name:kit.name,created:kit.created,selected:kit.name===name,action:()=>loadKit(kit),remove:()=>removed(deleteLibraryKit(kit.id),kit.name),move:toSamuli({kind:'kit',id:kit.id,name:kit.name})}));
  items.samuli=samuli.filter(e=>e.type==='kit').map(e=>({name:e.name,created:e.created,selected:e.name===name,action:()=>loadSamulisKit(e),...samuliExtras(e)}));
 }else{
  items.own=readPresets().filter(p=>p.sound?.type===type).map(p=>({name:p.name,created:p.created,selected:p.name===name,action:()=>loadPreset(p.name),...presetPreview(type,()=>readPresetSample(p.name)),remove:()=>removed(deleteInstrumentPreset(p.name,type),p.name),move:toSamuli({kind:'preset',name:p.name,type})}));
  items.samuli=samuli.filter(e=>e.type==='preset'&&e.soundType===type).map(e=>({name:e.name,created:e.created,selected:e.name===name,action:()=>loadSamulisPreset(e),...presetPreview(type,async()=>(await readSamulisPreset(e)).sampleBytes),...samuliExtras(e)}));
  if(type==='sample'){
   items.own.push(...samples.filter(e=>e.kind!=='recorded').map(e=>({name:e.name,created:e.created,selected:false,action:()=>loadSampleInto(e.name,()=>readLibrarySample(e.id)),preview:()=>readLibrarySample(e.id),remove:()=>removed(deleteLibrarySample(e.id),e.name),move:toSamuli({kind:'sample',id:e.id,name:e.name})})));
   items.samuli.push(...samuli.filter(e=>e.type==='sample').map(e=>({name:e.name,created:e.created,selected:false,action:()=>loadSampleInto(e.name,()=>readSamulisSample(e)),preview:()=>readSamulisSample(e),...samuliExtras(e)})));
  }
 }
 renderSoundBoxes(boxes,items,type==='drum'?{own:'no saved kits',samuli:'no kits yet'}:{own:'no saved sounds',samuli:'no sounds yet'},what);
 placeMenu($('sound-menu'));
}

async function removed(job,name){
 try{await job;uiUpdates.status(`${name} deleted`);}catch{uiUpdates.status('could not delete');}
 await refreshPresetMenu();
}

async function transferred(job,name,box){
 try{await job;uiUpdates.status(`${name} moved to ${box}`);}catch(error){uiUpdates.status(error?.message?.includes('Mac')?error.message:'could not move');}
 await refreshPresetMenu();
}

// A sampler preset is heard as its bare sample; a synth sound has none.
function presetPreview(type,read){return type==='sample'?{preview:async()=>decodeSampleBytes(await read())}:{};}

async function loadSamulisKit(entry){
 const ball=menuBall;
 try{if(applyDrumKit(ball,await readSamulisKit(entry))){hideSoundMenu();uiUpdates.all();uiUpdates.status(entry.name);}}catch{uiUpdates.status('could not load kit');}
}

async function loadSamulisPreset(entry){
 const ball=menuBall;
 try{const {entry:preset,sampleBytes}=await readSamulisPreset(entry);if(await applyInstrumentPreset(ball,preset,sampleBytes)){hideSoundMenu();uiUpdates.all();uiUpdates.status(entry.name);}}catch{uiUpdates.status('could not load sound');}
}

// A single sample becomes the SAMPLER sound of the menu's ball.
async function loadSampleInto(name,read){
 const ball=menuBall;hideSoundMenu();
 try{const buffer=await read();if(!buffer)throw Error('missing');setBallSample(ball,buffer,name);uiUpdates.sound();uiUpdates.status(name);}catch{uiUpdates.status('could not load sample');}
}

async function loadPreset(name){
 try{if(await loadInstrumentPreset(menuBall,name)){hideSoundMenu();uiUpdates.all();uiUpdates.status(name);}}catch{uiUpdates.status('could not load sound');}
}

async function loadKit(kit){
 try{if(await loadDrumKit(menuBall,kit.id)){hideSoundMenu();uiUpdates.all();uiUpdates.status(kit.name);}}catch{uiUpdates.status('could not load kit');}
}

function hideSoundMenu(){stopPreview();$('sound-menu').hidden=true;}

function openSoundMenu(anchor){
 const menu=$('sound-menu');if(!menu.hidden){hideSoundMenu();return;}
 menuBall=ballState.selectedBall;$('sound-list').replaceChildren();resetSaveTarget($('sound-save-target'),false);samulisWritable().then(w=>resetSaveTarget($('sound-save-target'),w));refreshPresetMenu();menu.hidden=false;placeMenu(menu,anchor);
}

async function switchSoundType(type){
 const ball=menuBall;setInstrumentType(ball,type);uiUpdates.sound();$('sound-list').replaceChildren();refreshPresetMenu();
}

function bindSoundMenuEvents(){
for(const button of document.querySelectorAll('#sound-menu .menu-types button'))button.onclick=()=>switchSoundType(button.dataset.type);
$('sound-save').onclick=async()=>{
 const ball=menuBall,sound=readInstrument(ball),drum=sound.type==='drum';
 const samuli=saveTarget($('sound-save-target'))==='samuli';
 try{
  const taken=samuli?(await listSamulisSounds()).filter(e=>drum?e.type==='kit':e.type==='preset'&&e.soundType===sound.type):drum?await listLibraryKits():readPresets().filter(p=>p.sound?.type===sound.type);
  const name=askNewName(drum?'New kit name':'New sound name',taken.map(e=>e.name));if(!name)return;
  const gate=ballState.balls[ball].settings.gate;
  if(samuli){
   if(drum){await writeSamulisKit(name,sound.drum,sound.drumSamples);sound.drum.name=name;}
   else{const entry=presetEntry(ball,name,gate);await writeSamulisPreset(entry,sound.type==='sample'&&sound.sample?sampleWav(sound.sample):null);sound.name=name;}
   await refreshPresetMenu();uiUpdates.status(drum?'kit saved to SAMULIS KITS':'sound saved to SAMULIS SOUNDS');return;
  }
  if(drum)await saveDrumKit(ball,name);else await saveInstrumentPreset(ball,name,gate);
  await refreshPresetMenu();uiUpdates.status(drum?'kit saved':'sound saved');
 }catch{uiUpdates.status(drum?'could not save kit':'could not save sound');}
};
$('sample-import').onclick=()=>{viewState.sampleImportBall=menuBall;hideSoundMenu();$('sample-file').click();};
$('sample-export').onclick=()=>downloadSample(menuBall);
document.addEventListener('pointerdown',e=>{if(!$('sound-menu').hidden&&!$('sound-menu').contains(e.target)&&!e.target.closest?.('.instrument-title'))hideSoundMenu();});
}

export { downloadSample, menuBall, refreshPresetMenu, hideSoundMenu, openSoundMenu, switchSoundType, bindSoundMenuEvents };
