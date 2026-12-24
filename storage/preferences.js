import { setRouskChoice } from '../audio/turtle-sounds.js?h=7f77b4659ff073fc';
import { clamp, palette } from '../core/constants.js?h=cac072f25f71f353';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { DEFAULT_SETTINGS, DEFAULT_THEME, DEFAULT_TURTLE_VOLUMES, preferences } from '../model/preferences.js?h=d40609dfaa13c3c5';

const THEME_STORAGE='aghata-theme-v1';

function validColor(value){return typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);}

// Bumped when the factory colours change: a theme saved before that loads
// with the new factory colours once (its other settings stay).
const SETTINGS_VERSION=1;
const COLOR_VERSION=2,COLOR_KEYS=['fieldColor','appColor','inkColor','selectedToolColor','keyColors','keyColorMode','keyShade','ballColors'];

function readTheme(){
 try{
  const raw=JSON.parse(localStorage.getItem(THEME_STORAGE)||'{}'),stale=raw.colorVersion!==COLOR_VERSION;
  const data=stale?Object.fromEntries(Object.entries(raw).filter(([key])=>!COLOR_KEYS.includes(key))):raw;
  preferences.fieldColor=validColor(data.fieldColor)?data.fieldColor:DEFAULT_THEME.fieldColor;
  preferences.appColor=validColor(data.appColor)?data.appColor:DEFAULT_THEME.appColor;
  preferences.inkColor=validColor(data.inkColor)?data.inkColor:DEFAULT_THEME.inkColor;
  preferences.selectedToolColor=validColor(data.selectedToolColor)?data.selectedToolColor:DEFAULT_THEME.selectedToolColor;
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
  preferences.paperTexture=data.paperTexture!==false;
  const sort=v=>v==='abc'||v==='newest'?v:null;
  preferences.soundSort={own:sort(data.soundSort?.own)||'newest',samuli:sort(data.soundSort?.samuli)||'abc'};
  preferences.randomStyle=Number.isInteger(data.randomStyle)&&data.randomStyle>=1&&data.randomStyle<=5?data.randomStyle:1;
  preferences.keyColorMode=data.keyColorMode==='octave'||data.keyColorMode==='each'?data.keyColorMode:DEFAULT_THEME.keyColorMode;
  preferences.keyShade=Number.isFinite(data.keyShade)?Math.max(0,Math.min(100,data.keyShade)):DEFAULT_THEME.keyShade;
  preferences.keyColors=Object.fromEntries(Object.entries(data.keyColors||DEFAULT_THEME.keyColors).filter(([note,color])=>Number(note)>=36&&Number(note)<=71&&validColor(color)));
  ballState.balls.forEach((ball,i)=>ball.color=validColor(data.ballColors?.[i])?data.ballColors[i]:palette[i]);
  if(stale&&Object.keys(raw).length)saveTheme();
 }catch{}
}

function saveTheme(){try{localStorage.setItem(THEME_STORAGE,JSON.stringify({colorVersion:COLOR_VERSION,settingsVersion:SETTINGS_VERSION,fieldColor:preferences.fieldColor,appColor:preferences.appColor,inkColor:preferences.inkColor,selectedToolColor:preferences.selectedToolColor,showPins:preferences.showPins,showGrid:preferences.showGrid,gravityStrength:preferences.gravityStrength,panWidth:preferences.panWidth,reverb:preferences.reverb,glue:preferences.glue,delaySync:preferences.delaySync,delayDivision:preferences.delayDivision,delayMs:preferences.delayMs,delayFeedback:preferences.delayFeedback,delayLowpass:preferences.delayLowpass,delayHighpass:preferences.delayHighpass,delayWow:preferences.delayWow,magnetModel:preferences.magnetModel,sliceMethod:preferences.sliceMethod,collisionFlash:preferences.collisionFlash,selectionBox:preferences.selectionBox,paperTexture:preferences.paperTexture,randomStyle:preferences.randomStyle,soundSort:preferences.soundSort,keyColors:preferences.keyColors,keyColorMode:preferences.keyColorMode,keyShade:preferences.keyShade,ballColors:ballState.balls.map(b=>b.color)}));}catch{}}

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

export { THEME_STORAGE, validColor, readTheme, saveTheme, TURTLE_VOLUME_STORAGE, readTurtleSettings, saveTurtleSettings };
