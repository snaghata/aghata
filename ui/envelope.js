import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { awaken } from './controls.js?h=814169bd6dd020c0';
import { xy } from './coordinates.js?h=5eb520c557ca7699';
import { svg } from './svg.js?h=02bc7a6934c5b6a0';

function adsrPath(points,b){const p=points.map(q=>({x:b.x+q.x*b.w,y:b.y+b.h-q.y*b.h})),[a,peak,sustain,release,end]=p;const dx=sustain.x-peak.x,rx=end.x-release.x;return `M${a.x} ${a.y} L${peak.x} ${peak.y} C${peak.x+dx/3} ${sustain.y} ${peak.x+2*dx/3} ${sustain.y} ${sustain.x} ${sustain.y} L${release.x} ${release.y} C${release.x+rx/3} ${end.y} ${release.x+2*rx/3} ${end.y} ${end.x} ${end.y}`;}

// The five handles of an ADSR editor (synth, sampler, drum sound and octave).
// The first one is the fixed start. A press takes the nearest handle within
// REACH and moves it from where it is, so it never jumps under the pointer.
// `origin` is the place of the panel's own coordinates in the view.
const HANDLE=11.5,REACH=40;

function bindEnvelope(v,{path,dots,bounds,origin={x:0,y:0},label,panel,edit}){
 const editor={path,dots,bounds,origin,hits:[]};let grab=null;
 const spot=dot=>({x:Number(dot.getAttribute('cx'))+origin.x,y:Number(dot.getAttribute('cy'))+origin.y});
 dots.forEach((dot,i)=>{
  dot.setAttribute('rx',HANDLE);dot.setAttribute('ry',HANDLE);const at=spot(dot);
  const h=svg('circle',{cx:at.x,cy:at.y,r:REACH,class:'hit drag-hit',role:'slider','aria-label':`${label} point ${i+1}`});
  h.dataset[panel]='true';if(!i)h.style.pointerEvents='none';v.hits.append(h);editor.hits.push(h);
  h.addEventListener('pointerdown',e=>{
   e.preventDefault();awaken();if(grab)return;const p=xy(e,v);let nearest=Infinity;
   dots.forEach((other,k)=>{const q=spot(other),distance=Math.hypot(p.x-q.x,p.y-q.y);if(k&&distance<nearest){nearest=distance;grab={id:e.pointerId,index:k,ball:ballState.selectedBall,dx:q.x-p.x,dy:q.y-p.y};}});
   h.setPointerCapture(e.pointerId);
  });
  h.addEventListener('pointermove',e=>{
   if(grab?.id!==e.pointerId||grab.ball!==ballState.selectedBall)return;const p=xy(e,v);
   edit(grab.index,(p.x+grab.dx-origin.x-bounds.x)/bounds.w,(bounds.y+bounds.h-(p.y+grab.dy-origin.y))/bounds.h);
  });
  const end=e=>{if(grab?.id===e.pointerId)grab=null;};for(const type of ['pointerup','pointercancel','lostpointercapture'])h.addEventListener(type,end);
 });
 return editor;
}

function drawEnvelope({path,dots,hits,bounds:b,origin},points){
 dots.forEach((dot,i)=>{const x=b.x+points[i].x*b.w,y=b.y+b.h-points[i].y*b.h;dot.setAttribute('cx',x);dot.setAttribute('cy',y);hits[i].setAttribute('cx',x+origin.x);hits[i].setAttribute('cy',y+origin.y);});
 path.setAttribute('d',adsrPath(points,b));
}

export { bindEnvelope, drawEnvelope };
