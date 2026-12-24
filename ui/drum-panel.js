import { drumSelection, drumNoteChosen, selectDrumKey, selectDrumLayer } from './drum-selection.js?h=bf32f28ebf9ad0b5';
import { drumSlice, openDrumFileMenu, toggleDrumRecording, toggleDrumSlice } from './drum-library-ui.js?h=eef67c7744e48cc3';
import { AGHATA_SVGS } from '../ui-source.js?h=3e06c8e9cdaf10ac';
import { drumLayerNames, drumNote, makeDrumLayer, makeDrumSlot } from '../audio/drum-kit.js?h=f53f73627fecb76b';
import { drumFilterCutoffs } from '../audio/drum-filter.js?h=e2119ef5f4b518f9';
import { readInstrument } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { editDrumSelection, editEnvelopePoint, setDrumLayerParameter, setDrumSlotParameter } from '../audio/parameters.js?h=cae7b42db1c1fe7a';
import { recording } from '../audio/recording.js?h=96644146fd1b4206';
import { sampleMoveValue } from '../audio/sample-region.js?h=e1e26a0cb5fa6125';
import { music, uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { noteColor } from '../model/colors.js?h=b6384cc1aa90a363';
import { refreshSamplerWaveform } from '../render/sampler-waveform.js?h=6903115d9ca23d2a';
import { noteOutline } from './common.js?h=5a2899aefc3cde6c';
import { awaken, dragHit, encodeValue, makeHit } from './controls.js?h=4875b6e09e90a9bc';
import { xy } from './coordinates.js?h=5eb520c557ca7699';
import { adsrPath } from './envelope.js?h=bc56d8cae8d989b6';
import { bindSampleWaveGestures } from './sampler-gestures.js?h=26d1996fd2d028ad';
import { sampleViewports, views } from './session.js?h=2aaf0cef49ae6621';
import { box, cream, font, inkContrast, setText, svg, themeArtwork } from './svg.js?h=02bc7a6934c5b6a0';

// DRUM editor (UI svg/rumpusampler.svg), drawn in the instrument panel area.
// The selected slot is the shared note selection (brush.note): the big 36-key
// and the small 12-key keyboard choose the same note. The edited octave follows
// a chosen note, but LOW / MID / HIGH only change the editor's octave and never
// choose a note (so selected elements keep theirs). Field triggers change nothing.
const ORIGIN={x:1693.0561,y:184.3223};
const at=b=>({x:b.x+ORIGIN.x,y:b.y+ORIGIN.y,w:b.w,h:b.h});
// Editor state only: 'sound' or 'octave'.
let envelopeMode='sound';
const whitePitches=[0,2,4,5,7,9,11],blackPitches=[1,3,6,8,10];
const knobSpecs={
 layerTuning:{min:-24,max:24,step:.01,linear:true},filter:{min:-100,max:100,step:1,linear:true},
 tuning:{min:-24,max:24,step:.01,linear:true},volume:{min:0,max:100,step:1,linear:true},
 move:{min:0,max:100,step:1,linear:true},length:{min:0,max:100,step:1,linear:true}
};

function knobValue(key){
 const sound=readInstrument(ballState.selectedBall),{slot,layer}=drumSelection(),s=sound.drum.slots[slot],l=sound.drum.layers[layer];
 return key==='layerTuning'?l.tuning:key==='filter'?l.filter*100:key==='move'?sampleMoveValue(s):key==='length'?s.length*100:s[key];
}

function describeFilter(value){
 if(!value)return 'filter off';
 const cut=drumFilterCutoffs(value),hz=value<0?cut.lowpass:cut.highpass;
 return `${value<0?'lowpass':'highpass'} ${hz>=1000?`${(hz/1000).toFixed(1)} kHz`:`${Math.round(hz)} Hz`}`;
}

function setKnob(v,key,value){
 const ball=ballState.selectedBall,{slot,layer}=drumSelection();
 if(key==='layerTuning')setDrumLayerParameter(ball,layer,'tuning',value);
 else if(key==='filter')setDrumLayerParameter(ball,layer,'filter',value/100);
 else setDrumSlotParameter(ball,slot,key,value);
 uiUpdates.status(key==='filter'?`${drumLayerNames[layer]} ${describeFilter(value/100)}`:key==='volume'?`vol ${Math.round(value)} %`:/tuning|Tuning/.test(key)?`${key==='layerTuning'?drumLayerNames[layer]+' ':''}${value>0?'+':''}${Number(value.toFixed(2))} st`:`${key} ${Math.round(value)} %`);
 refreshDrum(v);
}

function bindDrum(v){
 const source=new DOMParser().parseFromString(AGHATA_SVGS.drum,'image/svg+xml').documentElement.children[0].children[0];
 const panel=document.importNode(source,true);panel.setAttribute('transform',`translate(${ORIGIN.x} ${ORIGIN.y})`);panel.setAttribute('data-panel','drum');panel.style.display='none';
 themeArtwork(panel);v.root.insertBefore(panel,v.sampler.nextSibling);v.drum=panel;
 const g=[...panel.children],tag=h=>{h.dataset.drum='true';h.style.display='none';return h;};
 const d=v.drumParts={panel,knobs:{},layerRects:[g[17],g[18],g[19]],layerTexts:[g[22],g[21],g[20]],reverse:g[5].querySelector('path'),rec:g[3],keys:[]};

 // Instrument ball buttons and the title (instrument menu), as in the other panels.
 const ellipses=[...g[12].querySelectorAll('ellipse')].sort((a,b)=>Number(a.getAttribute('cx'))-Number(b.getAttribute('cx')));
 const buttons=ellipses.map((c,i)=>{const cx=Number(c.getAttribute('cx')),cy=Number(c.getAttribute('cy')),rx=Number(c.getAttribute('rx')),ry=Number(c.getAttribute('ry'));const h=makeHit(v,at({x:cx-rx,y:cy-ry,w:2*rx,h:2*ry}),`Sound ball ${i+1}`,()=>uiActions.selectBall(i,true));h.dataset.panel='drum';return h;});
 const title=makeHit(v,{x:1842,y:200,w:294,h:49},'Instrument presets and type',e=>uiActions.openSoundMenu(e.currentTarget));title.dataset.panel='drum';title.classList.add('instrument-title');
 v.panelSelectors.push({panel,ellipses,buttons,tag:'drum',title});

 // LOW / MID / HIGH choose the octave of the shared note selection.
 d.layerRects.forEach((rect,layer)=>tag(makeHit(v,at(box(rect)),`Drum octave ${drumLayerNames[layer]}`,()=>selectDrumLayer(layer))));
 d.reverseHit=tag(makeHit(v,at({x:161.2,y:173.1,w:128.4,h:30.71}),'Drum octave reverse',()=>{const {layer}=drumSelection(),l=readInstrument(ballState.selectedBall).drum.layers[layer];setDrumLayerParameter(ballState.selectedBall,layer,'reverse',!l.reverse);refreshDrum(v);}));

 const knob=(key,cx,cy,r,needle,baseAngle,label)=>{
  const spec=knobSpecs[key];d.knobs[key]={needle,cx,cy,spec,baseAngle};
  const reset=()=>key==='layerTuning'?makeDrumLayer().tuning:key==='filter'?0:key==='move'||key==='length'?0:makeDrumSlot()[key];
  const h=dragHit(v,at({x:cx-r,y:cy-r,w:2*r,h:2*r}),label,spec,()=>knobValue(key),value=>setKnob(v,key,value),{highlight:false,travelMultiplier:r>=48?3:1,reset});
  h.classList.add('knob-hit');tag(h);
 };
 knob('layerTuning',91.2305,177.69,48.65,g[8].querySelector('line'),-135,'Drum octave tuning');
 knob('filter',359.5651,177.69,48.65,g[9].querySelector('line'),-135,'Drum octave filter');g[9].querySelector('tspan').textContent='filter';
 knob('tuning',62.438,778.0014,47.7093,g[10].querySelector('line'),0,'Drum sample tuning');
 knob('volume',169.4899,778.0014,47.7093,g[11].querySelector('line'),0,'Drum sample volume');
 const moveCircles=[...g[6].querySelectorAll('circle')],moveLines=[...g[6].querySelectorAll('line')];
 knob('move',Number(moveCircles[0].getAttribute('cx')),Number(moveCircles[0].getAttribute('cy')),40.02,moveLines[0],0,'Drum sample move');
 knob('length',Number(moveCircles[1].getAttribute('cx')),Number(moveCircles[1].getAttribute('cy')),40.02,moveLines[1],0,'Drum sample length');

 // Small 12-key keyboard: the active octave's colours, preview while held.
 const rects=[...g[13].querySelectorAll('rect')],blacks=rects.slice(7).map(box);
 d.keyOutline=svg('path',{fill:'none',stroke:cream,'stroke-width':5,'stroke-linejoin':'round','pointer-events':'none'});g[13].append(d.keyOutline);
 const held=new Map();
 rects.forEach((rect,k)=>{
  const pitch=k<7?whitePitches[k]:blackPitches[k-7],b=box(rect);
  d.keys[pitch]={rect,outline:k<7?noteOutline(b,blacks):`M${b.x} ${b.y} H${b.x+b.w} V${b.y+b.h} H${b.x} Z`};
  const h=tag(svg('rect',{...Object.fromEntries(Object.entries(at(b)).map(([n,value])=>[{w:'width',h:'height'}[n]||n,value])),class:'hit',role:'button','aria-label':`Drum key ${pitch+1}`}));
  v.hits.append(h);
  h.addEventListener('pointerdown',e=>{
   e.preventDefault();e.stopPropagation();awaken();h.setPointerCapture(e.pointerId);
   const ball=ballState.selectedBall,n=drumNote(pitch,drumSelection().layer);selectDrumKey(pitch,drumSelection().layer);
   held.set(e.pointerId,{ball,voice:music.noteOn(ball,n,.85,ballState.balls[ball].settings.gate,true)});
  });
  const up=e=>{const note=held.get(e.pointerId);if(note){music.noteOff(note.ball,note.voice);held.delete(e.pointerId);}};
  for(const name of ['pointerup','pointercancel','lostpointercapture'])h.addEventListener(name,up);
 });

 // Waveform: the sampler's editor and its Pencil / touch gestures, on the slot.
 const wave=g[2],background=wave.children[0],group=wave.children[1],selection=group.querySelector('rect'),path=group.querySelector('path');
 const loop=selection.cloneNode(false);loop.setAttribute('fill','#14613f');group.insertBefore(loop,path);
 const baseLines=['start','loop','end'].map(key=>{const line=svg('line',{stroke:cream,'stroke-width':key==='loop'?3.5:4.5,'stroke-dasharray':key==='loop'?'10 6':'none','pointer-events':'none'});group.append(line);return line;});
 const hidden=()=>svg('line',{'pointer-events':'none',visibility:'hidden'});
 const bounds=box(background),name=svg('text',{x:bounds.x+10,y:bounds.y+26,'font-family':font,'font-size':20,'font-style':'italic','font-weight':700,fill:cream,'pointer-events':'none'});group.append(name);
 d.wave={bounds,origin:ORIGIN,selection,loop,path,baseLines,modWindow:hidden(),modLoop:hidden(),playhead:hidden(),cache:null,gesture:null,name,slot:null,
  source:ball=>{const sound=readInstrument(ball),{slot}=drumSelection();return {settings:sound.drum.slots[slot],sample:sound.drumSamples[slot]};},
  edit:(ball,gesture,value)=>editDrumSelection(ball,drumSelection().slot,gesture,value),
  refresh:()=>refreshDrum(v)};
 const waveHit=tag(svg('rect',{x:bounds.x+ORIGIN.x,y:bounds.y+ORIGIN.y,width:bounds.w,height:bounds.h,class:'hit sampler-wave-hit',role:'application','aria-label':'Drum sample waveform editor'}));
 v.hits.append(waveHit);bindSampleWaveGestures(v,waveHit,d.wave);

 // ADSR: five handles (the artwork's extra sustain handle is removed).
 const envGroup=g[7].children[1],dots=[...envGroup.querySelectorAll('ellipse')].sort((a,b)=>Number(a.getAttribute('cx'))-Number(b.getAttribute('cx')));
 dots.splice(3,1)[0].remove();
 d.env={path:envGroup.querySelector('path'),dots,bounds:{x:29.2527,y:907.7205,w:388.1321,h:132.9636}};
 dots.forEach((dot,i)=>{
  const h=tag(svg('circle',{cx:Number(dot.getAttribute('cx'))+ORIGIN.x,cy:Number(dot.getAttribute('cy'))+ORIGIN.y,r:18,class:'hit drag-hit',role:'slider','aria-label':`Drum envelope point ${i+1}`}));
  v.hits.append(h);let active=null;
  h.addEventListener('pointerdown',e=>{e.preventDefault();awaken();active=e.pointerId;h.setPointerCapture(active);});
  h.addEventListener('pointermove',e=>{
   if(active!==e.pointerId||i===0)return;const p=xy(e,v),b=d.env.bounds,x=p.x-ORIGIN.x,y=p.y-ORIGIN.y;
   {const {slot,layer}=drumSelection(),octave=envelopeMode==='octave';editEnvelopePoint(ballState.selectedBall,octave?'drumLayer':'drum',i,(x-b.x)/b.w,(b.y+b.h-y)/b.h,octave?layer:slot);}refreshDrum(v);
  });
  const end=()=>active=null;for(const n of ['pointerup','pointercancel','lostpointercapture'])h.addEventListener(n,end);dot._hit=h;
 });

 // S / O: whose envelope the editor shows (the sound's or the octave's), a
 // toggle like FREE / SYNC in the place and size of the synth's GATE knob.
 const gate=v.synthArt[84].querySelector('circle'),size=2*Number(gate.getAttribute('r')),e=v.envBounds,b=d.env.bounds;
 const bx=b.x+(Number(gate.getAttribute('cx'))-e.x)-size/2,by=b.y+(Number(gate.getAttribute('cy'))-e.y)-size/2;
 const modeRect=svg('rect',{x:bx,y:by,width:size,height:size,stroke:'var(--app-ink)','stroke-width':2}),modeText=svg('text',{x:bx+size/2,y:by+size/2+9,'text-anchor':'middle','font-family':font,'font-size':26,'font-style':'italic','font-weight':700});
 const mode=svg('g',{'pointer-events':'none'});mode.append(modeRect,modeText);panel.append(mode);
 d.mode={rect:modeRect,text:modeText,hit:tag(makeHit(v,at({x:bx,y:by,w:size,h:size}),'Drum envelope sound / octave',()=>{envelopeMode=envelopeMode==='octave'?'sound':'octave';uiUpdates.status(envelopeMode==='octave'?`${drumLayerNames[drumSelection().layer]} octave envelope`:'sound envelope');refreshDrum(v);}))};

 // FILE — SLICE — REC. FILE and REC move apart until their mitred outer
// tips (13-unit stroke: 10.35 beyond the polygon) meet the waveform's outer
// edges (x 10.16 and 439.09); the panel itself keeps its size.
 const FILE_SHIFT=-31.7,REC_SHIFT=18.46;
 g[4].setAttribute('transform',`translate(${FILE_SHIFT} 0)`);g[3].setAttribute('transform',`translate(${REC_SHIFT} 0)`);
 d.recHit=tag(makeHit(v,at({x:261.65+REC_SHIFT,y:431.44,w:148.63,h:61.03}),'Drum REC',()=>toggleDrumRecording()));
 d.fileHit=tag(makeHit(v,at({x:52.21+FILE_SHIFT,y:431.88,w:148.63,h:61.35}),'Drum FILE',e=>openDrumFileMenu(e.currentTarget)));
 const sliceX=(200.84+FILE_SHIFT+261.65+REC_SHIFT)/2,sliceY=461.77,sliceR=27;
 const slice=svg('g',{'pointer-events':'none'}),sliceCircle=svg('circle',{cx:sliceX,cy:sliceY,r:sliceR,'stroke-width':6});
 const sliceText=svg('text',{x:sliceX,y:sliceY+5.5,'text-anchor':'middle','font-family':font,'font-size':16,'font-style':'italic','font-weight':700,'letter-spacing':'-.02em'});
 sliceText.textContent='SLICE';slice.append(sliceCircle,sliceText);panel.append(slice);
 d.slice={circle:sliceCircle,text:sliceText,on:null};
 d.sliceHit=tag(makeHit(v,at({x:sliceX-sliceR-6,y:sliceY-sliceR-6,w:2*sliceR+12,h:2*sliceR+12}),'Drum SLICE',()=>toggleDrumSlice()));
}

function refreshSliceButton(d){
 const on=drumSlice.enabled;if(d.slice.on===on)return;d.slice.on=on;
 // Off: the panel's cream buttons. On: the selected green, as REVERSE.
 d.slice.circle.setAttribute('fill',on?'#60bc13':'#ffe8a9');d.slice.circle.setAttribute('stroke',on?'#ffe8a9':'#00776c');
 d.slice.text.setAttribute('fill',on?'#ffe8a9':'#00776c');d.sliceHit.setAttribute('aria-pressed',String(on));
}

function refreshDrum(v=views.advanced){
 const d=v?.drumParts;if(!d||readInstrument(ballState.selectedBall).type!=='drum')return;
 const ball=ballState.selectedBall,sound=readInstrument(ball),{slot,layer}=drumSelection(),s=sound.drum.slots[slot],l=sound.drum.layers[layer];
 if(d.wave.slot!==`${ball}:${slot}`){d.wave.slot=`${ball}:${slot}`;sampleViewports[ball]={start:0,span:1};}
 for(const [key,{needle,cx,cy,spec,baseAngle}] of Object.entries(d.knobs)){
  const a=encodeValue(spec,spec.min),z=encodeValue(spec,spec.max),f=clamp((encodeValue(spec,knobValue(key))-a)/(z-a),0,1);
  needle.setAttribute('transform',`rotate(${baseAngle+f*270} ${cx} ${cy})`);
 }
 d.layerRects.forEach((rect,i)=>{rect.setAttribute('fill',i===layer?'#00776c':'#ff8cee');d.layerTexts[i].setAttribute('fill',i===layer?'#ffe8a9':'#22885a');});
 d.reverse.setAttribute('fill',l.reverse?'#60bc13':'#ffe8a9');d.reverseHit.setAttribute('aria-pressed',String(l.reverse));
 for(let pitch=0;pitch<12;pitch++)d.keys[pitch].rect.setAttribute('fill',noteColor(drumNote(pitch,layer)));
 d.keyOutline.setAttribute('d',d.keys[slot].outline);
 const b=d.env.bounds,octave=envelopeMode==='octave',env=octave?l.env:s.env;
 d.mode.rect.setAttribute('fill',octave?'var(--selected-tool)':cream);d.mode.text.setAttribute('fill',octave?cream:inkContrast);d.mode.text.textContent=octave?'O':'S';d.mode.hit.setAttribute('aria-pressed',String(octave));
 d.env.dots.forEach((dot,i)=>{const point=env[i],x=b.x+point.x*b.w,y=b.y+b.h-point.y*b.h;dot.setAttribute('cx',x);dot.setAttribute('cy',y);dot._hit.setAttribute('cx',x+ORIGIN.x);dot._hit.setAttribute('cy',y+ORIGIN.y);});
 d.env.path.setAttribute('d',adsrPath(env,b));
 setText(d.wave.name,s.name||(sound.drumSamples[slot]?'sample':'empty'));
 refreshSamplerWaveform(v,d.wave);
 refreshSliceButton(d);
 const active=recording?.status==='recording';d.rec.classList.toggle('sample-recording',active);d.recHit.setAttribute('aria-pressed',String(Boolean(recording)));
}

export { bindDrum, refreshDrum, drumSelection, drumNoteChosen, selectDrumKey, selectDrumLayer };
export { hideDrumFileMenu, refreshDrumFileMenu, bindDrumFileMenuEvents, importDrumFiles } from './drum-library-ui.js?h=eef67c7744e48cc3';
