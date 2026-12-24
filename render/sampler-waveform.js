import { readInstrument } from '../audio/patches.js?h=ca9ac83fbfce3c08';
import { samplerRegion } from '../audio/sample-region.js?h=11f30223ea6a0cd7';
import { audioTelemetry } from '../core/bridge.js?h=680d3db0c957a147';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { sampleViewports } from '../ui/session.js?h=2aaf0cef49ae6621';
import { svg } from '../ui/svg.js?h=02bc7a6934c5b6a0';

// Start/end: black lines with an upward triangle handle at the bottom (they
// are dragged from the lower half). Loop: white dashed line with a downward
// triangle at the top (dragged from the upper half). LFO motion: one bright
// green line (the selected LFO wave colour) just below the waveform.
const EDGE='#000',LOOP='#fff',MOTION='#60bc13',HANDLE_W=22,HANDLE_H=19;

function ensureHandles(w){
 if(w.handles)return w.handles;
 const group=w.baseLines[0].parentNode;
 w.baseLines.forEach((line,i)=>{const loop=i===1;line.setAttribute('stroke',loop?LOOP:EDGE);line.setAttribute('stroke-width',loop?3:3.5);line.setAttribute('stroke-dasharray',loop?'9 6':'none');});
 w.handles=w.baseLines.map((line,i)=>{const handle=svg('path',{fill:i===1?LOOP:EDGE,'pointer-events':'none'});group.append(handle);return handle;});
 w.modWindow.setAttribute('stroke',MOTION);w.modWindow.setAttribute('stroke-width',6);w.modWindow.setAttribute('stroke-linecap','butt');
 if(w.modWindow.parentNode!==group)group.append(w.modWindow);
 w.modLoop.setAttribute('visibility','hidden');
 return w.handles;
}

// Do not retain an old AudioBuffer just because its panel is hidden.
const bufferIds=new WeakMap();let nextBufferId=0;
function bufferId(buffer){
 if(!buffer)return 0;
 let id=bufferIds.get(buffer);if(!id){id=++nextBufferId;bufferIds.set(buffer,id);}return id;
}

function realWaveform(buffer,view,b){
 if(!buffer)return `M${b.x} ${b.y+b.h/2} H${b.x+b.w}`;
 const channels=Array.from({length:buffer.numberOfChannels},(_,ch)=>buffer.getChannelData(ch));
 const count=Math.max(2,Math.round(b.w)),length=buffer.length,low=[],high=[];
 for(let i=0;i<count;i++){
  const from=Math.min(length-1,Math.floor((view.start+view.span*i/count)*length)),to=Math.min(length,Math.max(from+1,Math.ceil((view.start+view.span*(i+1)/count)*length)));
  let min=0,max=0;const stride=Math.max(1,Math.floor((to-from)/64));
  for(let n=from;n<to;n+=stride)for(const data of channels){min=Math.min(min,data[n]);max=Math.max(max,data[n]);}
  const x=b.x+i*b.w/(count-1),scale=b.h*.47,mid=b.y+b.h/2;
  high.push(`${x.toFixed(2)} ${(mid-max*scale).toFixed(2)}`);low.push(`${x.toFixed(2)} ${(mid-min*scale).toFixed(2)}`);
 }
 return 'M'+high.join(' L')+' L'+low.reverse().join(' L')+' Z';
}

function setAttr(node,key,value){
 const cache=node._waveAttrs??={};
 if(cache[key]!==value){cache[key]=value;node.setAttribute(key,value);}
}

// w is a waveform editor: the sampler's (v.sampleWave) or a DRUM slot's,
// whose source(ball) gives {settings, sample} for the selected slot.
function refreshSamplerWaveform(v,w=v?.sampleWave){
 if(!w)return;
 const ball=ballState.selectedBall,instrument=readInstrument(ball),drum=Boolean(w.source),view=sampleViewports[ball];
 const source=drum?w.source(ball):{settings:instrument.sampler,sample:instrument.sample},s=source.settings,sound={sample:source.sample};
 const b=w.bounds,visibleX=value=>b.x+b.w*clamp((value-view.start)/view.span,0,1);
 const handles=ensureHandles(w),previous=w.regionCache;
 if(!previous||previous.start!==s.start||previous.end!==s.end||previous.length!==s.length||previous.reverse!==s.reverse||previous.hasSample!==Boolean(sound.sample)||previous.viewStart!==view.start||previous.viewSpan!==view.span){
  const region=samplerRegion(s);
  const setRect=(rect,start,end)=>{
   const a=visibleX(start),z=visibleX(end),width=Math.abs(a-z);
   rect.setAttribute('x',Math.min(a,z));rect.setAttribute('width',width);rect.style.visibility=width>0?'visible':'hidden';
  };
  w.path.setAttribute('transform',s.reverse?`translate(${2*b.x+b.w} 0) scale(-1 1)`:'');
  setRect(w.selection,region.start,region.end);setRect(w.loop,region.loopStart,region.end);
  const points=[s.start,s.end-(s.end-s.start)*s.length,s.end];
  w.baseLines.forEach((line,i)=>{
   const value=points[i],x=visibleX(value);line.setAttribute('x1',x);line.setAttribute('x2',x);line.setAttribute('y1',b.y);line.setAttribute('y2',b.y+b.h);
   const shown=sound.sample&&value>=view.start&&value<=view.start+view.span&&(i!==1||s.length>0&&s.length<1);
   line.style.visibility=shown?'visible':'hidden';handles[i].style.visibility=shown?'visible':'hidden';
   const half=HANDLE_W/2,bottom=b.y+b.h,top=b.y;
   handles[i].setAttribute('d',i===1?`M${x-half} ${top} L${x+half} ${top} L${x} ${top+HANDLE_H} Z`:`M${x-half} ${bottom} L${x+half} ${bottom} L${x} ${bottom-HANDLE_H} Z`);
  });
  w.regionCache={start:s.start,end:s.end,length:s.length,reverse:s.reverse,hasSample:Boolean(sound.sample),viewStart:view.start,viewSpan:view.span};
 }
 const showMotion=Boolean(sound.sample&&(s.lfoMove>0||s.lfoLength>0));
 const modulated=showMotion?samplerRegion(s,drum?null:audioTelemetry.lfoValue(ball)):null;
 const motion=w.modWindow;
 const x1=modulated?visibleX(modulated.start):0,x2=modulated?visibleX(modulated.end):0;
 const visible=showMotion&&Math.abs(x2-x1)>.01;
 if(w.motionVisible!==visible){motion.setAttribute('visibility',visible?'visible':'hidden');w.motionVisible=visible;}
 if(visible){
  setAttr(motion,'x1',x1);setAttr(motion,'x2',x2);setAttr(motion,'y1',b.y+b.h+3);setAttr(motion,'y2',b.y+b.h+3);
 }
 const position=drum?undefined:audioTelemetry.position(ball);
 const playVisible=position!==undefined&&position>=view.start&&position<=view.start+view.span;
 if(w.playVisible!==playVisible){w.playhead.setAttribute('visibility',playVisible?'visible':'hidden');w.playVisible=playVisible;}
 if(playVisible){const x=visibleX(position);setAttr(w.playhead,'x1',x);setAttr(w.playhead,'x2',x);setAttr(w.playhead,'y1',b.y);setAttr(w.playhead,'y2',b.y+b.h);}
 const key=w.cache,id=bufferId(sound.sample);
 if(!key||key.id!==id||key.start!==view.start||key.span!==view.span){
  w.path.setAttribute('d',realWaveform(sound.sample,view,b));w.path.setAttribute('fill',sound.sample?'#ff8cee':'none');w.path.setAttribute('stroke-width',sound.sample?'1':'4');
  w.cache={id,start:view.start,span:view.span};
 }
}

export { realWaveform, refreshSamplerWaveform };
