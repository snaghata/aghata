import { brushOf } from '../model/brush.js?h=2a9c62c15b909230';
import { resample } from './stroke-sampling.js?h=a1053f30121f33c1';
import { markerPath, markerDraft, flexMarkerLayers, forgetFlexMarker } from './marker-brush.js?h=f9909ee3811244f5';
import { markerStroke } from './marker-stroke.js?h=b21e9e077d63ba44';

// Brush looks for drawn elements: SOLID, MARKER (the user's scanned thick
// pen line, render/marker-stroke.js) and BUBBLY. Purely visual: it reads the
// element's current points (as physics left them) and returns SVG path
// descriptors. It never writes to the shape, so collision geometry, mass,
// joints and audio are untouched by the brush.
//
// Every random detail is drawn from the element's own seed and anchored to
// arc length along the stroke and to its normal, so edge profiles and
// bubbles stay fixed in the element's own frame while it moves, rotates or
// flexes. Results are cached per element and rebuilt only when the points,
// width, colour or brush change.

function rng(seed){let a=seed>>>0||1;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

const fmt=n=>Math.round(n*10)/10;


function at(r,s){
 const {samples,spacing}=r;if(samples.length===1)return samples[0];
 const f=Math.min(samples.length-1-1e-9,Math.max(0,s/spacing)),i=Math.floor(f),t=f-i,a=samples[i],b=samples[i+1];
 return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,nx:a.nx+(b.nx-a.nx)*t,ny:a.ny+(b.ny-a.ny)*t};
}

function offsetD(r,closed,offset){
 let d='';for(const [j,p] of r.samples.entries()){const o=offset(p.s);d+=`${j?'L':'M'}${fmt(p.x+p.nx*o)} ${fmt(p.y+p.ny*o)}`;}
 return closed?d+'Z':d;
}

function plainD(points,closed){return points.map((p,j)=>`${j?'L':'M'}${p.x} ${p.y}`).join(' ')+(closed?'Z':'');}

// Fixed random parameters per element (seed, brush, width, length bucket).
// Keep only a few recent variants with the owning element. Deleted strokes
// do not leave their random-detail arrays in a process-wide cache.
const params=new WeakMap();
function strandParams(shape,seed,kind,w,total,count){
 let variants=params.get(shape);if(!variants){variants=new Map();params.set(shape,variants);}
 const key=`${seed}|${kind}|${fmt(w)}|${Math.round(total/16)}`;let list=variants.get(key);if(list)return list;
 const r=rng(seed^0x51ed);list=[];
 for(let i=0;i<count;i++)list.push({s:r(),side:r()<.5?-1:1,start:r(),angle:r()*2-1,len:r(),bend:r()*2-1,width:r()});
 if(variants.size>=4)variants.delete(variants.keys().next().value);variants.set(key,list);return list;
}

// Brush layers for one drawn element. `points` already include any wrap
// offset; `fill` is the paint for closed filled elements (or null).
function brushLayers(shape,points,color,fill,extra={}){
 const kind=brushOf(shape),w=Math.max(.5,shape.stroke),closed=Boolean(shape.closed),seed=shape.brushSeed||1;
 const base={'stroke-linecap':'round','stroke-linejoin':'round',...extra};
 const solid=()=>[{tag:'path',attrs:{d:plainD(points,closed),fill:fill||'none',stroke:color,'stroke-width':w,...base,opacity:1}}];
 // Letters keep the exact outline of their font: only the fill, no line.
 if(shape.text&&closed)return [{tag:'path',attrs:{d:plainD(points,true),fill:fill||color,stroke:'none',...extra}}];
 if(kind==='solid'||points.length<2)return solid();
 const layers=[];
 if(fill)layers.push({tag:'path',attrs:{d:plainD(points,true),fill,stroke:'none',...extra}});
 if(kind==='marker'){
  const d=markerPath(points,closed,w,seed);if(!d)return solid();
  layers.push({tag:'path',attrs:{d,fill:color,stroke:'none','fill-rule':'nonzero',...extra}});
  return layers;
 }
 // BUBBLY: the main stroke with small filled circles strewn along both
 // sides; some overlap the stroke, some sit just outside it.
 const r=resample(points,closed,Math.min(14,Math.max(4,w*.7))),total=r.total;
 layers.push({tag:'path',attrs:{d:offsetD(r,closed,()=>0),fill:'none',stroke:color,...base,'stroke-width':fmt(w*.86)}});
 const count=Math.min(400,Math.max(6,Math.round(total/Math.max(1.5,w*.45)))),list=strandParams(shape,seed,'bubbly',w,total,count);let d='';
 for(const b of list){
  const p=at(r,b.s*total),o=b.side*w*(.16+b.start*.5),rad=w*(.1+b.len*.22),x=p.x+p.nx*o,y=p.y+p.ny*o;
  d+=`M${fmt(x-rad)} ${fmt(y)}a${fmt(rad)} ${fmt(rad)} 0 1 0 ${fmt(2*rad)} 0a${fmt(rad)} ${fmt(rad)} 0 1 0 ${fmt(-2*rad)} 0`;
 }
 if(d)layers.push({tag:'path',attrs:{d,fill:color,stroke:'none',...extra}});
 return layers;
}

// Cache per element. A static element reuses its layers as they are. An
// element that only translates or rotates (rigid motion, no flex) reuses
// them through a transform, so the texture rides along without being
// regenerated; only a change of shape (flex, edit) or style rebuilds it.
const cache=new WeakMap();

function farthest(points){let best=0,dist=-1;const o=points[0];for(let i=1;i<points.length;i++){const d=(points[i].x-o.x)**2+(points[i].y-o.y)**2;if(d>dist){dist=d;best=i;}}return best;}

function frameAt(points,index){const o=points[0],r=points[index];if(!o||!r)return null;const dx=r.x-o.x,dy=r.y-o.y,len=Math.hypot(dx,dy);return len<1?null:{ox:o.x,oy:o.y,cos:dx/len,sin:dy/len};}

function localCoords(points,f){const out=new Float64Array(points.length*2);for(let i=0;i<points.length;i++){const dx=points[i].x-f.ox,dy=points[i].y-f.oy;out[2*i]=dx*f.cos+dy*f.sin;out[2*i+1]=-dx*f.sin+dy*f.cos;}return out;}

function cachedBrushLayers(shape,points,color,fill,extra={},deformed=false){
 const kind=brushOf(shape);
 if(kind!=='marker')forgetFlexMarker(shape);
 if(points.length<2)return brushLayers(shape,points,color,fill,extra);
 if(kind==='marker'&&shape.points&&!color.startsWith('url(')){
  const layers=flexMarkerLayers(shape,points,color,fill,extra,deformed);
  if(layers){cache.delete(shape);return layers;}
 }
 const key=`${kind}|${Boolean(markerStroke())}|${shape.brushSeed}|${shape.stroke}|${shape.closed}|${color}|${fill}|${extra.class||''}|${extra.mask||''}|${points.length}`;
 const entries=cache.get(shape)||[];if(!cache.has(shape))cache.set(shape,entries);
 // Masked (erased) elements keep world-space masks, so they never use a transform.
 // SOLID patterns keep their world-space phase, as they always have.
 const rigidAllowed=!extra.mask&&!(kind==='solid'&&color.startsWith('url('));
 for(const entry of entries){
  if(entry.key!==key)continue;
  const f=frameAt(points,entry.ref);if(!f)continue;
  const old=entry.local;let same=true;
  for(let i=0;i<points.length;i++){
   const dx=points[i].x-f.ox,dy=points[i].y-f.oy;
   if(Math.abs(dx*f.cos+dy*f.sin-old[2*i])>.05||Math.abs(-dx*f.sin+dy*f.cos-old[2*i+1])>.05){same=false;break;}
  }
  if(!same)continue;
  const g=entry.frame,a=f.cos*g.cos+f.sin*g.sin,b=f.sin*g.cos-f.cos*g.sin,e=f.ox-(a*g.ox-b*g.oy),h=f.oy-(b*g.ox+a*g.oy);
  if(Math.abs(b)<1e-9&&Math.abs(a-1)<1e-9&&Math.abs(e)<1e-6&&Math.abs(h)<1e-6)return entry.layers;
  if(!rigidAllowed)continue;
  const transform=`matrix(${a.toFixed(6)} ${b.toFixed(6)} ${(-b).toFixed(6)} ${a.toFixed(6)} ${e.toFixed(3)} ${h.toFixed(3)})`;
  return entry.layers.map(layer=>({tag:layer.tag,attrs:{...layer.attrs,transform}}));
 }
 const ref=farthest(points),frame=frameAt(points,ref),layers=brushLayers(shape,points,color,fill,extra);
 if(frame){const entry={key,ref,frame,local:localCoords(points,frame),layers};
  // Unmasked warp copies share one rigid entry. Retaining past flexible
  // shapes of the same style costs large SVG strings and rarely reuses them.
  const previous=entries.findIndex(item=>item.key===key);
  if(previous>=0)entries.splice(previous,1);
  entries.unshift(entry);if(entries.length>4)entries.length=4;}
 return layers;
}

// Layers of the element that is being drawn right now. `pen`: its points are
// only ever added to the end (pen and filled pen).
function draftLayers(shape,color,filled,pen){
 const points=shape.points,fill=filled?color:null;
 if(!pen||brushOf(shape)!=='marker'||!markerStroke()||points.length<3)return cachedBrushLayers(shape,points,color,fill);
 const line=markerDraft(shape,points,color),layers=[];
 if(fill)layers.push({tag:'path',attrs:{d:plainD(points,true),fill,stroke:'none'}});
 if(line)layers.push(line);
 const closing=shape.closed?markerPath([points.at(-1),points[0]],false,Math.max(.5,shape.stroke),shape.brushSeed||1):null;
 if(closing)layers.push({tag:'path',attrs:{d:closing,fill:color,stroke:'none','fill-rule':'nonzero'}});
 return layers;
}

export { draftLayers, brushLayers, cachedBrushLayers };
