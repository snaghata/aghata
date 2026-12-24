import { sounds } from './patches.js?h=ca9ac83fbfce3c08';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';

// Without an LFO value (null) the region is exactly where MOVE and LENGTH put
// it; LFO MOVE (the amount) never shifts that base region by itself.
function samplerRegion(s,lfo=null){
 const width=clamp(s.end-s.start,.000001,1);
 // LFO MOVE is one-directional: the MOVE knob position is the lower bound and
 // the LFO (−1…1 → 0…1) carries the region forward through the room left
 // after it, LFO MOVE being the share of that room used. It never goes behind
 // the MOVE position or hits the sample end.
 const base=clamp(s.start,0,1-width),start=lfo===null?base:clamp(base+(lfo+1)/2*(s.lfoMove||0)*(1-width-base),0,1-width),end=start+width;
 const length=clamp(s.length+(lfo??0)*(s.lfoLength||0),0,1);
 return {start,end,length,loopStart:length===1?start:length===0?end:end-width*length};
}

// Two frames of the given buffer (a ball index means that ball's sampler buffer).
function sampleMinimumWidth(source){const buffer=typeof source==='number'?sounds[source].sample:source;return Math.min(1,2/(buffer?.length||10000));}

function sampleMoveValue(s){const free=1-s.end+s.start;return free>.000001?s.start/free*100:0;}

function setSampleMove(s,move){const width=s.end-s.start;s.start=clamp(move/100,0,1)*(1-width);s.end=s.start+width;}

function setSampleBoundary(s,key,value,source){
 const width=s.end-s.start,oldLoop=s.end-width*s.length,length=s.length,min=sampleMinimumWidth(source);
 if(key==='start')s.start=clamp(value,0,s.end-min);
 if(key==='end')s.end=clamp(value,s.start+min,1);
 if(key==='loop')s.length=clamp((s.end-value)/(s.end-s.start),0,1);
 else if(length>0&&length<1)s.length=clamp((s.end-oldLoop)/(s.end-s.start),0,1);
}

export { samplerRegion, sampleMinimumWidth, sampleMoveValue, setSampleMove, setSampleBoundary };
