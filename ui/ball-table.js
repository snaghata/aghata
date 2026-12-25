import { uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { setRoutesVisible } from '../editing/route-editor.js?h=74b9770bdd860d92';
import { routeTools } from '../editing/drawing.js?h=d07c23dfaab52e0a';
import { HIT_GHOSTS, changeBall, hitGhost, setHitGhost, toggleBall } from '../model/ball-controls.js?h=19f9732d3c6262d8';
import { ballAppearance } from '../model/ball-appearance.js?h=0ff5469020a4ef90';
import { ballState, defaultProp } from '../model/balls.js?h=609e2b69bb179cd8';
import { HIT_SIZE_STEPS, displayedHitSize, physicalHitSize } from '../model/ball-size.js?h=627060de06989935';
import { brush } from '../model/brush.js?h=2a9c62c15b909230';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { defaultLoopValue, loopChoices, loopLabel, nearestLoopValue, secondsLabel } from '../model/timing.js?h=9eebb925a2d246d4';
import { setBatMode } from '../physics/bat.js?h=55895831d5e653f4';
import { meanTraversal, setBallPlayMode, setPlayheadDirection, setPlayheadPathMode } from '../physics/playhead.js?h=3e5fef22a7f5df21';
import { setPlayheadNoteMode } from '../physics/playhead-notes.js?h=5df397da5ee2ec47';
import { ballPicture } from '../render/ball-icons.js?h=b4dd48ba21c43b64';
import { stillBox } from '../render/ball-sprites.js?h=babda858a68a8078';
import { dragHit, makeHit, range } from './controls.js?h=814169bd6dd020c0';
import { views } from './session.js?h=2aaf0cef49ae6621';
import { cream, setText, svg } from './svg.js?h=02bc7a6934c5b6a0';
import { keyboard, toggleKeyboard } from './finger-keyboard.js?h=da019d430e010e75';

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
  case 'ghost':return playhead?(ball.batMode==='off'?'ghost':ball.batMode):{off:'OFF',on:'ON','ghost+':'ghost+'}[hitGhost(s)];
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

// MODE (right of ALL): switches the selected ball between hit and playhead;
// with ALL every ball that was of the same type as the selected one.
function toggleSelectedPlayMode(){
 const index=ballState.selectedBall,mode=ballState.balls[index].playMode==='playhead'?'hit':'playhead',targets=editTargets(index);
 for(const i of targets)setBallPlayMode(i,mode);if(mode==='hit'&&routeTools.includes(brush.tool))uiActions.selectTool('pencil');
 uiUpdates.all();uiUpdates.status(targets.length>1?`balls ${targets.map(i=>i+1).join(', ')} ${mode}`:`ball ${index+1} ${mode}`);
}

// The buttons above the table: the look of the playhead tools' SYNC / FREE
// button (ink outline, ink text, selected-tool fill when on).
function topButton(v,x,w,label,name,action){
 const b={x,y:1307.6,w,h:39.39},g=svg('g',{'pointer-events':'none'});
 const fill=svg('rect',{x:b.x+1,y:b.y+1,width:b.w-2,height:b.h-2,fill:'none'});
 const frame=svg('rect',{x:b.x,y:b.y,width:b.w,height:b.h,fill:'none',stroke:'var(--app-ink)','stroke-linecap':'round','stroke-linejoin':'bevel','stroke-width':2});
 const text=svg('text',{x:b.x+b.w/2,y:b.y+b.h/2+9,fill:'var(--app-ink)','font-family':'Arial-BoldItalicMT, Arial','font-size':24.955,'font-style':'italic','font-weight':700,'text-anchor':'middle'},label);
 g.append(fill,frame,text);v.dynamic.append(g);
 return {fill,text,target:makeHit(v,b,name,action)};
}

function lightButton(button,on){button.fill.setAttribute('fill',on?'var(--selected-tool)':'none');button.target.setAttribute('aria-pressed',String(on));}

// HIDE ROUTES hides the routes of every playhead; they keep playing. A route
// pencil or eraser needs to see them, so hiding puts it away.
function toggleRoutes(){
 setRoutesVisible(!scene.routesVisible);if(!scene.routesVisible&&routeTools.includes(brush.tool))uiActions.selectTool('pencil');
 uiUpdates.table();uiUpdates.status(scene.routesVisible?'routes visible':'routes hidden');
}

// MODE and HIDE ROUTES side by side; KEYBOARD, which opens the finger
// keyboard (it has its own close button), centred between them and the
// Position Looper.
function bindTopButtons(v){
 v.modeButton=topButton(v,1182,140,'','Play mode of the selected ball (hit / playhead)',toggleSelectedPlayMode);
 v.routesButton=topButton(v,1334,166,'hide routes','Hide routes',toggleRoutes);
 v.keyboardButton=topButton(v,1565,140,'keyboard','Keyboard',()=>{toggleKeyboard();refreshKeyboardButton(v);});
}

function refreshKeyboardButton(v){if(v.keyboardButton)lightButton(v.keyboardButton,keyboard.open);}

function refreshModeButton(v){
 if(!v.modeButton)return;const playhead=ballState.balls[ballState.selectedBall].playMode==='playhead';
 setText(v.modeButton.text,playhead?'playhead':'hit');lightButton(v.modeButton,playhead);lightButton(v.routesButton,!scene.routesVisible);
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
  // Start from the musical length closest to a route's current time.
  if(sync){const length=meanTraversal(ball),speed=ball.settings.speed*2;if(length>0&&speed>0)ball.settings.loopValue=nearestLoopValue(length/speed,scene.tempo);}
  ball.settings.sync=sync;
 });
}

// A ball's icon looks like the ball on the field: the flat circle (hit) or
// square (playhead) in its colour, or the picture of its BALL APPEARANCE, for
// a playhead with the bar behind it.
function createBallIcon(circle,square,cx,cy,r){
 const picture=svg('g',{'pointer-events':'none',visibility:'hidden'}),bar=svg('line',{x1:cx,x2:cx,y1:cy-r*1.25,y2:cy+r*1.25,'stroke-width':r*.2,'stroke-linecap':'round'}),image=svg('image');
 picture.append(bar,image);return {circle,square,picture,bar,image,cx,cy,r,shown:null};
}
function refreshBallIcon(icon,ball,fill){
 const playhead=ball?.playMode==='playhead',name=ball?ballAppearance[ballState.balls.indexOf(ball)]:'default',picture=ball&&ballPicture(name,ball.color),key=ball?`${playhead}|${fill}|${ball.enabled}|${picture?name+ball.color:''}`:'';
 if(icon.shown===key)return;icon.shown=key;
 icon.circle.setAttribute('visibility',ball&&!picture&&!playhead?'visible':'hidden');icon.square.setAttribute('visibility',ball&&!picture&&playhead?'visible':'hidden');
 icon.picture.setAttribute('visibility',picture?'visible':'hidden');
 // The row's number stays readable over a pale ball.
 if(icon.number)icon.number.setAttribute('class',picture?'icon-number':'');
 if(ball){icon.circle.setAttribute('fill',fill);icon.square.setAttribute('fill',fill);}
 if(!picture)return;
 // With a stem or a loop the ball is smaller and lower, so all of it fits.
 const {x,y,size}=stillBox(name),tall=size>2,scale=icon.r*(tall?.74:1),down=tall?icon.r*.36:0;
 for(const [key,value] of Object.entries({x:icon.cx+x*scale,y:icon.cy+down+y*scale,width:size*scale,height:size*scale,href:picture}))icon.image.setAttribute(key,value);
 icon.bar.setAttribute('stroke',fill);icon.bar.style.display=playhead?'':'none';icon.picture.setAttribute('opacity',ball.enabled?1:.35);
}

function refreshAllIcon(v){
 const balls=ballState.balls.filter(ball=>ball.enabled),shown=balls.length?balls:ballState.balls;
 v.allShapes.forEach((shape,i)=>{
  refreshBallIcon(shape,shown[i],shown[i]?.color);
 });
 v.allText.setAttribute('fill',ballState.groupEdit?'#ff8cee':cream);v.allShadow.setAttribute('fill',ballState.groupEdit?cream:'#222');
 v.allHit.setAttribute('aria-pressed',String(Boolean(ballState.groupEdit)));
}

function refreshTable(){
 const v=views.advanced;if(!v?.tableRows)return;
 refreshModeButton(v);refreshKeyboardButton(v);
 v.tableRows.forEach((row,i)=>{
  const ball=ballState.balls[i],playhead=ball.playMode==='playhead',fill=ball.enabled?ball.color:'var(--app-master)';
  refreshBallIcon(row.icon,ball,fill);
  for(const field of tableFields){
   const cell=row.cells[field],text=cellText(ball,field);setText(cell.text,text);if(field==='ghost')cell.text.setAttribute('font-size',text==='ghost+'?22:26);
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
  const on=name==='path'?brush.tool==='playheadPath':name==='eraser'?brush.tool==='playheadEraser':name==='sync'&&ball.settings.sync;
  control.rect.setAttribute('fill',active&&on?'var(--selected-tool)':'none');for(const node of control.art)node.setAttribute('opacity',active?1:.35);
  if(name==='sync')setText(control.text,ball.settings.sync?'sync':'free');
  control.target.setAttribute('aria-disabled',String(!active));
  if(name!=='clear')control.target.setAttribute('aria-pressed',String(active&&on));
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
  const icon=createBallIcon(circle,square,Number(circleArt.getAttribute('cx')),cy,Number(circleArt.getAttribute('r')||circleArt.getAttribute('rx')));iconLayer.append(circle,square,icon.picture);
  icon.number=[...icons.children].find(n=>n.tagName==='text'&&n.textContent.trim()===String(i+1));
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
   }else if(key==='ghost')target=hit(x,y,w,height,name,()=>{const b=ball();if(b.playMode==='playhead'){const next=batModes[(batModes.indexOf(b.batMode)+1)%batModes.length];eachTarget(i,t=>setBatMode(t,next));}else{const next=HIT_GHOSTS[(HIT_GHOSTS.indexOf(hitGhost(b.settings))+1)%HIT_GHOSTS.length];for(const t of editTargets(i))setHitGhost(t+1,next);uiUpdates.status(next==='ghost+'?'ghost+: plays what it passes':`ghost ${next}`);}});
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
  v.tableRows.push({icon,octave,cells});
 }
 // ALL: overlapping shapes in the balls' own colours (circle = hit ball,
 // square = playhead) drawn under the artwork's ALL lettering.
 const all=table.children[33],allArt=[...all.children],ellipses=allArt.filter(n=>n.tagName==='ellipse');
 const [shadow,front]=allArt.filter(n=>n.tagName==='text');v.allText=front;v.allShadow=shadow;
 v.allShapes=ellipses.map(e=>{
  e.style.display='none';const cx=Number(e.getAttribute('cx')),cy=Number(e.getAttribute('cy')),r=Number(e.getAttribute('rx'));
  const circle=e.cloneNode(true);circle.style.display='';const square=svg('rect',{x:cx-r*.9,y:cy-r*.9,width:r*1.8,height:r*1.8});
  const icon=createBallIcon(circle,square,cx,cy,r);
  for(const node of [circle,square,icon.picture])all.insertBefore(node,shadow);return icon;
 });
 // Drawn in ball order with the first ball on top.
 v.allShapes.reverse();
 // Artwork bounds of the ALL icon (the view is hidden while binding).
 const allBox={x:1077.536,y:1272.232,width:90.902,height:109.626};v.allHit=hit(allBox.x,allBox.y,allBox.width,allBox.height,'ALL (edit all balls of the same type)',()=>{ballState.groupEdit=!ballState.groupEdit;uiUpdates.table();uiUpdates.status(ballState.groupEdit?'ALL on':'ALL off');});
 bindTopButtons(v);
}

export { tableFields, tableSpecs, cellText, setPlayheadSync, editTargets, bindBallModeControl, refreshTable, bindBallTable, toggleSelectedPlayMode };
