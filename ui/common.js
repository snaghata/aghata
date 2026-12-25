import { beginParameterChange, parameterValue, setParameter, sizesText } from '../editing/parameters.js?h=8dcab8b6d4245d21';
import { readInstrument } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { newDrawingProject } from '../storage/projects.js?h=e3a9ded479061ba4';
import { changes, music, transport, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { RANDOM_STYLE_COUNT, chooseMaterial, chooseNote, clearDrawing, generateRandomDrawing, selectDrawingBank } from '../editing/drawing.js?h=d07c23dfaab52e0a';
import { applySelectionOperation, selectAllShapes } from '../editing/selection.js?h=218b92acbf94af28';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { brush } from '../model/brush.js?h=2a9c62c15b909230';
import { defaultKeyColors } from '../model/colors.js?h=9b62c3a22d83895b';
import { redoDrawing, undoDrawing } from '../model/history.js?h=e4c4b96dca2cff9c';
import { preferences } from '../model/preferences.js?h=0aea4a600ef4ce3c';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { toggleTurtle } from '../physics/turtle.js?h=75b3069db189a8f5';
import { toolbarArtwork } from './layout-map.js?h=5f2aa777d3e4dade';
import { bindToolCells, refreshToolCells } from './tool-cells.js?h=e128777ad2178cac';
import { barFraction, createBar, setBar } from './bar-slider.js?h=63bd85aa75daffda';
import { bindMasterPanel, refreshMasterPanel } from './master-panel.js?h=3b8b22c4e2ce5b46';
import { awaken, doubling, dragHit, makeHit, range } from './controls.js?h=814169bd6dd020c0';
import { saveProject } from './project-menu.js?h=f7681b903d2c5506';
import { viewState, views } from './session.js?h=2aaf0cef49ae6621';
import { $, box, cream, label, setText, svg } from './svg.js?h=02bc7a6934c5b6a0';
import { saveTheme } from '../storage/preferences.js?h=7a6f949326b115bf';
import { refreshGyroSettings } from './tilt.js?h=33c39244c43f269b';

function refreshToolSelection(v){
 // Several tool names share one cycling cell (SHAPE: rectangle, ellipse, line).
 const chosenHit=v.toolHits[brush.tool];for(const hit of new Set(Object.values(v.toolHits)))hit.classList.toggle('tool-chosen',hit===chosenHit);
 refreshToolCells(v);
 if(v.playheadButtons)uiUpdates.table();
 if(v.pinBackplate)v.pinBackplate.setAttribute('visibility',brush.tool==='pin'?'visible':'hidden');
 const chosen=brush.tool==='pin'?null:v.toolHits[brush.tool],plate=v.toolBackplate;
 if(!plate)return;
 plate.setAttribute('visibility',chosen?'visible':'hidden');
 if(chosen){const b=box(chosen);for(const [key,value] of Object.entries({x:b.x+1,y:b.y+1,width:b.w-2,height:b.h-2}))plate.setAttribute(key,value);}

}

function noteOutline(b,blackKeys){
 // A white key has a notch wherever a black key covers either top corner.
 let leftCut=0,rightCut=0,leftDepth=0,rightDepth=0;const end=b.x+b.w;
 for(const k of blackKeys){if(k.x<=b.x+.001&&k.x+k.w>b.x){leftCut=Math.min(b.w,k.x+k.w-b.x);leftDepth=Math.max(leftDepth,k.y+k.h-b.y);}if(k.x<end&&k.x+k.w>=end-.001){rightCut=Math.min(b.w,end-k.x);rightDepth=Math.max(rightDepth,k.y+k.h-b.y);}}
 return `M${b.x+leftCut} ${b.y} H${end-rightCut} V${b.y+rightDepth} H${end} V${b.y+b.h} H${b.x} V${b.y+leftDepth} H${b.x+leftCut} Z`;
}

function rectangleOutline(b){return `M${b.x} ${b.y} H${b.x+b.w} V${b.y+b.h} H${b.x} Z`;}

// Four material swatches (mute, sand, ice, DELAY) share the width of the
// artwork's three; the DELAY swatch is a copy of the ICE one, appended last
// so the artwork's child indices stay as they were.
function fourMaterialSwatches(keyGroups){
 const groups=[3,4,5].map(i=>keyGroups[i]),b=groups.map(g=>box(g.children[0])),gap=Math.max(0,b[1].x-(b[0].x+b[0].w)),start=b[0].x,end=b[2].x+b[2].w,w=(end-start-3*gap)/4;
 const delay=groups[2].cloneNode(true);groups[2].parentNode.append(delay);groups.push(delay);
 groups.forEach((g,i)=>{const r=g.children[0],x=start+i*(w+gap),t=g.querySelector('text');r.setAttribute('x',x);r.setAttribute('width',w);t.setAttribute('transform',t.getAttribute('transform').replace(/translate\(([-\d.]+)/,`translate(${(x+w/2).toFixed(3)}`));});
 const paper=delay.children[0].cloneNode();paper.setAttribute('fill','#fbe5a6');delay.insertBefore(paper,delay.children[0]);delay.children[1].setAttribute('fill','url(#delay-pattern)');const text=delay.querySelector('text');(text.querySelector('tspan')||text).textContent='delay';text.setAttribute('fill','#fff');text.setAttribute('stroke','#000');text.setAttribute('stroke-width','3');text.setAttribute('paint-order','stroke');
 groups[0].children[0].setAttribute('fill','url(#mute-pattern)');
 return groups;
}

function refreshKeyOutline(v){if(!v.keyOutline)return;const d=brush.material==='note'?v.keyShapes.get(brush.note):v.materialShapes.get(brush.material);v.keyOutline.setAttribute('d',brush.keyChosen&&d?d:'');}

// Toolbar rows: DELETE row (artwork y 507.04) moves up under the eraser /
// pen row (bottom 393.758); LINE + GRID move down one cell.
// LINE, GRID and the 0–10 bars double at even distances: small values are
// precise, large ones quick. MAGNET passes through zero and stays even.
const lineSpec=doubling(1,60,1,4),gridSpec=doubling(0,60,1,4),forceSpec=doubling(0,10,.1,1);
const LINE_DROP=79.378,DELETE_RISE=393.758-507.04;

function bindCommon(v){
 const hit=(x,y,w,h,n,a)=>makeHit(v,{x,y,w,h},n,a);
 // The key rectangles themselves supply the exact note positions and colours.
 const keyGroups=[...v.art.keyboard.children[0].children];const order=[0,2,4,5,7,9,11,1,3,6,8,10];
 const blackKeys=keyGroups.slice(0,3).flatMap(group=>[...group.children].slice(7).map(box));
 v.keyOutline=svg('path',{class:'key-outline','aria-hidden':'true'});v.dynamic.append(v.keyOutline);
 keyGroups.slice(0,3).forEach((group,oct)=>[...group.children].forEach((rect,k)=>{
  const n=36+oct*12+order[k],color=rect.getAttribute('fill'),h=svg('rect',{x:box(rect).x,y:box(rect).y,width:box(rect).w,height:box(rect).h,class:'hit','aria-label':`Note ${n}`,role:'button',tabindex:0});h.dataset.note=n;h.dataset.color=color;const notePath=k<7?noteOutline(box(rect),blackKeys):rectangleOutline(box(rect));v.keyShapes.set(n,notePath);v.keyNodes.set(n,{rect,hit:h});v.keyDefaults.set(n,color);if(v.mode==="basic")defaultKeyColors.set(n,color);
  h.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();awaken();h.setPointerCapture(e.pointerId);chooseNote(n);const drum=readInstrument(ballState.selectedBall).type==='drum';if(drum){uiActions.drumNoteChosen?.();uiUpdates.drum?.();}if((viewState.testKeys||drum)&&v.mode==='advanced'){viewState.heldKeys.set(e.pointerId,{ball:ballState.selectedBall,voice:music.noteOn(ballState.selectedBall,n,.85,drum?ballState.balls[ballState.selectedBall].settings.gate:420,true)});}});
  const up=e=>{const held=viewState.heldKeys.get(e.pointerId);if(held){music.noteOff(held.ball,held.voice);held.outline?.remove();viewState.heldKeys.delete(e.pointerId);}};h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up);h.addEventListener('lostpointercapture',up);v.hits.append(h);
 }));
 const materialGroups=fourMaterialSwatches(keyGroups);
 ['mute','sand','ice','delay'].forEach((material,i)=>{const r=materialGroups[i].children[0];v.materialShapes.set(material,rectangleOutline(box(r)));makeHit(v,box(r),material,()=>chooseMaterial(material));});
 const tools=[['select',113.25,235.02],['eraser',33.87,314.38],['pencil',113.36,314.38],['vacuum',33.37,745.06],['bomb',112.75,745.06]];
 v.toolBackplate=svg('rect',{class:'tool-selection-background',fill:'var(--selected-tool)','pointer-events':'none',visibility:'hidden'});
 v.root.insertBefore(v.toolBackplate,v.art.tools);
 // A long press on the arrow selects everything drawn on this drawing.
 const selectAll=()=>{uiActions.selectTool('select');const count=selectAllShapes();uiUpdates.all();uiUpdates.status(count?`${count} selected`:'nothing to select');};
 tools.forEach(([t,x,y])=>{const target=makeHit(v,{x,y,w:79.38,h:79.38},t,()=>uiActions.selectTool(t),t==='select'?selectAll:null);target.classList.add('tool-choice');v.toolHits[t]=target;});
 refreshToolSelection(v);
 // UNDO above REDO (the artwork has them side by side with vertical letters).
 stackUndoRedo(v);
 hit(33.37,235.02,79.38,39.69,'Undo',()=>{undoDrawing();changes.field=true;uiUpdates.all();});hit(33.37,274.71,79.38,39.69,'Redo',()=>{redoDrawing();changes.field=true;uiUpdates.all();});
 const map=[['flipH',33.37,977.08],['copy',113.44,977.08],['flipV',33.37,1056.46],['paste',113.45,1056.46]];
 for(const [name,x,y] of map)hit(x,y,79.38,79.38,name,()=>applySelectionOperation(name));
 hit(35.45,1192.57,79.38,79.38,'Clear drawing',clearDrawing);
 hit(35.45,1271.94,79.38,39.39,'Random drawing / colours',()=>{const result=generateRandomDrawing(readInstrument(ballState.selectedBall).type==='drum'?Array.from({length:12},(_,i)=>i):undefined);if(result){uiUpdates.all();uiUpdates.status(result==='colours'?'random colours':'random walls');}});
 // RANDOM style 1–5 under RANDOM: tap to cycle (1 all, 2 organic, 3 geometric,
 // 4 organic areas, 5 organic lines). The number is the only label.
 const styleBox={x:35.45,y:1311.33,w:79.38,h:39.39};
 v.dynamic.append(svg('rect',{x:styleBox.x+1,y:styleBox.y+1,width:styleBox.w-2,height:styleBox.h-2,fill:'none',stroke:cream,'stroke-width':2,'pointer-events':'none'}));
 v.randomStyleLabel=label(v,styleBox.x+styleBox.w/2,styleBox.y+28,String(preferences.randomStyle),24);
 hit(styleBox.x,styleBox.y,styleBox.w,styleBox.h,'Random style',()=>{preferences.randomStyle=preferences.randomStyle%RANDOM_STYLE_COUNT+1;saveTheme();for(const view of Object.values(views))if(view.randomStyleLabel)view.randomStyleLabel.textContent=String(preferences.randomStyle);uiUpdates.status(`random ${preferences.randomStyle}`);});
 // PIN occupies the free tool square of the new layout (its frame is artwork).
 const pinBox={x:113.619,y:886.403,w:79.378,h:79.378};
 const pinBackplate=svg('rect',{x:pinBox.x+1,y:pinBox.y+1,width:pinBox.w-2,height:pinBox.h-2,fill:'var(--selected-tool)',visibility:'hidden'});
 v.root.insertBefore(pinBackplate,v.art.tools);const pinIcon=svg('g',{transform:'translate(153.31 926.09) scale(1.7) translate(-75.5 -1331.5)','pointer-events':'none'});pinIcon.append(svg('path',{d:'M64 1318 H87 V1323 L82 1325 V1334 L87 1338 H64 L69 1334 V1325 L64 1323 Z M75.5 1338 V1345',fill:cream,stroke:cream,'stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round'}));v.dynamic.append(pinIcon);
 v.pinBackplate=pinBackplate;const pinHit=makeHit(v,pinBox,'Pin',()=>uiActions.selectTool(brush.tool==='pin'?'pencil':'pin'));pinHit.classList.add('tool-choice');v.toolHits.pin=pinHit;

 // The chosen drawing number gets the same fill as the chosen tool.
 v.drawingBackplate=svg('rect',{class:'drawing-selection-background',x:153.503,width:37.2,height:37.2,fill:'var(--selected-tool)','pointer-events':'none',visibility:'hidden'});
 v.root.insertBefore(v.drawingBackplate,v.art.tools);
 for(let i=0;i<9;i++)hit(152.503,1148.742+i*39.2003,39.2,39.2,`Drawing ${i+1}`,()=>{selectDrawingBank(i);uiUpdates.all();});
 refreshDrawingSelection();
 hit(36.33,1384.38,79.38,39.39,'New project',()=>{if(!confirm('New drawing project?'))return;newDrawingProject();uiUpdates.all();});
 hit(36.33,1423.30,79.38,39.39,'Save project',saveProject);hit(36.33,1462.25,79.38,39.39,'Load project',()=>$('project-file').click());
 hit(32.67,1553.84,160.15,41.40,'Advanced mode',uiActions.switchMode);
 // The former FULLSCREEN cell exports the drawing as an image (label: export).
 setText(v.art.exportLabel,'export');
 hit(32.67,1512.7,160.15,41.4,'Image export',()=>uiActions.exportImage());
 if(v.playNodes){
  v.playShape=v.playNodes[1].getAttribute('points');{const p=v.playShape.trim().split(/[\s,]+/).map(Number),xs=p.filter((_,i)=>i%2===0),ys=p.filter((_,i)=>i%2===1),b={x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)},side=b.height*.82,x=b.x+(b.width-side)/2,y=b.y+(b.height-side)/2;v.stopShape=`${x} ${y} ${x+side} ${y} ${x+side} ${y+side} ${x} ${y+side}`;}
  const area=v.playNodes[3];v.playHit=hit(area.x,area.y,area.w,area.h,'Play / stop',()=>{uiActions.toggleTransport();});
 }
 hit(33.539,107.959,159.037,115.75,'Settings',()=>{$('finger').checked=preferences.finger;$('show-pins').checked=preferences.showPins;$('show-grid').checked=preferences.showGrid;refreshGyroSettings();uiUpdates.controlDirection();$('pan-width').value=preferences.panWidth;$('magnet-model').value=preferences.magnetModel;$('slice-method').value=preferences.sliceMethod;$('collision-flash').value=preferences.collisionFlash?'on':'off';$('selection-box').checked=preferences.selectionBox!=='drag';$('pan-width-value').textContent=`${preferences.panWidth} %`;for(const key of ['reverb','glue']){$(key).value=preferences[key];$(`${key}-value`).textContent=`${preferences[key]} %`;}$('tempo').value=scene.tempo;$('bpm').textContent=scene.tempo;uiUpdates.materialSettings();uiUpdates.batSettings();uiUpdates.weightSettings();uiUpdates.ballAppearanceSettings();uiUpdates.turtleSettings();uiActions.openThemeSettings();ballState.balls.forEach((ball,i)=>{$(`ball-color-${i}`).value=ball.color;});$('settings').showModal();});
 hit(33.373,28.384,159.37,79.57,'Toggle turtle',()=>toggleTurtle());
 const toolsArt=toolbarArtwork(v.art.tools),strokeText=toolsArt.strokeLabel.querySelector('text'),forceText=toolsArt.forceLabel.querySelector('text');
 // The references were resolved on the untouched toolbar before moving it.
 for(const node of [toolsArt.strokeLabel,toolsArt.gridLabel,toolsArt.gridFrame,toolsArt.strokeFrame,toolsArt.strokeFill])node.setAttribute('transform',`translate(0 ${LINE_DROP}) ${node.getAttribute('transform')||''}`.trim());
 for(const node of [toolsArt.oldDelete,toolsArt.oldFilledPen])node.setAttribute('transform',`translate(0 ${DELETE_RISE}) ${node.getAttribute('transform')||''}`.trim());
 bindToolCells(v,toolsArt);
 strokeText.setAttribute('transform','translate(113.25 432.4)');strokeText.setAttribute('font-size',20);strokeText.setAttribute('text-anchor','middle');
 toolsArt.forceFill.setAttribute('width',158.755);
 Object.assign(v.common,{stroke:createBar(v,toolsArt.strokeFrame,strokeText,{fill:toolsArt.strokeFill,words:{before:'size',widest:'60'}}),force:createBar(v,toolsArt.forceFill,forceText,{fill:toolsArt.forceFill,words:{before:'strenght',widest:'10.0'}}),grid:createBar(v,toolsArt.gridFrame,toolsArt.gridLabel.querySelector('text'),{words:{before:'grid',widest:'60'}})});
 dragHit(v,{...box(toolsArt.gridFrame),y:box(toolsArt.gridFrame).y+LINE_DROP},'Grid',gridSpec,()=>scene.grid,n=>{scene.grid=n;changes.field=true;refreshCommon();},{reset:0,follow:true});
 dragHit(v,{x:33.873,y:404.945+LINE_DROP,w:158.755,h:39.689},'Stroke width',lineSpec,()=>parameterValue('stroke'),val=>setParameter('stroke',val),{start:()=>beginParameterChange('stroke'),reset:()=>sizesText()?16:5,follow:true});
 dragHit(v,{x:33.615,y:835.626,w:158.755,h:39.689},'Vacuum / bomb strength',forceSpec,()=>brush.strength,val=>{brush.strength=val;refreshCommon();},{reset:5,follow:true});
 const obj=v.art.objectControls;for(const [i,key,label,spec] of [[0,'wallMagnet','Wall magnet',range(-10,10,.1,true)],[1,'anchor','Anchor',forceSpec],[2,'bouncy','Bouncy',forceSpec]]){
  const group=obj.children[i];v.common[key]={bar:createBar(v,group.children[0],group.querySelector('text'),{fill:group.children[1],words:{before:key==='wallMagnet'?'magnet':key,widest:key==='wallMagnet'?'-10.0':'10.0'}}),spec};dragHit(v,box(group.children[0]),label,spec,()=>parameterValue(key),val=>setParameter(key,val),{start:()=>beginParameterChange(key),reset:key==='anchor'?10:0,follow:true});
 }
 bindMasterPanel(v);
}

function refreshCommon(){uiUpdates.textPreview?.();refreshDrawingSelection();for(const v of Object.values(views)){
 const c=v.common;refreshKeyOutline(v);refreshToolCells(v);if(!c.stroke)continue;
 const stroke=parameterValue('stroke'),word=sizesText()?'size':'line';if(c.stroke.words.before!==word){c.stroke.words.before=word;c.stroke.key='';}setBar(c.stroke,String(stroke),barFraction(lineSpec,stroke));
 setBar(c.force,brush.strength.toFixed(1),barFraction(forceSpec,brush.strength));
 setBar(c.grid,String(scene.grid),barFraction(gridSpec,scene.grid));
 for(const key of ['wallMagnet','anchor','bouncy']){const q=c[key];if(q){const n=parameterValue(key);setBar(q.bar,`${key==='wallMagnet'&&n>0?'+':''}${n.toFixed(1)}`,barFraction(q.spec,n));}}
 }}

function stackUndoRedo(v){
 const near=(a,b)=>Math.abs(Number(a)-b)<.5;
 const group=[...v.root.querySelectorAll('g')].find(n=>n.children[0]?.tagName==='rect'&&n.children[1]?.tagName==='rect'&&near(n.children[0].getAttribute('x'),33.37)&&near(n.children[1].getAttribute('x'),73.06)&&near(n.children[0].getAttribute('y'),235.02));
 if(!group)return;
 const [top,bottom]=group.children;
 for(const [rect,y] of [[top,235.02],[bottom,274.71]])for(const [key,value] of Object.entries({x:33.37,y,width:79.38,height:39.69}))rect.setAttribute(key,value);
 for(const letters of [...group.children].slice(2))letters.setAttribute('visibility','hidden');
 const font={'font-family':'Arial-BoldItalicMT, Arial','font-style':'italic','font-weight':700,'text-anchor':'middle','font-size':18,fill:cream,'pointer-events':'none'};
 group.append(svg('text',{x:73.06,y:261.4,...font},'undo'),svg('text',{x:73.06,y:301.1,...font},'redo'));
}

function refreshTransport(){refreshMasterPanel();for(const v of Object.values(views)){if(!v.playNodes?.length)continue;const [,icon,title]=v.playNodes;icon.setAttribute('points',transport.running?v.stopShape:v.playShape);icon.setAttribute('fill',transport.running?'#ec1c24':'#69bc45');setText(title,transport.running?'STOP':'PLAY');v.playHit?.setAttribute('aria-pressed',String(transport.running));}}

function stopKeyNotes(){for(const h of viewState.heldKeys.values()){music.noteOff(h.ball,h.voice);h.outline?.remove();}viewState.heldKeys.clear();}

function refreshDrawingSelection(){
 for(const v of Object.values(views)){const plate=v.drawingBackplate;if(!plate)continue;const bank=scene.drawBank;plate.setAttribute('visibility',bank>=0&&bank<9?'visible':'hidden');if(bank>=0)plate.setAttribute('y',1149.742+bank*39.2003);}
}

function refreshAllToolSelections(){for(const v of Object.values(views))refreshToolSelection(v);}

export { refreshDrawingSelection, refreshToolSelection, noteOutline, rectangleOutline, refreshKeyOutline, bindCommon, refreshCommon, refreshTransport, stopKeyNotes, refreshAllToolSelections };
