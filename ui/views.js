import { changes, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W } from '../core/constants.js?h=cac072f25f71f353';
import { paperLayer } from '../render/paper.js?h=6d628d077c81f9bf';
import { routeTools } from '../editing/drawing.js?h=d07c23dfaab52e0a';
import { brush } from '../model/brush.js?h=2a9c62c15b909230';
import { createBallArt } from '../render/balls.js?h=2064a346ceb29651';
import { renderShapes } from '../render/field.js?h=910b5cfa35a6cbf9';
import { createTurtleSprite } from '../render/turtle.js?h=7d6c346c29fa1aa9';
import { THEME_STORAGE, TURTLE_VOLUME_STORAGE, readTheme, readTurtleSettings } from '../storage/preferences.js?h=7a6f949326b115bf';
import { AGHATA_SVGS } from '../ui-source.js?h=3e06c8e9cdaf10ac';
import { bindAdvanced } from './artwork.js?h=a2c47c31bfff902d';
import { commonArtwork } from './layout-map.js?h=5f2aa777d3e4dade';
import { bindCommon } from './common.js?h=3b1d3bf9a8d5c7ad';
import { bindField } from './field-input.js?h=f88b51583812a699';
import { stage, viewState, views } from './session.js?h=2aaf0cef49ae6621';
import { box, cream, inkContrast, svg, themeArtwork } from './svg.js?h=02bc7a6934c5b6a0';
import { fitButtonTexts } from './button-text.js?h=c129f69bc0bcdb0c';

function switchMode(){
 if(routeTools.includes(brush.tool))uiActions.selectTool('pencil');
 const next=viewState.mode==='basic'?'advanced':'basic';
 uiActions.leaveText();uiActions.hideSoundMenu();uiActions.stopKeyNotes();viewState.current.root.remove();
 viewState.mode=next;viewState.current=views[next]||createView(next);
 stage.append(viewState.current.root);viewState.current.root.style.display='block';
 changes.field=true;renderShapes(viewState.current);uiUpdates.all();fitButtonTexts(viewState.current);
}

// Advanced: PLAY beside the tempo control. Basic has only the MASTER PLAY of
// the top right corner; the square beside the PIN belongs to TEXT.
function playButton(mode,source){
 if(mode!=='advanced')return null;
 const [frame,icon,title]=source;title.setAttribute('fill',inkContrast);
 return [frame,icon,title,{x:424.145,y:1288.051,w:141.044,h:39.705}];
}

function createView(mode){
 const parser=new DOMParser(),layout=parser.parseFromString(AGHATA_SVGS.layout,'image/svg+xml').documentElement;
 const root=document.importNode(layout,true),playSource=[...root.children].slice(29,32);
 // Both views use the shared left toolbar of the new layout. Basic keeps its
 // original larger field and omits the bottom bar (tempo, sequencer, table).
 if(mode==='basic'){
  const field=document.importNode(parser.parseFromString(AGHATA_SVGS.basic,'image/svg+xml').documentElement.children[2],true);
  const common=[...root.children].slice(0,28);common[2]=field;root.replaceChildren(...common,root.children[47]);
 }
 root.setAttribute('data-mode',mode);root.style.display='none';stage.append(root);
 const orig=[...root.children],art=commonArtwork(root),field=box(art.field);
 themeArtwork(root);
 for(const frame of [art.modeFrame,art.exportFrame])frame.setAttribute('fill',cream);
 for(const title of [art.modeLabel,art.exportLabel])title.setAttribute('fill',inkContrast);
 for(const t of art.keyboard.querySelectorAll('text[writing-mode]')){
  t.setAttribute('writing-mode','vertical-rl');t.setAttribute('text-orientation','sideways');t.removeAttribute('glyph-orientation-vertical');
 }
 const worldGroup=svg('g',{class:'dynamic-drawing',transform:`translate(${field.x} ${field.y}) scale(${field.w/W} ${field.h/H})`});
 const clip=svg('clipPath',{id:`fieldClip-${mode}`});clip.append(svg('rect',{x:0,y:0,width:W,height:H}));art.defs.append(clip);
 worldGroup.setAttribute('clip-path',`url(#fieldClip-${mode})`);root.insertBefore(worldGroup,art.keyboard);
 const paper=paperLayer(mode,worldGroup.getAttribute('transform'),`url(#fieldClip-${mode})`);if(paper)root.insertBefore(paper,worldGroup);
 const dynamic=svg('g',{'pointer-events':'none'}),hits=svg('g');root.append(dynamic,hits);
 const ui={mode,root,orig,art,field,world:worldGroup,dynamic,hits,playNodes:playButton(mode,playSource),ballNodes:art.balls,toolHits:{},common:{},keyShapes:new Map(),keyNodes:new Map(),keyDefaults:new Map(),materialShapes:new Map()};
 views[mode]=ui;

 createTurtleSprite(ui);createBallArt(ui);
 // TEXT on top is drawn over the balls and the turtle.
 ui.overlay=svg('g',{class:'dynamic-drawing',transform:worldGroup.getAttribute('transform'),'clip-path':`url(#fieldClip-${mode})`,'pointer-events':'none'});root.insertBefore(ui.overlay,dynamic);
 bindCommon(ui);bindField(ui);if(mode==='advanced')bindAdvanced(ui);return ui;
}

function bindViewEvents(){
 // Safari's callout and text selection would interrupt a long press.
 for(const type of ['contextmenu','selectstart'])stage.addEventListener(type,e=>e.preventDefault());
window.addEventListener('blur',uiActions.stopKeyNotes);
// Pencil and touch never show a cursor; a moving mouse brings it back.
window.addEventListener('pointerdown',e=>{document.documentElement.classList.toggle('no-cursor',e.pointerType!=='mouse');},true);
window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&e.buttons===0)document.documentElement.classList.remove('no-cursor');},true);
window.addEventListener('storage',e=>{if(e.key===THEME_STORAGE){readTheme();uiUpdates.all();}if(e.key===TURTLE_VOLUME_STORAGE){readTurtleSettings();uiUpdates.turtleSettings();}});
}

export { switchMode, createView, bindViewEvents };
