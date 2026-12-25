import { changes, music, sceneEvents } from '../core/bridge.js?h=680d3db0c957a147';
import { historyUndo, historyRedo } from '../model/history.js?h=e4c4b96dca2cff9c';
import { cancelTurtleVisit } from '../physics/turtle.js?h=75b3069db189a8f5';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { editorState } from '../editing/state.js?h=9a2180734713b99e';
import { normalizePlayheadPaths } from '../geometry/routes.js?h=acde7b73df32be02';
import { ballState, defaultProp } from '../model/balls.js?h=609e2b69bb179cd8';
import { ballAppearance, restoreBallAppearances } from '../model/ball-appearance.js?h=0ff5469020a4ef90';
import { brush } from '../model/brush.js?h=2a9c62c15b909230';
import { normalizeScale } from '../model/music.js?h=3cbad25649824f06';
import { projectEffects, restoreEffects } from '../model/preferences.js?h=0aea4a600ef4ce3c';
import { audioRuntime } from '../audio/context.js?h=c35d209509450bc6';
import { applyDelay, applyMaster } from '../audio/master-bus.js?h=228dadeb1d970a10';
import { applyDefaultColors, applyDefaults } from './defaults.js?h=0767dc5002c8aba2';
import { currentColors, saveTheme, setColors } from './preferences.js?h=7a6f949326b115bf';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { sequenceState } from '../model/sequencer.js?h=657adca1bf33b45c';
import { normalizeLoopSettings } from '../model/timing.js?h=9eebb925a2d246d4';
import { normalizeJoints } from '../physics/joints.js?h=5a797aa345703cf2';
import { constrain } from '../physics/ball-body.js?h=7bbda63c5e1120d1';
import { resetPlayhead } from '../physics/playhead.js?h=3e5fef22a7f5df21';
import { releaseAllPlayheads, releasePlayheadContacts } from '../physics/playhead-notes.js?h=5df397da5ee2ec47';
import { applyRestoredSounds, prepareSounds, serializeSounds } from './sounds.js?h=af9ae7a8b26a3a16';

// Name of the open project: recordings remember it for the sample library.
const projectInfo={name:defaultProjectName()};

function defaultProjectName(){const d=new Date(),p=n=>String(n).padStart(2,'0');return `project ${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}`;}

// autosave passes includeSamples=false and stores the audio separately.
function projectData(includeSamples=true,banks=scene.banks){return{version:1,name:projectInfo.name,banks:banks.map(bank=>bank.map(({color,...shape})=>shape)),drawBank:scene.drawBank,master:ballState.master,balls:ballState.balls.map(b=>({settings:b.settings,enabled:b.enabled,anchor:b.anchor,x:b.x,y:b.y,playMode:b.playMode,batMode:b.batMode,paths:b.paths,pathMode:b.pathMode,noteMode:b.noteMode})),ballAppearance:[...ballAppearance],seq:sequenceState.seq,warp:scene.warp,wallCollisions:scene.wallCollisions,batReturnForce:scene.batReturnForce,scale:scene.scale.slice(),tempo:scene.tempo,grid:scene.grid,routesVisible:scene.routesVisible,brushMagnet:brush.brushMagnet,pbAmount:scene.pbAmount,pbGlide:scene.pbGlide,looper:{...scene.looper},effects:projectEffects(),colors:currentColors(),sounds:serializeSounds(includeSamples)};}

// ECHO was removed in 36e. Older projects carry its settings; its upper
// limit was the wall's loudness, so that stays as the plain velocity.
function dropEcho(shape){
 if(Number.isFinite(shape.echoMax))shape.velocity=clamp(shape.echoMax,0,127);
 else if(!Number.isFinite(shape.velocity))shape.velocity=100;
 for(const key of ['echoSteps','echoMin','echoMax','echoInv','echoIndex'])delete shape[key];
}

function restoreProject(data,buffers=null){
 if(!data||!Array.isArray(data.banks)||data.banks.length!==9||!data.banks.every(Array.isArray))throw Error('Invalid project');
 // Preflight significant data before mutating the open drawing. Keep older
 // v1 projects (missing newer properties) valid and preserve embedded audio.
 const validPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 let droppings=0;
 const banks=data.banks.map(bank=>bank.filter(shape=>{
  if(!shape||!Array.isArray(shape.points)||!shape.points.length||!shape.points.every(validPoint))throw Error('Invalid drawing geometry');
  return shape.material!=='poop'||++droppings<=100;
 }).map(shape=>{
  if(shape.pin&&!validPoint(shape.pin))delete shape.pin;
  dropEcho(shape);normalizeJoints(shape);return shape;
 }));
 if(data.balls&&(!Array.isArray(data.balls)||data.balls.some(b=>!b||typeof b!=='object')))throw Error('Invalid instruments');
 const savedSounds=data.sounds?prepareSounds(data.sounds,buffers):null;
 const balls=data.balls?.slice(0,3).map((b,i)=>({
  ...b,color:ballState.balls[i].color,settings:{...defaultProp,...b.settings},
  playMode:b.playMode==='playhead'?'playhead':'hit',batMode:['off','bat','bat+','pin'].includes(b.batMode)?b.batMode:'off',
  paths:normalizePlayheadPaths(b.paths),pathMode:['loop','forward','pingpong'].includes(b.pathMode)?b.pathMode:'loop',
  noteMode:b.noteMode==='gate'?'gate':'trigger',head:null,pairContacts:new Set(),edgeContacts:{x:null,y:null},drawnContact:null,
  flightDistance:0,poopContacts:new Set(),passing:new Map(),squash:0,squashDrive:0,squashHold:0,squashVelocity:0,delaySend:false
 }));
 if(typeof data.name==='string'&&data.name.trim())projectInfo.name=data.name.trim();
 cancelTurtleVisit();scene.banks=banks;scene.drawBank=clamp(data.drawBank??0,0,8);
 scene.warp=Boolean(data.warp);scene.wallCollisions=Boolean(data.wallCollisions);
 scene.batReturnForce=clamp(Number.isFinite(data.batReturnForce)?data.batReturnForce:6,0,10);
 scene.scale=normalizeScale(data.scale);ballState.master={...defaultProp,...data.master};
 for(const ball of ballState.balls)releasePlayheadContacts(ball);
 balls?.forEach((b,i)=>{music.setDelaySend?.(i,false);Object.assign(ballState.balls[i],b);});
 ballState.balls.forEach((b,i)=>normalizeLoopSettings(b.settings,data.balls?.[i]?.settings));
 normalizeLoopSettings(ballState.master,data.master);
 const looping=ballState.balls.some(b=>b.playMode==='hit'&&b.settings.loopEnabled);
 scene.looper=data.looper?{running:Boolean(data.looper.running),sync:data.looper.sync===true}:{running:looping,sync:looping};
 // Until 36n each ball hid its own routes; all of them hidden means hidden.
 const routed=(data.balls||[]).filter(b=>b.playMode==='playhead'&&b.paths?.length);
 scene.routesVisible=typeof data.routesVisible==='boolean'?data.routesVisible:!routed.length||routed.some(b=>b.pathsVisible!==false);
 ballState.balls.forEach(b=>{constrain(b);if(b.playMode==='playhead')resetPlayhead(b);});
 if(data.seq)sequenceState.seq={...sequenceState.seq,...data.seq,running:false,nextBeat:null};
 scene.tempo=clamp(data.tempo||120,20,300);scene.grid=clamp(data.grid??0,0,60);
 brush.brushMagnet=clamp(data.brushMagnet??0,-10,10);
 scene.pbAmount=clamp(data.pbAmount??1,0,96);scene.pbGlide=clamp(data.pbGlide??120,1,2000);
 if(savedSounds)applyRestoredSounds(savedSounds);
 if(restoreEffects(data.effects)){
  if(audioRuntime.context){applyMaster(audioRuntime.context);applyDelay(audioRuntime.context);}
  saveTheme();
 }
 // A project keeps its palette; one saved before 36o has none and takes the
 // current one. After a reload (autosave) the device's own colours are newer.
 if(!buffers&&data.colors&&typeof data.colors==='object'){setColors(data.colors);saveTheme();}
 restoreBallAppearances(data.ballAppearance,ballState.balls);
 editorState.selection.clear();historyUndo.length=historyRedo.length=0;changes.field=true;sceneEvents.projectChanged?.();
}

// New drawing projects preserve the instrument configurations, as in 32b,
// except those with the user's own defaults (storage/defaults.js).
function newDrawingProject(){
 cancelTurtleVisit();releaseAllPlayheads();projectInfo.name=defaultProjectName();
 for(const ball of ballState.balls){ball.paths=[];if(ball.playMode==='playhead')resetPlayhead(ball);}
 scene.routesVisible=true;
 historyUndo.length=historyRedo.length=0;scene.banks=Array.from({length:9},()=>[]);
 applyDefaults();applyDefaultColors();
 scene.drawBank=0;editorState.selection.clear();changes.field=true;
}

export { newDrawingProject, projectData, restoreProject, projectInfo, defaultProjectName };
