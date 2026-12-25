import { changes, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W } from '../core/constants.js?h=cac072f25f71f353';
import { closestShape, selectedShapes } from './selection.js?h=218b92acbf94af28';
import { editorState, snapDrawingPoint } from './state.js?h=9a2180734713b99e';
import { clipWallByBite, eraseFilled } from '../geometry/cutting.js?h=8c392e7d1bbe14c6';
import { distanceToSegment } from '../geometry/primitives.js?h=d83686ab54ef48a9';
import { insideShape, shapeContact, shapeHasFill, solidWall, wrappedDelta } from '../geometry/strokes.js?h=abf440ebc037a1dc';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { BRUSH_LABELS, brush, brushOf, makeShape, newBrushSeed, nextBrush } from '../model/brush.js?h=2a9c62c15b909230';
import { rememberDrawing } from '../model/history.js?h=e4c4b96dca2cff9c';
import { currentShapes, isOverlay, scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { preferences } from '../model/preferences.js?h=0aea4a600ef4ce3c';
import { radius } from '../physics/ball-body.js?h=7bbda63c5e1120d1';
import { createJoint, jointNear, removeJoint } from '../physics/joints.js?h=5a797aa345703cf2';
import { pinDrawnShape, unpinDrawnShape } from '../physics/wall-motion.js?h=9e0be9c209f26965';

function randomBetween(min,max){return min+Math.random()*(max-min);}

function randomPick(list){return list[Math.floor(Math.random()*list.length)];}

const RANDOM_WALLS=18;

// A random six-note scale (the scale dialog's random button).
function randomScale(){
 const pitches=Array.from({length:12},(_,i)=>i);
 for(let i=pitches.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pitches[i],pitches[j]]=[pitches[j],pitches[i]];}
 return pitches.slice(0,6).sort((a,b)=>a-b);
}

function rotatePoints(points,cx,cy,angle){const c=Math.cos(angle),s=Math.sin(angle);return points.map(p=>({x:cx+(p.x-cx)*c-(p.y-cy)*s,y:cy+(p.x-cx)*s+(p.y-cy)*c}));}

// RANDOM styles (the numbered button under RANDOM): 1 everything (the
// original mix), 2 organic areas and lines, 3 geometric only, 4 organic
// areas only, 5 organic lines only.
const ORGANIC_AREAS=['region','blob'],ORGANIC_LINES=['arc','wave','squiggle'];
const RANDOM_STYLES=[
 ['line','arc','wave','irregular','circle','square','polygon','region'],
 [...ORGANIC_AREAS,...ORGANIC_LINES,'irregular'],
 ['line','square','circle','polygon'],
 ORGANIC_AREAS,
 ORGANIC_LINES
];
const RANDOM_STYLE_COUNT=RANDOM_STYLES.length;
function randomStyleKinds(style){return RANDOM_STYLES[(style-1+RANDOM_STYLE_COUNT)%RANDOM_STYLE_COUNT]||RANDOM_STYLES[0];}

// A smooth closed (blob) or open (squiggle) curve: a few random control
// points through a Catmull-Rom spline.
function smoothCurve(controls,closed,samples=8){
 const n=controls.length,out=[],at=i=>closed?controls[(i+n)%n]:controls[Math.max(0,Math.min(n-1,i))];
 for(let i=0;i<(closed?n:n-1);i++){
  const p0=at(i-1),p1=at(i),p2=at(i+1),p3=at(i+2);
  for(let k=0;k<samples;k++){const t=k/samples,t2=t*t,t3=t2*t;
   out.push({x:.5*(2*p1.x+(-p0.x+p2.x)*t+(2*p0.x-5*p1.x+4*p2.x-p3.x)*t2+(-p0.x+3*p1.x-3*p2.x+p3.x)*t3),y:.5*(2*p1.y+(-p0.y+p2.y)*t+(2*p0.y-5*p1.y+4*p2.y-p3.y)*t2+(-p0.y+3*p1.y-3*p2.y+p3.y)*t3)});}
 }
 if(!closed)out.push({...controls[n-1]});
 return out;
}

// One random element in the style of the drawing tools. Returns its points
// (around the origin) and whether it is closed / filled.
function randomForm(kinds=RANDOM_STYLES[0]){
 const size=randomBetween(50,300),kind=randomPick(kinds);
 let points,closed=false,filled=false;
 if(kind==='line')points=[{x:-size/2,y:0},{x:size/2,y:0}];
 else if(kind==='arc'){const r=size/2,sweep=randomBetween(Math.PI/3,Math.PI*1.5),n=Math.max(8,Math.round(sweep/.12));points=Array.from({length:n+1},(_,i)=>({x:r*Math.cos(-sweep/2+sweep*i/n),y:r*Math.sin(-sweep/2+sweep*i/n)}));}
 else if(kind==='wave'){const n=36,amplitude=randomBetween(8,size/5),cycles=randomBetween(1,4);points=Array.from({length:n+1},(_,i)=>({x:-size/2+size*i/n,y:amplitude*Math.sin(cycles*2*Math.PI*i/n)}));}
 else if(kind==='square'){const w=size*randomBetween(.4,1),h=size*randomBetween(.4,1);points=[{x:-w/2,y:-h/2},{x:w/2,y:-h/2},{x:w/2,y:h/2},{x:-w/2,y:h/2}];closed=true;}
 else if(kind==='circle'){const rx=size/2*randomBetween(.5,1),ry=Math.random()<.5?rx:size/2*randomBetween(.3,1);points=Array.from({length:48},(_,i)=>({x:rx*Math.cos(i*Math.PI/24),y:ry*Math.sin(i*Math.PI/24)}));closed=true;}
 else if(kind==='blob'){const n=5+Math.floor(Math.random()*4),r=size/2;points=smoothCurve(Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n+randomBetween(-.3,.3),q=r*randomBetween(.6,1.2);return {x:q*Math.cos(a),y:q*Math.sin(a)};}),true,7);closed=true;filled=true;}
 else if(kind==='squiggle'){const n=4+Math.floor(Math.random()*3);points=smoothCurve(Array.from({length:n},(_,i)=>({x:-size/2+size*i/(n-1),y:randomBetween(-size/3,size/3)})),false,8);}
 else if(kind==='polygon'){const n=3+Math.floor(Math.random()*6),r=size/2;points=Array.from({length:n},(_,i)=>({x:r*Math.cos(i*2*Math.PI/n),y:r*Math.sin(i*2*Math.PI/n)}));closed=true;}
 else{const n=6+Math.floor(Math.random()*6),r=size/2;points=Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n+randomBetween(-.25,.25),q=r*randomBetween(.55,1.25);return {x:q*Math.cos(a),y:q*Math.sin(a)};});closed=true;filled=kind==='region';}
 return {points,closed,filled};
}

// Nothing selected: a new random scale and a varied set of walls on it.
// Selection: only the colours (notes) of the selected walls change.
// `pitches` (0–11) default to the SCALE; a DRUM instrument passes all 12
// (ui/common.js), since every note colour is its own drum sound.
// With the grid on, every point snaps to it (as drawing does); repeated
// points are dropped. Returns null when too little of the form remains.
function snapForm(points,closed){
 const out=[];
 for(const p of points){const q=snapDrawingPoint(p),last=out.at(-1);if(!last||last.x!==q.x||last.y!==q.y)out.push(q);}
 if(closed&&out.length>1&&out[0].x===out.at(-1).x&&out[0].y===out.at(-1).y)out.pop();
 return out.length>=(closed?3:2)?out:null;
}

function generateRandomDrawing(pitches=scene.scale,style=preferences.randomStyle){
 if(scene.drawBank<0)return false;
 const selected=selectedShapes();
 if(selected.length){
  const notes=[];for(let octave=0;octave<3;octave++)for(const pitch of pitches)notes.push(36+12*octave+pitch);
  const targets=selected.filter(shape=>shape.material==='note');if(!targets.length||!notes.length)return false;
  rememberDrawing();
  for(const shape of targets){const choices=notes.length>1?notes.filter(n=>n!==shape.note):notes;shape.note=randomPick(choices);}
  changes.field=true;return 'colours';
 }
 // 18 walls with random notes of the current scale (three octaves); the scale
 // itself is randomized only by the scale dialog's own random button.
 const notes=[];for(let octave=0;octave<3;octave++)for(const pitch of pitches)notes.push(36+12*octave+pitch);
 if(!notes.length)return false;
 rememberDrawing();
 const walls=[],margin=32;
 for(let count=0;count<RANDOM_WALLS;count++){const note=randomPick(notes);
  let shape;
  for(let tries=0;tries<24;tries++){
   const form=randomForm(randomStyleKinds(style)),angle=Math.random()*Math.PI*2,local=rotatePoints(form.points,0,0,angle);
   const minX=Math.min(...local.map(p=>p.x)),maxX=Math.max(...local.map(p=>p.x)),minY=Math.min(...local.map(p=>p.y)),maxY=Math.max(...local.map(p=>p.y));
   const x=margin-minX+Math.random()*Math.max(0,W-2*margin-(maxX-minX)),y=margin-minY+Math.random()*Math.max(0,H-2*margin-(maxY-minY));
   let points=local.map(p=>({x:p.x+x,y:p.y+y}));
   if(scene.grid>0){points=snapForm(points,form.closed);if(!points)continue;}
   shape=makeShape(points,form.closed,form.filled);shape.material='note';shape.note=note;
   const segments=points.map((p,k)=>[p,points[(k+1)%points.length]]).slice(0,form.closed?points.length:points.length-1);
   if(!ballState.balls.some(ball=>ball.enabled&&(segments.some(([a,b])=>distanceToSegment(ball,a,b)?.distance<radius(ball)+shape.stroke/2+12)||(form.filled&&insideShape(ball,shape)))))break;
  }
  if(shape)walls.push(shape);
 }
 currentShapes().push(...walls);editorState.selection.clear();return 'walls';
}

const drawingTools=['pencil','pencilFill','line','rectangle','ellipse','polygon','teleport'];

const routeTools=['playheadPath','playheadEraser'];

function selectTool(t){
 uiActions.leaveText?.(t);
 brush.tool=t;changes.field=true;
 if(drawingTools.includes(t)||routeTools.includes(t)||t==='pin'||t==='text'){editorState.selection.clear();changes.field=true;uiUpdates.common();}
 uiUpdates.tools();
}

function chooseNote(n){
 brush.keyChosen=true;brush.note=n;brush.material='note';const shapes=selectedShapes();
 if(shapes.length){rememberDrawing();for(const shape of shapes){shape.note=n;shape.material='note';}changes.field=true;}uiUpdates.common();
}

function chooseMaterial(material){
 brush.keyChosen=true;brush.material=material;const shapes=selectedShapes();
 if(shapes.length){rememberDrawing();for(const shape of shapes)shape.material=material;changes.field=true;}uiUpdates.common();
}

function eraseCircle(p,r){
 const remaining=[],selected=new Set();let changed=false;
 for(const shape of currentShapes()){
  const result=shapeHasFill(shape)?eraseFilled(shape,p,r):clipWallByBite(shape,p,r);
  if(result.changed)changed=true;remaining.push(...result.shapes);if(editorState.selection.has(shape))for(const piece of result.shapes)selected.add(piece);
 }
 if(changed){if(!editorState.draft.recorded){rememberDrawing();editorState.draft.recorded=true;}scene.banks[scene.drawBank]=remaining;editorState.selection=selected;changes.field=true;}
}

function eraseAt(p,erase=eraseCircle){
 const r=Math.max(4,brush.stroke*W/(2*463.0137)),previous=editorState.draft.previous,d=Math.hypot(p.x-previous.x,p.y-previous.y),n=Math.max(1,Math.ceil(d/Math.max(2,r*.65)));
 for(let i=1;i<=n;i++)erase({x:previous.x+(p.x-previous.x)*i/n,y:previous.y+(p.y-previous.y)*i/n},r);
 editorState.draft.previous=p;
}

function newDraft(p){const t=brush.tool;const shape=makeShape([{...p},{...p}],['rectangle','ellipse','polygon','teleport','pencilFill'].includes(t),t==='teleport'||t==='pencilFill');if(t==='teleport'){shape.material='teleport';shape.filled=true;}return shape;}

function updateDraft(p){const d=editorState.draft,s=d.shape;if(!s)return;p=snapDrawingPoint(p);const a=d.start,t=d.tool;if(t==='pencil'||t==='pencilFill'){if(Math.hypot(p.x-s.points.at(-1).x,p.y-s.points.at(-1).y)>1)s.points.push(p);}else if(t==='line')s.points=[a,p];else if(t==='rectangle')s.points=[a,{x:p.x,y:a.y},p,{x:a.x,y:p.y}];else if(t==='ellipse'){const cx=(a.x+p.x)/2,cy=(a.y+p.y)/2,rx=Math.abs(a.x-p.x)/2,ry=Math.abs(a.y-p.y)/2;s.points=Array.from({length:48},(_,i)=>({x:cx+rx*Math.cos(i*2*Math.PI/48),y:cy+ry*Math.sin(i*2*Math.PI/48)}));}else if(t==='polygon'||t==='teleport'){const r=t==='teleport'?35:Math.max(3,Math.hypot(a.x-p.x,a.y-p.y)),n=t==='teleport'?6:brush.polygonSides;s.points=Array.from({length:n},(_,i)=>({x:a.x+r*Math.cos(i*2*Math.PI/n),y:a.y+r*Math.sin(i*2*Math.PI/n)}));}changes.field=true;}

// PIN: on one object it pins the object to the background (at most one pin
// each); where two or more objects overlap it joins all of them with a joint
// that moves with them. Tapping an existing pin or joint removes it.
function pinAt(point){
 const shapes=currentShapes().filter(shape=>shape.material!=='poop'&&!isOverlay(shape));
 const joint=jointNear(shapes,point,17);
 if(joint){rememberDrawing();removeJoint(joint);changes.field=true;uiUpdates.status('joint removed');return;}
 const pinned=shapes.find(shape=>shape.pin&&Math.hypot(wrappedDelta(point.x-shape.pin.x,W),wrappedDelta(point.y-shape.pin.y,H))<=17);
 if(pinned){rememberDrawing();unpinDrawnShape(pinned);uiUpdates.status('pin removed');return;}
 const touched=[];
 for(const shape of shapes){
  if(shapeHasFill(shape)&&insideShape(point,shape)){touched.push({shape,point});continue;}
  const hit=shapeContact(point,shape,15);if(hit)touched.push({shape,point:{x:hit.qx,y:hit.qy}});
 }
 if(touched.length>=2){
  const centre={x:touched.reduce((sum,t)=>sum+t.point.x,0)/touched.length,y:touched.reduce((sum,t)=>sum+t.point.y,0)/touched.length};
  rememberDrawing();const joined=createJoint(touched.map(t=>t.shape),centre);changes.field=true;
  uiUpdates.status(joined>=2?`joint placed (${joined} objects)`:'joint not possible here');return;
 }
 const index=closestShape(point,15,shapes),shape=shapes[index];if(!shape)return;
 let target=point;
 if(!shapeHasFill(shape)||!insideShape(point,shape)){
  const hit=shapeContact(point,shape,15);if(!hit)return;target={x:hit.qx,y:hit.qy};
 }
 rememberDrawing();pinDrawnShape(shape,target);uiUpdates.status('pin placed');
}

// DELETE: one tap removes a whole element (never part of it), with its pin
// and every joint it belongs to; the other members keep their own joints.
function deleteAt(point,tolerance=15){
 const shapes=currentShapes();
 let index=shapes.length-1;
 while(index>=0&&!(shapeHasFill(shapes[index])&&insideShape(point,shapes[index])))index--;
 if(index<0)index=closestShape(point,tolerance);
 const shape=shapes[index];if(!shape)return false;
 rememberDrawing();
 for(const joint of [...(shape.joints||[])]){const group=shapes.filter(other=>other.joints?.some(j=>j.id===joint.id)).map(other=>({shape:other,joint:other.joints.find(j=>j.id===joint.id)}));removeJoint(group);}
 shapes.splice(shapes.indexOf(shape),1);editorState.selection.delete(shape);changes.field=true;uiUpdates.status('deleted');return true;
}

// BRUSH: with a selection it restyles the selected elements in place (seed,
// geometry, motion and musical settings untouched); otherwise it sets the
// style for new drawing.
function cycleBrush(){
 const shapes=selectedShapes(),current=shapes.length?brushOf(shapes[0]):brushOf({brush:brush.brushStyle});
 const next=nextBrush(current);
 brush.brushStyle=next;
 if(shapes.length){rememberDrawing();for(const shape of shapes){if(shape.text)continue;shape.brush=next;shape.brushSeed||=newBrushSeed();}changes.field=true;}
 uiUpdates.tools();uiUpdates.status(`brush ${BRUSH_LABELS[next]}`);return next;
}

function clearDrawing(){
 if(scene.drawBank<0)return;
 rememberDrawing();scene.banks[scene.drawBank]=[];editorState.selection.clear();changes.field=true;
}
function selectDrawingBank(index){scene.drawBank=index;editorState.selection.clear();changes.field=true;}

export { deleteAt, cycleBrush, clearDrawing, selectDrawingBank, generateRandomDrawing, RANDOM_STYLE_COUNT, drawingTools, routeTools, selectTool, chooseNote, chooseMaterial, eraseCircle, eraseAt, newDraft, updateDraft, pinAt, randomScale };
