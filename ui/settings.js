import { setRouskChoice, updateTurtleVolume } from '../audio/turtle-sounds.js?h=2b5589efd59c310d';
import { changes, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { changeBall } from '../model/ball-controls.js?h=19f9732d3c6262d8';
import { BALL_APPEARANCES, ballAppearance, appearanceLabel, setBallAppearance } from '../model/ball-appearance.js?h=0ff5469020a4ef90';
import { ballState, defaultProp } from '../model/balls.js?h=609e2b69bb179cd8';
import { normalizeScale } from '../model/music.js?h=3cbad25649824f06';
import { randomScale } from '../editing/drawing.js?h=d07c23dfaab52e0a';
import { DEFAULT_SETTINGS, DEFAULT_TURTLE_VOLUMES, preferences } from '../model/preferences.js?h=0aea4a600ef4ce3c';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { saveDefaults } from '../storage/defaults.js?h=0767dc5002c8aba2';
import { saveTheme, saveTurtleSettings } from '../storage/preferences.js?h=7a6f949326b115bf';
import { bindRange, bindRangeReset, decodeValue, encodeValue, range } from './controls.js?h=814169bd6dd020c0';
import { views } from './session.js?h=2aaf0cef49ae6621';
import { $, box, svg } from './svg.js?h=02bc7a6934c5b6a0';
import { bindGyroSettings } from './tilt.js?h=33c39244c43f269b';
import { audioRuntime } from '../audio/context.js?h=c35d209509450bc6';
import { exportSounds, importSounds } from '../storage/sound-backup.js?h=69de8d910f222780';
import { projectData, restoreProject } from '../storage/projects.js?h=e3a9ded479061ba4';
import { applyMaster } from '../audio/master-bus.js?h=228dadeb1d970a10';

const scaleKeys=new Map(),scaleGreen='#69bc45',scaleBlackKeys=new Set([1,3,6,8,10]);

function refreshScaleSettings(){
 // Plain piano keys; a selected scale note turns green.
 for(const [pitch,{key,text,black}] of scaleKeys){
  const selected=scene.scale.includes(pitch);key.setAttribute('fill',selected?scaleGreen:black?'#231f20':'#ffffff');
  text.setAttribute('fill',black&&!selected?'#ffffff':'#231f20');key.setAttribute('aria-pressed',String(selected));
 }
 uiUpdates.sequence();uiUpdates.keyboard?.();
}

function openScaleSettings(){
 if(!scaleKeys.size){
  const entries=[...views.basic.keyNodes].filter(([note])=>note>=60&&note<=71);
  const boxes=entries.map(([,entry])=>box(entry.rect)),left=Math.min(...boxes.map(b=>b.x)),right=Math.max(...boxes.map(b=>b.x+b.w)),top=Math.min(...boxes.map(b=>b.y)),bottom=Math.max(...boxes.map(b=>b.y+b.h));
  const keyboard=svg('svg',{viewBox:`${left-5} ${top-5} ${right-left+10} ${bottom-top+10}`,class:'theme-keyboard','aria-label':'Select scale notes'});
  const names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  for(const [note,{rect}] of entries){
   const pitch=note-60,b=box(rect),key=rect.cloneNode(true),black=scaleBlackKeys.has(pitch);key.setAttribute('stroke','#231f20');key.setAttribute('stroke-width','2');key.removeAttribute('opacity');
   key.setAttribute('role','button');key.setAttribute('tabindex','0');key.setAttribute('aria-label',`Scale note ${names[pitch]}`);key.style.cursor='pointer';
   const toggle=()=>{if(scene.scale.includes(pitch)){if(scene.scale.length===1)return;scene.scale=scene.scale.filter(n=>n!==pitch);}else scene.scale=normalizeScale([...scene.scale,pitch]);refreshScaleSettings();};
   key.addEventListener('click',toggle);key.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();toggle();}});
   const text=svg('text',{x:b.x+b.w/2,y:b.y+b.h-8,fill:'#231f20','font-size':16,'text-anchor':'middle','pointer-events':'none'},names[pitch]);
   keyboard.append(key,text);scaleKeys.set(pitch,{key,text,black});
  }
  $('scale-keyboard').append(keyboard);
 }
 refreshScaleSettings();$('scale-settings').showModal();
}

function refreshBatSettings(){$('bat-return').value=scene.batReturnForce;$('bat-return-value').textContent=String(Number(scene.batReturnForce.toFixed(1)));}

const materialSettings=[['pbAmount','pb-amount',range(0,96,.01),'st'],['pbGlide','pb-glide',range(1,2000,1),'ms']];

function refreshMaterialSettings(){
 for(const [key,id,spec,unit] of materialSettings){
  const slider=$(id),lo=encodeValue(spec,spec.min),hi=encodeValue(spec,spec.max);
  slider.value=Math.round(1000*(encodeValue(spec,scene[key])-lo)/(hi-lo));
  const text=`${Number(scene[key].toFixed(2))} ${unit}`;$(id+'-value').textContent=text;slider.setAttribute('aria-valuetext',text);
 }
}

// Ball weight is a setup value, not a played control: it lives in the Aghata settings.
const weightSpec=range(1,500,1);

function refreshWeightSettings(){
 const lo=encodeValue(weightSpec,weightSpec.min),hi=encodeValue(weightSpec,weightSpec.max);
 ballState.balls.forEach((ball,i)=>{const slider=$(`ball-weight-${i}`),text=`${Math.round(ball.settings.weight)} g`;slider.value=Math.round(1000*(encodeValue(weightSpec,ball.settings.weight)-lo)/(hi-lo));$(`ball-weight-${i}-value`).textContent=text;slider.setAttribute('aria-valuetext',text);});
}

function setBallWeight(i,weight){changeBall(i+1,'weight',clamp(Math.round(weight),weightSpec.min,weightSpec.max));refreshWeightSettings();}

function refreshTurtleSettings(){
 for(const kind of ['kak','rousk','kave']){
  const percent=Math.round(preferences.turtleVolumes[kind]*100);
  $(`${kind}-volume`).value=percent;
  $(`${kind}-volume-value`).textContent=`${percent}%`;
  $(`${kind}-volume`).setAttribute('aria-valuetext',`${percent}%`);
  updateTurtleVolume(kind);
 }
 $('rousk-choice').value=preferences.rouskChoice;
 $('turtle-restore').checked=preferences.restoreAfterTurtle;
}

function setTurtleVolume(kind,value){preferences.turtleVolumes[kind]=clamp(value,0,1);saveTurtleSettings();refreshTurtleSettings();}

function refreshBallAppearanceSettings(){
 for(let i=0;i<ballAppearance.length;i++)$('ball-appearance-'+i).value=ballAppearance[i];
}

function bindBallAppearanceSettings(){
 for(let i=0;i<ballAppearance.length;i++){
  const select=$('ball-appearance-'+i);
  for(const name of BALL_APPEARANCES)select.add(new Option(appearanceLabel(name),name));
  select.onchange=()=>{
   setBallAppearance(i,select.value);
   uiUpdates.balls();uiUpdates.table();
  };
 }
 refreshBallAppearanceSettings();
}

// A press that both begins and ends outside a modal dialog closes it. The
// dialog keeps every event from the page below, and closing only when the
// press ends means that nothing there is touched by it. A drag that starts on
// a control inside and slips out does not close.
function closeOnOutsidePress(dialog){
 let pressed=null;
 const outside=e=>{if(e.target!==dialog)return false;const r=dialog.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
 dialog.addEventListener('pointerdown',e=>{pressed=outside(e)?e.pointerId:null;if(pressed!==null)e.preventDefault();});
 dialog.addEventListener('pointercancel',()=>{pressed=null;});
 dialog.addEventListener('pointerup',e=>{if(pressed===e.pointerId&&outside(e)){e.preventDefault();dialog.close();}pressed=null;});
}

function refreshControlDirection(){
 for(const button of document.querySelectorAll('#settings-controls [data-direction]'))button.setAttribute('aria-pressed',String(preferences[button.dataset.control]===button.dataset.direction));
}

function bindSettingsEvents(){
closeOnOutsidePress($('settings'));
bindBallAppearanceSettings();
$('scale-all').onclick=()=>{scene.scale=normalizeScale([]);refreshScaleSettings();};
$('scale-random').onclick=()=>{scene.scale=randomScale();refreshScaleSettings();};
$('finger').onchange=e=>preferences.finger=e.target.checked;
$('show-pins').onchange=e=>{preferences.showPins=e.target.checked;saveTheme();changes.field=true;};
$('show-grid').onchange=e=>{preferences.showGrid=e.target.checked;saveTheme();changes.field=true;};
bindGyroSettings();
$('magnet-model').onchange=e=>{preferences.magnetModel=e.target.value==='sum'?'sum':'poles';saveTheme();};
// Applies the next time SLICE runs; existing (possibly edited) regions stay.
$('slice-method').onchange=e=>{preferences.sliceMethod=e.target.value==='equal'?'equal':'transient';saveTheme();};
// Aghata menu sections open from their arrow; which are open is remembered.
const SETTINGS_OPEN='aghata-settings-open-v1';
{
 let open=[];try{open=JSON.parse(localStorage.getItem(SETTINGS_OPEN)||'[]');}catch{}
 for(const section of document.querySelectorAll('#settings .settings-section')){
  section.open=open==='all'||(Array.isArray(open)&&open.includes(section.id));
  section.addEventListener('toggle',()=>{try{localStorage.setItem(SETTINGS_OPEN,JSON.stringify([...document.querySelectorAll('#settings .settings-section[open]')].map(d=>d.id)));}catch{}});
 }
}

// DEFAULTS: the current settings become the user's own starting point.
for(const button of document.querySelectorAll('#settings-defaults [data-default]'))button.onclick=()=>{
 const category=button.dataset.default;
 try{saveDefaults(category);uiUpdates.status(category==='colors'?'COLOR DEFAULTS SAVED':`${category.toUpperCase()} DEFAULT SAVED`);}catch{uiUpdates.status('could not save default');}
};

// ALL SOUNDS: one file with the sample library, kits, presets, settings and
// the open project, for moving everything to another browser or the iPad.
$('sounds-backup').onclick=async()=>{
 try{const data=await exportSounds();data.project=projectData();
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'})),a=document.createElement('a');
  a.href=url;a.download=`aghata-sounds-${new Date().toISOString().slice(0,10)}.aghatasounds`;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
  uiUpdates.status(`backup: ${data.samples.length} samples, ${data.kits.length} kits`);}
 catch{uiUpdates.status('could not save backup');}
};
$('sounds-restore').onclick=()=>$('sounds-file').click();
$('sounds-file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{const data=JSON.parse(await f.text()),added=await importSounds(data);
  if(data.project){restoreProject(data.project);uiUpdates.all();}
  uiUpdates.status(`loaded ${added.samples} samples, ${added.kits} kits, ${added.presets} presets`);}
 catch{uiUpdates.status('could not load backup');}
};
$('selection-box').onchange=e=>{preferences.selectionBox=e.target.checked?'keep':'drag';saveTheme();changes.field=true;};
// CONTROL DIRECTION: knobs and sliders each have their own.
for(const button of document.querySelectorAll('#settings-controls [data-direction]'))button.onclick=()=>{preferences[button.dataset.control]=button.dataset.direction;saveTheme();refreshControlDirection();};
refreshControlDirection();
$('collision-flash').onchange=e=>{preferences.collisionFlash=e.target.value==='on';saveTheme();uiUpdates.balls();};
$('pan-width').oninput=e=>{preferences.panWidth=Number(e.target.value);$('pan-width-value').textContent=`${preferences.panWidth} %`;saveTheme();};
for(const key of ['reverb','glue']){
 const show=()=>{$(key).value=preferences[key];$(`${key}-value`).textContent=`${preferences[key]} %`;};
 $(key).oninput=e=>{preferences[key]=Number(e.target.value);show();applyMaster(audioRuntime.context);saveTheme();};
 bindRangeReset($(key),()=>{preferences[key]=DEFAULT_SETTINGS[key];show();if(audioRuntime.context)applyMaster(audioRuntime.context);saveTheme();});
}
bindRangeReset($('pan-width'),()=>{preferences.panWidth=DEFAULT_SETTINGS.panWidth;$('pan-width').value=preferences.panWidth;$('pan-width-value').textContent=`${preferences.panWidth} %`;saveTheme();});
for(let i=0;i<3;i++)$(`ball-color-${i}`).oninput=$(`ball-color-${i}`).onchange=e=>{ballState.balls[i].color=e.target.value;saveTheme();uiUpdates.ballColors();uiUpdates.advanced();changes.field=true;};
$('tempo').oninput=e=>{scene.tempo=Number(e.target.value);$('bpm').textContent=scene.tempo;uiUpdates.transportPanel?.();};
$('bat-return').oninput=e=>{scene.batReturnForce=Number(e.target.value);refreshBatSettings();};
for(const [key,id,spec] of materialSettings){$(id).oninput=e=>{const lo=encodeValue(spec,spec.min),hi=encodeValue(spec,spec.max);scene[key]=clamp(Math.round(decodeValue(spec,lo+Number(e.target.value)/1000*(hi-lo))/spec.step)*spec.step,spec.min,spec.max);refreshMaterialSettings();};}
bindRangeReset($('bat-return'),()=>{scene.batReturnForce=6;refreshBatSettings();});
bindRangeReset($('tempo'),()=>{scene.tempo=120;$('tempo').value=120;$('bpm').textContent=120;uiUpdates.transportPanel?.();});
bindRangeReset($('pb-amount'),()=>{scene.pbAmount=1;refreshMaterialSettings();});
bindRangeReset($('pb-glide'),()=>{scene.pbGlide=120;refreshMaterialSettings();});
for(let i=0;i<3;i++){const input=$(`ball-weight-${i}`);input.oninput=e=>{const lo=encodeValue(weightSpec,weightSpec.min),hi=encodeValue(weightSpec,weightSpec.max);setBallWeight(i,decodeValue(weightSpec,lo+Number(e.target.value)/1000*(hi-lo)));};bindRangeReset(input,()=>setBallWeight(i,defaultProp.weight));}
$('rousk-choice').onchange=e=>{setRouskChoice(e.target.value);saveTurtleSettings();refreshTurtleSettings();};
$('turtle-restore').onchange=e=>{preferences.restoreAfterTurtle=e.target.checked;saveTurtleSettings();refreshTurtleSettings();};
for(const kind of ['kak','rousk','kave']){const input=$(`${kind}-volume`);input.oninput=e=>setTurtleVolume(kind,Number(e.target.value)/100);bindRangeReset(input,()=>setTurtleVolume(kind,DEFAULT_TURTLE_VOLUMES[kind]));}
for(const input of document.querySelectorAll('dialog input[type=range]'))bindRange(input);
}

export { refreshControlDirection, refreshWeightSettings, setBallWeight, scaleKeys, refreshScaleSettings, openScaleSettings, refreshBatSettings, materialSettings, refreshMaterialSettings, refreshTurtleSettings, setTurtleVolume, bindSettingsEvents, refreshBallAppearanceSettings };
