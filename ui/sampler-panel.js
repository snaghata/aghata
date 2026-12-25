import { makeSamplerSettings, readInstrument } from '../audio/patches.js?h=3fe9c8a8a1a37b76';
import { recording, startSampleRecording, stopSampleRecording } from '../audio/recording.js?h=469858a6cb4b1fcc';
import { sampleMoveValue } from '../audio/sample-region.js?h=e1e26a0cb5fa6125';
import { editEnvelopePoint, setSamplerKnob, setSamplerParameter } from '../audio/parameters.js?h=c4e46bc9e3086816';
import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { changeBall } from '../model/ball-controls.js?h=19f9732d3c6262d8';
import { ballState, defaultProp } from '../model/balls.js?h=609e2b69bb179cd8';
import { dragHit, encodeValue, makeHit } from './controls.js?h=814169bd6dd020c0';
import { bindEnvelope, drawEnvelope } from './envelope.js?h=f903ce0ebe917dc7';
import { bindSampleWaveGestures } from './sampler-gestures.js?h=52502413069c3322';
import { views } from './session.js?h=2aaf0cef49ae6621';
import { box, cream, font, inkContrast, svg } from './svg.js?h=02bc7a6934c5b6a0';

const samplerKnobRanges={
 move:rangeSpec(0,100,1),length:rangeSpec(0,100,1),tuning:rangeSpec(-24,24,.01),
 lfoRate:rangeSpec(.05,30,.01,false),lfoMove:rangeSpec(0,1,.01),lfoLength:rangeSpec(0,1,.01),
 lfoTune:rangeSpec(0,1,.01),envCut:rangeSpec(0,1,.01),envTune:rangeSpec(0,1,.01),
 cutoff:rangeSpec(20,20000,1,false),resonance:rangeSpec(.1,20,.1,false),gate:rangeSpec(10,10000,1,false)
};

function rangeSpec(min,max,step,linear=true){return {min,max,step,linear};}

function sampleSettings(){return readInstrument(ballState.selectedBall).sampler;}

function bindSampler(v){
 const g=v.sampler.children;
 const waveform=g[6],background=waveform.children[0],group=waveform.children[1];
 const selection=group.querySelector('rect'),path=group.querySelector('path');
 const loop=selection.cloneNode(false);loop.setAttribute('fill','#14613f');group.insertBefore(loop,path);
 const bounds=box(background),baseLines=['start','loop','end'].map(key=>{
  const line=svg('line',{stroke:cream,'stroke-width':key==='loop'?3.5:4.5,'stroke-dasharray':key==='loop'?'10 6':'none','pointer-events':'none'});group.append(line);return line;
 });
 const modWindow=svg('line',{stroke:'#ff3700','stroke-width':5,'pointer-events':'none',visibility:'hidden'});
 const modLoop=svg('line',{stroke:'#ff3700','stroke-width':5,'pointer-events':'none',visibility:'hidden'});
 group.append(modWindow,modLoop);
 const playhead=svg('line',{stroke:cream,'stroke-width':2.5,'pointer-events':'none',visibility:'hidden'});group.append(playhead);
 v.sampleWave={bounds,selection,loop,path,baseLines,modWindow,modLoop,playhead,cache:null,gesture:null};
 const hit=svg('rect',{x:bounds.x,y:bounds.y,width:bounds.w,height:bounds.h,class:'hit sampler-wave-hit',role:'application','aria-label':'Sampler waveform and loop editor'});
 hit.dataset.sampler='true';v.hits.append(hit);bindSampleWaveGestures(v,hit);

 const env=v.synthArt[75].cloneNode(true),gate=v.synthArt[84].cloneNode(true);
 g[31].replaceWith(env);v.sampler.append(gate);
 v.sampleEnv=bindEnvelope(v,{path:env.children[1].querySelector('path'),dots:[...env.children[1].querySelectorAll('ellipse')].sort((a,b)=>Number(a.getAttribute('cx'))-Number(b.getAttribute('cx'))),bounds:{...v.envBounds},label:'Sampler envelope',panel:'sampler',
  edit:(i,x,y)=>{editEnvelopePoint(ballState.selectedBall,'sample',i,x,y);refreshSampler(v);}});
 const moveCircles=[...g[15].querySelectorAll('circle')],moveLines=[...g[15].querySelectorAll('line')];
 const specs=[
  ['move',moveCircles[0],moveLines[0]],['length',moveCircles[1],moveLines[1]],
  ['tuning',g[33].querySelector('path'),g[33].querySelector('line'),{cx:2042.6736,cy:573.455,r:48.6469}],
  ['lfoRate',g[20].querySelector('circle'),g[20].querySelector('line')],
  ['lfoMove',g[13].querySelector('circle'),g[13].querySelector('line')],
  ['lfoLength',g[14].querySelector('circle'),g[14].querySelector('line')],
  ['lfoTune',g[21].querySelector('circle'),g[21].querySelector('line')],
  ['envCut',g[30].querySelector('circle'),g[30].querySelector('line')],
  ['envTune',g[32].querySelector('circle'),g[32].querySelector('line')],
  ['cutoff',g[34].querySelector('circle'),g[34].querySelector('line')],
  ['resonance',g[5].querySelector('circle'),g[5].querySelector('line')],
  ['gate',gate.querySelector('circle'),gate.querySelector('line')]
 ];
 v.samplerKnobs={};
 for(const [key,circle,needle,override] of specs){
  const pos=override||{cx:Number(circle.getAttribute('cx')),cy:Number(circle.getAttribute('cy')),r:Number(circle.getAttribute('r'))};
  const {cx,cy,r}=pos,spec=samplerKnobRanges[key];
  const baseAngle=key==='tuning'?-135:0;
  v.samplerKnobs[key]={needle,cx,cy,spec,baseAngle};
  const get=()=>key==='gate'?ballState.balls[ballState.selectedBall].settings.gate:key==='move'?sampleMoveValue(sampleSettings()):key==='length'?sampleSettings().length*100:sampleSettings()[key];
  const set=value=>{
   if(key==='gate'){changeBall(ballState.selectedBall+1,'gate',value);uiUpdates.status(value>=1000?`${(value/1000).toFixed(2)} s`:`${Math.round(value)} ms`);}
   if(key==='length')uiUpdates.status(`loop ${Math.round(value)}%`);
   if(key==='tuning')uiUpdates.status(`${value>0?'+':''}${Number(value.toFixed(2))} st`);
   setSamplerKnob(ballState.selectedBall,key,value);refreshSampler(v);
  };
  const reset=()=>key==='gate'?defaultProp.gate:key==='move'||key==='length'?0:makeSamplerSettings()[key];
  const h=dragHit(v,{x:cx-r,y:cy-r,w:r*2,h:r*2},`Sampler ${key}`,spec,get,set,{knob:true,highlight:false,travelMultiplier:r>=48?3:1,reset});
  h.classList.add('knob-hit');h.dataset.sampler='true';
 }
 v.sampleLfoBoxes=[...g[20].querySelectorAll('rect')];
 for(const [i,rect] of v.sampleLfoBoxes.entries()){
  const h=makeHit(v,box(rect),`Sampler LFO shape ${i+1}`,()=>{setSamplerParameter(ballState.selectedBall,'lfoWave',i);refreshSampler(v);});
  h.dataset.sampler='true';
 }
 v.sampleLfoResetCircle=svg('circle',{cx:1857,cy:925,r:17,fill:cream,stroke:'#00adee','stroke-width':3});
 const resetLabel=svg('text',{x:1857,y:932,'font-family':font,'font-size':21,'font-style':'italic','font-weight':700,'text-anchor':'middle',fill:inkContrast,'pointer-events':'none'},'R');
 v.sampler.append(v.sampleLfoResetCircle,resetLabel);
 v.sampleLfoResetHit=makeHit(v,{x:1835,y:903,w:44,h:44},'Sampler LFO reset',()=>{setSamplerParameter(ballState.selectedBall,'lfoReset',!sampleSettings().lfoReset,false);refreshSampler(v);});
 v.sampleLfoResetHit.dataset.sampler='true';
 v.sampleReverse=g[8];const rb={x:1972,y:463,width:143,height:41};
 v.sampleReverseHit=makeHit(v,{x:rb.x,y:rb.y,w:rb.width,h:rb.height},'Sampler reverse',()=>{setSamplerParameter(ballState.selectedBall,'reverse',!sampleSettings().reverse);refreshSampler(v);});v.sampleReverseHit.dataset.sampler='true';
 v.sampleRec=g[7];const rec={x:1996,y:682,width:110,height:123};
 v.sampleRecHit=makeHit(v,{x:rec.x,y:rec.y,w:rec.width,h:rec.height},'Sampler REC',()=>{if(recording)stopSampleRecording();else startSampleRecording(ballState.selectedBall);});
 v.sampleRecHit.dataset.sampler='true';
}

function refreshSamplerRecording(){
 const v=views.advanced;if(!v?.sampleRec)return;
 const active=recording?.status==='recording';
 v.sampleRec.classList.toggle('sample-recording',active);v.sampleRecHit.setAttribute('aria-pressed',String(Boolean(recording)));
}

function refreshSampler(v=views.advanced){
 if(!v?.samplerKnobs)return;
 const s=sampleSettings();
 for(const [key,{needle,cx,cy,spec,baseAngle}] of Object.entries(v.samplerKnobs)){
  const value=key==='gate'?ballState.balls[ballState.selectedBall].settings.gate:key==='move'?sampleMoveValue(s):key==='length'?s.length*100:s[key];
  const a=encodeValue(spec,spec.min),z=encodeValue(spec,spec.max),f=clamp((encodeValue(spec,value)-a)/(z-a),0,1);
  needle.setAttribute('transform',`rotate(${baseAngle+f*270} ${cx} ${cy})`);
 }
 for(const [i,rect] of v.sampleLfoBoxes.entries())rect.setAttribute('fill',i===s.lfoWave?'#60bc13':'none');
 v.sampleLfoResetCircle.setAttribute('fill',s.lfoReset?'#60bc13':cream);
 v.sampleLfoResetHit.setAttribute('aria-pressed',String(s.lfoReset));
 v.sampleReverse.querySelector('path').setAttribute('fill',s.reverse?'#60bc13':'#ffe8a9');
 v.sampleReverseHit.setAttribute('aria-pressed',String(s.reverse));
 drawEnvelope(v.sampleEnv,s.env);
 uiUpdates.samplerWaveform(v);refreshSamplerRecording();
}

export { samplerKnobRanges, rangeSpec, sampleSettings, bindSampler, refreshSamplerRecording, refreshSampler };
