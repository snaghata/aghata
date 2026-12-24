import { uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { routeTools } from '../editing/drawing.js?h=966f5066cffc56eb';
import { changeBall, toggleBall } from '../model/ball-controls.js?h=8606ac928d20d3b8';
import { ballState, defaultProp } from '../model/balls.js?h=7b3601d915f3b083';
import { HIT_SIZE_STEPS, displayedHitSize, physicalHitSize } from '../model/ball-size.js?h=627060de06989935';
import { brush } from '../model/brush.js?h=0e4901824a4e96dc';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { defaultLoopValue, loopChoices, loopLabel, nearestLoopValue, secondsLabel } from '../model/timing.js?h=9eebb925a2d246d4';
import { setBatMode } from '../physics/bat.js?h=b1a8565467160746';
import { routeCycle, setBallPlayMode, setPlayheadDirection, setPlayheadPathMode } from '../physics/playhead.js?h=6070e5221f26a240';
import { setPlayheadNoteMode } from '../physics/playhead-notes.js?h=44324d5e71e3f556';
import { dragHit, makeHit, range } from './controls.js?h=c0199d23154dc5df';
import { views } from './session.js?h=2aaf0cef49ae6621';
import { cream, setText, svg } from './svg.js?h=02bc7a6934c5b6a0';
import { keyboard, toggleKeyboard } from './finger-keyboard.js?h=e1fc6d20e8f108cf';

// Columns of the table, left to right (after the ball icon column). The
// same loop column is the Position Looper interval of a hit ball and the
// route period of a playhead. Empty cells are left blank. The layout artwork
// draws loop last; arrangeLoopColumn moves it (with its green column and
// header) to follow bouncy, so the drag cell is not in the screen corner and
// sits right under SAVE POS.
// One font size for the numeric value columns (volume, octave, speed, size,
// magnet, bouncy, loop), a little smaller than the artwork's loop text.
const VALUE_FONT=34,valueKeys=new Set(['volume','octave','speed','size','magnet','bouncy','loop']);

const tableFields=['volume','octave','speed','size','ghost','magnet','bouncy','loop','dir','action'];

// Artwork order dir | action | loop becomes loop | dir | action: the inner
// column lines, header texts and the Position Looper's green column shift.
function arrangeLoopColumn(v){
 const table=v.table,lines=[...table.children].filter(n=>n.tagName==='line').sort((a,b)=>Number(a.getAttribute('x1'))-Number(b.getAttribute('x1')));
 const xs=lines.map(n=>Number(n.getAttribute('x1'))),n=xs.length;
 const [bouncyEnd,dirEnd,actionEnd,loopEnd]=xs.slice(n-4),loopW=loopEnd-actionEnd,dirW=dirEnd-bouncyEnd;
 const setX=(line,x)=>{line.setAttribute('x1',x);line.setAttribute('x2',x);};
 setX(lines[n-3],bouncyEnd+loopW);setX(lines[n-2],bouncyEnd+loopW+dirW);
 const shift=(node,dx)=>{const m=/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(node.getAttribute('transform')||'');if(m)node.setAttribute('transform',node.getAttribute('transform').replace(m[0],`translate(${Number(m[1])+dx} ${m[2]})`));};
 const header=t=>[...table.children].find(node=>node.tagName==='text'&&node.textContent.trim()===t);
 shift(header('loop'),bouncyEnd-actionEnd);shift(header('dir'),loopW);shift(header('action'),loopW);
 shift(v.looperArt.column,bouncyEnd-actionEnd);
}

const tableSpecs={headSize:range(4,200),volume:range(0,100,1,true),size:range(1,HIT_SIZE_STEPS),octave:range(-3,3,1,true),speed:range(0,200),magnet:range(-10,10,.1,true),bouncy:range(0,10,.1,true),loopValue:range(0,loopChoices.length-1,1,true),loopSeconds:range(.05,30,.01)};

const routeModes=[['loop',1,'▶'],['loop',-1,'◀'],['pingpong',1,'⇄'],['forward',1,'▶|']];
const batModes=['off','bat','bat+','pin'];

function routeModeIndex(ball){const i=routeModes.findIndex(([mode,direction])=>mode===ball.pathMode&&direction===(ball.settings.direction<0?-1:1));return i<0?routeModes.findIndex(([mode])=>mode===ball.pathMode):i;}

function signed(val){return `${val>0?'+':''}${Number(val.toFixed(1))}`;}

// The text a cell shows, or '' for a blank cell.
function cellText(ball,field){
 const s=ball.settings,playhead=ball.playMode==='playhead';
 switch(field){
  case 'volume':return String(Math.round(s.volume));
  case 'octave':return signed(s.octave);
  case 'speed':return String(Math.round(s.speed));
  case 'size':return String(playhead?Math.round(s.headSize):displayedHitSize(s.size));
  case 'ghost':return playhead?(ball.batMode==='off'?'ghost':ball.batMode):(s.ghost?'ON':'OFF');
  case 'magnet':return `${s.magnet>0?'+':''}${s.magnet.toFixed(1)}`;
  case 'bouncy':return playhead?'':s.bouncy.toFixed(1);
  case 'dir':return playhead?routeModes[Math.max(0,routeModeIndex(ball))][2]:'';
  case 'action':return playhead?(ball.noteMode==='gate'?'gate':'trig'):'';
  case 'loop':return playhead||scene.looper.sync?loopLabel(s):secondsLabel(s.loopSeconds);
 }
 return '';
}

// Ball icon of a table row: a tap selects the ball, a long press switches it
// on or off. The play mode is switched with the MODE button next to ALL.
function bindBallModeControl(v,b,index){
 const h=makeHit(v,b,`Toggle ball ${index+1}`,()=>uiActions.selectBall(index),()=>{
  uiActions.selectBall(index);toggleBall(index);uiUpdates.status(`ball ${index+1} ${ballState.balls[index].enabled?'on':'off'}`);
 });
 h.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();e.stopImmediatePropagation();toggleBall(index);}},true);
 return h;
}

// MODE (right of ALL): switches the selected ball between hit and playhead.
function toggleSelectedPlayMode(){
 const index=ballState.selectedBall,mode=ballState.balls[index].playMode==='playhead'?'hit':'playhead';
 setBallPlayMode(index,mode);if(mode==='hit'&&routeTools.includes(brush.tool))uiActions.selectTool('pencil');
 uiUpdates.all();uiUpdates.status(`ball ${index+1} ${mode}`);
}

// Same look as the playhead tools' SYNC / FREE button (ink outline, ink
// text, selected-tool fill when on), long enough for "playhead".
function bindModeButton(v){
 const b={x:1182,y:1307.6,w:140,h:39.39};
 const g=svg('g',{'pointer-events':'none'});
 const fill=svg('rect',{x:b.x+1,y:b.y+1,width:b.w-2,height:b.h-2,fill:'none'});
 const frame=svg('rect',{x:b.x,y:b.y,width:b.w,height:b.h,fill:'none',stroke:'var(--app-ink)','stroke-linecap':'round','stroke-linejoin':'bevel','stroke-width':2});
 const text=svg('text',{x:b.x+b.w/2,y:b.y+b.h/2+9,fill:'var(--app-ink)','font-family':'Arial-BoldItalicMT, Arial','font-size':24.955,'font-style':'italic','font-weight':700,'text-anchor':'middle'});
 g.append(fill,frame,text);v.dynamic.append(g);
 const target=makeHit(v,b,'Play mode of the selected ball (hit / playhead)',toggleSelectedPlayMode);
 v.modeButton={fill,text,target};
}

// KEYBOARD: the same size as MODE, centred between MODE and the Position
// Looper; it opens the finger keyboard (which has its own close button).
function bindKeyboardButton(v){
 const b={x:1476,y:1307.6,w:140,h:39.39};
 const g=svg('g',{'pointer-events':'none'});
 const fill=svg('rect',{x:b.x+1,y:b.y+1,width:b.w-2,height:b.h-2,fill:'none'});
 const frame=svg('rect',{x:b.x,y:b.y,width:b.w,height:b.h,fill:'none',stroke:'var(--app-ink)','stroke-linecap':'round','stroke-linejoin':'bevel','stroke-width':2});
 const text=svg('text',{x:b.x+b.w/2,y:b.y+b.h/2+9,fill:'var(--app-ink)','font-family':'Arial-BoldItalicMT, Arial','font-size':24.955,'font-style':'italic','font-weight':700,'text-anchor':'middle'},'keyboard');
 g.append(fill,frame,text);v.dynamic.append(g);
 const target=makeHit(v,b,'Keyboard',()=>{toggleKeyboard();refreshKeyboardButton(v);});
 v.keyboardButton={fill,text,target};
}

function refreshKeyboardButton(v){
 const k=v.keyboardButton;if(!k)return;
 k.fill.setAttribute('fill',keyboard.open?'var(--selected-tool)':'none');k.target.setAttribute('aria-pressed',String(keyboard.open));
}

function refreshModeButton(v){
 const m=v.modeButton;if(!m)return;const playhead=ballState.balls[ballState.selectedBall].playMode==='playhead';
 setText(m.text,playhead?'playhead':'hit');m.fill.setAttribute('fill',playhead?'var(--selected-tool)':'none');
 m.target.setAttribute('aria-pressed',String(playhead));
}

// ALL: an edit applies to every ball of the same type as the edited one.
function editTargets(index){
 const ball=ballState.balls[index];
 return ballState.groupEdit?ballState.balls.map((b,i)=>i).filter(i=>ballState.balls[i].playMode===ball.playMode):[index];
}

function setField(index,key,value){for(const i of editTargets(index))changeBall(i+1,key,value);}

function eachTarget(index,action){for(const i of editTargets(index))action(ballState.balls[i],i);uiUpdates.table();uiUpdates.balls();}

function setPlayheadSync(index,sync){
 eachTarget(index,ball=>{
  if(ball.playMode!=='playhead'||ball.settings.sync===sync)return;
  // Start from the musical length closest to the current traversal time.
  if(sync){const cycle=routeCycle(ball),speed=ball.settings.speed*2;if(cycle>0&&speed>0)ball.settings.loopValue=nearestLoopValue(cycle/speed,scene.tempo);}
  ball.settings.sync=sync;
 });
}

function refreshAllIcon(v){
 const balls=ballState.balls.filter(ball=>ball.enabled),shown=balls.length?balls:ballState.balls;
 v.allShapes.forEach((shape,i)=>{
  const ball=shown[i];shape.circle.setAttribute('visibility',ball&&ball.playMode!=='playhead'?'visible':'hidden');shape.square.setAttribute('visibility',ball?.playMode==='playhead'?'visible':'hidden');
  if(ball){shape.circle.setAttribute('fill',ball.color);shape.square.setAttribute('fill',ball.color);}
 });
 v.allText.setAttribute('fill',ballState.groupEdit?'#ff8cee':cream);v.allShadow.setAttribute('fill',ballState.groupEdit?cream:'#222');
 v.allHit.setAttribute('aria-pressed',String(Boolean(ballState.groupEdit)));
}

function refreshTable(){
 const v=views.advanced;if(!v?.tableRows)return;
 refreshModeButton(v);refreshKeyboardButton(v);
 v.tableRows.forEach((row,i)=>{
  const ball=ballState.balls[i],playhead=ball.playMode==='playhead',fill=ball.enabled?ball.color:'var(--app-master)';
  row.circle.setAttribute('fill',fill);row.square.setAttribute('fill',fill);
  row.circle.setAttribute('visibility',playhead?'hidden':'visible');row.square.setAttribute('visibility',playhead?'visible':'hidden');
  for(const field of tableFields){
   const cell=row.cells[field],text=cellText(ball,field);setText(cell.text,text);
   let opacity=1;
   if(field==='speed'&&playhead&&ball.settings.sync)opacity=.35;
   if(field==='loop'&&!playhead&&!(ball.settings.loopEnabled&&scene.looper.running))opacity=ball.settings.loopEnabled?.75:.4;
   cell.text.setAttribute('opacity',opacity);
   cell.hit.style.display=text?'block':'none';cell.hit.refresh?.();
   cell.hit.setAttribute('aria-disabled',String(field==='speed'&&playhead&&ball.settings.sync));
  }
  row.octave.setAttribute('visibility','visible');
  v.ballToggles[i].setAttribute('aria-pressed',String(ball.enabled));
  v.ballToggles[i].setAttribute('aria-description',`${ball.playMode}; ${ballState.selectedBall===i?'selected; ':''}tap to select; double tap enable or disable; hold for mode`);
 });
 v.selectedRow.setAttribute('y',v.tableTop+ballState.selectedBall*v.rowHeight);
 refreshAllIcon(v);
 const ball=ballState.balls[ballState.selectedBall],active=ball.playMode==='playhead';
 for(const [name,control] of Object.entries(v.playheadButtons||{})){
  const on=name==='path'?brush.tool==='playheadPath':name==='eraser'?brush.tool==='playheadEraser':name==='sync'?ball.settings.sync:name==='view'?false:false;
  control.rect.setAttribute('fill',active&&on?'var(--selected-tool)':'none');for(const node of control.art)node.setAttribute('opacity',active?1:.35);
  if(name==='view')setText(control.text,ball.pathsVisible?'hide':'view');
  if(name==='sync')setText(control.text,ball.settings.sync?'sync':'free');
  control.target.setAttribute('aria-disabled',String(!active));
  if(['path','eraser','view','sync'].includes(name))control.target.setAttribute('aria-pressed',String(active&&(on||(name==='view'&&ball.pathsVisible))));
 }
}

function bindBallTable(v){
 arrangeLoopColumn(v);
 const table=v.table,rows=table.children[0],hit=(x,y,w,h,n,a)=>makeHit(v,{x,y,w,h},n,a);
 const lines=[...table.children].filter(n=>n.tagName==='line').map(n=>Number(n.getAttribute('x1'))).sort((a,b)=>a-b);
 const left=Number(rows.children[0].getAttribute('x')),edges=[left,...lines],top=Number(rows.children[0].getAttribute('y')),height=Number(rows.children[0].getAttribute('height'));
 const columns=tableFields.map((key,j)=>({key,x:edges[j+1],w:edges[j+2]-edges[j+1]}));
 v.tableTop=top;v.rowHeight=height;v.selectedRow=rows.children[0];
 // The selected row: the chosen-tool colour, 20 % darker.
 v.selectedRow.style.fill='color-mix(in srgb, var(--selected-tool) 80%, #000)';
 // Artwork row 1 is a sample: its values become templates for every row.
 const texts=[...table.children].filter(n=>n.tagName==='text'),find=t=>texts.find(n=>n.textContent.trim()===t);
 const templates={value:find('85'),octave:find('+1'),loop:find('1/4'),ghost:find('ON'),magnet:texts.filter(n=>n.textContent.trim()==='+10')[0],action:find('gate'),minus:find('-'),plus:find('+')};
 for(const node of Object.values(templates))node.style.display='none';
 for(const node of texts)if(['64','20','+10'].includes(node.textContent.trim()))node.style.display='none';
 table.children[34]?.style.setProperty('display','none');
 const [, minusBox,plusBox]=rows.children,icons=rows.children[7],[circleArt,,squareArt]=[...icons.children].filter(n=>n.tagName!=='text').sort((a,b)=>(Number(a.getAttribute('cy')||a.getAttribute('y')))-(Number(b.getAttribute('cy')||b.getAttribute('y'))));
 for(const node of [minusBox,plusBox])node.style.display='none';
 for(const node of [...icons.children])if(node.tagName!=='text')node.style.display='none';
 const iconLayer=svg('g',{'pointer-events':'none'});icons.insertBefore(iconLayer,icons.firstChild);
 function tableText(template,x,y,text=''){
  const node=template.cloneNode(true);node.style.display='';node.removeAttribute('transform');node.setAttribute('x',x);node.setAttribute('y',y);node.setAttribute('text-anchor','middle');node.setAttribute('class','dynamic-label');
  for(const span of node.querySelectorAll('tspan')){span.removeAttribute('x');span.removeAttribute('y');}setText(node,text);return node;
 }
 // The octave −/+ fills lie under the table's row and column lines.
 const boxLayer=svg('g',{'pointer-events':'none'});rows.insertBefore(boxLayer,plusBox.nextSibling);
 v.ballToggles=[];v.tableRows=[];
 for(let i=0;i<3;i++){
  const y=top+i*height,cx=Number(circleArt.getAttribute('cx')),cy=y+height/2;
  const circle=circleArt.cloneNode(true);circle.style.display='';circle.setAttribute('cy',cy);
  const square=squareArt.cloneNode(true);square.style.display='';square.setAttribute('y',cy-Number(squareArt.getAttribute('height'))/2);square.setAttribute('x',cx-Number(squareArt.getAttribute('width'))/2);
  iconLayer.append(circle,square);
  v.ballToggles.push(bindBallModeControl(v,{x:left,y,w:edges[1]-left,h:height},i));
  const group=svg('g',{'pointer-events':'none'});v.dynamic.append(group);
  const octave=svg('g');for(const [box,label,template,x] of [[minusBox,'-',templates.minus,0],[plusBox,'+',templates.plus,1]]){const b=box.cloneNode(true),inset=4;b.style.display='';const colour=box.getAttribute('fill');b.setAttribute('fill','none');b.setAttribute('stroke',colour);b.setAttribute('stroke-width',3);b.setAttribute('x',Number(box.getAttribute('x'))+inset);b.setAttribute('width',Number(box.getAttribute('width'))-inset*2);b.setAttribute('y',y+.25+inset);b.setAttribute('height',height-.5-inset*2);boxLayer.append(b);const bx=Number(box.getAttribute('x'))+Number(box.getAttribute('width'))/2;octave.append(tableText(template,bx,y+48,label));}
  group.append(octave);
  const cells={};
  for(const {key,x,w} of columns){
   const template=key==='octave'?templates.octave:key==='loop'?templates.loop:key==='ghost'?templates.ghost:key==='magnet'||key==='bouncy'?templates.magnet:key==='action'?templates.action:templates.value;
   const cx=key==='octave'?x+w/2+3:x+w/2,text=tableText(template,cx,y+(key==='action'?41:valueKeys.has(key)?45:47));if(key==='ghost'||key==='action')text.setAttribute('font-size',key==='action'?24:26);else if(valueKeys.has(key))text.setAttribute('font-size',VALUE_FONT);group.append(text);
   const name=`Ball ${i+1} ${key}`,ball=()=>ballState.balls[i];let target;
   if(key==='octave'){
    target=svg('g');v.hits.append(target);const before=v.hits.children.length;
    hit(x,y,55,height,`Ball ${i+1} octave down`,()=>setField(i,'octave',clamp(ball().settings.octave-1,-3,3)));
    hit(x+w-53,y,53,height,`Ball ${i+1} octave up`,()=>setField(i,'octave',clamp(ball().settings.octave+1,-3,3)));
    dragHit(v,{x:x+55,y,w:w-108,h:height},name,tableSpecs.octave,()=>ball().settings.octave,n=>setField(i,'octave',n),{reset:defaultProp.octave});
    target.append(...[...v.hits.children].slice(before));
   }else if(key==='ghost')target=hit(x,y,w,height,name,()=>{const b=ball();if(b.playMode==='playhead'){const next=batModes[(batModes.indexOf(b.batMode)+1)%batModes.length];eachTarget(i,t=>setBatMode(t,next));}else setField(i,'ghost',!b.settings.ghost);});
   else if(key==='dir')target=hit(x,y,w,height,name,()=>{const [mode,direction]=routeModes[(routeModeIndex(ball())+1)%routeModes.length];eachTarget(i,t=>{if(t.playMode!=='playhead')return;setPlayheadPathMode(t,mode);setPlayheadDirection(t,direction);});});
   else if(key==='action')target=hit(x,y,w,height,name,()=>{const mode=ball().noteMode==='trigger'?'gate':'trigger';eachTarget(i,t=>{if(t.playMode==='playhead')setPlayheadNoteMode(t,mode);});});
   else if(key==='loop'){
    target=svg('g');v.hits.append(target);const before=v.hits.children.length;
    const seconds=()=>ball().playMode!=='playhead'&&!scene.looper.sync;
    const toggle=()=>{if(ball().playMode==='playhead')return;const on=!ball().settings.loopEnabled;setField(i,'loopEnabled',on);uiUpdates.status(on?'loop on':'loop off');};
    const beatsHit=dragHit(v,{x,y,w,h:height},`${name} (note value)`,tableSpecs.loopValue,()=>ball().settings.loopValue,n=>setField(i,'loopValue',n),{reset:defaultLoopValue,tap:toggle});
    const secondsHit=dragHit(v,{x,y,w,h:height},`${name} (seconds)`,tableSpecs.loopSeconds,()=>ball().settings.loopSeconds,n=>setField(i,'loopSeconds',n),{reset:2,tap:toggle});
    target.append(...[...v.hits.children].slice(before));
    target.refresh=()=>{beatsHit.style.display=seconds()?'none':'block';secondsHit.style.display=seconds()?'block':'none';};
   }else{
    // size is the playhead's head size for a playhead (its own range).
    const fields=key==='size'?['size','headSize']:[key];target=svg('g');v.hits.append(target);const before=v.hits.children.length,parts=[];
    for(const field of fields){
     const isHitSize=field==='size';
     const read=()=>isHitSize?displayedHitSize(ball().settings.size):ball().settings[field];
     const write=n=>{
      if(key==='speed'&&ball().playMode==='playhead'&&ball().settings.sync)return;
      setField(i,field,isHitSize?physicalHitSize(n):n);
     };
     const reset=isHitSize?displayedHitSize(defaultProp.size):defaultProp[field];
     parts.push([field,dragHit(v,{x,y,w,h:height},field==='headSize'?`Ball ${i+1} playhead size`:name,tableSpecs[field],read,write,{reset})]);
    }
    target.append(...[...v.hits.children].slice(before));
    if(key==='size')target.refresh=()=>{for(const [field,h] of parts)h.style.display=(field==='headSize')===(ball().playMode==='playhead')?'block':'none';};
   }
   cells[key]={text,hit:target};
  }
  v.tableRows.push({circle,square,octave,cells});
 }
 // ALL: overlapping shapes in the balls' own colours (circle = hit ball,
 // square = playhead) drawn under the artwork's ALL lettering.
 const all=table.children[33],allArt=[...all.children],ellipses=allArt.filter(n=>n.tagName==='ellipse');
 const [shadow,front]=allArt.filter(n=>n.tagName==='text');v.allText=front;v.allShadow=shadow;
 v.allShapes=ellipses.map(e=>{
  e.style.display='none';const cx=Number(e.getAttribute('cx')),cy=Number(e.getAttribute('cy')),r=Number(e.getAttribute('rx'));
  const circle=e.cloneNode(true);circle.style.display='';const square=svg('rect',{x:cx-r*.9,y:cy-r*.9,width:r*1.8,height:r*1.8});
  all.insertBefore(circle,shadow);all.insertBefore(square,shadow);return {circle,square};
 });
 // Drawn in ball order with the first ball on top.
 v.allShapes.reverse();
 // Artwork bounds of the ALL icon (the view is hidden while binding).
 const allBox={x:1077.536,y:1272.232,width:90.902,height:109.626};v.allHit=hit(allBox.x,allBox.y,allBox.width,allBox.height,'ALL (edit all balls of the same type)',()=>{ballState.groupEdit=!ballState.groupEdit;uiUpdates.table();uiUpdates.status(ballState.groupEdit?'ALL on':'ALL off');});
 bindModeButton(v);bindKeyboardButton(v);
}

export { tableFields, tableSpecs, cellText, setPlayheadSync, editTargets, bindBallModeControl, refreshTable, bindBallTable, toggleSelectedPlayMode };
