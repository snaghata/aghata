import { normalizeDrumKit } from '../audio/drum-kit.js?h=60cb442af62a91a3';
import { silenceBall } from '../audio/engine.js?h=868f3d85fcc3d67b';
import { sounds } from '../audio/patches.js?h=23757306d5797967';
import { normalizeSample } from '../audio/wav.js?h=9b5c3663a114006f';
import { readLibraryKit, saveLibraryKit } from './sample-library.js?h=ad9de648c4edaad6';

// Whole drum kits (12 samples with all sample and octave settings) in the
// global library. Loading copies the kit, so later edits never change it.
async function saveDrumKit(ball,name){
 const sound=sounds[ball];await saveLibraryKit(name,sound.drum,sound.drumSamples);sound.drum.name=name;
}

async function loadDrumKit(ball,id){
 const data=await readLibraryKit(id);if(!data)return false;
 return applyDrumKit(ball,data);
}

// data: {kit,name,buffers}; also used for SAMULIS SOUNDS kits.
function applyDrumKit(ball,data){
 silenceBall(ball);const sound=sounds[ball];
 sound.drum=normalizeDrumKit({...data.kit,name:data.name});
 // normalizeSample works in place, so shared SLICE buffers stay shared.
 const normalized=new Set();
 sound.drumSamples=data.buffers.map(buffer=>{if(buffer&&!normalized.has(buffer)){normalizeSample(buffer);normalized.add(buffer);}return buffer||null;});
 return true;
}

function emptyKit(ball){const sound=sounds[ball];return sound.drumSamples.every(buffer=>!buffer)&&sound.drum.slots.every(slot=>!slot.name);}

export { saveDrumKit, loadDrumKit, applyDrumKit, emptyKit };
