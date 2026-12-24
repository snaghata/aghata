import { audioRuntime } from './context.js?h=c35d209509450bc6';
import { drumVoiceSettings, isNeutralDrumEnvelope } from './drum-kit.js?h=f53f73627fecb76b';
import { envelopeAt, envelopeTiming } from './envelope.js?h=7a615115ef94fbcc';
import { sounds } from './patches.js?h=3fe9c8a8a1a37b76';
import { reversedSample } from './sampler.js?h=fa78205b5d63d4c7';

// One drum hit: an AudioBufferSourceNode reading the already decoded buffer
// (the reversed copy is cached per buffer), so nothing is decoded or copied
// per trigger. Region, loop, tuning and the ADSR follow the slot; the octave
// layer adds tuning, reverse, its own envelope as a second VCA of this voice
// (sound envelope × octave envelope) and the shared filter behind the voices
// (audio/drum-filter.js). A triggered hit is a one-shot: a sample longer than
// the gate plays to its end and the release fades its last moment. Sounds of
// older kits (gated) end at the gate as they always did.
function triggerDrumVoice(ball,voice,slot,layer,velocity,length,held){
 const sound=sounds[ball],buffer=sound.drumSamples[slot],context=audioRuntime.context,now=context.currentTime;
 const s=drumVoiceSettings(sound.drum,slot,layer),d=buffer.duration,rate=2**(s.tuning/12);
 const width=Math.max(1e-6,s.end-s.start),loopFraction=s.length;
 let gate=Math.max(.01,length/1000);
 if(!held&&!s.gated&&!(loopFraction>0))gate=Math.max(gate,width*d/rate-envelopeTiming(s.env).release);
 const src=context.createBufferSource();src.buffer=s.reverse?reversedSample(buffer):buffer;
 src.playbackRate.value=rate;
 // In reverse the window [start,end] is read backwards; the loop stays at
 // the window's playback tail in both directions.
 const from=s.reverse?1-s.end:s.start,to=from+width;
 if(loopFraction>0){src.loop=true;src.loopStart=(to-width*loopFraction)*d;src.loopEnd=to*d;}
 src.connect(voice.output);voice.nodes.push(src);voice.sources.push(src);voice.drumSource=src;voice.drumSlot=slot;
 src.onended=()=>voice.onFinished();
 if(src.loop)src.start(now,from*d);else src.start(now,from*d,width*d);
 const env=envelopeAt(voice.output.gain,s.env,now,gate,.22*velocity*s.volume,0,held);
 voice.envelopes.push(env);let release=env.release;
 if(!isNeutralDrumEnvelope(s.layerEnv)){
  const octave=context.createGain();octave.gain.value=0;
  voice.output.disconnect();voice.output.connect(octave).connect(voice.volume);voice.nodes.push(octave);
  const second=envelopeAt(octave.gain,s.layerEnv,now,gate,1,0,held);
  voice.envelopes.push(second);voice.octaveGain=octave;release=Math.min(release,second.release);
 }
 voice.releaseDuration=release;voice.gateEnd=held?null:now+gate;
 if(!held){try{src.stop(now+gate+release+.025);}catch{}}
 return voice;
}

export { triggerDrumVoice };
