import { changes, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { brush } from '../model/brush.js?h=0e4901824a4e96dc';
import { colorSourceNote, noteColor } from '../model/colors.js?h=c8bd5bc0c99498a0';
import { preferences } from '../model/preferences.js?h=d40609dfaa13c3c5';
import { saveTheme } from '../storage/preferences.js?h=f652f521ec74b6ad';
import { views } from './session.js?h=2aaf0cef49ae6621';
import { $, box, svg } from './svg.js?h=02bc7a6934c5b6a0';
import { refreshPaper } from '../render/paper.js?h=6d628d077c81f9bf';

let themeNote=60;

let themeKeyboard=null;

let themeOutline=null;

const themeKeys=new Map();

function refreshTheme(){
 const styles=document.documentElement.style,ink=preferences.inkColor;
 const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 const channels=rgb(ink).map(n=>{const x=n/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});
 const luminance=.2126*channels[0]+.7152*channels[1]+.0722*channels[2];
 styles.setProperty('--app-background',preferences.appColor);document.body.style.backgroundColor=preferences.appColor;
 styles.setProperty('--app-ink',ink);
 styles.setProperty('--selected-tool',preferences.selectedToolColor);
 styles.setProperty('--ink-contrast',luminance>.179?'#052525':'#ffffff');
 const master=rgb(preferences.appColor).map((n,i)=>Math.round(n*[134/177,82/114,143/163][i]).toString(16).padStart(2,'0')).join('');
 styles.setProperty('--app-master','#'+master);
 for(const v of Object.values(views)){
  v.art.background.setAttribute('fill',preferences.appColor);uiUpdates.toolSelection(v);
  v.art.field.setAttribute('fill',preferences.fieldColor);
  for(const [note,{rect,hit}] of v.keyNodes){const color=noteColor(note);rect.setAttribute('fill',color);hit.dataset.color=color;}
 }
 refreshPaper(preferences.fieldColor,preferences.paperTexture);$('paper-texture').value=preferences.paperTexture?'on':'off';
 for(const [note,rect] of themeKeys)rect.setAttribute('fill',noteColor(note));
 if(themeOutline){const source=colorSourceNote(themeNote);themeOutline.setAttribute('d',views.basic.keyShapes.get(source)||'');$('key-color').value=noteColor(source);$('key-color-name').textContent=source;}
 $('key-color-mode').value=preferences.keyColorMode;$('key-shade').value=preferences.keyShade;$('key-shade-value').textContent=`${preferences.keyShade} %`;$('key-shade').disabled=preferences.keyColorMode!=='octave';
 $('field-color').value=preferences.fieldColor;$('app-color').value=preferences.appColor;$('ink-color').value=preferences.inkColor;$('selected-tool-color').value=preferences.selectedToolColor;
 changes.field=true;
}

function pickThemeNote(note){themeNote=note;refreshTheme();}

function openThemeSettings(){
 if(!themeKeyboard){
  const keys=[...views.basic.keyNodes],boxes=keys.map(([,entry])=>box(entry.rect));
  const left=Math.min(...boxes.map(b=>b.x)),top=Math.min(...boxes.map(b=>b.y)),right=Math.max(...boxes.map(b=>b.x+b.w)),bottom=Math.max(...boxes.map(b=>b.y+b.h));
  themeKeyboard=svg('svg',{viewBox:`${left-5} ${top-5} ${right-left+10} ${bottom-top+10}`,'aria-label':'Choose keyboard color',class:'theme-keyboard'});
  for(const [note,{rect}] of keys){
   const key=rect.cloneNode(true);key.setAttribute('tabindex','0');key.setAttribute('role','button');key.setAttribute('aria-label',`Edit color of note ${note}`);key.style.cursor='pointer';key.addEventListener('click',()=>pickThemeNote(note));key.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();pickThemeNote(note);}});themeKeys.set(note,key);themeKeyboard.append(key);
  }
  themeOutline=svg('path',{fill:'none',stroke:'#fff','stroke-width':2,'vector-effect':'non-scaling-stroke','stroke-linejoin':'round','pointer-events':'none'});themeKeyboard.append(themeOutline);$('theme-keyboard').append(themeKeyboard);
 }
 themeNote=brush.note;refreshTheme();
}

function bindThemeEvents(){
$('key-color').oninput=$('key-color').onchange=e=>{preferences.keyColors[colorSourceNote(themeNote)]=e.target.value;saveTheme();refreshTheme();};
$('paper-texture').onchange=e=>{preferences.paperTexture=e.target.value!=='off';saveTheme();refreshTheme();};
$('key-color-mode').onchange=e=>{preferences.keyColorMode=e.target.value==='octave'?'octave':'each';saveTheme();refreshTheme();};
$('key-shade').oninput=$('key-shade').onchange=e=>{preferences.keyShade=Number(e.target.value);saveTheme();refreshTheme();};
for(const [id,key] of [['field-color','fieldColor'],['app-color','appColor'],['ink-color','inkColor'],['selected-tool-color','selectedToolColor']])
 $(id).oninput=$(id).onchange=e=>{preferences[key]=e.target.value;saveTheme();refreshTheme();};
}

export { themeNote, themeKeyboard, themeOutline, themeKeys, refreshTheme, pickThemeNote, openThemeSettings, bindThemeEvents };
