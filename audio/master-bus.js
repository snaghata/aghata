import { preferences } from '../model/preferences.js?h=49163d8c1f01b730';
import { scene } from '../model/scene.js?h=d219b17088bd9ddc';

// One master bus for the instruments (turtle and meter sounds stay apart):
//   other voices → duck ┐
//   drum voices ────────┴→ mix ─────────────────────────┬→ compressor (GLUE) → makeup → limiter → destination
//                           mix → reverb send → convolver ┘
// The reverb return is summed before the compressor, so its tail is glued
// too; the fast limiter at the end catches peaks so nothing clips.
// GLUE (0–100): smooth glue compression (slow attack, fairly quick release)
// and the DRUM sidechain: each drum hit dips the other voices a little.
// REVERB (0–100): send to a short, mild generated room. At 0 the convolver
// is disconnected, so it costs nothing.
const buses=new WeakMap();

function roomImpulse(context,seconds=1.3){
 const rate=context.sampleRate,length=Math.round(rate*seconds),buffer=context.createBuffer(2,length,rate),pre=Math.round(rate*.012);
 for(let c=0;c<2;c++){
  const data=buffer.getChannelData(c);let low=0;
  for(let i=pre;i<length;i++){
   const t=(i-pre)/rate,decay=Math.exp(-t*4.6),damping=.55+.4*Math.min(1,t/seconds);
   low+=(Math.random()*2-1-low)*(1-damping);data[i]=low*decay;
  }
 }
 return buffer;
}

function busFor(context){
 let bus=buses.get(context);if(bus)return bus;
 const music=context.createGain(),duck=context.createGain(),drums=context.createGain(),mix=context.createGain();
 const compressor=context.createDynamicsCompressor(),makeup=context.createGain(),send=context.createGain(),limiter=context.createDynamicsCompressor();
 // Fast enough for peaks but slow enough not to follow single bass cycles
 // (a 2 ms / 80 ms limiter crackled on low notes).
 limiter.threshold.value=-1;limiter.knee.value=4;limiter.ratio.value=20;limiter.attack.value=.004;limiter.release.value=.25;
 music.connect(duck).connect(mix);drums.connect(mix);mix.connect(compressor).connect(makeup).connect(limiter).connect(context.destination);
 bus={music,duck,drums,mix,compressor,makeup,limiter,send,convolver:null,reverbOn:false};buses.set(context,bus);
 context.addEventListener('statechange',()=>{
  if(context.state==='running')applyDelay(context);
  if(context.state==='closed'&&bus.delay)clearTimeout(bus.delay.timer);
 });
 applyMaster(context);return bus;
}

function applyMaster(context){
 const bus=context&&buses.get(context);if(!bus)return;
 const now=context.currentTime,glue=Math.max(0,Math.min(100,preferences.glue??0))/100,reverb=Math.max(0,Math.min(100,preferences.reverb??0))/100;
 const c=bus.compressor;
 c.threshold.setTargetAtTime(-2-22*glue,now,.05);c.ratio.setTargetAtTime(1+3*glue,now,.05);c.knee.setTargetAtTime(14,now,.05);
 c.attack.setTargetAtTime(.035,now,.05);c.release.setTargetAtTime(.2,now,.05);
 bus.makeup.gain.setTargetAtTime(10**(glue*2.5/20),now,.05);
 bus.send.gain.setTargetAtTime(reverb*.45,now,.05);
 applyDelay(context);
 if(reverb>0&&!bus.reverbOn){
  if(!bus.convolver){
   bus.convolver=Object.assign(context.createConvolver(),{buffer:roomImpulse(context)});
   bus.convolver.connect(bus.compressor);
  }
  bus.mix.connect(bus.send).connect(bus.convolver);bus.reverbOn=true;
 }else if(!reverb&&bus.reverbOn){
  try{bus.mix.disconnect(bus.send);bus.send.disconnect();}catch{}
  bus.reverbOn=false;
 }
}

// DELAY: a digital delay (with optional tape wobble) fed by per-ball sends. A ball over a drawn
// DELAY texture opens its channel's send (setDelaySend); the return joins
// the mix before GLUE. Feedback runs through the HI / LO PASS filters, and
// WOW/FLU wobbles the delay time slowly (wow) and quickly (flutter).
const DELAY_DIVISIONS=[['1/16',.25],['1/8',.5],['1/8.',.75],['1/4',1],['1/4.',1.5],['1/2',2],['1/1',4]];
const sendOpen=[];

// Two identical delay lines; only one is heard. A new delay time is set on
// the silent line and the lines cross-fade (XFADE s), so turning the time
// never sweeps a running delay (no zipper / pitch crackle): a clean digital
// delay. Further changes during a fade wait for it to finish (latest wins).
const XFADE=.06;
function delayLine(context,input,output,wow,flutter){
 const delay=context.createDelay(4.5),highpass=context.createBiquadFilter(),lowpass=context.createBiquadFilter(),fader=context.createGain(),feedback=context.createGain();
 highpass.type='highpass';lowpass.type='lowpass';highpass.Q.value=lowpass.Q.value=.5;fader.gain.value=0;
 input.connect(delay).connect(highpass).connect(lowpass).connect(fader);fader.connect(feedback).connect(delay);fader.connect(output);
 wow.connect(delay.delayTime);flutter.connect(delay.delayTime);
 return {delay,highpass,lowpass,fader,feedback};
}

function delayChain(context){
 const bus=busFor(context);if(bus.delay)return bus.delay;
 const input=context.createGain(),output=context.createGain();output.connect(bus.mix);
 const wobble=(frequency)=>{const osc=context.createOscillator(),depth=context.createGain();osc.frequency.value=frequency;depth.gain.value=0;osc.connect(depth);osc.start();return depth;};
 const wow=wobble(.55),flutter=wobble(6.3);
 bus.delay={input,output,wow,flutter,lines:[delayLine(context,input,output,wow,flutter),delayLine(context,input,output,wow,flutter)],active:0,sends:bus.sends??=[],time:null,busyUntil:0,timer:null};
 for(const send of bus.delay.sends)if(send)send.connect(input);
 applyDelay(context);return bus.delay;
}

function switchDelayTime(context,d,seconds){
 const now=context.currentTime;
 if(d.time===null){const line=d.lines[d.active];line.delay.delayTime.setValueAtTime(seconds,now);line.fader.gain.setValueAtTime(1,now);d.time=seconds;return;}
 if(now<d.busyUntil){if(context.state==='running'&&!d.timer)d.timer=setTimeout(()=>{d.timer=null;applyDelay(context);},(d.busyUntil-now)*1000+5);return;}
 const old=d.lines[d.active],next=d.lines[1-d.active];
 next.delay.delayTime.cancelScheduledValues(now);next.delay.delayTime.setValueAtTime(seconds,now);
 old.fader.gain.cancelScheduledValues(now);old.fader.gain.setValueAtTime(old.fader.gain.value,now);old.fader.gain.linearRampToValueAtTime(0,now+XFADE);
 next.fader.gain.cancelScheduledValues(now);next.fader.gain.setValueAtTime(0,now);next.fader.gain.linearRampToValueAtTime(1,now+XFADE);
 d.active=1-d.active;d.time=seconds;d.busyUntil=now+XFADE;
}

function delaySeconds(){
 if(preferences.delaySync){const beats=DELAY_DIVISIONS[Math.max(0,Math.min(DELAY_DIVISIONS.length-1,preferences.delayDivision|0))][1];return Math.min(4,beats*60/Math.max(20,scene.tempo||120));}
 return Math.max(.02,Math.min(4,(preferences.delayMs||350)/1000));
}

function applyDelay(context){
 const d=context&&buses.get(context)?.delay;if(!d)return;
 const now=context.currentTime,seconds=delaySeconds(),wow=Math.max(0,Math.min(100,preferences.delayWow??0))/100;
 if(d.time!==seconds)switchDelayTime(context,d,seconds);
 const feedback=Math.max(0,Math.min(95,preferences.delayFeedback??40))/100;
 const lowpass=Math.max(200,Math.min(20000,preferences.delayLowpass??6000));
 const highpass=Math.max(20,Math.min(5000,preferences.delayHighpass??120));
 if(d.feedback===feedback&&d.lowpass===lowpass&&d.highpass===highpass&&d.wowAmount===wow)return;
 Object.assign(d,{feedback,lowpass,highpass,wowAmount:wow});
 for(const line of d.lines){
  line.feedback.gain.setTargetAtTime(feedback,now,.03);
  line.lowpass.frequency.setTargetAtTime(lowpass,now,.03);
  line.highpass.frequency.setTargetAtTime(highpass,now,.03);
 }
 d.wow.gain.setTargetAtTime(wow*.0045,now,.05);d.flutter.gain.setTargetAtTime(wow*.0006,now,.05);
}

// The send of one ball (post volume and pan); created when first used.
function delaySend(context,ball){
 const bus=busFor(context);
 if(!bus.sends)bus.sends=[];
 if(!bus.sends[ball]){
  const send=context.createGain();send.gain.value=sendOpen[ball]?1:0;bus.sends[ball]=send;
  if(bus.delay)send.connect(bus.delay.input);
 }
 if(sendOpen[ball])delayChain(context);
 return bus.sends[ball];
}

// Opens or closes one ball's send; called by physics when it enters or
// leaves a DELAY texture. Does not create an audio context.
function setDelaySend(context,ball,open){
 sendOpen[ball]=Boolean(open);
 const bus=context&&buses.get(context),send=bus?.sends?.[ball];
 if(send){if(open)delayChain(context);send.gain.setTargetAtTime(open?1:0,context.currentTime,.03);}
}

function delayDivisionName(){return DELAY_DIVISIONS[Math.max(0,Math.min(DELAY_DIVISIONS.length-1,preferences.delayDivision|0))][0];}

// Where a new voice connects: the drum bus or the ducked music bus.
function masterInput(context,drum){const bus=busFor(context);applyDelay(context);return drum?bus.drums:bus.music;}

// A drum hit dips the other voices: quick fall, smooth recovery.
function duckForDrum(context,velocity=.8){
 const glue=(preferences.glue??0)/100;if(!glue)return;
 const bus=busFor(context),gain=bus.duck.gain,now=context.currentTime,depth=Math.min(.6,glue*.4*(.4+.6*velocity));
 if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now);else gain.cancelScheduledValues(now);
 gain.setTargetAtTime(1-depth,now,.006);gain.setTargetAtTime(1,now+.03,.09);
}

export { masterInput, duckForDrum, applyMaster, busFor, delaySend, setDelaySend, applyDelay, delaySeconds, delayDivisionName, DELAY_DIVISIONS };
