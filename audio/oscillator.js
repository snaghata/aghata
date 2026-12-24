import { audioRuntime } from './context.js?h=c35d209509450bc6';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';

const N_WAVE=128;

const sineWave=()=>Array.from({length:N_WAVE},(_,i)=>Math.sin(i*2*Math.PI/N_WAVE));

const secondWave=()=>Array.from({length:N_WAVE},(_,i)=>Math.tanh(Math.sin(i*4*Math.PI/N_WAVE)*3));

// Join the two ends of the drawn period with a bounded cubic transition.
// Only the small seam region changes, and the same samples drive sound and UI.
function smoothWaveSeam(samples){
 const result=samples.slice(),n=result.length,margin=Math.max(2,Math.round(n*.065)),left=n-1-margin,right=margin,span=margin*2;
 if(left<=right+1)return result;
 const a=result[left],b=result[right],delta=b-a;
 const tangent=slope=>Math.sign(slope)===Math.sign(delta)?Math.sign(delta)*Math.min(Math.abs(slope)*span,Math.abs(delta)*1.5):0;
 const m0=tangent(a-result[left-1]),m1=tangent(result[right+1]-b);
 for(let i=0;i<=span;i++){
  const t=i/span,t2=t*t,t3=t2*t;
  const value=clamp((2*t3-3*t2+1)*a+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b+(t3-t2)*m1,-1,1);
  if(i<=margin)result[left+i]=value;
  if(i>=margin)result[i-margin]=value;
 }
 return result;
}

// Gentle circular smoothing of a drawn span (indices from..to, wrapping).
// A 5-tap binomial kernel removes pen jitter and stair steps while keeping
// the drawn shape; samples outside the span are left as they are, so later
// strokes do not keep softening earlier ones.
function smoothWaveSpan(samples,from,to){
 const n=samples.length,source=samples.slice(),result=samples.slice(),kernel=[1,4,6,4,1];
 const lo=Math.min(from,to),hi=Math.max(from,to);if(hi-lo>=n-1)return smoothAll(source,kernel);
 for(let i=lo-2;i<=hi+2;i++){const k=((i%n)+n)%n;let sum=0;for(let j=-2;j<=2;j++)sum+=source[((k+j)%n+n)%n]*kernel[j+2];result[k]=clamp(sum/16,-1,1);}
 return result;
}

function smoothAll(source,kernel){const n=source.length;return source.map((_,k)=>{let sum=0;for(let j=-2;j<=2;j++)sum+=source[((k+j)%n+n)%n]*kernel[j+2];return clamp(sum/16,-1,1);});}

let noiseBuffers=[];

// Audio waves are immutable after creation. Compare the samples too, since
// the waveform editor may edit its existing array in place.
const periodicWaves=new WeakMap();
function periodic(samples){
 const context=audioRuntime.context,cached=periodicWaves.get(samples);
 if(cached?.context===context&&cached.samples.length===samples.length&&cached.samples.every((v,i)=>v===samples[i]))return cached.wave;
 const half=Math.min(64,Math.floor(samples.length/2)),real=new Float32Array(half+1),imag=new Float32Array(half+1);
 for(let n=1;n<=half;n++)for(let k=0;k<samples.length;k++){
  const a=2*Math.PI*n*k/samples.length;
  real[n]+=samples[k]*Math.cos(a)*2/samples.length;imag[n]+=samples[k]*Math.sin(a)*2/samples.length;
 }
 const wave=context.createPeriodicWave(real,imag);
 periodicWaves.set(samples,{context,samples:samples.slice(),wave});return wave;
}

function noiseBuffer(kind){if(noiseBuffers[kind])return noiseBuffers[kind];const buffer=audioRuntime.context.createBuffer(1,audioRuntime.context.sampleRate*2,audioRuntime.context.sampleRate),d=buffer.getChannelData(0);let last=0;for(let i=0;i<d.length;i++){const white=Math.random()*2-1;if(kind===0)d[i]=white;else if(kind===1){last=last*.98+white*.02;d[i]=clamp(last*6,-1,1);}else{last=clamp(last+white*.015,-1,1)*.999;d[i]=last;}}return noiseBuffers[kind]=buffer;}

function smoothRandomLfo(){
 const anchors=Array.from({length:8},()=>Math.random()*1.8-.9);
 return Array.from({length:N_WAVE},(_,i)=>{const position=i/N_WAVE*anchors.length,index=Math.floor(position),t=position-index,u=t*t*(3-2*t);return anchors[index]+(anchors[(index+1)%anchors.length]-anchors[index])*u;});
}

function softSquareLfo(){return Array.from({length:N_WAVE},(_,i)=>Math.tanh(5*Math.sin(i/N_WAVE*2*Math.PI))/Math.tanh(5));}

const squareLfoSamples=softSquareLfo();

// Building a PeriodicWave takes the browser milliseconds, which is too much
// at the start of every note. Random LFOs take turns with a small set of waves.
const RANDOM_LFOS=8,randomLfos=[];let previousLfo=-1;
function nextRandomLfo(){
 if(randomLfos.length<RANDOM_LFOS){randomLfos.push(smoothRandomLfo());previousLfo=randomLfos.length-1;}
 else previousLfo=(previousLfo+1+Math.floor(Math.random()*(RANDOM_LFOS-1)))%RANDOM_LFOS;
 return randomLfos[previousLfo];
}

function setLfoWave(lfo,shape){if(shape===3)lfo.setPeriodicWave(periodic(nextRandomLfo()));else if(shape===2)lfo.setPeriodicWave(periodic(squareLfoSamples));else lfo.type=shape===1?'sawtooth':'sine';}

export { N_WAVE, sineWave, secondWave, smoothWaveSeam, smoothWaveSpan, noiseBuffers, periodic, noiseBuffer, smoothRandomLfo, softSquareLfo, setLfoWave };
