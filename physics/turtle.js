import { changes, music } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W, clamp, clone } from '../core/constants.js?h=cac072f25f71f353';
import { editorState } from '../editing/state.js?h=9a2180734713b99e';
import { clipWallByBite } from '../geometry/cutting.js?h=8c392e7d1bbe14c6';
import { distanceToSegment } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { shapeSegments } from '../geometry/strokes.js?h=abf440ebc037a1dc';
import { MOUTH_REACH, SHELL_X, SHELL_Y, TURTLE_MARGIN, TURTLE_SCALE } from '../geometry/turtle-metrics.js?h=1157a1e83c238191';
import { makeShape } from '../model/brush.js?h=2a9c62c15b909230';
import { noteColor } from '../model/colors.js?h=9b62c3a22d83895b';
import { historyRedo, historyUndo, rememberDrawing } from '../model/history.js?h=e4c4b96dca2cff9c';
import { preferences } from '../model/preferences.js?h=0aea4a600ef4ce3c';
import { currentShapes, scene, isOverlay, wallShapes } from '../model/scene.js?h=f5fa828e4dc1cbea';

const POOP_INTERVAL_SCALE=5;
// Seconds the turtle stays awake after the food runs out before hiding.
const REST_DELAY=3;
// The brighter the green, the faster the walk (no green 20 % slower, middle
// green the normal speed, the brightest green 20 % faster).
const GREEN_SPEED=.2,GREEN_CHECK=.4;

const turtle={active:false,entering:false,leaving:false,x:0,y:0,heading:0,vx:0,vy:0,target:null,retarget:0,phase:0,biteTimer:0,biteCooldown:0,food:null,dragging:false,visit:null,poopTimer:0,foodReserve:0,resting:false,hide:0,foodCheck:0,restDelay:null,stepIndex:0};

function randomBetween(min,max){return min+Math.random()*(max-min);}

function toggleTurtle(){
 if(!turtle.active){
  turtle.visit={bites:new Map(),banks:clone(scene.banks),undo:historyUndo.slice(),redo:historyRedo.slice()};
  const side=Math.floor(Math.random()*4),offset=185;let x,y,target;
  if(side===0){x=-offset;y=randomBetween(190,H-190);target={x:randomBetween(260,420),y:clamp(y+randomBetween(-150,150),180,H-180)};}
  else if(side===1){x=W+offset;y=randomBetween(190,H-190);target={x:W-randomBetween(260,420),y:clamp(y+randomBetween(-150,150),180,H-180)};}
  else if(side===2){x=randomBetween(190,W-190);y=-offset;target={x:clamp(x+randomBetween(-150,150),180,W-180),y:randomBetween(260,420)};}
  else{x=randomBetween(190,W-190);y=H+offset;target={x:clamp(x+randomBetween(-150,150),180,W-180),y:H-randomBetween(260,420)};}
  Object.assign(turtle,{active:true,entering:true,leaving:false,x,y,target,heading:Math.atan2(target.y-y,target.x-x),vx:0,vy:0,retarget:0,biteTimer:0,biteCooldown:0,food:null,dragging:false,poopTimer:randomBetween(3,6)*POOP_INTERVAL_SCALE,foodReserve:0,resting:false,hide:0,foodCheck:0,restDelay:null});
 }else if(turtle.leaving){turtle.leaving=false;turtle.entering=false;chooseTurtleTarget();}
 else{
  const distances=[Math.abs(turtle.x),Math.abs(W-turtle.x),Math.abs(turtle.y),Math.abs(H-turtle.y)],side=distances.indexOf(Math.min(...distances));
  turtle.leaving=true;turtle.entering=false;turtle.food=null;turtle.resting=false;
  turtle.target=side===0?{x:-220,y:turtle.y}:side===1?{x:W+220,y:turtle.y}:side===2?{x:turtle.x,y:-220}:{x:turtle.x,y:H+220};
 }
}

function cancelTurtleVisit(){
 turtle.active=false;turtle.dragging=false;turtle.visit=null;turtle.food=null;
}

function finishTurtleVisit(){
 const visit=turtle.visit;
 if(visit&&preferences.restoreAfterTurtle){scene.banks=visit.banks.map((bank,i)=>[...bank.filter(shape=>shape.material!=='poop'),...scene.banks[i].filter(shape=>shape.material==='poop')]);historyUndo.splice(0,historyUndo.length,...visit.undo);historyRedo.splice(0,historyRedo.length,...visit.redo);editorState.selection.clear();changes.field=true;}
 cancelTurtleVisit();
}

function leaveDropping(){
 if(scene.drawBank<0||scene.banks.reduce((count,bank)=>count+bank.filter(s=>s.material==='poop').length,0)>=100)return false;
 const center=turtlePoint(200,512),length=randomBetween(14,22),width=randomBetween(8,12),heading=turtle.heading,c=Math.cos(heading),s=Math.sin(heading);
 if(center.x<length||center.x>W-length||center.y<length||center.y>H-length)return false;
 const points=Array.from({length:18},(_,i)=>{const a=i*2*Math.PI/18,bump=1+.1*Math.sin(a*3+heading);const x=Math.cos(a)*length*bump,y=Math.sin(a)*width*bump;return{x:center.x+x*c-y*s,y:center.y+x*s+y*c};});
 const shape=makeShape(points,true,true);Object.assign(shape,{material:'poop',magnet:0,anchor:10,bouncy:0,stroke:2});currentShapes().push(shape);changes.field=true;return true;
}

function turtlePoint(x,y){const a=turtle.heading+Math.PI/2,c=Math.cos(a),s=Math.sin(a),dx=(x-SHELL_X)*TURTLE_SCALE,dy=(y-SHELL_Y)*TURTLE_SCALE;return{x:turtle.x+dx*c-dy*s,y:turtle.y+dx*s+dy*c};}

function turtleContains(point){
 if(!turtle.active)return false;
 const dx=point.x-turtle.x,dy=point.y-turtle.y,c=Math.cos(turtle.heading),s=Math.sin(turtle.heading),forward=dx*c+dy*s,side=-dx*s+dy*c;
 return (forward/112)**2+(side/94)**2<=1||((forward-108)/44)**2+(side/37)**2<=1;
}

function dragTurtle(point,offset){
 turtle.x=clamp(point.x+offset.x,-TURTLE_MARGIN,W+TURTLE_MARGIN);turtle.y=clamp(point.y+offset.y,-TURTLE_MARGIN,H+TURTLE_MARGIN);
 turtle.vx=0;turtle.vy=0;
}

// 0 (no green) … 1 (pure bright green) from the element's drawn colour.
function greenness(shape){
 if(['mute','sand','ice','teleport','poop','delay'].includes(shape.material))return 0;
 const color=noteColor(shape.note);if(!/^#[0-9a-f]{6}$/i.test(color))return 0;
 const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);
 return clamp(g-Math.max(r,b),0,1)**.7*Math.sqrt(g);
}

// Green as people see it: a clear hue between yellow-green and turquoise,
// however dark or light. Remembered per colour (asked on every bite).
const greenColors=new Map();
function isGreen(shape){
 if(['mute','sand','ice','teleport','poop','delay'].includes(shape.material))return false;
 const color=noteColor(shape.note);let green=greenColors.get(color);
 if(green===undefined){
  const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255),low=Math.min(r,b),spread=g-low;
  const hue=60*(2+(b-r)/(spread||1));
  green=g>Math.max(r,b)&&g>.08&&spread/g>.2&&hue>75&&hue<170;
  if(greenColors.size>200)greenColors.clear();greenColors.set(color,green);
 }
 return green;
}
function greenLeft(){return wallShapes().some(isGreen);}

// While anything green is left the turtle wants only that, nearest first.
function chooseTurtleTarget(){
 const mouth=turtlePoint(199,35),greenOnly=greenLeft();let best=null;
 for(const shape of wallShapes())if(shape.material!=='poop'&&(!greenOnly||isGreen(shape))){
  const green=greenness(shape);
  for(const [a,b] of shapeSegments(shape)){
   const hit=distanceToSegment(mouth,a,b);
   if(hit&&(!best||hit.distance<best.distance))best={shape,x:hit.qx,y:hit.qy,distance:hit.distance,green,wanted:greenOnly};
  }
 }
 if(best){turtle.food=best;turtle.target={x:best.x,y:best.y};turtle.retarget=8;turtle.resting=false;turtle.restDelay=null;return;}
 // Nothing left to eat: stay awake REST_DELAY seconds, then stop, pull into
 // the shell and stop leaving droppings. A newly drawn element wakes the
 // turtle (checked a few times a second).
 turtle.food=null;turtle.target=null;turtle.foodCheck=.4;
 if(turtle.resting)return;
 if(turtle.restDelay===null){turtle.restDelay=REST_DELAY;return;}
 if(turtle.restDelay>0)return;
 turtle.resting=true;turtle.restDelay=null;turtle.foodReserve=0;
}

function refreshFoodTarget(t){
 if(!t.food)return true;
 if(!currentShapes().includes(t.food.shape))return false;
 let best=null;
 for(const [a,b] of shapeSegments(t.food.shape)){
  const hit=distanceToSegment(t.food,a,b);if(hit&&(!best||hit.distance<best.distance))best=hit;
 }
 if(!best)return false;
 t.food.x=best.qx;t.food.y=best.qy;t.target={x:best.qx,y:best.qy};return true;
}

function advanceTurtle(dt){
 if(!turtle.active||turtle.dragging)return;
 const t=turtle;t.biteTimer=Math.max(0,t.biteTimer-dt);t.biteCooldown=Math.max(0,t.biteCooldown-dt);t.retarget-=dt;
 // Retracting takes ~0.8 s, coming out ~0.5 s; the turtle walks only when fully out.
 t.hide=clamp((t.hide||0)+(t.resting?dt/.8:-dt/.5),0,1);
 if(t.resting&&!t.leaving){
  t.vx=0;t.vy=0;t.foodCheck-=dt;
  if(t.foodCheck<=0){t.foodCheck=.4;chooseTurtleTarget();}
  return;
 }
 // Awake after the last bite: stand still, keep looking, then hide.
 if(t.restDelay!==null&&!t.leaving&&!t.entering){
  t.vx=0;t.vy=0;t.restDelay=Math.max(0,t.restDelay-dt);t.foodCheck-=dt;
  if(t.foodCheck<=0||t.restDelay===0){t.foodCheck=.4;chooseTurtleTarget();}
  if(t.restDelay!==null||t.resting)return;
 }
 if(t.hide>0){t.vx=0;t.vy=0;return;}
 if(!t.leaving){
  if(t.entering&&Math.hypot(t.target.x-t.x,t.target.y-t.y)<75){t.entering=false;chooseTurtleTarget();}
  if(!t.entering&&(!t.target||t.retarget<=0||!refreshFoodTarget(t)||(!t.food&&Math.hypot(t.target.x-t.x,t.target.y-t.y)<24)))chooseTurtleTarget();
  // Something green drawn during another meal takes over at once.
  if(t.food&&!t.food.wanted){t.foodCheck-=dt;if(t.foodCheck<=0){t.foodCheck=GREEN_CHECK;if(greenLeft())chooseTurtleTarget();}}
 }
 const target=t.target;if(!target)return;
 const dx=target.x-t.x,dy=target.y-t.y,distance=Math.hypot(dx,dy),desired=Math.atan2(dy,dx),turn=Math.atan2(Math.sin(desired-t.heading),Math.cos(desired-t.heading));
 t.heading+=clamp(turn,-2.8*dt,2.8*dt);
 // The head is well ahead of the center. Aim at the actual bite point and
 // turn in place before walking. If too close, back up to mouth distance.
 let speed=0;
 if(Math.abs(turn)<.4){
  const max=(t.biteTimer>0?64:112)*(t.food?1+GREEN_SPEED*(2*(t.food.green||0)-1):1);
  speed=t.food?clamp((distance-MOUTH_REACH)*3,-75,max):Math.min(max,distance/dt);
 }
 const oldX=t.x,oldY=t.y;
 t.x+=Math.cos(t.heading)*speed*dt;t.y+=Math.sin(t.heading)*speed*dt;
 if(!t.entering&&!t.leaving){t.x=clamp(t.x,-TURTLE_MARGIN,W+TURTLE_MARGIN);t.y=clamp(t.y,-TURTLE_MARGIN,H+TURTLE_MARGIN);}
 t.vx=(t.x-oldX)/dt;t.vy=(t.y-oldY)/dt;const phase=t.phase;t.phase+=Math.hypot(t.vx,t.vy)*dt*.12+(Math.abs(turn)>.4?dt*3:0);
 stepSounds(phase,t.phase);
 if(t.leaving){if(t.x< -185||t.x>W+185||t.y< -185||t.y>H+185)finishTurtleVisit();return;}
 // Food is converted to a limited reserve. Walking without eating gradually
 // exhausts it, so there is no endless stream of droppings on an empty field.
 t.foodReserve=Math.max(0,(t.foodReserve||0)-dt*2);
 if(t.foodReserve>=70&&Math.hypot(t.vx,t.vy)>20){t.poopTimer-=dt;if(t.poopTimer<=0){if(leaveDropping()){t.foodReserve=Math.max(0,t.foodReserve-100);t.poopTimer=POOP_INTERVAL_SCALE*randomBetween(4,8)/(1+t.foodReserve/240);}else t.poopTimer=2;}}
 if(t.biteCooldown===0&&eatWalls(turtlePoint(199,35),30)){
  t.biteTimer=.32;t.biteCooldown=.27;music.turtleSound('rousk');
  if(!t.entering){t.food=null;t.retarget=0;}
 }
}

// One undo step per drawing and visit, so the turtle's bites never push the
// user's own steps out of the history.
function rememberBites(){
 const bites=turtle.visit?.bites,entry=bites?.get(scene.drawBank);
 if(entry&&historyUndo.includes(entry))return;
 const next=rememberDrawing();bites?.set(scene.drawBank,next);
}

// The drawings that come back when the turtle leaves, or null when its bites
// stay. Autosave stores these, so a reload during a visit loses nothing.
function drawingsAfterVisit(){return turtle.visit&&preferences.restoreAfterTurtle?turtle.visit.banks:null;}

function eatWalls(mouth,radius){
 if(scene.drawBank<0||!wallShapes().length)return false;
 // Passing over other colours does not spoil the appetite for green.
 const greenOnly=greenLeft();let changed=false,eaten=0;const result=[],selection=new Set();
 for(const shape of currentShapes()){const clipped=shape.material==='poop'||isOverlay(shape)||greenOnly&&!isGreen(shape)?{changed:false,shapes:[shape]}:clipWallByBite(shape,mouth,radius);if(clipped.changed){changed=true;eaten+=clipped.eaten||0;}result.push(...clipped.shapes);if(editorState.selection.has(shape))for(const piece of clipped.shapes)selection.add(piece);}
 if(changed){turtle.foodReserve=Math.min(320,(turtle.foodReserve||0)+eaten);rememberBites();scene.banks[scene.drawBank]=result;editorState.selection=selection;changes.field=true;}
 return changed;
}

// Footsteps: each leg sets down once per gait cycle (2π of phase); the four
// legs take turns, a quarter cycle apart, each with its own sample.
function stepSounds(from,to){
 if(!turtle.active||turtle.dragging)return;
 const quarter=Math.PI/2;let next=Math.floor(from/quarter)+1;
 for(;next*quarter<=to;next++){music.turtleSound(`kave${(turtle.stepIndex%4)+1}`);turtle.stepIndex++;}
}

// Copy only presentation fields into a caller-owned reusable record.
function readTurtleVisual(out){
 out.active=turtle.active;out.x=turtle.x;out.y=turtle.y;out.heading=turtle.heading;
 out.phase=turtle.phase;out.biteTimer=turtle.biteTimer;out.hide=turtle.hide||0;return out;
}

function beginTurtleDrag(point){
 const offset={x:turtle.x-point.x,y:turtle.y-point.y};
 turtle.dragging=true;turtle.entering=false;turtle.leaving=false;turtle.food=null;return offset;
}
function endTurtleDrag(){turtle.dragging=false;turtle.food=null;turtle.retarget=0;}

export { drawingsAfterVisit, greenness, isGreen, REST_DELAY, beginTurtleDrag, endTurtleDrag, readTurtleVisual, POOP_INTERVAL_SCALE, turtle, randomBetween, toggleTurtle, cancelTurtleVisit, finishTurtleVisit, leaveDropping, turtlePoint, turtleContains, dragTurtle, chooseTurtleTarget, refreshFoodTarget, advanceTurtle, eatWalls };
