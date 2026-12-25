import { changes, setTransportRunning } from '../core/bridge.js?h=680d3db0c957a147';
import { clock, nextGridBeat } from '../core/clock.js?h=c7f69338a7e50b35';
import { seqBeats } from '../core/constants.js?h=cac072f25f71f353';
import { editorState } from '../editing/state.js?h=9a2180734713b99e';
import { scene } from './scene.js?h=f5fa828e4dc1cbea';

const sequenceState={
 seq:{running:false,step:1,rate:5,free:true,ms:800,elapsed:0,steps:[{drawing:2,on:true,duration:40},{drawing:2,on:false,duration:0},{drawing:0,on:true,duration:-35},{drawing:4,on:true,duration:0},{drawing:5,on:true,duration:0},{drawing:9,on:true,duration:0},{drawing:1,on:false,duration:5},{drawing:1,on:false,duration:0}]}
};

function stepBeats(seq){return seqBeats[seq.rate]*Math.max(.05,1+seq.steps[seq.step].duration/100);}

function nextStep(seq){
 for(let j=0;j<8;j++){seq.step=(seq.step+1)%8;if(seq.steps[seq.step].on)break;}
 const nextBank=seq.steps[seq.step].drawing-1;if(nextBank!==scene.drawBank)editorState.selection.clear();scene.drawBank=nextBank;
}

// SYNC (not free): step changes fall on the master clock's beat grid.
// Free: the sequencer keeps its own millisecond timer, as before.
function advanceSequence(dt){
 const seq=sequenceState.seq;if(!seq.running)return;
 if(seq.free){
  seq.nextBeat=null;const s=seq.steps[seq.step];seq.elapsed+=dt;
  if(seq.elapsed>=seq.ms/1000*Math.max(.05,1+s.duration/100)){seq.elapsed=0;nextStep(seq);}
  return;
 }
 if(!Number.isFinite(seq.nextBeat))seq.nextBeat=nextGridBeat(seqBeats[seq.rate]);
 // After a long pause or rate change, rejoin the grid instead of racing.
 if(Math.abs(clock.beats-seq.nextBeat)>stepBeats(seq)*2)seq.nextBeat=nextGridBeat(seqBeats[seq.rate]);
 for(let guard=0;guard<8&&clock.beats>=seq.nextBeat-1e-9;guard++){const length=stepBeats(seq);nextStep(seq);seq.nextBeat+=length;}
}

function firstStep(seq){const index=seq.steps.findIndex(step=>step.on);return index<0?0:index;}

function startSequencer(fromStart=false){
 setTransportRunning(true);const seq=sequenceState.seq;
 seq.running=true;seq.elapsed=0;editorState.selection.clear();
 if(fromStart){seq.step=firstStep(seq);seq.nextBeat=clock.beats+stepBeats(seq);}
 else seq.nextBeat=nextGridBeat(seqBeats[seq.rate]);
 scene.drawBank=seq.steps[seq.step].drawing-1;changes.field=true;
}
function stopSequencer(){sequenceState.seq.running=false;}

export { startSequencer, stopSequencer, sequenceState, advanceSequence };
