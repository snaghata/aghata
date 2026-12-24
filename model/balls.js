import { palette } from '../core/constants.js?h=cac072f25f71f353';

const defaultProp={volume:85,size:20,octave:1,speed:64,weight:24,ghost:false,magnet:0,bouncy:.3,gate:420,loop:9,loopValue:10,loopSeconds:2,sync:false,loopEnabled:false,headSize:20,direction:1};

const initialPositions=[[1036,646],[684,737],[1058,267]];

const initialVelocities=[[.76,.54],[-.82,.57],[-.55,-.83]];

function makeBall(i){const [x,y]=initialPositions[i],[vx,vy]=initialVelocities[i];return {x,y,vx:vx*200,vy:vy*200,enabled:true,playMode:'hit',batMode:'off',paths:[],pathsVisible:true,pathMode:'loop',noteMode:'trigger',head:null,color:palette[i],settings:{...defaultProp},anchor:{x,y,vx:vx*200,vy:vy*200},cooldown:0,teleportCooldown:0,returnElapsed:0,bend:0,bounceBoost:1,squash:0,squashVelocity:0,squashAngle:0,squashDrive:0,squashHold:0,edgeContacts:{x:null,y:null},drawnContact:null,pairContacts:new Set(),pairRecovery:0,flightDistance:0,rollPhase:i*1.6,rollDirection:Math.atan2(vy,vx)*180/Math.PI,wallContact:null,poopContacts:new Set()};}

function masterPlayMode(){return ballState.balls.filter(ball=>ball.playMode==='playhead').length>=2?'playhead':'hit';}

const ballState={
 master:{...defaultProp},
 balls:Array.from({length:3},(_,i)=>makeBall(i)),
 selectedBall:0,
 // ALL (table): edits apply to every ball of the same type. UI state only.
 groupEdit:false
};

export { defaultProp, initialPositions, initialVelocities, makeBall, masterPlayMode, ballState };
