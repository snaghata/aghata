// Worklet-global registry of channel arrays. audio/sampler.js decides which
// idle samples to drop; the count is only a safety limit. Dropping is safe:
// existing voices retain their own reference to the data.
const sharedSamples=new Map();
const MAX_SHARED_SAMPLES=8;

const clampSample=(value,min,max)=>Math.max(min,Math.min(max,value));

// Safari never frees a finished processor, so audio/sampler.js reuses each one
// for note after note: 'play' starts the next note and 'release' ends one. Every
// message carries the note's token, so a late message never touches the next note.
// One voice reads a sample at its own pitch. The region and loop can be
// modulated on every audio render block, without restarting the voice.
class AghataSamplePlayer extends AudioWorkletProcessor {
 static get parameterDescriptors(){
  return [
   {name:'start',defaultValue:0,minValue:0,maxValue:1},
   {name:'width',defaultValue:1,minValue:0,maxValue:1},
   {name:'length',defaultValue:0,minValue:0,maxValue:1},
   {name:'moveDepth',defaultValue:0,minValue:0,maxValue:1},
   {name:'lengthDepth',defaultValue:0,minValue:0,maxValue:1},
   {name:'lfo',defaultValue:0,minValue:-1,maxValue:1},
   {name:'pitch',defaultValue:0,minValue:-9600,maxValue:9600},
   {name:'reverse',defaultValue:0,minValue:0,maxValue:1}
  ].map(p=>({...p,automationRate:'k-rate'}));
 }
 constructor(options){
  super();
  this.port.onmessage=e=>{
   if(e.data.play){this.play(e.data.play);return;}
   if(e.data.token!==this.token)return;
   if(e.data.stop!==undefined)this.stopFrame=Math.min(this.stopFrame,e.data.stop*sampleRate);
   if(e.data.release){this.releaseSample();this.closed=true;}
   if(e.data.channels&&!this.closed&&!this.channels)this.attachSample(e.data.channels);
  };
  this.play(options.processorOptions);
 }
 play(data){
  this.token=data.token;this.sampleId=data.id;this.sourceRate=data.rate;
  this.channels=null;this.frames=0;this.closed=false;
  this.head=null;this.transition=null;this.window=null;this.stopFrame=Infinity;this.blocks=0;
  for(const id of data.drop||[])sharedSamples.delete(id);
  this.attachSample(data.channels);
  if(!this.channels)this.send({needSample:true});
 }
 send(message){message.token=this.token;this.port.postMessage(message);}
 attachSample(channels){
  let entry=sharedSamples.get(this.sampleId);
  if(!entry&&channels){
   entry={channels};
   if(this.sampleId!==undefined){
    if(sharedSamples.size>=MAX_SHARED_SAMPLES)sharedSamples.delete(sharedSamples.keys().next().value);
    sharedSamples.set(this.sampleId,entry);
   }
  }
  if(!entry)return;
  this.channels=entry.channels;this.frames=this.channels[0].length;
  if(this.sampleId!==undefined)this.send({sampleReady:true});
 }
 releaseSample(){
  this.channels=null;
 }
 sample(channel,position){
  const values=this.channels[channel],index=Math.floor(position),fraction=position-index;
  const a=values[clampSample(index,0,values.length-1)],b=values[clampSample(index+1,0,values.length-1)];
  return a+(b-a)*fraction;
 }
 end(){this.releaseSample();this.closed=true;this.send({ended:true});return true;}
 region(params,blockLength){
  const value=name=>params[name][0],frames=this.frames;
  const width=clampSample(value('width'),Math.min(1,2/frames),1);
  // MOVE modulation is one-directional from the MOVE position (see samplerRegion).
  const base=clampSample(value('start'),0,1-width);
  const target={width,start:clampSample(base+(value('lfo')+1)/2*value('moveDepth')*(1-width-base),0,1-width),length:clampSample(value('length')+value('lfo')*value('lengthDepth'),0,1)};
  // Smooth the moving window itself; a modulation jump never directly
  // changes the sample index being read on the audio thread.
  if(!this.window)this.window={...target};
  else{
   const mix=1-Math.exp(-blockLength/(sampleRate*.035));
   for(const key of ['start','width','length']){
    this.window[key]+=(target[key]-this.window[key])*mix;
    if(Math.abs(target[key]-this.window[key])<.000001)this.window[key]=target[key];
   }
  }
  const span=clampSample(this.window.width,Math.min(1,2/frames),1),start=clampSample(this.window.start,0,1-span)*frames,end=Math.min(frames,start+span*frames);
  const length=clampSample(this.window.length,0,1),loopStart=length===1?start:length===0?end:end-(end-start)*length,loopWidth=end-loopStart;
  return {start,end,loopStart,loop:loopWidth>=2&&length>.00001,reverse:value('reverse')>=.5};
 }
 headFor(region,previous){
  let position=region.start,looping=false;
  if(previous){
   const old=previous.region;
   if(previous.looping&&old.loop&&region.loop){
    const phase=clampSample((previous.position-old.loopStart)/Math.max(1,old.end-old.loopStart),0,1);
    position=region.loopStart+phase*(region.end-region.loopStart);looping=true;
   }else{
    const phase=clampSample((previous.position-old.start)/Math.max(1,old.end-old.start),0,1);
    position=region.start+phase*(region.end-region.start);
    looping=false;
   }
   position=clampSample(position,region.start,region.end-.001);
  }
  return {region,position,looping,ended:false};
 }
 windowChanged(region,old){
  const threshold=Math.max(16,this.sourceRate*.004);
  return region.reverse!==old.reverse||region.loop!==old.loop||
   Math.max(Math.abs(region.start-old.start),Math.abs(region.end-old.end),Math.abs(region.loopStart-old.loopStart))>threshold;
 }
 prepareHead(head,rate){
  if(head.ended)return false;
  const {end,loopStart,loop}=head.region,loopWidth=end-loopStart;
  const blend=loop?Math.min(rate*sampleRate*.025,loopWidth*.23):0;
  if(head.position>=end){
   if(!loop){head.ended=true;return false;}
   head.looping=true;head.position=loopStart+blend+((head.position-end)%Math.max(1,loopWidth-blend));
  }
  head.blend=blend;
  return true;
 }
 readHead(head,channel,rate){
  if(head.ended)return 0;
  const {end,loopStart,loop,reverse}=head.region,position=head.position;
  let sample=this.sample(channel,reverse?this.frames-1-position:position);
  // Crossfade the actual moving read heads at the loop seam, with a
  // raised-cosine transition of up to 25 ms at the playback pitch.
  if(loop&&head.blend>1){
   const distance=end-position;
   if(distance>=0&&distance<head.blend){
    const offset=head.blend-distance,other=loopStart+offset;
    const mix=.5-.5*Math.cos(Math.PI*offset/head.blend);
    sample=sample*(1-mix)+this.sample(channel,reverse?this.frames-1-other:other)*mix;
   }
  }else if(!loop){
   const distance=end-position;
   sample*=clampSample(distance/Math.max(1,rate*sampleRate*.006),0,1);
  }
  return sample;
 }
 process(inputs,outputs,params){
  if(this.closed)return true;
  if(currentFrame>=this.stopFrame)return this.end();
  if(!this.channels)return true;
  const out=outputs[0];if(!out?.length)return true;
  const frames=out[0].length,region=this.region(params,frames),rate=this.sourceRate/sampleRate*2**(params.pitch[0]/1200);
  if(!this.head)this.head=this.headFor(region,null);
  // A sliding loop is played by two independent heads. Each keeps its
  // original pitch and advances naturally during a long, overlapping fade.
  // Never interrupt one transition with another at the next render block.
  if(!this.transition&&!this.head.ended&&this.windowChanged(region,this.head.region)){
   const next=this.headFor(region,this.head),duration=Math.max(1,Math.round(sampleRate*.075));
   this.transition={next,index:0,duration};
  }
  for(let i=0;i<frames;i++){
   if(currentFrame+i>=this.stopFrame)return this.end();
   const current=this.head,transition=this.transition,next=transition?.next;
   const currentAlive=this.prepareHead(current,rate),nextAlive=next?this.prepareHead(next,rate):false;
   if(!currentAlive&&!nextAlive)return this.end();
   const mix=transition?.duration?(.5-.5*Math.cos(Math.PI*transition.index/transition.duration)):0;
   for(let ch=0;ch<out.length;ch++){
    const channel=Math.min(ch,this.channels.length-1);
    const a=currentAlive?this.readHead(current,channel,rate):0;
    const b=nextAlive?this.readHead(next,channel,rate):0;
    out[ch][i]=transition?a*(1-mix)+b*mix:a;
   }
   if(currentAlive)current.position+=rate;
   if(nextAlive)next.position+=rate;
   if(transition&&++transition.index>=transition.duration){this.head=next;this.transition=null;}
  }
  if(++this.blocks%12===0){
   const head=this.transition?.next||this.head;
   this.send({position:clampSample(head.position/this.frames,0,1)});
  }
  return true;
 }
}
registerProcessor('aghata-sample-player',AghataSamplePlayer);

class AghataMic extends AudioWorkletProcessor {
 constructor(){
  super();this.buffers=null;this.count=0;this.closed=false;
  this.port.onmessage=e=>{if(e.data.stop){this.flush();this.closed=true;this.port.postMessage({done:true});}};
 }
 flush(){
  if(!this.count||!this.buffers)return;
  const channels=this.buffers.map(channel=>channel.slice(0,this.count));
  this.port.postMessage({channels},channels.map(channel=>channel.buffer));this.count=0;
 }
 process(inputs){
  if(this.closed)return false;
  const input=inputs[0];if(!input?.length)return true;
  if(!this.buffers)this.buffers=input.map(()=>new Float32Array(4096));
  for(let i=0;i<input[0].length;i++){
   for(let ch=0;ch<this.buffers.length;ch++)this.buffers[ch][this.count]=input[Math.min(ch,input.length-1)][i];
   if(++this.count===4096)this.flush();
  }
  return true;
 }
}
registerProcessor('aghata-mic',AghataMic);
