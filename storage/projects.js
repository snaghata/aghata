import { changes, music, sceneEvents } from '../core/bridge.js?h=680d3db0c957a147';
import { historyUndo, historyRedo } from '../model/history.js?h=379fe9bc529e3934';
import { cancelTurtleVisit } from '../physics/turtle.js?h=476e5f3fa1a7e782';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { editorState } from '../editing/state.js?h=f5a00ade96c986d5';
import { normalizePlayheadPaths } from '../geometry/routes.js?h=865b4df3c307c3aa';
import { ballState, defaultProp } from '../model/balls.js?h=7b3601d915f3b083';
import { ballAppearance, restoreBallAppearances } from '../model/ball-appearance.js?h=98de42793a6dc02a';
import { brush } from '../model/brush.js?h=0e4901824a4e96dc';
import { normalizeScale } from '../model/music.js?h=9fb74e44ef19b07f';
import { projectEffects, restoreEffects } from '../model/preferences.js?h=49163d8c1f01b730';
import { audioRuntime } from '../audio/context.js?h=c35d209509450bc6';
import { applyDelay, applyMaster } from '../audio/master-bus.js?h=27b1628a264e3329';
import { applyDefaults } from './defaults.js?h=af0f743030d3da9b';
import { saveTheme } from './preferences.js?h=6633078c8217949c';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { sequenceState } from '../model/sequencer.js?h=ea171e9d3f20b8a5';
import { normalizeLoopSettings } from '../model/timing.js?h=9eebb925a2d246d4';
import { normalizeJoints } from '../physics/joints.js?h=b2f60fad66027d63';
import { constrain } from '../physics/ball-body.js?h=214752e05a5a4f43';
import { resetPlayhead } from '../physics/playhead.js?h=8da2ef9a7837b9d1';
import { releaseAllPlayheads, releasePlayheadContacts } from '../physics/playhead-notes.js?h=d5e5fbdc968acb5d';
import { applyRestoredSounds, prepareSounds, serializeSounds } from './sounds.js?h=c33bddb22cf4959f';

// Name of the open project: recordings remember it for the sample library.
const projectInfo={name:defaultProjectName()};

function defaultProjectName(){const d=new Date(),p=n=>String(n).padStart(2,'0');return `project ${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}`;}

// autosave passes includeSamples=false and stores the audio separately.
function projectData(includeSamples=true,banks=scene.banks){return{version:1,name:projectInfo.name,banks:banks.map(bank=>bank.map(({color,...shape})=>shape)),drawBank:scene.drawBank,master:ballState.master,balls:ballState.balls.map(b=>({settings:b.settings,enabled:b.enabled,anchor:b.anchor,x:b.x,y:b.y,playMode:b.playMode,batMode:b.batMode,paths:b.paths,pathsVisible:b.pathsVisible,pathMode:b.pathMode,noteMode:b.noteMode})),ballAppearance:[...ballAppearance],seq:sequenceState.seq,warp:scene.warp,wallCollisions:scene.wallCollisions,batReturnForce:scene.batReturnForce,scale:scene.scale.slice(),tempo:scene.tempo,grid:scene.grid,brushMagnet:brush.brushMagnet,pbAmount:scene.pbAmount,pbGlide:scene.pbGlide,looper:{...scene.looper},effects:projectEffects(),sounds:serializeSounds(includeSamples)};}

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
  paths:normalizePlayheadPaths(b.paths),pathsVisible:b.pathsVisible!==false,pathMode:['loop','forward','pingpong'].includes(b.pathMode)?b.pathMode:'loop',
  noteMode:b.noteMode==='gate'?'gate':'trigger',head:null,pairContacts:new Set(),edgeContacts:{x:null,y:null},drawnContact:null,
  flightDistance:0,poopContacts:new Set(),squash:0,squashDrive:0,squashHold:0,squashVelocity:0,delaySend:false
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
 restoreBallAppearances(data.ballAppearance,ballState.balls);
 editorState.selection.clear();historyUndo.length=historyRedo.length=0;changes.field=true;sceneEvents.projectChanged?.();
}

// New drawing projects preserve the instrument configurations, as in 32b,
// except those with the user's own defaults (storage/defaults.js).
function newDrawingProject(){
 cancelTurtleVisit();releaseAllPlayheads();projectInfo.name=defaultProjectName();
 for(const ball of ballState.balls){ball.paths=[];ball.pathsVisible=true;if(ball.playMode==='playhead')resetPlayhead(ball);}
 historyUndo.length=historyRedo.length=0;scene.banks=Array.from({length:9},()=>[]);
 applyDefaults();
 scene.drawBank=0;editorState.selection.clear();changes.field=true;
}

export { newDrawingProject, projectData, restoreProject, projectInfo, defaultProjectName };
