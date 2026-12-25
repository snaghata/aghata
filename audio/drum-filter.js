import { audioRuntime } from './context.js?h=c35d209509450bc6';
import { delaySend, masterInput } from './master-bus.js?h=228dadeb1d970a10';
import { sounds } from './patches.js?h=3fe9c8a8a1a37b76';

// The FILTER of a DRUM octave: one lasting strip per ball and octave, after
// the voices' volume and pan (all linear, so the order does not matter):
//   voices → input ─┬ dry ───────────────────────┬→ drum bus, delay send
//                   └ lowpass → highpass → wet ──┘
// At the centre only dry is heard. Off centre wet replaces it; the filters
// start fully open, so the change is seamless. Nothing is rebuilt while the
// knob turns, and an octave that was never filtered has no filter nodes.
const strips=new WeakMap();
const SMOOTH=.03,LOW=80,OPEN=20000,HIGH=6000,DEEP=20,BUTTERWORTH=-3.0103;

// value −1…1: lowpass 80 Hz … open, 0 = off, highpass open … 6 kHz.
function drumFilterCutoffs(value){
 return {lowpass:value<0?LOW*(OPEN/LOW)**(1+value):OPEN,highpass:value>0?DEEP*(HIGH/DEEP)**value:DEEP};
}

function applyStrip(context,strip,value,smooth){
 if(strip.value===value)return;
 if(!strip.wet){
  if(!value){strip.value=0;return;}
  strip.lowpass=context.createBiquadFilter();strip.highpass=context.createBiquadFilter();strip.wet=context.createGain();
  strip.lowpass.type='lowpass';strip.highpass.type='highpass';
  strip.lowpass.Q.value=strip.highpass.Q.value=BUTTERWORTH;
  strip.lowpass.frequency.value=Math.min(OPEN,context.sampleRate*.45);strip.highpass.frequency.value=DEEP;strip.wet.gain.value=0;
  strip.input.connect(strip.lowpass).connect(strip.highpass).connect(strip.wet).connect(strip.output);
 }
 strip.value=value;
 const {lowpass,highpass}=drumFilterCutoffs(value),now=context.currentTime,wet=value?1:0;
 for(const [param,target] of [[strip.lowpass.frequency,Math.min(lowpass,context.sampleRate*.45)],[strip.highpass.frequency,highpass],[strip.wet.gain,wet],[strip.dry.gain,1-wet]]){
  if(smooth)param.setTargetAtTime(target,now,SMOOTH);else{param.cancelScheduledValues(now);param.setValueAtTime(target,now);}
 }
}

// Where a drum voice connects; follows the kit's current setting.
function drumOctaveInput(context,ball,layer){
 let list=strips.get(context);if(!list)strips.set(context,list=[]);
 const key=ball*3+layer,value=sounds[ball].drum.layers[layer].filter;let strip=list[key];
 if(!strip){
  const input=context.createGain(),dry=context.createGain(),output=context.createGain();
  // Always stereo: a panned hit must not switch the filters' channel count.
  input.channelCount=2;input.channelCountMode='explicit';
  input.connect(dry).connect(output);output.connect(masterInput(context,true));output.connect(delaySend(context,ball));
  strip=list[key]={input,dry,output,wet:null,value:0};applyStrip(context,strip,value,false);
 }else applyStrip(context,strip,value,true);
 return strip.input;
}

function updateDrumFilter(ball,layer){
 const context=audioRuntime.context,strip=context&&strips.get(context)?.[ball*3+layer];
 if(strip)applyStrip(context,strip,sounds[ball].drum.layers[layer].filter,true);
}

export { drumFilterCutoffs, drumOctaveInput, updateDrumFilter };
