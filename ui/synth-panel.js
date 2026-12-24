import { N_WAVE } from '../audio/oscillator.js?h=bb458175414a7742';
import { initializeArtworkDefaults, makeSound, readInstrument } from '../audio/patches.js?h=23757306d5797967';
import { editEnvelopePoint, setSynthParameter, setSynthWaveform } from '../audio/parameters.js?h=aba471304740fbab';
import { uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { changeBall } from '../model/ball-controls.js?h=d15b50716c11fb7a';
import { ballState, defaultProp } from '../model/balls.js?h=7b3601d915f3b083';
import { awaken, dragHit, drawingInputAllowed, encodeValue, makeHit, range } from './controls.js?h=d590fb4c9117d9ee';
import { xy } from './coordinates.js?h=5eb520c557ca7699';
import { adsrPath } from './envelope.js?h=bc56d8cae8d989b6';
import { viewState, views } from './session.js?h=2aaf0cef49ae6621';
import { box, cream, svg } from './svg.js?h=02bc7a6934c5b6a0';

const synthKnobs={41:['level1',range(0,1,.01,true)],44:['level2',range(0,1,.01,true)],46:['noiseLevel',range(0,1,.01,true)],42:['lfoRate',range(.05,30,.01)],64:['lfo1',range(0,1,.01,true)],67:['lfo2',range(0,1,.01,true)],65:['lfoCut',range(0,1,.01,true)],69:['env1',range(0,1,.01,true)],66:['env2',range(0,1,.01,true)],73:['envCut',range(0,1,.01,true)],83:['envLfo',range(0,1,.01,true)],51:['detune',range(-100,100,.5)],74:['cutoff',range(20,20000,1)],68:['resonance',range(.1,20,.1)],84:['gate',range(10,10000,1)]};

function waveformFromPath(path,b){const length=path.getTotalLength(),samples=new Array(N_WAVE).fill(null),count=Math.max(300,N_WAVE*4);for(let i=0;i<=count;i++){const p=path.getPointAtLength(length*i/count),index=clamp(Math.round((p.x-b.x)/b.w*(N_WAVE-1)),0,N_WAVE-1);samples[index]=clamp((b.y+b.h/2-p.y)/(b.h*.44),-1,1);}let last=0;for(let i=0;i<N_WAVE;i++){if(samples[i]===null)samples[i]=last;else last=samples[i];}return samples;}

function bindSynth(v){
 const o=v.synthArt;v.wavePaths=[o[31],o[35].children[1]];v.waveBoxes=[box(o[30]),box(o[35].children[0])];v.waveOriginal=v.wavePaths.map(p=>p.getAttribute('d'));
 v.panelSelectors=[];
 for(const [panel,group,tag] of [[v.synth,o[85],'synth'],[v.sampler,v.sampler.children[35],'sample']]){
  const ellipses=[...group.querySelectorAll('ellipse')].sort((a,b)=>Number(a.getAttribute('cx'))-Number(b.getAttribute('cx')));const buttons=[];
  ellipses.forEach((c,i)=>{const cx=Number(c.getAttribute('cx')),cy=Number(c.getAttribute('cy')),rx=Number(c.getAttribute('rx')),ry=Number(c.getAttribute('ry'));const hit=makeHit(v,{x:cx-rx,y:cy-ry,w:2*rx,h:2*ry},`Sound ball ${i+1}`,()=>uiActions.selectBall(i,true));hit.dataset.panel=tag;buttons.push(hit);});
  const title=makeHit(v,{x:1842,y:200,w:294,h:49},'Instrument presets and type',e=>uiActions.openSoundMenu(e.currentTarget));title.dataset.panel=tag;title.classList.add('instrument-title');
  v.panelSelectors.push({panel,ellipses,buttons,tag,title});
 }
 v.knobLines={};
 for(const [index,[key,spec]] of Object.entries(synthKnobs)){
  const g=o[Number(index)],circle=g.querySelector('circle'),needle=g.querySelector('line'),cx=Number(circle.getAttribute('cx')),cy=Number(circle.getAttribute('cy')),r=Number(circle.getAttribute('r'));
  v.knobLines[key]={needle,cx,cy,spec};const get=()=>key==='gate'?ballState.balls[ballState.selectedBall].settings.gate:readInstrument(ballState.selectedBall)[key];
  const set=n=>{if(key==='gate'){changeBall(ballState.selectedBall+1,'gate',n);uiUpdates.status(n>=1000?`${Number((n/1000).toFixed(2))} s`:`${Math.round(n)} ms`);}else{setSynthParameter(ballState.selectedBall,key,n);}refreshSound();};
  const h=dragHit(v,{x:cx-r,y:cy-r,w:r*2,h:r*2},key,spec,get,set,{highlight:false,travelMultiplier:r>=49?3:1,reset:()=>key==='gate'?defaultProp.gate:makeSound()[key]});h.classList.add('knob-hit');h.dataset.synth='true';
 }
 const light=o[48],cx=Number(light.getAttribute('cx')),cy=Number(light.getAttribute('cy')),r=Number(light.getAttribute('r'));v.noiseLight=light;
 v.noiseRoute=makeHit(v,{x:cx-r-4,y:cy-r-4,w:2*r+8,h:2*r+8},'Route noise to cutoff',()=>{const p=readInstrument(ballState.selectedBall);setSynthParameter(ballState.selectedBall,'noiseToCutoff',!p.noiseToCutoff);refreshSound();});v.noiseRoute.classList.add('knob-hit');v.noiseRoute.dataset.synth='true';
 const lfo=o[37];v.lfoBoxes=[lfo.children[0],lfo.children[1],lfo.children[2],lfo.children[6]];v.lfoBoxes.forEach((r,i)=>{const h=makeHit(v,box(r),`LFO shape ${i+1}`,()=>{setSynthParameter(ballState.selectedBall,'lfoWave',i);refreshSound();});h.dataset.synth='true';});
 v.octaveBoxes=[...Array.from({length:5},(_,i)=>o[76].children[i]),...Array.from({length:5},(_,i)=>o[77].children[i])];v.octaveBoxes.forEach((r,i)=>{const h=makeHit(v,box(r),`OSC ${Math.floor(i/5)+1} octave ${i%5-2}`,()=>{setSynthParameter(ballState.selectedBall,i<5?'oct1':'oct2',i%5-2,false);refreshSound();});h.dataset.synth='true';});
 for(let i=0;i<2;i++)bindWave(v,i);
 const envelope=o[75],eg=envelope.children[1];v.envPath=eg.querySelector('path');v.envDots=[...eg.querySelectorAll('ellipse')].sort((a,b)=>Number(a.getAttribute('cx'))-Number(b.getAttribute('cx')));if(v.envDots.length===6)v.envDots.splice(3,1)[0].remove();v.envBounds={x:1720.3144,y:1092.5654,w:394.3475,h:135.0929};
 const points=v.envDots.map(n=>({x:(Number(n.getAttribute('cx'))-v.envBounds.x)/v.envBounds.w,y:(v.envBounds.y+v.envBounds.h-Number(n.getAttribute('cy')))/v.envBounds.h}));
 initializeArtworkDefaults(points,waveformFromPath(v.wavePaths[0],v.waveBoxes[0]),waveformFromPath(v.wavePaths[1],v.waveBoxes[1]));
 v.envDots.forEach((dot,i)=>{const h=svg('circle',{cx:dot.getAttribute('cx'),cy:dot.getAttribute('cy'),r:18,class:'hit drag-hit','aria-label':`Envelope point ${i+1}`,role:'slider'});h.dataset.synth='true';v.hits.append(h);let active=null;h.addEventListener('pointerdown',e=>{e.preventDefault();awaken();active=e.pointerId;h.setPointerCapture(active);});h.addEventListener('pointermove',e=>{if(active!==e.pointerId||i===0)return;const p=xy(e,v),b=v.envBounds;
   editEnvelopePoint(ballState.selectedBall,'synth',i,(p.x-b.x)/b.w,(b.y+b.h-p.y)/b.h);refreshSound();});const end=()=>active=null;h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);h.addEventListener('lostpointercapture',end);dot._hit=h;});
}

function bindWave(v,i){
 const b=v.waveBoxes[i],h=svg('rect',{x:b.x,y:b.y,width:b.w,height:b.h,class:'hit','aria-label':`Draw oscillator ${i+1} waveform`});h.dataset.synth='true';v.hits.append(h);
 let gesture=null;const key=i?'wave2':'wave1';
 function add(e){
  const p=xy(e,v),index=clamp(Math.round((p.x-b.x)/b.w*(N_WAVE-1)),0,N_WAVE-1),value=clamp((b.y+b.h/2-p.y)/(b.h*.44),-1,1);
  const {ball,raw,last}=gesture;
  if(last){const from=last.index,to=index,step=from<to?1:-1;for(let j=from;j!==to;j+=step){const ratio=(j-from)/(to-from);raw[j]=last.value+(value-last.value)*ratio;}}
  raw[index]=value;gesture.last={index,value};gesture.from=Math.min(gesture.from??index,index);gesture.to=Math.max(gesture.to??index,index);setSynthWaveform(ball,key,raw,{from:gesture.from,to:gesture.to});refreshSound();
 }
 h.addEventListener('pointerdown',e=>{if(gesture||!drawingInputAllowed(e))return;e.preventDefault();awaken();h.setPointerCapture(e.pointerId);const ball=ballState.selectedBall;gesture={id:e.pointerId,ball,raw:readInstrument(ball)[key].slice(),last:null};add(e);});
 h.addEventListener('pointermove',e=>{if(gesture?.id===e.pointerId)add(e);});
 const end=e=>{if(gesture?.id!==e.pointerId)return;if(e.type==='pointerup')add(e);gesture=null;};
 h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);h.addEventListener('lostpointercapture',end);
}

function refreshSound(){const v=views.advanced;if(!v?.synth)return;const p=readInstrument(ballState.selectedBall),sample=p.type==='sample',drum=p.type==='drum';
 v.panelSelectors.forEach(({panel,ellipses,tag,buttons,title})=>{const show=tag===(drum?'drum':sample?'sample':'synth');panel.style.display=show?'block':'none';title.style.display=show?'block':'none';buttons.forEach((h,i)=>{h.style.display=show?'block':'none';const c=ellipses[i];c.setAttribute('fill',ballState.balls[i].color);c.setAttribute('stroke',i===ballState.selectedBall?cream:'none');c.setAttribute('stroke-width',i===ballState.selectedBall?(viewState.testKeys?4:2.5):0);});});
 for(const h of v.hits.querySelectorAll('[data-synth]'))h.style.display=sample||drum?'none':'block';for(const h of v.hits.querySelectorAll('[data-sampler]'))h.style.display=sample?'block':'none';for(const h of v.hits.querySelectorAll('[data-drum]'))h.style.display=drum?'block':'none';if(sample){uiUpdates.sampler(v);return;}if(drum){uiUpdates.drum(v);return;}
 for(const [key,{needle,cx,cy,spec}] of Object.entries(v.knobLines)){const a=encodeValue(spec,spec.min),z=encodeValue(spec,spec.max),value=key==='gate'?ballState.balls[ballState.selectedBall].settings.gate:p[key],f=(encodeValue(spec,value)-a)/(z-a);needle.setAttribute('transform',`rotate(${clamp(f,0,1)*270} ${cx} ${cy})`);}
 v.noiseLight.setAttribute('fill',p.noiseToCutoff?'#00ff4a':'#006838');v.noiseRoute.setAttribute('aria-pressed',String(p.noiseToCutoff));
 v.lfoBoxes.forEach((r,i)=>r.setAttribute('fill',i===p.lfoWave?'#603813':'none'));v.octaveBoxes.forEach((r,i)=>r.setAttribute('fill',i%5-2===(i<5?p.oct1:p.oct2)?'#603813':'#803cff'));
 for(let i=0;i<2;i++){const k=i?'wave2':'wave1',b=v.waveBoxes[i];v.wavePaths[i].setAttribute('d',p[k+'Edited']?p[k].map((n,j)=>`${j?'L':'M'}${b.x+j/(N_WAVE-1)*b.w} ${b.y+b.h/2-n*b.h*.44}`).join(' '):v.waveOriginal[i]);}
 const b=v.envBounds;for(let i=0;i<v.envDots.length;i++){const point=p.env[i],x=b.x+point.x*b.w,y=b.y+b.h-point.y*b.h,dot=v.envDots[i];dot.setAttribute('cx',x);dot.setAttribute('cy',y);dot._hit.setAttribute('cx',x);dot._hit.setAttribute('cy',y);}v.envPath.setAttribute('d',adsrPath(p.env,b));
}

export { synthKnobs, waveformFromPath, bindSynth, bindWave, refreshSound };
