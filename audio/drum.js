import { audioRuntime } from './context.js?h=c35d209509450bc6';
import { drumVoiceSettings } from './drum-kit.js?h=60cb442af62a91a3';
import { envelopeAt } from './envelope.js?h=148278b7d92317e9';
import { sounds } from './patches.js?h=ca9ac83fbfce3c08';
import { reversedSample } from './sampler.js?h=53ac6f45b22d77d7';

// One drum hit: an AudioBufferSourceNode reading the already decoded buffer
// (the reversed copy is cached per buffer), so nothing is decoded or copied
// per trigger. Region, loop, tuning and the ADSR follow the slot; the octave
// layer adds tuning, reverse and a decay-time multiplier.
function triggerDrumVoice(ball,voice,slot,layer,velocity,length,held){
 const sound=sounds[ball],buffer=sound.drumSamples[slot],context=audioRuntime.context,now=context.currentTime;
 const s=drumVoiceSettings(sound.drum,slot,layer),d=buffer.duration,gate=Math.max(.01,length/1000);
 const width=Math.max(1e-6,s.end-s.start),loopFraction=s.length;
 const src=context.createBufferSource();src.buffer=s.reverse?reversedSample(buffer):buffer;
 src.playbackRate.value=2**(s.tuning/12);
 // In reverse the window [start,end] is read backwards; the loop stays at
 // the window's playback tail in both directions.
 const from=s.reverse?1-s.end:s.start,to=from+width;
 if(loopFraction>0){src.loop=true;src.loopStart=(to-width*loopFraction)*d;src.loopEnd=to*d;}
 src.connect(voice.output);voice.nodes.push(src);voice.sources.push(src);voice.drumSource=src;voice.drumSlot=slot;
 src.onended=()=>voice.onFinished();
 if(src.loop)src.start(now,from*d);else src.start(now,from*d,width*d);
 const env=envelopeAt(voice.output.gain,s.env,now,gate,.22*velocity*s.volume,0,held,s.decayScale);
 voice.envelopes.push(env);voice.releaseDuration=env.release;voice.gateEnd=held?null:now+gate;
 if(!held){try{src.stop(now+gate+env.release+.025);}catch{}}
 return voice;
}

export { triggerDrumVoice };
