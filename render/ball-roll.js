import { isFlatAppearance } from '../model/ball-appearance.js?h=98de42793a6dc02a';

// Visual orientation only. Physics supplies travelled arc and direction;
// rendering composes that rotation without altering any ball state.
function createRollPose(){return {name:'default',head:false,phase:0,x:0,y:0,z:0,w:1,u:0,v:0};}
const poses=Array.from({length:3},createRollPose);
function resetRollPose(pose,name,head,phase){
 pose.name=name;pose.head=head;pose.phase=phase;
 pose.x=pose.y=pose.z=pose.u=pose.v=0;pose.w=1;
}
function advanceRollPose(pose,phase,direction){
 // Signed shortest arc: an interpolated phase may step back a hair when the
 // blend switches off at a contact; that must not read as a full turn.
 const delta=((phase-pose.phase)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI;
 pose.phase=phase;
 if(Math.abs(delta)<.000001)return;
 if(isFlatAppearance(pose.name)){
  const theta=direction*Math.PI/180;
  pose.u-=delta*Math.cos(theta)/(2*Math.PI);
  pose.v-=delta*Math.sin(theta)/Math.PI;
  // u repeats every 1 and v mirrors every 2 on the GPU; keep the offsets small
  // without a visible jump.
  pose.u-=Math.floor(pose.u);pose.v-=2*Math.floor(pose.v*.5);
  return;
 }
 const half=delta*.5,theta=direction*Math.PI/180,sine=Math.sin(half);
 const a=Math.sin(theta)*sine,b=Math.cos(theta)*sine,c=Math.cos(half);
 const {x,y,z,w}=pose;
 const qx=c*x+a*w+b*z,qy=c*y+b*w-a*z,qz=c*z+a*y-b*x,qw=c*w-a*x-b*y;
 const inverse=1/Math.hypot(qx,qy,qz,qw);
 pose.x=qx*inverse;pose.y=qy*inverse;pose.z=qz*inverse;pose.w=qw*inverse;
}
function readRollPose(index,name,ball){
 const pose=poses[index],head=ball.playMode==='playhead';
 if(pose.name!==name||pose.head!==head)resetRollPose(pose,name,head,ball.rollPhase);
 else if(!head&&name!=='default'&&ball.enabled&&pose.phase!==ball.rollPhase)advanceRollPose(pose,ball.rollPhase,ball.rollDirection);
 return pose;
}
export { createRollPose, resetRollPose, advanceRollPose, readRollPose };
