import { changes, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W, clamp } from '../core/constants.js?h=cac072f25f71f353';
import { loadSelectionControls } from '../editing/selection.js?h=218b92acbf94af28';
import { editorState, snapDrawingPoint } from '../editing/state.js?h=9a2180734713b99e';
import { FONTS, SIZE_STEP, fontData, layoutText, loadFonts, textShapes } from '../editing/text.js?h=4a1b9755b8b202b3';
import { brush } from '../model/brush.js?h=2a9c62c15b909230';
import { rememberDrawing } from '../model/history.js?h=e4c4b96dca2cff9c';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { shapeColor } from '../render/field.js?h=910b5cfa35a6cbf9';
import { viewState } from './session.js?h=2aaf0cef49ae6621';
import { $, svg } from './svg.js?h=02bc7a6934c5b6a0';

// TEXT tool: a tap on the field opens the panel, the text shows on the field
// while it is written and OK turns it into elements. Tapping the tool again
// changes between two kinds: letters the balls hit, and text on top that
// nothing ever touches.
// LINE sets the size of the letters while the tool is chosen (brush.textSize).
const STORAGE='aghata-text-v1';
const settings={font:'jakarta',size:brush.textSize,overlay:false};
try{const saved=JSON.parse(localStorage.getItem(STORAGE)||'{}');if(FONTS.includes(saved.font))settings.font=saved.font;if(Number.isFinite(saved.size))settings.size=brush.textSize=clamp(Math.round(saved.size),1,60);settings.overlay=saved.overlay===true;}catch{}
const save=()=>{try{localStorage.setItem(STORAGE,JSON.stringify(settings));}catch{}};

let writing=null,panel=null,preview=null;
const textOnTop=()=>settings.overlay;

function pathOf(points){return points.map((p,i)=>`${i?'L':'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')+'Z';}

function element(tag,attrs={},...children){const node=document.createElement(tag);Object.assign(node,attrs);node.append(...children);return node;}

function buildPanel(){
 const input=element('textarea',{rows:2,id:'text-input',placeholder:'write here',autocapitalize:'sentences',spellcheck:false,autocomplete:'off'});
 input.setAttribute('aria-label','Text');input.setAttribute('autocorrect','off');
 const list=element('div',{className:'text-fonts'});
 const cancel=element('button',{type:'button',textContent:'cancel'}),ok=element('button',{type:'button',textContent:'ok'});
 panel=element('div',{id:'text-panel',hidden:true},input,list,element('div',{className:'text-buttons'},cancel,ok));
 panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Write text');document.body.append(panel);
 for(const id of FONTS){
  const button=element('button',{type:'button'});button.dataset.font=id;
  button.onclick=()=>{settings.font=id;save();refreshPanel();input.focus();};list.append(button);
 }
 input.oninput=()=>drawPreview();
 input.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape')close();else if(e.key==='Enter'&&(e.metaKey||e.ctrlKey))finish();};
 cancel.onclick=()=>close();ok.onclick=()=>finish();
 panel.parts={input,list};
}

// Each font button shows the font's name in its own letters.
function drawNames(){
 for(const button of panel.parts.list.children){
  const font=fontData(button.dataset.font);if(!font||button.firstChild)continue;
  const {letters,width}=layoutText(font,font.name,20),art=svg('svg',{viewBox:`-2 -24 ${width+4} 34`,'aria-hidden':'true'});
  art.append(svg('path',{d:letters.map(pathOf).join(''),fill:'currentColor'}));button.setAttribute('aria-label',font.name);button.append(art);
 }
}

function refreshPanel(){
 if(!panel)return;const {list}=panel.parts;
 for(const button of list.children)button.setAttribute('aria-pressed',String(button.dataset.font===settings.font));
 drawPreview();
}

const currentText=()=>textShapes({text:panel.parts.input.value,font:settings.font,size:brush.textSize*SIZE_STEP,overlay:settings.overlay,at:writing.at});

// Drawn beside the field's own elements, in the colour they will get.
function drawPreview(){
 if(settings.size!==brush.textSize){settings.size=brush.textSize;save();}
 preview?.remove();preview=null;const v=viewState.current;if(!writing||!v?.overlay)return;
 preview=svg('g',{class:'text-preview',transform:v.overlay.getAttribute('transform'),'clip-path':v.overlay.getAttribute('clip-path'),'pointer-events':'none'});
 const shapes=currentText();
 for(const shape of shapes)preview.append(svg('path',{d:pathOf(shape.points),fill:shapeColor(shape)}));
 if(!shapes.length){const {x,y}=writing.at;preview.append(svg('line',{x1:x,y1:clamp(y-brush.textSize*SIZE_STEP,0,H),x2:x,y2:y,class:'text-caret'}));}
 v.overlay.after(preview);
}

function open(point){
 if(scene.drawBank<0)return;
 if(!panel)buildPanel();
 const at=snapDrawingPoint({x:clamp(point.x,0,W),y:clamp(point.y,0,H)});
 if(writing)writing.at=at;else{writing={at,bank:scene.drawBank};panel.parts.input.value='';}
 const stage=$('stage').getBoundingClientRect();
 // At the top: the iPad's keyboard covers the lower half.
 panel.hidden=false;panel.style.left=`${stage.left+stage.width*.12}px`;panel.style.width=`${stage.width*.62}px`;panel.style.top=`${Math.max(4,stage.top+4)}px`;
 refreshPanel();panel.parts.input.focus({preventScroll:true});
 loadFonts().then(()=>{drawNames();if(writing)drawPreview();}).catch(()=>uiUpdates.status('fonts not loaded'));
}

function close(){
 if(!writing)return;writing=null;panel.hidden=true;panel.parts.input.blur();preview?.remove();preview=null;
 // Safari may have moved the page for its keyboard.
 window.scrollTo(0,0);
}

// `next`: the tool chosen instead; without one the new text is selected, ready
// to be moved, turned or coloured.
function finish(next=null){
 if(!writing)return;
 const {bank}=writing,shapes=currentText();close();if(!shapes.length)return;
 rememberDrawing(false,bank);scene.banks[bank].push(...shapes);changes.field=true;
 if(next||bank!==scene.drawBank)return;
 uiActions.selectTool('select');editorState.selection=new Set(shapes);loadSelectionControls();uiUpdates.common();
}

function chooseTextTool(){
 if(brush.tool==='text'){settings.overlay=!settings.overlay;save();if(writing)drawPreview();}
 else uiActions.selectTool('text');
 loadFonts().catch(()=>{});uiUpdates.tools();
 uiUpdates.status(settings.overlay?'text on top, nothing hits it':'text the balls hit');
}

// Another tool or view: what was written stays.
function leaveText(tool){if(tool!=='text')finish(tool);}

export { chooseTextTool, textOnTop, open as openText, leaveText, drawPreview as refreshTextPreview };
