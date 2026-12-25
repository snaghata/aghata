import { transport, uiActions } from '../core/bridge.js?h=680d3db0c957a147';
import { makeHit } from './controls.js?h=814169bd6dd020c0';
import { removeEchoArtwork } from './layout-map.js?h=5f2aa777d3e4dade';
import { views } from './session.js?h=2aaf0cef49ae6621';
import { $, cream, setText, svg } from './svg.js?h=02bc7a6934c5b6a0';

// MASTER PLAY / STOP and the notification display under it (top right). The
// button drives the same global playback as the toolbar PLAY.
const BUTTON={x:1980.2,y:25.27,w:158.76,h:81},DISPLAY={x:1980.2,y:114.5,w:158.76,h:51.95};
const FONT={'font-family':'Arial-BoldItalicMT, Arial','font-style':'italic','font-weight':700,'text-anchor':'middle'};
const MESSAGE_MS=2000;
const PLAY='M2006 45.5 L2036 65.8 L2006 86 Z',STOP='M2006 52 H2033.5 V79.5 H2006 Z';

const canvas=document.createElement('canvas').getContext('2d');
function width(text,size){canvas.font=`italic 700 ${size}px Arial`;return canvas.measureText(text).width;}

function wrap(text,size,room){
 const lines=[''];
 for(const word of text.split(/\s+/)){
  const next=lines.at(-1)?`${lines.at(-1)} ${word}`:word;
  if(!lines.at(-1)||width(next,size)<=room)lines[lines.length-1]=next;else lines.push(word);
 }
 return lines;
}

// The largest size at which the whole message fits; the rest is cut with …
function fitMessage(text){
 const room=DISPLAY.w-14;
 for(const [size,rows] of [[24,1],[20,2],[15.5,3]]){
  const lines=wrap(text,size,room);
  if(lines.length<=rows&&lines.every(line=>width(line,size)<=room))return {size,lines};
 }
 const size=15.5,lines=wrap(text,size,room).slice(0,3);
 return {size,lines:lines.map((line,i)=>{const cut=i===2||width(line,size)>room;while(line&&width(cut?`${line}…`:line,size)>room)line=line.slice(0,-1);return cut?`${line}…`:line;})};
}

// With nothing to tell the display names the release that is really running:
// the one whose main.js this page loaded.
const VERSION=new URL(document.querySelector('script[type=module][src^="main.js"]')?.src||location.href).searchParams.get('v')||'';
let message='',timer=0;
function drawMessage(v){
 const g=v.notification;if(!g)return;g.replaceChildren();const text=message||VERSION;if(!text)return;
 g.setAttribute('opacity',message?1:.6);
 const {size,lines}=fitMessage(text),step=size*1.08,top=DISPLAY.y+DISPLAY.h/2-(lines.length-1)*step/2+size*.35;
 lines.forEach((line,i)=>g.append(svg('text',{x:DISPLAY.x+DISPLAY.w/2,y:top+i*step,'font-size':size,fill:cream,...FONT},line)));
}
function show(text){message=text;$('status').textContent=text;for(const v of Object.values(views))drawMessage(v);}

// The newest message replaces the previous one and clears by itself.
function status(text){
 text=String(text);show(text);clearTimeout(timer);timer=setTimeout(()=>show(''),Math.max(MESSAGE_MS,text.length*70));
}

function bindMasterPanel(v){
 removeEchoArtwork(v.root,v.art.objectControls);
 const frame=b=>({x:b.x,y:b.y,width:b.w,height:b.h,fill:'none',stroke:cream,'stroke-width':2,'stroke-linejoin':'bevel'});
 const g=svg('g',{'data-panel':'master'}),plate=svg('rect',{x:BUTTON.x+1,y:BUTTON.y+1,width:BUTTON.w-2,height:BUTTON.h-2,fill:'none'});
 const icon=svg('path',{d:PLAY,fill:'#69bc45'}),title=svg('text',{x:2085.5,y:77.3,'font-size':31,fill:cream,...FONT},'PLAY');
 v.notification=svg('g',{class:'notification'});
 g.append(plate,svg('rect',frame(BUTTON)),icon,title,svg('rect',{...frame(DISPLAY),opacity:.55}),v.notification);v.dynamic.append(g);
 v.master={plate,icon,title,hit:makeHit(v,BUTTON,'Master play / stop',()=>uiActions.toggleTransport())};
 drawMessage(v);refreshMasterPanel();
}

function refreshMasterPanel(){
 for(const v of Object.values(views)){
  const m=v.master;if(!m)continue;const on=transport.running;
  m.icon.setAttribute('d',on?STOP:PLAY);m.icon.setAttribute('fill',on?'#ec1c24':'#69bc45');setText(m.title,on?'STOP':'PLAY');
  m.plate.setAttribute('fill',on?'var(--selected-tool)':'none');m.hit.setAttribute('aria-pressed',String(on));
 }
}

export { status, bindMasterPanel, refreshMasterPanel };
