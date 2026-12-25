import { resumeAudio } from './context.js?h=c35d209509450bc6';
import { masterInput } from './master-bus.js?h=228dadeb1d970a10';

// Listening to a listed sample without loading it into a ball. One plays at a
// time, at an even level and through the master effects like any other sound.
const LEVEL=.5;
let current=null;

function stopPreview(){
 const was=current;current=null;if(!was)return;
 if(was.source){
  was.source.onended=null;const now=was.context.currentTime;
  was.gain.gain.setTargetAtTime(0,now,.008);was.source.stop(now+.06);
 }
 was.onEnd();
}

// read: async, gives the AudioBuffer. onEnd is called once, when the sound
// ends, is stopped or gives way to another. Rejects when it cannot be read.
async function playPreview(read,onEnd){
 stopPreview();
 // Within the tap itself: iPadOS lets audio start only there.
 const context=resumeAudio();if(!context)throw Error('Audio unavailable');
 const mine=current={context,onEnd,source:null,gain:null};
 try{
  const buffer=await read();if(current!==mine)return;
  if(!buffer?.length)throw Error('missing');
  let peak=0;for(let ch=0;ch<buffer.numberOfChannels;ch++)for(const n of buffer.getChannelData(ch))peak=Math.max(peak,Math.abs(n));
  const source=mine.source=context.createBufferSource(),gain=mine.gain=context.createGain();
  source.buffer=buffer;gain.gain.value=LEVEL/Math.max(peak,.01);source.connect(gain).connect(masterInput(context,false));
  source.onended=()=>{gain.disconnect();if(current===mine){current=null;onEnd();}};source.start();
 }catch(error){if(current===mine){current=null;onEnd();}throw error;}
}

export { playPreview, stopPreview };
