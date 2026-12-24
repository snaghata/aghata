import { audioRuntime } from '../audio/context.js?h=c35d209509450bc6';
import { applyDelay, delayDivisionName, DELAY_DIVISIONS } from '../audio/master-bus.js?h=804c484bccbb18f8';
import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { preferences } from '../model/preferences.js?h=802313feef0a32f7';
import { saveTheme } from '../storage/preferences.js?h=74cce247c8028857';
import { awaken, createHold, dragHit, encodeValue, makeHit } from './controls.js?h=c0199d23154dc5df';
import { xy } from './coordinates.js?h=5eb520c557ca7699';
import { cream, inkContrast, svg } from './svg.js?h=02bc7a6934c5b6a0';

// DELAY panel ("echo", artwork UI svg/NEW DELAY.svg): shown in the
// sequencer's place by the DELAY / SEQ button beside RESET. Knobs: TIME
// (synced division or free ms), FEEDBACK, WOW/FLU; FILTERING is a response
// graph with two handles, HI PASS (left) and LO PASS (right), dragged
// sideways (log frequency). The send is opened by balls crossing the DELAY
// texture (physics/delay-send.js).
const LABEL='#603813',PANEL='#b1ffb0',KNOB_FILL='#803cff',KNOB_LINE='#ffe8a9',WOW_FILL='#ffe8a9',WOW_LINE='#c1272d';
const specs={
 division:{min:0,max:DELAY_DIVISIONS.length-1,step:1,linear:true},
 delayMs:{min:20,max:2000,step:1,linear:false},
 delayFeedback:{min:0,max:95,step:1,linear:true},
 delayLowpass:{min:200,max:20000,step:1,linear:false},
 delayHighpass:{min:20,max:5000,step:1,linear:false},
 delayWow:{min:0,max:100,step:1,linear:true}
};
const defaults={division:2,delayMs:350,delayFeedback:40,delayLowpass:6000,delayHighpass:120,delayWow:20};
const state={open:false};
// Filter graph (artwork coordinates, offset at bind): 20 Hz … 20 kHz, 0 … −30 dB.
const GRAPH={x:268.2,y:106.9,w:248,h:92.9,top:150.1,floor:-30};
const fToX=f=>GRAPH.x+Math.log(f/20)/Math.log(1000)*GRAPH.w,xToF=x=>20*1000**clamp((x-GRAPH.x)/GRAPH.w,0,1);
// Second-order filters with Q 0.5, as audio/master-bus.js uses.
function responseDb(f,hp,lp){const q=.5,mag=(r,high)=>{const m=1/Math.hypot(1-r*r,r/q);return high?m*r*r:m;};return 20*Math.log10(Math.max(1e-6,mag(f/hp,true)*mag(f/lp,false)));}

function value(key){return key==='division'?preferences.delayDivision:preferences[key];}
function describe(key){
 if(key==='division')return delayDivisionName();
 if(key==='delayMs')return `${Math.round(preferences.delayMs)} ms`;
 if(key==='delayLowpass'||key==='delayHighpass'){const hz=preferences[key];return hz>=1000?`${(hz/1000).toFixed(1)} kHz`:`${Math.round(hz)} Hz`;}
 return `${Math.round(preferences[key])} %`;
}
function set(v,key,next){
 const spec=specs[key];next=clamp(Math.round(next/spec.step)*spec.step,spec.min,spec.max);
 if(key==='division')preferences.delayDivision=next;else preferences[key]=next;
 applyDelay(audioRuntime.context);saveTheme();refreshDelayPanel(v);uiUpdates.status(`${key==='division'||key==='delayMs'?'delay':key.replace('delay','').toLowerCase()} ${describe(key)}`);
}

function bindDelayPanel(v){
 const seqDrop=16.605,x0=v.field.x,y0=1337.8+seqDrop,ox=x0-10.2,oy=y0-10;
 const at=(x,y)=>`translate(${(ox+x).toFixed(3)} ${(oy+y).toFixed(3)})`,font={'font-family':'Arial-BoldItalicMT, Arial','font-style':'italic','font-weight':700};
 const art=svg('g',{'data-delay-panel':'true',style:'display:none'});
 art.append(svg('rect',{x:ox+10.2,y:oy+10,width:636.4,height:242.9,fill:PANEL}));
 art.append(svg('text',{transform:`${at(129.6626,74.0892)} scale(2.9203 1)`,fill:LABEL,'font-size':39.2,...font},'echo'),svg('text',{transform:`${at(131.8086,69.1046)} scale(2.9203 1)`,fill:'#ffa0ae','font-size':39.2,...font},'echo'));
 art.append(svg('path',{transform:at(0,0),d:'M68.5,75.6c-5.8,1.1-12.5-7.3-15.4-11.3-4.1-5.6-4-11-4-17.8,0-7.4,2.2-9.7,9.7-9.7s5.5-.6,7.7,2,1.4,6,2.3,9.2c1.2-.5,2.5-2.1,3.7-3s3-1.7,4-2.2c3.1-1.5,6.4-1.3,9.8-1.2,4.8.2,6.6,2.5,6.5,7.3s-.9,6.6-2,8.6c-2.6,4.9-9.9,8.4-13.8,12s-8.8,5.4-13.3,7.7',fill:'#ec1c24',stroke:'#803cff','stroke-width':5,'stroke-miterlimit':10}));
 // SYNC / FREE for the delay time.
 const sync={x:ox+434.3,y:oy+57,w:81.9,h:37.8};
 const syncRect=svg('rect',{x:sync.x,y:sync.y,width:sync.w,height:sync.h,stroke:'var(--app-ink)','stroke-width':2}),syncText=svg('text',{x:sync.x+sync.w/2,y:oy+84.9,'font-size':25,'text-anchor':'middle',...font});
 art.append(syncRect,syncText);
 const label=(x,y,text,size=25)=>svg('text',{transform:at(x,y),fill:LABEL,'font-size':size,...font},text);
 art.append(label(42.7,207.2,'time',23),label(143.9,212,'feedback'),label(337.3,228.6,'filtering'),label(538.9,209.4,'wow/flu'));
 const knobs={},first=v.hits.children.length,r=39.8;
 const knob=(key,cx,cy,fill,line,width,hitLabel)=>{
  cx+=ox;cy+=oy;const needle=svg('line',{x1:cx-28.2,y1:cy+28.1,x2:cx-2.3,y2:cy+2.3,stroke:line,'stroke-width':4,'stroke-linecap':'round'});
  art.append(svg('circle',{cx,cy,r,fill,stroke:line,'stroke-width':width}),needle);
  const b={x:cx-r-4,y:cy-r-4,w:2*r+8,h:2*r+8},hit=k=>{const target=dragHit(v,b,`Delay ${k==='division'?'time':k==='delayMs'?'time (ms)':hitLabel}`,specs[k],()=>value(k),n=>set(v,k,n),{highlight:false,reset:defaults[k]});target.classList.add('knob-hit');return target;};
  if(key==='time'){knobs.division={needle,cx,cy,hit:hit('division')};knobs.delayMs={needle,cx,cy,hit:hit('delayMs')};}
  else knobs[key]={needle,cx,cy,hit:hit(key)};
 };
 knob('time',71,137.6,KNOB_FILL,KNOB_LINE,4);knob('delayFeedback',205.1,138.8,KNOB_FILL,KNOB_LINE,4,'feedback');knob('delayWow',582.4,138.8,WOW_FILL,WOW_LINE,5,'wow/flu');
 // FILTERING: response curve over a brown field, handles for HI / LO PASS.
 const g={x:ox+GRAPH.x,y:oy+GRAPH.y,w:GRAPH.w,h:GRAPH.h},clipId=`delay-graph-${v.mode}`;
 const clip=svg('clipPath',{id:clipId});clip.append(svg('rect',{x:g.x,y:g.y,width:g.w,height:g.h}));
 const area=svg('path',{fill:WOW_FILL,'clip-path':`url(#${clipId})`}),curve=svg('path',{fill:'none',stroke:WOW_LINE,'stroke-width':5,'stroke-linejoin':'round','clip-path':`url(#${clipId})`});
 const hpHandle=svg('circle',{r:14.2,fill:WOW_FILL,stroke:WOW_LINE,'stroke-width':5}),lpHandle=svg('circle',{r:14.2,fill:WOW_FILL,stroke:WOW_LINE,'stroke-width':5});
 art.append(clip,svg('rect',{x:g.x,y:g.y,width:g.w,height:g.h,fill:LABEL}),area,curve,hpHandle,lpHandle);
 const graph={area,curve,hpHandle,lpHandle,ox,oy};
 const setFilter=(key,hz)=>{
  hz=key==='delayHighpass'?clamp(hz,specs.delayHighpass.min,Math.min(specs.delayHighpass.max,preferences.delayLowpass)):clamp(hz,Math.max(specs.delayLowpass.min,preferences.delayHighpass),specs.delayLowpass.max);
  set(v,key,hz);
 };
 // Pointer: grab the nearer handle anywhere on the graph and move it sideways.
 const graphHit=svg('rect',{x:g.x-14,y:g.y-14,width:g.w+28,height:g.h+28,class:'hit drag-hit','aria-hidden':'true'});let grab=null;
 const graphHold=createHold(()=>setFilter(grab.key,defaults[grab.key]));
 graphHit.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();awaken();const p=xy(e,v),x=p.x-ox;const key=Math.abs(x-fToX(preferences.delayHighpass))<=Math.abs(x-fToX(preferences.delayLowpass))?'delayHighpass':'delayLowpass';grab={id:e.pointerId,key,dx:x-fToX(preferences[key])};graphHit.setPointerCapture(e.pointerId);graphHold.begin(e,graphHit);});
 graphHit.addEventListener('pointermove',e=>{if(!grab||grab.id!==e.pointerId)return;e.preventDefault();if(graphHold.fired)return;const x=xy(e,v).x-ox;if(!grab.moved){if(!graphHold.moved(e))return;grab.moved=true;grab.dx=x-fToX(preferences[grab.key]);}setFilter(grab.key,xToF(x-grab.dx));});
 const release=e=>{if(grab?.id===e.pointerId){grab=null;graphHold.end();}};graphHit.addEventListener('pointerup',release);graphHit.addEventListener('pointercancel',release);graphHit.addEventListener('lostpointercapture',release);
 v.hits.append(graphHit);
 // Keyboard / assistive access: one slider per handle.
 for(const [key,name] of [['delayHighpass','hi pass'],['delayLowpass','lo pass']]){
  const s=svg('rect',{x:g.x,y:g.y,width:g.w/2,height:g.h,class:'hit drag-hit',style:'pointer-events:none',tabindex:'0',role:'slider','aria-label':`Delay ${name}`,'aria-valuemin':specs[key].min,'aria-valuemax':specs[key].max});
  if(key==='delayLowpass')s.setAttribute('x',g.x+g.w/2);
  s.addEventListener('keydown',e=>{const k=e.key;if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))return;e.preventDefault();setFilter(key,preferences[key]*(['ArrowUp','ArrowRight'].includes(k)?1.06:1/1.06));});
  graph[key]=s;v.hits.append(s);
 }
 v.delayGraph=graph;
 const syncHit=makeHit(v,sync,'Delay sync',()=>{preferences.delaySync=!preferences.delaySync;applyDelay(audioRuntime.context);saveTheme();refreshDelayPanel(v);uiUpdates.status(`delay ${describe(preferences.delaySync?'division':'delayMs')}`);});
 const hits=svg('g',{style:'display:none'});hits.append(...Array.from(v.hits.children).slice(first));v.hits.append(hits);
 v.seq.after(art);
 // RESET (durations) keeps the left half of its button; DELAY / SEQ the right.
 const resetGroup=v.seq.children[2],frame=resetGroup.querySelector('rect'),fx=Number(frame.getAttribute('x')),fy=Number(frame.getAttribute('y')),fw=Number(frame.getAttribute('width')),fh=Number(frame.getAttribute('height')),half=(fw-6)/2;
 const buttonLabel=(x,text)=>svg('text',{x,y:fy+fh/2+9,fill:'var(--app-ink)','font-family':'Arial-BoldItalicMT, Arial','font-size':24.955,'font-style':'italic','font-weight':700,'text-anchor':'middle'},text);
 frame.setAttribute('width',half);[...resetGroup.children].filter(n=>n!==frame).forEach(n=>n.remove());resetGroup.append(buttonLabel(fx+half/2,'reset'));
 const toggle=svg('g',{}),toggleFrame=frame.cloneNode(false),toggleText=buttonLabel(fx+fw-half/2,'delay'),fill=svg('rect',{x:fx+fw-half+1,y:fy+1,width:half-2,height:fh-2,fill:'none','pointer-events':'none'});
 toggleFrame.setAttribute('x',fx+fw-half);toggle.append(fill,toggleFrame,toggleText);
 art.after(toggle);
 const toggleHit=makeHit(v,{x:fx+fw-half,y:fy,w:half,h:fh},'Delay panel',()=>{state.open=!state.open;refreshDelayPanel(v);});
 v.delayPanel={art,hits,knobs,syncRect,syncText,syncHit,toggle,toggleText,toggleFill:fill,toggleHit};
 refreshDelayPanel(v);
}

function drawGraph(v){
 const g=v.delayGraph;if(!g)return;
 const hp=preferences.delayHighpass,lp=preferences.delayLowpass,pts=[];
 for(let x=GRAPH.x-4;x<=GRAPH.x+GRAPH.w+4;x+=3){const db=clamp(responseDb(xToF(x),hp,lp),GRAPH.floor-6,0),y=GRAPH.top+db/GRAPH.floor*(GRAPH.y+GRAPH.h-GRAPH.top);pts.push(`${(g.ox+x).toFixed(1)} ${(g.oy+y).toFixed(1)}`);}
 g.curve.setAttribute('d',`M${pts.join('L')}`);
 g.area.setAttribute('d',`M${(g.ox+GRAPH.x-4).toFixed(1)} ${(g.oy+GRAPH.y+GRAPH.h+8).toFixed(1)}L${pts.join('L')}L${(g.ox+GRAPH.x+GRAPH.w+4).toFixed(1)} ${(g.oy+GRAPH.y+GRAPH.h+8).toFixed(1)}Z`);
 for(const [handle,hz,key] of [[g.hpHandle,hp,'delayHighpass'],[g.lpHandle,lp,'delayLowpass']]){handle.setAttribute('cx',(g.ox+clamp(fToX(hz),GRAPH.x,GRAPH.x+GRAPH.w)).toFixed(1));const db=clamp(responseDb(hz,hp,lp),GRAPH.floor,0);handle.setAttribute('cy',(g.oy+GRAPH.top+db/GRAPH.floor*(GRAPH.y+GRAPH.h-GRAPH.top)).toFixed(1));g[key].setAttribute('aria-valuenow',Math.round(hz));}
}

function refreshDelayPanel(v){
 const d=v?.delayPanel;if(!d)return;
 d.art.style.display=state.open?'':'none';d.hits.style.display=state.open?'':'none';
 v.seq.style.display=state.open?'none':'';if(v.seqHits)v.seqHits.style.display=state.open?'none':'';
 d.toggleText.textContent=state.open?'seq':'delay';d.toggleText.__fit?.();
 d.toggleFill.setAttribute('fill',state.open?'var(--selected-tool)':'none');d.toggleHit.setAttribute('aria-pressed',String(state.open));
 const synced=preferences.delaySync;
 d.syncRect.setAttribute('fill',synced?'var(--selected-tool)':cream);d.syncText.setAttribute('fill',synced?cream:inkContrast);d.syncText.textContent=synced?'sync':'free';d.syncHit.setAttribute('aria-pressed',String(synced));
 d.knobs.division.hit.style.display=synced?'':'none';d.knobs.delayMs.hit.style.display=synced?'none':'';
 for(const [key,{needle,cx,cy}] of Object.entries(d.knobs)){
  if((key==='division'&&!synced)||(key==='delayMs'&&synced))continue;
  const spec=specs[key],a=encodeValue(spec,spec.min),z=encodeValue(spec,spec.max),f=clamp((encodeValue(spec,value(key))-a)/(z-a),0,1);
  needle.setAttribute('transform',`rotate(${f*270} ${cx} ${cy})`);
 }
 drawGraph(v);
}

export { bindDelayPanel, refreshDelayPanel, state as delayPanelState };
