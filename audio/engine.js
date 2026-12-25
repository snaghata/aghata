import { openRoute } from './modulation.js?h=c9f54d02b3650903';
import { audioRuntime, bendTargets, resumeAudio, voicePool } from './context.js?h=c35d209509450bc6';
import { drumIndex, drumShiftedIndex } from './drum-kit.js?h=f53f73627fecb76b';
import { drumOctaveInput } from './drum-filter.js?h=e291812d856652fe';
import { triggerDrumVoice } from './drum.js?h=00f21108828aa206';
import { releaseEnvelope } from './envelope.js?h=7a615115ef94fbcc';
import { sounds } from './patches.js?h=3fe9c8a8a1a37b76';
import { cleanupSampleVoice, sampleVoiceParams, triggerSampleVoice, voiceSampleOscillator } from './sampler.js?h=606b3dcdfc9bfca5';
import { triggerSynthVoice } from './synth.js?h=1c46ea05a3fc9cec';
import { delaySend, duckForDrum, masterInput, setDelaySend } from './master-bus.js?h=228dadeb1d970a10';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { quantizeNote } from '../model/music.js?h=3cbad25649824f06';
import { preferences } from '../model/preferences.js?h=0aea4a600ef4ce3c';

function stopVoice(v,quick=false){
 if(v.finished||(v.stopped&&(!quick||v.quickStop))||!audioRuntime.context)return;
 v.stopped=true;v.quickStop=quick;
 const now=audioRuntime.context.currentTime;
 const release=quick?.012:v.held&&v.envelopes?.length?v.envelopes[0].release:.12;
 try{
  if(!quick&&v.held&&v.envelopes?.length){for(const env of v.envelopes)releaseEnvelope(env,now);}
  else{
   const gain=v.output.gain;
   if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now);else gain.cancelScheduledValues(now);
   gain.setTargetAtTime(0,now,quick?.003:.025);
  }
 }catch{}
 v.stopSample?.(now+release+.02);
 for(const source of v.sources)try{source.stop(now+release+.02);}catch{}
 clearTimeout(v.cleanupTimer);
 v.cleanupTimer=setTimeout(()=>finishVoice(v.ball,v),(release+.07)*1000);
}

function finishVoice(ball,v){
 if(v.finished)return;
 v.finished=true;clearTimeout(v.cleanupTimer);
 audioRuntime.activeVoiceCount--;
 const list=voicePool[ball],i=list.indexOf(v);if(i>=0)list.splice(i,1);
 if(v.sampleProcessor||v.sampleNative){
  cleanupSampleVoice(ball,v);
  if(v.directLfoTarget)try{voiceSampleOscillator(ball,v)?.disconnect(v.directLfoTarget);}catch{}
 }
 for(const source of v.sources){source.onended=null;try{source.stop();}catch{}}
 for(const node of v.nodes)try{node.disconnect();}catch{}
}

// options: {octave, pan}. octave is the ball octave already added to note
// (DRUM maps the note colour to slot and layer, and the ball octave shifts the
// layer with wrap-around: drumShiftedIndex);
// pan is -1..1 before the global PAN WIDTH, omitted for centred previews.
function triggerVoice(ball,note,velocity=.8,length=420,held=false,contactGain=1,options=null){
 const p=sounds[ball],drum=p.type==='drum';let hit=null;
 if(drum){
  hit=options&&Number.isFinite(options.octave)?drumShiftedIndex(note-options.octave*12,options.octave):drumIndex(note);
  if(!p.drumSamples[hit.slot])return null;
 }else note=quantizeNote(note);
 const a=resumeAudio();if(!a||p.type==='sample'&&!p.sample)return null;
 const now=a.currentTime,freq=440*2**((note-69)/12),list=voicePool[ball];
 while(list.length>=(drum?6:4)){const old=list.shift();stopVoice(old,true);}
 const output=a.createGain(),volume=a.createGain();
 volume.gain.value=(ballState.balls[ball].settings.volume??80)/100*contactGain;output.connect(volume);
 const pan=options?.pan?clampPan(options.pan*(preferences.panWidth??100)/100):0;
 const bus=masterInput(a,drum);
 const voice={output,volume,sources:[],nodes:[output,volume],pitchNodes:[],envelopes:[],note,stopped:false,held,ball,contactGain};
 voice.onFinished=()=>finishVoice(ball,voice);list.push(voice);audioRuntime.activeVoiceCount++;
 try{
  let postVolume=volume;
  if(pan&&a.createStereoPanner){
   const panner=a.createStereoPanner();panner.pan.value=pan;volume.connect(panner);voice.nodes.push(panner);postVolume=panner;
  }
  if(drum)postVolume.connect(drumOctaveInput(a,ball,hit.layer));
  else{postVolume.connect(bus);postVolume.connect(delaySend(a,ball));}
  if(drum){duckForDrum(a,velocity);return triggerDrumVoice(ball,voice,hit.slot,hit.layer,velocity,length,held);}
  if(p.type==='sample')return triggerSampleVoice(ball,voice,velocity,length,held);
  return triggerSynthVoice(ball,voice,velocity,length,held,now,freq);
 }catch(error){finishVoice(ball,voice);console.warn('Voice could not start',error);return null;}
}

function updateDelaySend(ball,open){setDelaySend(audioRuntime.context,ball,open);}

function clampPan(value){return Math.max(-1,Math.min(1,value));}

function releaseVoice(ball,voice){if(voice)stopVoice(voice);}

function updatePitchBend(ball,amount){
 if(Math.abs(bendTargets[ball]-amount)<.001&&amount!==0)return;
 if(bendTargets[ball]===amount)return;
 bendTargets[ball]=amount;if(!audioRuntime.context)return;
 for(const v of voicePool[ball]){if(v.bend){openRoute(v.bend,amount);v.bend.offset.setTargetAtTime(amount*100,audioRuntime.context.currentTime,.005);}if(v.sampleProcessor||v.sampleNative)sampleVoiceParams(ball,v,Boolean(v.sampleProcessor));}
}

function silenceBall(ball){for(const v of voicePool[ball])stopVoice(v,true);voicePool[ball]=[];}

function silence(){voicePool.forEach((_,i)=>silenceBall(i));}

function updateBallVolume(ball){
 if(!audioRuntime.context)return;
 const gain=ballState.balls[ball].settings.volume/100;
 for(const voice of voicePool[ball])voice.volume.gain.setTargetAtTime(gain*(voice.contactGain??1),audioRuntime.context.currentTime,.012);
}

function updateVoiceContactGain(voice,gain){
 if(!audioRuntime.context||!voice.volume||voice.stopped||Math.abs((voice.contactGain??1)-gain)<.005)return;
 voice.contactGain=gain;
 const volume=(ballState.balls[voice.ball].settings.volume??80)/100;
 voice.volume.gain.setTargetAtTime(volume*gain,audioRuntime.context.currentTime,.025);
}

export { stopVoice, finishVoice, triggerVoice, releaseVoice, updatePitchBend, silenceBall, silence, updateBallVolume, updateVoiceContactGain , updateDelaySend };
