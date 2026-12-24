import { uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { seqChoices } from '../core/constants.js?h=cac072f25f71f353';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { sequenceState, startSequencer, stopSequencer } from '../model/sequencer.js?h=ea171e9d3f20b8a5';
import { setWarp } from '../physics/wall-motion.js?h=bc7ce3061e34dbd7';
import { barFraction, createBar, setBar, setSignedBar } from './bar-slider.js?h=0f9f0f34228fb514';
import { dragHit, makeHit, range } from './controls.js?h=4875b6e09e90a9bc';
import { views } from './session.js?h=2aaf0cef49ae6621';
import { box, cream, inkContrast, setText, svg } from './svg.js?h=02bc7a6934c5b6a0';

const durationSpec=range(-95,300,1,true),rateSpec=range(0,7,1,true),msSpec=range(20,10000);

function refreshSequence(){const v=views.advanced;if(!v?.seqDraw)return;
 for(const [key,active] of [['warp',scene.warp],['scale',scene.scale.length<12],['walls',scene.wallCollisions]]){
  const control=v.extraSeqButtons?.[key];if(control){control.rect.setAttribute('fill',active?'var(--selected-tool)':'none');control.target.setAttribute('aria-pressed',String(active));}
 }
 for(let i=0;i<8;i++){const step=sequenceState.seq.steps[i];v.seqDraw[i].setAttribute('fill',sequenceState.seq.step===i?'#6cc7be':'none');v.seqOn[i].setAttribute('fill',step.on?'#0fa049':'none');setText(v.seqDrawText[i],step.drawing||'II');setSignedBar(v.seqDurBars[i],`${step.duration>0?'+':''}${step.duration}`,durationSpec,step.duration);v.seqDrawText[i].setAttribute('fill',sequenceState.seq.step===i?'#002425':cream);}
 const seq=sequenceState.seq,synced=!seq.free;
 if(synced)setBar(v.seqSpeedBar,seqChoices[seq.rate],barFraction(rateSpec,seq.rate),0,{after:'',left:true});else setBar(v.seqSpeedBar,String(seq.ms),barFraction(msSpec,seq.ms));v.seqRateHit.style.display=synced?'block':'none';v.seqFreeHit.style.display=synced?'none':'block';
 // SYNC: the sequencer follows the global BPM and master clock.
 const sync=v.seq.children[1];setText(sync.querySelector('text'),synced?'sync':'free');sync.children[1].setAttribute('fill',synced?'var(--selected-tool)':cream);sync.querySelector('text').setAttribute('fill',synced?cream:inkContrast);v.seqSyncHit.setAttribute('aria-pressed',String(synced));
 uiUpdates.transport();}

function bindSequencer(v){
 const seq=v.seq;
 const hit=(x,y,w,h,n,a)=>makeHit(v,{x,y,w,h},n,a);
 // The layout already places the sequencer artwork; the hit areas below keep
 // their original coordinates and are shifted as a unit to match it.
 const seqShift=v.field.x-355.5658,seqDrop=16.605;
 const seqHitStart=v.hits.children.length;
 v.seqDraw=[5,4,3,6,7,8,9,10].map(i=>seq.children[i]);v.seqOn=[14,13,16,15,18,17,20,19].map(i=>seq.children[i]);
 v.seqDrawText=Array.from({length:8},(_,i)=>seq.children[34+i].querySelector('text'));const durationTexts=[48,42,49,43,44,45,46,47].map(i=>seq.children[i].querySelector('text')),durationFrames=[21,12,11,24,23,22,26,25].map(i=>seq.children[i]),durationFills=[27,null,28,null,null,null,29,null].map(i=>i&&seq.children[i]);
 v.seqDurBars=durationTexts.map((text,i)=>{
  const frame=durationFrames[i],y=text.getAttribute('transform').match(/translate\([-\d.]+ ([-\d.]+)/)[1];
  text.setAttribute('transform',`translate(${Number(frame.getAttribute('x'))+Number(frame.getAttribute('width'))/2} ${y})`);text.setAttribute('text-anchor','middle');
  return createBar(v,frame,text,{fill:durationFills[i],inset:3});
 });
 v.seqSpeedBar=createBar(v,seq.children[0].children[0],seq.children[0].querySelector('text'),{fill:seq.children[0].children[1],words:{before:'seq',widest:'10000',after:'ms'}});
 // The artwork's third step text is a scaled, upright "II"; give it the
 // number style of the other steps, midway between its neighbours.
 {const model=v.seqDrawText[0],odd=v.seqDrawText[2],x=(Number(v.seqDrawText[1].getAttribute('transform').match(/translate\(([-\d.]+)/)[1])+Number(v.seqDrawText[3].getAttribute('transform').match(/translate\(([-\d.]+)/)[1]))/2;
  for(const name of ['font-family','font-size','font-style','font-weight'])odd.setAttribute(name,model.getAttribute(name));odd.setAttribute('transform',`translate(${x.toFixed(4)} ${model.getAttribute('transform').match(/translate\([-\d.]+ ([-\d.]+)/)[1]})`);}
 for(let i=0;i<8;i++){const x=355.5658+i*79.5507;
  dragHit(v,{x,y:1421.318,w:79.5507,h:79.55},`Step ${i+1} drawing`,range(0,9,1,true),()=>sequenceState.seq.steps[i].drawing,n=>{sequenceState.seq.steps[i].drawing=n;uiUpdates.sequence();},{reset:sequenceState.seq.steps[i].drawing});
  hit(x,1501.094,79.55,39.77,`Step ${i+1} enable`,()=>{sequenceState.seq.steps[i].on=!sequenceState.seq.steps[i].on;uiUpdates.sequence();});
  dragHit(v,{x,y:1540.87,w:79.55,h:39.77},`Step ${i+1} duration`,durationSpec,()=>sequenceState.seq.steps[i].duration,n=>{sequenceState.seq.steps[i].duration=n;uiUpdates.sequence();},{reset:0});
 }
 hit(355.6,1337.8,75.0,69,'Sequencer play',()=>{startSequencer();uiUpdates.all();});
 hit(447.3,1337.8,75.0,69,'Sequencer stop',()=>{stopSequencer();uiUpdates.sequence();});
 v.seqRateHit=dragHit(v,{x:552.44,y:1367.03,w:166.51,h:39.78},'Sequencer speed',rateSpec,()=>sequenceState.seq.rate,n=>{sequenceState.seq.rate=n;uiUpdates.sequence();},{reset:5,follow:true});
 v.seqFreeHit=dragHit(v,{x:552.44,y:1367.03,w:166.51,h:39.78},'Sequencer milliseconds',msSpec,()=>sequenceState.seq.ms,n=>{sequenceState.seq.ms=n;uiUpdates.sequence();},{reset:800,follow:true});
 v.seqSyncHit=hit(733.99,1367.03,83.93,39.78,'Sequencer sync',()=>{const seq=sequenceState.seq;seq.free=!seq.free;seq.elapsed=0;seq.nextBeat=null;uiUpdates.sequence();});
 hit(832.87,1367.03,(158.2-6)/2,39.78,'Reset durations',()=>{sequenceState.seq.steps.forEach(s=>s.duration=0);uiUpdates.sequence();});
 const shiftedHits=svg('g',{transform:`translate(${seqShift} ${seqDrop})`});
 shiftedHits.append(...Array.from(v.hits.children).slice(seqHitStart));v.hits.append(shiftedHits);v.seqHits=shiftedHits;
 // scale, wall hit and warp are artwork buttons beside PLAY.
 v.extraSeqButtons={};
 for(const [name,group] of Object.entries(v.bottomButtons)){
  const frame=group.children[0],text=group.querySelector('text'),b=box(frame),rect=svg('rect',{x:b.x+1,y:b.y+1,width:b.w-2,height:b.h-2,fill:'none','pointer-events':'none'});
  group.insertBefore(rect,frame);
  const target=hit(b.x,b.y,b.w,b.h,name==='warp'?'Warp':name==='scale'?'Scale':'Wall collisions',()=>{if(name==='warp'){setWarp(!scene.warp);uiUpdates.all();}else if(name==='scale')uiActions.openScaleSettings();else{scene.wallCollisions=!scene.wallCollisions;uiUpdates.sequence();}});
  v.extraSeqButtons[name]={rect,text,target};
 }
}

export { refreshSequence, bindSequencer };
