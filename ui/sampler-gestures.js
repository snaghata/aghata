import { readInstrument } from '../audio/patches.js?h=ca9ac83fbfce3c08';
import { sampleMinimumWidth, samplerRegion } from '../audio/sample-region.js?h=11f30223ea6a0cd7';
import { editSampleSelection } from '../audio/parameters.js?h=e194910dbc122e43';
import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';
import { ballState } from '../model/balls.js?h=7b3601d915f3b083';
import { awaken } from './controls.js?h=c0199d23154dc5df';
import { xy } from './coordinates.js?h=5eb520c557ca7699';
import { sampleViewports } from './session.js?h=2aaf0cef49ae6621';

// After an edit ends, the view is adjusted only if needed so that some light
// green shows on both sides of the dark green region wherever the sample
// continues, and a new region can be painted in either direction. The view
// never jumps during a drag, and never crops exactly to the region.
const FIT_MARGIN=.06;

function fitRegion(view,s){
 if(!s||!(s.end>s.start))return;
 const width=s.end-s.start;
 const marginNeeded=span=>span*FIT_MARGIN;
 // A side is fine when its margin shows, or when the view already reaches the
 // sample's own end on that side (nothing more to show there).
 const fits=(start,span)=>(start<=0&&s.start>=start||s.start-start>=marginNeeded(span)*.99)&&(start+span>=1&&s.end<=start+span||start+span-s.end>=marginNeeded(span)*.99);
 if(fits(view.start,view.span))return;
 let span=view.span;
 if(width>span*(1-2*FIT_MARGIN))span=Math.min(1,width/(1-2*FIT_MARGIN));
 // Pan the least distance that brings both margins into view.
 const m=marginNeeded(span);let start=view.start;
 if(s.start-m<start)start=s.start-m;
 if(s.end+m>start+span)start=s.end+m-span;
 view.span=span;view.start=clamp(start,0,1-span);
}

// w: waveform editor ({bounds, origin?, source?, edit?, refresh?}); the
// sampler's by default, a DRUM slot's when it supplies source/edit/refresh.
function bindSampleWaveGestures(v,hit,w=v.sampleWave){
 const b=w.bounds,origin=w.origin||{x:0,y:0},touches=new Map(),ignored=new Set();let gesture=null,pinch=null,ended=false;
 const source=ball=>w.source?w.source(ball):{settings:readInstrument(ball).sampler,sample:readInstrument(ball).sample};
 const minimum=ball=>sampleMinimumWidth(w.source?source(ball).sample:ball);
 const redraw=()=>w.source?w.refresh():uiUpdates.samplerWaveform(v);
 const fraction=e=>clamp((xy(e,v).x-origin.x-b.x)/b.w,0,1);
 // A touch that zooms or scrolls is followed wherever it goes: its place is
 // in widths of the display and may lie outside 0–1. Both fingers are
 // captured, so a pinch that began inside goes on over the whole screen.
 const place=e=>{const p=xy(e,v);return {x:(p.x-origin.x-b.x)/b.w,y:(p.y-origin.y-b.y)/b.w};};
 const apart=(a,c)=>Math.max(.02,Math.hypot(a.x-c.x,a.y-c.y));
 function zoom(view,start,span){view.span=clamp(span,Math.max(minimum(ballState.selectedBall),.00005),1);view.start=clamp(start,0,1-view.span);}
 function touchBaseline(){
  const view=sampleViewports[ballState.selectedBall],ball=ballState.selectedBall,points=[...touches.values()];
  if(points.length===2){const [a,c]=points,mid=(a.x+c.x)/2;pinch={fingers:2,ball,distance:apart(a,c),span:view.span,anchor:view.start+mid*view.span};}
  else if(points.length===1)pinch={fingers:1,ball,mid:points[0].x,span:view.span,start:view.start};
  else pinch=null;
 }
 hit.addEventListener('pointerdown',e=>{
  e.preventDefault();e.stopPropagation();awaken();hit.setPointerCapture(e.pointerId);
  const x=fraction(e),view=sampleViewports[ballState.selectedBall];
  const touch=e.pointerType==='touch';
  // A second finger turns a one-finger edge drag into a pinch: the edge goes
  // back where it was and both fingers zoom.
  if(touch&&gesture?.touch&&gesture.id!==e.pointerId){
   // A zero-distance 'move' through the normal edit path restores the region (and live voices).
   const undo={...gesture,key:'move'};
   if(w.edit){w.edit(gesture.ball,undo,gesture.origin);w.refresh();}else{editSampleSelection(gesture.ball,undo,gesture.origin);uiUpdates.sampler(v);}
   touches.set(gesture.id,gesture.place);gesture=null;w.gesture=null;
  }
  // A third finger, or a new one while the last finger of a pinch still
  // rests on the display, takes no part.
  if(touch&&(ended||touches.size>=2)){ignored.add(e.pointerId);return;}
  if(touch&&(gesture||touches.size||!source(ballState.selectedBall).sample)){if(!gesture){touches.set(e.pointerId,place(e));touchBaseline();}return;}
  if(gesture||!source(ballState.selectedBall).sample)return;
  const ball=ballState.selectedBall,s=source(ball).settings,absolute=view.start+x*view.span,region=samplerRegion(s);
  // Two zones. Upper half: zoom and scroll the whole waveform (one finger /
  // Pencil / mouse drag scrolls sideways, Pencil and mouse also zoom by
  // dragging up/down, two fingers pinch); the white loop line is taken there
  // by its top triangle. Lower half: the black start/end lines are taken by
  // their bottom triangles; anywhere else paints a new dark green region.
  const y=xy(e,v).y-origin.y,upper=y<=b.y+b.h/2,tolerance=(touch?30:16)/b.w*view.span;
  const loopShown=s.length>0&&s.length<1&&region.loopStart>=view.start&&region.loopStart<=view.start+view.span;
  let key;
  if(upper){
   if(loopShown&&Math.abs(region.loopStart-absolute)<tolerance)key='loop';
   else if(touch){touches.set(e.pointerId,place(e));touchBaseline();return;}
   else{gesture={id:e.pointerId,ball,key:'pan',x,y,start:view.start,span:view.span};w.gesture=gesture;return;}
  }else{
   const edges=[['start',s.start],['end',s.end]].sort((a,c)=>Math.abs(a[1]-absolute)-Math.abs(c[1]-absolute));
   key=Math.abs(edges[0][1]-absolute)<tolerance?edges[0][0]:'paint';
  }
  const boundary=key==='loop'?region.loopStart:key==='start'?s.start:key==='end'?s.end:absolute;
  gesture={id:e.pointerId,ball,key,origin:absolute,boundary,start:s.start,end:s.end,length:s.length,touch,place:place(e),tolerance};
  w.gesture=gesture;
 });
 hit.addEventListener('pointermove',e=>{
  const x=fraction(e),view=sampleViewports[ballState.selectedBall];
  if(touches.has(e.pointerId)){
   touches.set(e.pointerId,place(e));if(!pinch||pinch.ball!==ballState.selectedBall)return;
   const points=[...touches.values()];
   // The spot that was between the fingers stays between them.
   if(pinch.fingers===2){const [a,c]=points,mid=(a.x+c.x)/2,span=clamp(pinch.span*pinch.distance/apart(a,c),Math.max(minimum(ballState.selectedBall),.00005),1);zoom(view,pinch.anchor-mid*span,span);}
   else zoom(view,pinch.start+(pinch.mid-points[0].x)*pinch.span,pinch.span);
   redraw();return;
  }
  if(!gesture||gesture.id!==e.pointerId||gesture.ball!==ballState.selectedBall)return;
  gesture.place=place(e);
  if(gesture.key==='pan'){
   // Sideways scrolls; up zooms in and down zooms out around the grab point.
   const dy=xy(e,v).y-origin.y-gesture.y,span=clamp(gesture.span*Math.exp(dy/b.h*2.2),Math.max(minimum(ballState.selectedBall),.00005),1),anchor=gesture.start+gesture.x*gesture.span;
   zoom(view,anchor-x*span,span);redraw();return;
  }
  // A tap must not wipe the region: painting starts after a short drag.
  if(gesture.key==='paint'&&!gesture.armed){if(Math.abs(view.start+x*view.span-gesture.origin)<gesture.tolerance*.5)return;gesture.armed=true;}
  if(w.edit){w.edit(gesture.ball,gesture,view.start+x*view.span);w.refresh();}
  else{editSampleSelection(gesture.ball,gesture,view.start+x*view.span);uiUpdates.sampler(v);}
 });
 const end=e=>{
  if(ignored.delete(e.pointerId)){if(!touches.size&&!ignored.size)ended=false;return;}
  if(touches.has(e.pointerId)){
   // Lifting either finger ends the pinch; the one that is left does nothing
   // more, so the view cannot slip as the hand comes off.
   const pinched=pinch?.fingers===2;touches.delete(e.pointerId);
   if(pinched){for(const id of touches.keys())ignored.add(id);touches.clear();}
   ended=ignored.size>0;pinch=null;return;
  }
  if(gesture?.id===e.pointerId){const ball=gesture.ball,pan=gesture.key==='pan'||gesture.key==='paint'&&!gesture.armed;gesture=null;w.gesture=null;if(!pan&&ball===ballState.selectedBall)fitRegion(sampleViewports[ball],source(ball).settings);redraw();}
 };
 for(const name of ['pointerup','pointercancel','lostpointercapture'])hit.addEventListener(name,end);
 // Safari's own page zoom and scrolling never join in.
 for(const name of ['touchstart','touchmove','gesturestart','gesturechange'])hit.addEventListener(name,e=>e.preventDefault(),{passive:false});
 hit.addEventListener('wheel',e=>{
  e.preventDefault();const view=sampleViewports[ballState.selectedBall],x=fraction(e);
  if(e.ctrlKey||Math.abs(e.deltaY)>Math.abs(e.deltaX)&&!e.shiftKey){const span=clamp(view.span*Math.exp(e.deltaY*.004),Math.max(minimum(ballState.selectedBall),.00005),1);zoom(view,view.start+x*(view.span-span),span);}
  else zoom(view,view.start+(e.deltaX||e.deltaY)*view.span*.002,view.span);
  redraw();
 },{passive:false});
}

export { bindSampleWaveGestures, fitRegion };
