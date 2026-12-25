import { readInstrument } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { music, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { scene } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { awaken } from './controls.js?h=814169bd6dd020c0';
import { viewState, views } from './session.js?h=2aaf0cef49ae6621';
import { cream, font, svg } from './svg.js?h=02bc7a6934c5b6a0';

// Large finger keyboard over the Advanced sequencer and ball table (SVG units).
const area={x:248.33,y:1290,w:2132.89-248.33,h:300};
const sideWidth=150,whiteCount=15,blackSteps=new Set([1,3,6,8,10]),whiteSteps=[0,2,4,5,7,9,11];
const keyboard={open:false,base:48,node:null,keys:[],held:new Map()};

function keyLayout(){
 const x0=area.x+sideWidth+8,y0=area.y+8,w=(area.x+area.w-8-x0)/whiteCount,h=area.h-16,keys=[];
 for(let i=0;i<whiteCount;i++){const offset=Math.floor(i/7)*12+whiteSteps[i%7];keys.push({offset,black:false,x:x0+i*w,y:y0,w,h});}
 for(let i=0;i<whiteCount-1;i++){const step=whiteSteps[i%7];if(!blackSteps.has(step+1))continue;const bw=w*.6;keys.push({offset:Math.floor(i/7)*12+step+1,black:true,x:x0+(i+1)*w-bw/2,y:y0,w:bw,h:h*.6});}
 return keys;
}

function noteName(note){return `C${Math.floor(note/12)-1}`;}

function keyAt(x,y){
 for(const k of keyboard.keys)if(k.black&&x>=k.x&&x<k.x+k.w&&y>=k.y&&y<k.y+k.h)return k;
 for(const k of keyboard.keys)if(!k.black&&x>=k.x&&x<k.x+k.w&&y>=k.y&&y<k.y+k.h)return k;
 return null;
}

function refreshKeyboard(){
 if(!keyboard.node)return;
 // DRUM ignores the SCALE: every key is its own drum sound.
 const drum=readInstrument(ballState.selectedBall).type==='drum';
 const color=ballState.balls[ballState.selectedBall].color,pressed=new Set([...keyboard.held.values()].map(h=>h.key));
 for(const k of keyboard.keys){
  const inScale=drum||scene.scale.includes(k.offset%12);
  k.rect.setAttribute('fill',pressed.has(k)?color:k.black?(inScale?'#231f20':'#6d6a6a'):(inScale?'#ffffff':'#cfccc2'));
  if(k.text)k.text.textContent=noteName(keyboard.base+k.offset);
 }
 keyboard.octaveText.textContent=noteName(keyboard.base);
}

function release(pointerId){
 const h=keyboard.held.get(pointerId);if(!h)return;
 if(h.voice)music.noteOff(h.ball,h.voice);keyboard.held.delete(pointerId);
}

function releaseKeyboardNotes(){for(const id of [...keyboard.held.keys()])release(id);refreshKeyboard();}

function press(pointerId,key,y){
 const ball=ballState.selectedBall,velocity=Math.min(1,.45+.55*(y-key.y)/key.h);
 keyboard.held.set(pointerId,{key,ball,voice:music.noteOn(ball,keyboard.base+key.offset,velocity,420,true)});
}

function worldPoint(e){const root=viewState.current.root,m=root.getScreenCTM().inverse();const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m);return p;}

function button(parent,x,y,w,h,text,label,action,size=26){
 const rect=svg('rect',{x,y,width:w,height:h,fill:'none',stroke:cream,'stroke-width':2});
 const t=svg('text',{x:x+w/2,y:y+h/2+size*.35,fill:cream,'font-family':font,'font-size':size,'font-weight':700,'font-style':'italic','text-anchor':'middle','pointer-events':'none'},text);
 const hit=svg('rect',{x,y,width:w,height:h,fill:'transparent',role:'button',tabindex:0,'aria-label':label,style:'cursor:pointer'});
 hit.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();awaken();action();});
 hit.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();action();}});
 parent.append(rect,t,hit);return t;
}

function shiftOctave(delta){releaseKeyboardNotes();keyboard.base=Math.max(24,Math.min(84,keyboard.base+delta*12));refreshKeyboard();}

function buildKeyboard(){
 const g=svg('g',{class:'finger-keyboard',role:'group','aria-label':'Finger keyboard'});
 g.append(svg('rect',{x:area.x,y:area.y,width:area.w,height:area.h,fill:'var(--app-background)',stroke:cream,'stroke-width':2}));
 const sx=area.x+10,sw=sideWidth-12;
 button(g,sx,area.y+10,sw,60,'close','Close keyboard',()=>setKeyboardOpen(false),22);
 keyboard.octaveText=svg('text',{x:sx+sw/2,y:area.y+150,fill:cream,'font-family':font,'font-size':30,'font-weight':700,'font-style':'italic','text-anchor':'middle','pointer-events':'none'});g.append(keyboard.octaveText);
 button(g,sx,area.y+180,sw/2-4,100,'−','Octave down',()=>shiftOctave(-1),44);
 button(g,sx+sw/2+4,area.y+180,sw/2-4,100,'+','Octave up',()=>shiftOctave(1),44);
 const keysGroup=svg('g',{style:'touch-action:none'});g.append(keysGroup);
 keyboard.keys=keyLayout();
 for(const k of keyboard.keys){
  k.rect=svg('rect',{x:k.x,y:k.y,width:k.w,height:k.h,stroke:'#231f20','stroke-width':2,rx:k.black?4:6});keysGroup.append(k.rect);
  if(!k.black&&k.offset%12===0){k.text=svg('text',{x:k.x+k.w/2,y:k.y+k.h-16,fill:'#231f20','font-family':font,'font-size':20,'text-anchor':'middle','pointer-events':'none'});}
 }
 // Black keys are drawn above the white keys; labels last.
 for(const k of keyboard.keys)if(k.black)keysGroup.append(k.rect);
 for(const k of keyboard.keys)if(k.text)keysGroup.append(k.text);
 keysGroup.addEventListener('pointerdown',e=>{
  e.preventDefault();e.stopPropagation();awaken();const p=worldPoint(e),key=keyAt(p.x,p.y);if(!key)return;
  keysGroup.setPointerCapture(e.pointerId);release(e.pointerId);press(e.pointerId,key,p.y);refreshKeyboard();
 });
 keysGroup.addEventListener('pointermove',e=>{
  const h=keyboard.held.get(e.pointerId);if(!h)return;const p=worldPoint(e),key=keyAt(p.x,p.y);
  if(key&&key!==h.key){release(e.pointerId);press(e.pointerId,key,p.y);refreshKeyboard();}
 });
 const up=e=>{if(!keyboard.held.has(e.pointerId))return;release(e.pointerId);refreshKeyboard();};
 for(const type of ['pointerup','pointercancel','lostpointercapture'])keysGroup.addEventListener(type,up);
 g.addEventListener('contextmenu',e=>e.preventDefault());
 return g;
}

function setKeyboardOpen(open){
 const v=views.advanced;if(!v)return;
 releaseKeyboardNotes();keyboard.open=open;
 if(open){keyboard.node??=buildKeyboard();v.root.append(keyboard.node);refreshKeyboard();}
 else keyboard.node?.remove();
 uiUpdates.table(); // the ball table's KEYBOARD button shows open / closed
}

function toggleKeyboard(){setKeyboardOpen(!keyboard.open);}

export { keyboard, refreshKeyboard, releaseKeyboardNotes, setKeyboardOpen, toggleKeyboard };
