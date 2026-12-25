import { setRouskChoice } from '../audio/turtle-sounds.js?h=2b5589efd59c310d';
import { clamp, palette } from '../core/constants.js?h=cac072f25f71f353';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { DEFAULT_SETTINGS, DEFAULT_THEME, DEFAULT_TURTLE_VOLUMES, preferences } from '../model/preferences.js?h=0aea4a600ef4ce3c';

const THEME_STORAGE='aghata-theme-v1';

function validColor(value){return typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);}

// Bumped when the factory colours change: a theme saved before that loads
// with the new factory colours once (its other settings stay).
const SETTINGS_VERSION=1;
const COLOR_VERSION=2,COLOR_KEYS=['fieldColor','appColor','inkColor','selectedToolColor','keyColors','keyColorMode','keyShade','ballColors'];

function currentColors(){
 const colors=Object.fromEntries(COLOR_KEYS.filter(key=>key!=='ballColors').map(key=>[key,preferences[key]]));
 return {...colors,keyColors:{...preferences.keyColors},ballColors:ballState.balls.map(ball=>ball.color)};
}

// Takes the valid colours of `data`, the rest from `fallback`.
function setColors(data,fallback=currentColors()){
 for(const key of ['fieldColor','appColor','inkColor','selectedToolColor'])preferences[key]=validColor(data[key])?data[key]:fallback[key];
 preferences.keyColorMode=['octave','each'].includes(data.keyColorMode)?data.keyColorMode:fallback.keyColorMode;
 preferences.keyShade=Number.isFinite(data.keyShade)?clamp(data.keyShade,0,100):fallback.keyShade;
 preferences.keyColors=Object.fromEntries(Object.entries(data.keyColors||fallback.keyColors).filter(([note,color])=>Number(note)>=36&&Number(note)<=71&&validColor(color)));
 ballState.balls.forEach((ball,i)=>{ball.color=validColor(data.ballColors?.[i])?data.ballColors[i]:fallback.ballColors[i];});
}

function readTheme(){
 try{
  const raw=JSON.parse(localStorage.getItem(THEME_STORAGE)||'{}'),stale=raw.colorVersion!==COLOR_VERSION;
  const data=stale?Object.fromEntries(Object.entries(raw).filter(([key])=>!COLOR_KEYS.includes(key))):raw;
  setColors(data,{...DEFAULT_THEME,ballColors:palette});
  preferences.showPins=data.showPins!==false;
  // New factory values replace the stored ones once.
  if(raw.settingsVersion!==SETTINGS_VERSION)for(const key of Object.keys(DEFAULT_SETTINGS))delete data[key];
  preferences.showGrid=data.showGrid??DEFAULT_SETTINGS.showGrid;
  preferences.gravityStrength=Number.isFinite(data.gravityStrength)?Math.max(0,Math.min(100,data.gravityStrength)):50;
  preferences.panWidth=Number.isFinite(data.panWidth)?Math.max(0,Math.min(100,data.panWidth)):DEFAULT_SETTINGS.panWidth;
  const delayDefaults={delayDivision:[2,0,6],delayMs:[350,20,4000],delayFeedback:[40,0,95],delayLowpass:[6000,200,20000],delayHighpass:[120,20,5000],delayWow:[20,0,100]};
  for(const [key,[fallback,min,max]] of Object.entries(delayDefaults))preferences[key]=Number.isFinite(data[key])?Math.max(min,Math.min(max,data[key])):fallback;
  preferences.delaySync=data.delaySync!==false;
  for(const key of ['reverb','glue'])preferences[key]=Number.isFinite(data[key])?Math.max(0,Math.min(100,data[key])):DEFAULT_SETTINGS[key];
  preferences.magnetModel=data.magnetModel==='sum'?'sum':'poles';
  preferences.sliceMethod=data.sliceMethod==='equal'?'equal':'transient';
  preferences.collisionFlash=data.collisionFlash===true;
  preferences.selectionBox=data.selectionBox==='drag'?'drag':'keep';
  // The single CONTROL DRAG setting of older versions is not carried over.
  preferences.knobDirection=data.knobDirection==='horizontal'?'horizontal':'vertical';
  preferences.sliderDirection=data.sliderDirection==='vertical'?'vertical':'horizontal';
  preferences.paperTexture=data.paperTexture!==false;
  const sort=v=>v==='abc'||v==='newest'?v:null;
  preferences.soundSort={own:sort(data.soundSort?.own)||'newest',samuli:sort(data.soundSort?.samuli)||'abc'};
  preferences.randomStyle=Number.isInteger(data.randomStyle)&&data.randomStyle>=1&&data.randomStyle<=5?data.randomStyle:1;
  if(stale&&Object.keys(raw).length)saveTheme();
 }catch{}
}

function saveTheme(){try{localStorage.setItem(THEME_STORAGE,JSON.stringify({colorVersion:COLOR_VERSION,settingsVersion:SETTINGS_VERSION,...currentColors(),showPins:preferences.showPins,showGrid:preferences.showGrid,gravityStrength:preferences.gravityStrength,panWidth:preferences.panWidth,reverb:preferences.reverb,glue:preferences.glue,delaySync:preferences.delaySync,delayDivision:preferences.delayDivision,delayMs:preferences.delayMs,delayFeedback:preferences.delayFeedback,delayLowpass:preferences.delayLowpass,delayHighpass:preferences.delayHighpass,delayWow:preferences.delayWow,magnetModel:preferences.magnetModel,sliceMethod:preferences.sliceMethod,collisionFlash:preferences.collisionFlash,selectionBox:preferences.selectionBox,knobDirection:preferences.knobDirection,sliderDirection:preferences.sliderDirection,paperTexture:preferences.paperTexture,randomStyle:preferences.randomStyle,soundSort:preferences.soundSort}));}catch{}}

const TURTLE_VOLUME_STORAGE='aghata-turtle-volumes-v1';

function readTurtleSettings(){
 try{
  const saved=JSON.parse(localStorage.getItem(TURTLE_VOLUME_STORAGE)||'{}');
  if(saved.settingsVersion!==SETTINGS_VERSION)delete saved.kave;
  for(const [kind,volume] of Object.entries(DEFAULT_TURTLE_VOLUMES))preferences.turtleVolumes[kind]=Number.isFinite(saved[kind])?clamp(saved[kind],0,1):volume;
  setRouskChoice(saved.rouskChoice);
  preferences.restoreAfterTurtle=saved.restoreAfterTurtle!==false;
 }catch{}
}

function saveTurtleSettings(){
 try{localStorage.setItem(TURTLE_VOLUME_STORAGE,JSON.stringify({settingsVersion:SETTINGS_VERSION,...preferences.turtleVolumes,rouskChoice:preferences.rouskChoice,restoreAfterTurtle:preferences.restoreAfterTurtle}));}catch{}
}

export { THEME_STORAGE, validColor, currentColors, setColors, readTheme, saveTheme, TURTLE_VOLUME_STORAGE, readTurtleSettings, saveTurtleSettings };
