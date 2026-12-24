import { clamp } from '../core/constants.js?h=cac072f25f71f353';

const MAX_RELEASE_START=(2014.7657-1720.3144)/394.3475;

// The five visible ADSR handles define the same envelope in the audio engine.
// A legacy project may still contain the former extra sustain handle.
function normalizeEnvelope(points){
  const defaults=[{x:0,y:0},{x:.07,y:1},{x:.17,y:.8},{x:.72,y:.8},{x:1,y:0}];
  let p=Array.isArray(points)?points.filter(q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y)):[];
  if(p.length===6)p=p.filter((_,i)=>i!==3);if(p.length!==5)p=defaults;
  const a=clamp(p[1].x,.012,MAX_RELEASE_START-.024),d=clamp(p[2].x,a+.012,MAX_RELEASE_START-.012),r=clamp(p[3].x,d+.012,MAX_RELEASE_START),end=clamp(p[4].x,r,1),level=clamp(p[2].y,0,1);
  return[{x:0,y:0},{x:a,y:1},{x:d,y:level},{x:r,y:level},{x:end,y:0}];
}

const adsrEase=t=>1-(1-clamp(t,0,1))**3;

function rampSegment(param,from,to,start,end,curved){
  const pieces=curved?24:1;for(let i=1;i<=pieces;i++){const t=i/pieces,u=curved?adsrEase(t):t;param.linearRampToValueAtTime(from+(to-from)*u,start+(end-start)*t);}
}

function envelopeTiming(points,decayScale=1){
 const p=normalizeEnvelope(points),attack=Math.max(.002,4*p[1].x**2),decay=Math.max(.002,4*(p[2].x-p[1].x)**2*decayScale),release=Math.max(.008,Math.min(12,72*(p[4].x-p[3].x)**2));
 return {points:p,attack,decay,release,sustain:p[2].y};
}

function envelopeLevelAt(env,time){
 const t=Math.max(0,time-env.now);
 if(t<env.attack)return t/env.attack;
 if(t<env.attack+env.decay)return 1+(env.sustain-1)*adsrEase((t-env.attack)/env.decay);
 return env.sustain;
}

function envelopeAt(param,points,now,gate,amount,base=0,held=false,decayScale=1){
 const timing=envelopeTiming(points,decayScale),env={...timing,param,now,amount,base},end=held?Infinity:now+gate;
 param.setValueAtTime(base,now);
 // The gate is independent of the attack, decay and release durations. A short
 // gate may end while the attack or decay is still in progress.
 const attackEnd=Math.min(now+env.attack,end);
 param.linearRampToValueAtTime(base+envelopeLevelAt(env,attackEnd)*amount,attackEnd);
 const decayEnd=Math.min(now+env.attack+env.decay,end);
 if(decayEnd>attackEnd){
  for(let i=1;i<=24;i++){const t=attackEnd+(decayEnd-attackEnd)*i/24;param.linearRampToValueAtTime(base+envelopeLevelAt(env,t)*amount,t);}
 }
 if(!held){const value=base+envelopeLevelAt(env,end)*amount;param.setValueAtTime(value,end);rampSegment(param,value,base,end,end+env.release,true);}
 return env;
}

function releaseEnvelope(env,now,duration=env.release){const level=envelopeLevelAt(env,now),value=env.base+level*env.amount;env.param.cancelScheduledValues(now);env.param.setValueAtTime(value,now);rampSegment(env.param,value,env.base,now,now+duration,true);}

export { MAX_RELEASE_START, normalizeEnvelope, adsrEase, rampSegment, envelopeTiming, envelopeLevelAt, envelopeAt, releaseEnvelope };
