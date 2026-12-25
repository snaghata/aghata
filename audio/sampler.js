import { modulate, openRoute, restSource } from './modulation.js?h=c9f54d02b3650903';
import { audioRuntime, bendTargets, voicePool } from './context.js?h=c35d209509450bc6';
import { envelopeAt, envelopeTiming } from './envelope.js?h=7a615115ef94fbcc';
import { setLfoWave } from './oscillator.js?h=bb458175414a7742';
import { sounds } from './patches.js?h=3fe9c8a8a1a37b76';
import { samplerRegion } from './sample-region.js?h=e1e26a0cb5fa6125';
import { audioEvents } from '../core/bridge.js?h=680d3db0c957a147';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';

const samplerLfos=[null,null,null];

const samplePositions=[new Map(),new Map(),new Map()];

let sampleWorkletReady=false;

let sampleWorkletPromise=null;
// A lease identifies one decoded sample in the worklet. The worklet
// acknowledges the first copy before later voices omit channel data, and
// keeps recently played samples (one per ball, within a memory limit), so
// separate notes do not copy the whole sample again.
const sampleLeases=new WeakMap(),storedLeases=new Set();
const IDLE_SAMPLES=3,IDLE_BYTES=40e6;
let nextSampleId=0;
function leaseSample(buffer){
 let lease=sampleLeases.get(buffer);
 if(!lease){lease={id:++nextSampleId,voices:0,ready:false,bytes:buffer.length*buffer.numberOfChannels*4};sampleLeases.set(buffer,lease);}
 lease.voices++;storedLeases.delete(lease);storedLeases.add(lease);return lease;
}
function releaseSampleLease(voice){
 if(voice.sampleLease)voice.sampleLease.voices--;
 voice.sampleLease=null;voice.sampleBuffer=null;
}
// Ids the worklet may forget, oldest first in storedLeases.
function dropIdleSamples(){
 const drop=[];let count=0,bytes=0;
 for(const lease of [...storedLeases].reverse()){
  if(lease.voices)continue;
  count++;bytes+=lease.bytes;
  if(count>IDLE_SAMPLES||bytes>IDLE_BYTES){lease.ready=false;storedLeases.delete(lease);drop.push(lease.id);}
 }
 return drop;
}
// Finished players wait here for the next note, by channel count. Safari keeps
// every AudioWorkletNode ever made: 1600 notes left 650 MB behind and doubled
// the audio work, so a node is made only when no free one is left. A free
// player is disconnected and the browser does not run it.
const freePlayers=new Map();
let nextToken=0;
function takePlayer(context,channelCount,data,values){
 const token=data.token=++nextToken;let player=freePlayers.get(channelCount)?.pop();
 if(player){
  for(const name in values)setNow(player.parameters.get(name),values[name]);
  player.port.postMessage({play:data});
 }else{
  player=new AudioWorkletNode(context,'aghata-sample-player',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[channelCount],processorOptions:data,parameterData:values});
  player.playerChannels=channelCount;
 }
 player.token=token;return player;
}
function freePlayer(player){
 const token=player.token;player.token=0;player.port.onmessage=null;player.onprocessorerror=null;
 try{player.port.postMessage({release:true,token});}catch{return;}
 if(player.failed)return;
 const free=freePlayers.get(player.playerChannels);if(free)free.push(player);else freePlayers.set(player.playerChannels,[player]);
}
// The meters of retriggered LFOs are reused for the same reason: each one that
// was made left 260 KB behind and kept using the processor when nothing played.
// A meter stays connected to the silent sink; only its oscillator changes.
const freeMeters=[[],[],[]];
// Safari does not free the filter of a sampler voice either (it does free the
// synth's). A finished filter first rests wide open in the silent sink, which
// empties it, so nothing of the old note is heard in the next one.
const restingFilters=[],FILTER_REST=.03;
function takeFilter(context,frequency,resonance){
 let filter;
 if(restingFilters.length&&context.currentTime-restingFilters[0].since>=FILTER_REST){filter=restingFilters.shift().filter;filter.disconnect();}
 else{filter=context.createBiquadFilter();filter.type='lowpass';}
 setNow(filter.frequency,frequency);setNow(filter.Q,resonance);return filter;
}
function restFilter(filter){
 filter.disconnect();setNow(filter.frequency,12000);setNow(filter.Q,.5);filter.connect(samplerLfos[0].mute);
 restingFilters.push({filter,since:audioRuntime.context.currentTime});
}
function setNow(param,value){param.cancelScheduledValues(0);param.value=value;}
function sampleChannels(buffer){return Array.from({length:buffer.numberOfChannels},(_,ch)=>buffer.getChannelData(ch));}


function prepareSamplerAudio(context){
 freePlayers.clear();for(const meters of freeMeters)meters.length=0;restingFilters.length=0;
 if(context.audioWorklet&&typeof AudioWorkletNode!=='undefined'){
  sampleWorkletPromise=context.audioWorklet.addModule('sample-processor.js?h=50b840b40ef3c648').then(()=>{sampleWorkletReady=true;}).catch(()=>{});
 }
 for(let i=0;i<3;i++){
  const oscillator=context.createOscillator(),meter=context.createAnalyser(),mute=context.createGain();
  meter.fftSize=32;mute.gain.value=0;
  oscillator.frequency.value=sounds[i].sampler.lfoRate;setLfoWave(oscillator,sounds[i].sampler.lfoWave);
  oscillator.connect(meter).connect(mute).connect(context.destination);oscillator.start();
  samplerLfos[i]={oscillator,meter,mute,readings:new Float32Array(meter.fftSize)};
 }
}

function samplerLfoValue(ball,voice=null){
 let latest=voice;
 if(!latest&&sounds[ball].sampler.lfoReset){
  const pool=voicePool[ball];for(let i=pool.length-1;i>=0;i--)if(pool[i].sampleLfo){latest=pool[i];break;}
 }
 const lfo=latest?.sampleLfo||samplerLfos[ball];if(!lfo||!audioRuntime.context||audioRuntime.context.state!=='running')return null;
 lfo.meter.getFloatTimeDomainData(lfo.readings);
 return clamp(lfo.readings.at(-1),-1,1);
}

function voiceSampleOscillator(ball,voice){return voice.sampleLfo?.oscillator||samplerLfos[ball]?.oscillator;}

function startRetriggerLfo(ball,voice,now){
 const s=sounds[ball].sampler;if(!s.lfoReset)return;
 const oscillator=audioRuntime.context.createOscillator();let meter=freeMeters[ball].pop();
 if(!meter){meter=audioRuntime.context.createAnalyser();meter.fftSize=32;meter.connect(samplerLfos[ball].mute);}
 oscillator.frequency.value=s.lfoRate;setLfoWave(oscillator,s.lfoWave);oscillator.connect(meter);
 oscillator.start(now);voice.sources.push(oscillator);voice.nodes.push(oscillator);
 voice.sampleLfo={oscillator,meter,readings:new Float32Array(meter.fftSize),started:now};
}

function connectSampleLfo(ball,voice,context,target,gain){
 const oscillator=voiceSampleOscillator(ball,voice);if(!oscillator||!target)return null;
 const mod=modulate(context,voice,oscillator,gain,target);
 (voice.lfoLinks??=[]).push(mod);return mod;
}

function cleanupSampleVoice(ball,voice){
 const oscillator=voiceSampleOscillator(ball,voice);
 for(const link of voice.lfoLinks||[]){try{oscillator?.disconnect(link);}catch{}}
 if(voice.sampleLfo){try{voice.sampleLfo.oscillator.disconnect(voice.sampleLfo.meter);}catch{}freeMeters[ball].push(voice.sampleLfo.meter);}
 samplePositions[ball].delete(voice);
 const player=voice.sampleProcessor;
 if(player)player.disconnect();else voice.sampleNative?.disconnect();
 if(voice.sampleFilter)restFilter(voice.sampleFilter);
 if(player){freePlayer(player);releaseSampleLease(voice);}
}

function sampleVoiceParams(ball,voice,pitchOnly=false){
 const s=sounds[ball].sampler,now=audioRuntime.context.currentTime;
 const targets=voice.sampleTargets??=new Map();
 const set=(param,value)=>{
  if(!param||targets.get(param)===value)return;
  param.setTargetAtTime(value,now,.012);targets.set(param,value);
 };
 const pitch=(voice.note-60)*100+s.tuning*100+bendTargets[ball]*100;
 if(voice.sampleProcessor){
  const params=voice.sampleProcessor.parameters;
  set(params.get('pitch'),pitch);if(pitchOnly)return;
  set(params.get('start'),s.start);set(params.get('width'),s.end-s.start);set(params.get('length'),s.length);
  set(params.get('moveDepth'),s.lfoMove);set(params.get('lengthDepth'),s.lfoLength);set(params.get('reverse'),s.reverse?1:0);
 }else if(voice.sampleNative){
  const src=voice.sampleNative;set(src.detune,pitch);if(pitchOnly)return;
  const region=samplerRegion(s,samplerLfoValue(ball,voice)),d=src.buffer.duration;
  const start=region.loopStart,end=region.end;
  if(region.length>0&&end>start){
   if(!src.loop)src.loop=true;
   if(src.loopStart!==start*d)src.loopStart=start*d;
   if(src.loopEnd!==end*d)src.loopEnd=end*d;
  }else if(src.loop)src.loop=false;
 }
 if(voice.sampleFilter){set(voice.sampleFilter.frequency,s.cutoff);set(voice.sampleFilter.Q,s.resonance);}
 for(const [gain,amount] of [[voice.sampleLfoPitch,s.lfoTune*1200],[voice.sampleEnvPitch,s.envTune*1200],[voice.sampleEnvCut,s.envCut*5000]])if(gain){openRoute(gain,amount);set(gain.gain,amount);}
}

function updateSamplerSound(ball,key){
 const s=sounds[ball].sampler,lfo=samplerLfos[ball];
 if(lfo&&audioRuntime.context){if(key==='lfoRate')lfo.oscillator.frequency.setTargetAtTime(s.lfoRate,audioRuntime.context.currentTime,.015);if(key==='lfoWave')setLfoWave(lfo.oscillator,s.lfoWave);}
 if(audioRuntime.context)for(const voice of voicePool[ball])if(voice.sampleProcessor||voice.sampleNative){
  if(voice.sampleLfo){if(key==='lfoRate')voice.sampleLfo.oscillator.frequency.setTargetAtTime(s.lfoRate,audioRuntime.context.currentTime,.015);if(key==='lfoWave')setLfoWave(voice.sampleLfo.oscillator,s.lfoWave);}
  sampleVoiceParams(ball,voice);
 }
}

const reversedSamples=new WeakMap();

function reversedSample(buffer){
 let reverse=reversedSamples.get(buffer);if(reverse)return reverse;
 reverse=audioRuntime.context.createBuffer(buffer.numberOfChannels,buffer.length,buffer.sampleRate);
 for(let ch=0;ch<buffer.numberOfChannels;ch++){const from=buffer.getChannelData(ch),to=reverse.getChannelData(ch);for(let i=0;i<from.length;i++)to[i]=from[from.length-1-i];}
 reversedSamples.set(buffer,reverse);return reverse;
}

function triggerSampleVoice(ball,voice,velocity,length,held){
 const s=sounds[ball].sampler,buffer=sounds[ball].sample,now=audioRuntime.context.currentTime,gate=Math.max(.01,length/1000);
 startRetriggerLfo(ball,voice,now);
 const filter=takeFilter(audioRuntime.context,s.cutoff,s.resonance);
 filter.connect(voice.output);voice.sampleFilter=filter;
 let pitchParam;
 if(sampleWorkletReady){
  const lease=leaseSample(buffer);voice.sampleLease=lease;voice.sampleBuffer=buffer;
  const data={id:lease.id,rate:buffer.sampleRate,drop:dropIdleSamples()};
  if(!lease.ready)data.channels=sampleChannels(buffer);
  let player;
  try{
   player=takePlayer(audioRuntime.context,buffer.numberOfChannels,data,
    {start:s.start,width:s.end-s.start,length:s.length,moveDepth:s.lfoMove,lengthDepth:s.lfoLength,pitch:(voice.note-60+s.tuning+bendTargets[ball])*100,reverse:s.reverse?1:0});
  }catch(error){releaseSampleLease(voice);sampleWorkletReady=false;audioEvents.status?.('sampler: native playback');console.warn('Sampler using native playback',error);}
  if(player){
   voice.sampleProcessor=player;voice.nodes.push(player);player.connect(filter);
   voiceSampleOscillator(ball,voice)?.connect(player.parameters.get('lfo'));
   voice.directLfoTarget=player.parameters.get('lfo');pitchParam=player.parameters.get('pitch');
   const token=player.token;
   player.port.onmessage=e=>{
    if(voice.finished||e.data.token!==token)return;
    if(e.data.ended){voice.onFinished();return;}
    if(e.data.sampleReady)lease.ready=true;
    if(e.data.needSample){lease.ready=false;player.port.postMessage({channels:sampleChannels(buffer),token});}
    if(e.data.position!==undefined)samplePositions[ball].set(voice,e.data.position);
   };
   player.onprocessorerror=()=>{player.failed=true;sampleWorkletReady=false;voice.onFinished();audioEvents.status?.('sampler processor failed: native playback');};
   voice.stopSample=at=>{try{player.port.postMessage({stop:at,token});}catch{}};
  }
 }
 if(!voice.sampleProcessor){
  const region=samplerRegion(s,s.lfoReset?0:samplerLfoValue(ball)),src=audioRuntime.context.createBufferSource(),d=buffer.duration;
  voice.reverse=s.reverse;src.buffer=s.reverse?reversedSample(buffer):buffer;
  src.detune.value=(voice.note-60+s.tuning+bendTargets[ball])*100;
  const offset=region.start*d;
  src.loop=region.length>0;
  if(src.loop){src.loopStart=region.loopStart*d;src.loopEnd=region.end*d;}
  src.connect(filter);voice.nodes.push(src);voice.sources.push(src);voice.sampleNative=src;pitchParam=src.detune;
  src.onended=()=>voice.onFinished();
  if(src.loop)src.start(now,offset);else src.start(now,offset,(region.end-region.start)*d);
 }
 voice.sampleLfoPitch=connectSampleLfo(ball,voice,audioRuntime.context,pitchParam,s.lfoTune*1200);
 const env=audioRuntime.context.createConstantSource();voice.sources.push(env);voice.nodes.push(env);
 voice.envelopes.push(envelopeAt(voice.output.gain,s.env,now,gate,.22*velocity,0,held));
 voice.envelopes.push(envelopeAt(env.offset,s.env,now,gate,1,0,held));
 restSource(audioRuntime.context,voice,env);
 voice.sampleEnvPitch=modulate(audioRuntime.context,voice,env,s.envTune*1200,pitchParam);
 voice.sampleEnvCut=modulate(audioRuntime.context,voice,env,s.envCut*5000,filter.frequency);
 voice.releaseDuration=envelopeTiming(s.env).release;voice.gateEnd=held?null:now+gate;env.start(now);
 if(!held){const stop=now+gate+voice.releaseDuration+.025;voice.stopSample?.(stop);for(const source of voice.sources)try{source.stop(stop);}catch{}}
 return voice;
}

function updateSamplerPlayback(){
 if(!audioRuntime.context)return;
 for(let i=0;i<3;i++)for(const voice of voicePool[i])if(voice.sampleNative)sampleVoiceParams(i,voice);
}

// Latest normalized playback position, in insertion order, without copying a Map.
function latestSamplePosition(ball){
 let position;
 for(const value of samplePositions[ball].values())position=value;
 return position;
}

export { latestSamplePosition, samplerLfos, samplePositions, sampleWorkletReady, sampleWorkletPromise, prepareSamplerAudio, samplerLfoValue, voiceSampleOscillator, startRetriggerLfo, connectSampleLfo, cleanupSampleVoice, sampleVoiceParams, updateSamplerSound, reversedSamples, reversedSample, triggerSampleVoice, updateSamplerPlayback };
