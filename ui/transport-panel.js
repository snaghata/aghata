import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';
import { saveLooperPositions, toggleLooper, toggleLooperSync } from '../physics/global-play.js?h=ea0191c11c92674d';
import { dragHit, makeHit, range } from './controls.js?h=4875b6e09e90a9bc';
import { createBar, setBar } from './bar-slider.js?h=0f9f0f34228fb514';
import { views } from './session.js?h=2aaf0cef49ae6621';
import { $, box, cream, setText } from './svg.js?h=02bc7a6934c5b6a0';

// Global tempo (BPM of the master clock) and the Position Looper panel
// (PLAY, SAVE POS, SYNC) of the advanced bottom bar.
const tempoSpec=range(20,300,1,true),looperGreen='#009242';

function setTempo(n){scene.tempo=n;if($('tempo')){$('tempo').value=n;$('bpm').textContent=n;}refreshTransportPanel();}

function refreshTransportPanel(){
 const v=views.advanced;if(!v?.tempoControl)return;
 setBar(v.tempoControl.bar,String(scene.tempo),(scene.tempo-tempoSpec.min)/(tempoSpec.max-tempoSpec.min));
 const l=v.looperArt,running=scene.looper.running,sync=scene.looper.sync;
 setText(l.playText,running?'STOP':'PLAY');l.play.setAttribute('fill',running?'var(--selected-tool)':cream);l.playText.setAttribute('fill',running?cream:looperGreen);
 setText(l.syncText,sync?'SYNC':'FREE');l.sync.setAttribute('fill',sync?'var(--selected-tool)':cream);l.syncText.setAttribute('fill',sync?cream:looperGreen);
 v.looperHits.play.setAttribute('aria-pressed',String(running));v.looperHits.sync.setAttribute('aria-pressed',String(sync));
}

// Bounds of a polygon from its points (the view is hidden while binding).
function pointsBox(polygon){const p=polygon.getAttribute('points').trim().split(/[\s,]+/).map(Number),xs=p.filter((_,i)=>i%2===0),ys=p.filter((_,i)=>i%2===1);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};}

function bindTransportPanel(v){
 const art=v.tempoArt,frame=art.children[0];
 v.tempoControl={box:box(frame),bar:createBar(v,frame,art.querySelector('text'),{fill:art.children[1],words:{widest:'300',after:' bpm'}})};
 dragHit(v,v.tempoControl.box,'Tempo (BPM)',tempoSpec,()=>scene.tempo,setTempo,{reset:120,follow:true});
 const l=v.looperArt,flash=()=>{l.save.setAttribute('fill','#fff');setTimeout(()=>l.save.setAttribute('fill','#ff8cee'),160);};
 v.looperHits={
  play:makeHit(v,box(l.play),'Position Looper play / stop',()=>{toggleLooper();uiUpdates.table();refreshTransportPanel();}),
  save:makeHit(v,pointsBox(l.save),'Save hit ball positions',()=>{saveLooperPositions();flash();uiUpdates.status('positions saved');}),
  sync:makeHit(v,box(l.sync),'Position Looper sync',()=>{toggleLooperSync();uiUpdates.table();refreshTransportPanel();})
 };
}

export { bindTransportPanel, refreshTransportPanel, setTempo };
