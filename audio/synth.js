import { holdRoute, modulate, openRoute, restSource } from './modulation.js?h=c9f54d02b3650903';
import { audioRuntime, bendTargets, voicePool } from './context.js?h=c35d209509450bc6';
import { envelopeAt, envelopeTiming } from './envelope.js?h=148278b7d92317e9';
import { noiseBuffer, periodic, setLfoWave } from './oscillator.js?h=bb458175414a7742';
import { sounds } from './patches.js?h=ca9ac83fbfce3c08';

// Noise modulates the filter cutoff in cents. The squared knob curve keeps the
// low end subtle while the top reaches about ±4 octaves of cutoff movement.
const NOISE_CUTOFF_DEPTH=4800;

const noiseCutoffAmount=level=>level*level*NOISE_CUTOFF_DEPTH;

function updateLiveSound(ball,key){
 if(!audioRuntime.context)return;
 const p=sounds[ball],now=audioRuntime.context.currentTime;
 for(const voice of voicePool[ball]){
  if(!voice.osc1)continue;
  const set=(param,value)=>param?.setTargetAtTime(value,now,.012),amount=(gain,value)=>{openRoute(gain,value);set(gain.gain,value);};
  if(key==='level1')set(voice.g1.gain,p.level1);
  if(key==='level2')set(voice.g2.gain,p.level2);
  if(key==='noiseLevel'||key==='noiseToCutoff'){
   amount(voice.noiseGain,p.noiseToCutoff?0:p.noiseLevel);
   amount(voice.noiseCutoffGain,p.noiseToCutoff?noiseCutoffAmount(p.noiseLevel):0);
  }
  if(key==='cutoff')set(voice.filter.frequency,p.cutoff);
  if(key==='resonance')set(voice.filter.Q,p.resonance);
  if(key==='detune')set(voice.osc2.detune,p.detune);
  if(key==='lfoRate')set(voice.lfo.frequency,p.lfoRate);
  if(key==='lfoWave')setLfoWave(voice.lfo,p.lfoWave);
  if(voice.envGains[key]){const {gain,depth}=voice.envGains[key];amount(gain,p[key]*depth);}
  for(const [i,k,m] of [[0,'lfo1',1200],[1,'lfo2',1200],[2,'lfoCut',3000],[3,'lfoRes',8]])if(key===k)amount(voice.lfoGains[i],p[k]*m);
  if(key==='wave1')voice.osc1.setPeriodicWave(periodic(p.wave1));
  if(key==='wave2')voice.osc2.setPeriodicWave(periodic(p.wave2));
 }
}

function triggerSynthVoice(ball,voice,velocity,length,held,now,freq){
 const a=audioRuntime.context,p=sounds[ball],output=voice.output;
 const source=(node)=>{voice.sources.push(node);voice.nodes.push(node);return node;};const node=n=>{voice.nodes.push(n);return n;};
 const gate=Math.max(.01,length/1000),timing=envelopeTiming(p.env),filter=node(a.createBiquadFilter());filter.type='lowpass';filter.frequency.value=p.cutoff;filter.Q.value=p.resonance;filter.connect(output);
 const osc1=source(a.createOscillator()),osc2=source(a.createOscillator());osc1.setPeriodicWave(periodic(p.wave1));osc2.setPeriodicWave(periodic(p.wave2));osc1.frequency.value=freq*2**p.oct1;osc2.frequency.value=freq*2**p.oct2;osc2.detune.value=p.detune;voice.pitchNodes=[osc1,osc2];const bend=source(a.createConstantSource());bend.offset.value=bendTargets[ball]*100;restSource(a,voice,bend);holdRoute(bend,bendTargets[ball],osc1.detune,osc2.detune);voice.bend=bend;
 const g1=node(a.createGain()),g2=node(a.createGain());voice.g1=g1;voice.g2=g2;voice.filter=filter;voice.osc1=osc1;voice.osc2=osc2;g1.gain.value=p.level1;g2.gain.value=p.level2;osc1.connect(g1).connect(filter);osc2.connect(g2).connect(filter);
 const n=source(a.createBufferSource());n.buffer=noiseBuffer(p.noiseType);n.loop=true;
 // A single knob controls either the audible noise mixer or bipolar audio-rate cutoff modulation.
 restSource(a,voice,n);
 voice.noiseGain=modulate(a,voice,n,p.noiseToCutoff?0:p.noiseLevel,filter);
 voice.noiseCutoffGain=modulate(a,voice,n,p.noiseToCutoff?noiseCutoffAmount(p.noiseLevel):0,filter.detune);
 const lfo=source(a.createOscillator());setLfoWave(lfo,p.lfoWave);lfo.frequency.value=p.lfoRate;restSource(a,voice,lfo);voice.lfo=lfo;voice.lfoGains=[];
 for(const [target,amount] of [[osc1.detune,p.lfo1*1200],[osc2.detune,p.lfo2*1200],[filter.frequency,p.lfoCut*3000],[filter.Q,p.lfoRes*8]])voice.lfoGains.push(modulate(a,voice,lfo,amount,target));
 const envSignal=source(a.createConstantSource());restSource(a,voice,envSignal);voice.envelopes.push(envelopeAt(envSignal.offset,p.env,now,gate,1,0,held));voice.envGains={};
 for(const [key,target,depth] of [['env1',osc1.detune,1200],['env2',osc2.detune,1200],['envCut',filter.frequency,5000],['envLfo',lfo.frequency,20]])voice.envGains[key]={gain:modulate(a,voice,envSignal,p[key]*depth,target),depth};
 voice.envelopes.unshift(envelopeAt(output.gain,p.env,now,gate,.13*velocity,0,held));voice.gateEnd=held?null:now+gate;voice.releaseDuration=timing.release;
 for(const s of voice.sources){s.start(now);if(!held)s.stop(now+gate+timing.release+.025);}
 osc1.onended=()=>voice.onFinished();
 return voice;
}

export { NOISE_CUTOFF_DEPTH, noiseCutoffAmount, updateLiveSound, triggerSynthVoice };
