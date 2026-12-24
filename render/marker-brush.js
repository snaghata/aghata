import { markerStroke } from './marker-stroke.js?h=b21e9e077d63ba44';
import { resample } from './stroke-sampling.js?h=a1053f30121f33c1';

// The full scan resolution and the absolute arc-length repeat are the same
// for ordinary strokes and the prepared flexible sections.
const NATIVE=10,SECTION_LENGTH=36,MAX_SECTIONS=80,MAX_ERROR=.4;
const fmt=n=>Math.round(n*10)/10;

function markerProfile(points,closed,w,seed,material=false,from=0){
 const pen=markerStroke();if(!pen)return null;
 const rows=pen.rows,n=rows.length,d=Math.min(w,NATIVE),extra=(w-d)/2,unit=pen.step*d;
 const r=resample(points,closed,Math.max(.5,d*.1),2400,material),total=r.total;if(total<1)return null;
 const lo=Math.min(Math.floor(n/4),Math.ceil(1.5/pen.step)),span=n-1-2*lo;
 const flip=seed&1?-1:1,phase=(seed>>>1)%(2*span);
 const across=v=>((v<0?(v+.5)*d-w/2:(v-.5)*d+w/2))*flip;
 let radius=w/2;
 const rowAt=p=>{
  let f=(phase+(closed?Math.min(p.s,total-p.s):p.s+from)/unit)%(2*span);
  if(f>span)f=2*span-f;f+=lo;
  const i=Math.min(n-2,Math.floor(f)),a=rows[i],b=rows[i+1],u=f-i,near=rows[Math.round(f)];
  const left=across(a[0]+(b[0]-a[0])*u),right=across(a[1]+(b[1]-a[1])*u),gaps=[];
  for(let k=2;k<near.length;k+=2){
   const g0=near[k],g1=near[k+1];if((g0<0)!==(g1<0)&&extra>0)continue;
   gaps.push(across(g0),across(g1));
  }
  if(material){radius=Math.max(radius,Math.abs(left),Math.abs(right));for(const gap of gaps)radius=Math.max(radius,Math.abs(gap));}
  return {left,right,gaps};
 };
 const profile=material?r.samples.map(rowAt):null;
 return {samples:r.samples,profile,rowAt,spacing:r.spacing,total,radius,closed};
}

function sectionPath(plan,samples,first,last,closedBody=false){
 const {profile,closed}=plan,left=[],right=[],cuts=[];let previousRow=null;
 const pt=(p,o)=>`${fmt(p.x+p.nx*o)} ${fmt(p.y+p.ny*o)}`;
 for(let j=first;j<=last;j++){
  const sample=samples[j],row=profile?profile[j]:plan.rowAt(sample);
  left.push(pt(sample,row.left));right.push(pt(sample,row.right));
  if(previousRow&&!(closed&&j===samples.length-1)){
   const prev=samples[j-1],gaps=previousRow.gaps;
   for(let k=0;k<gaps.length;k+=2){
    const a=gaps[k],b=gaps[k+1];cuts.push(`M${pt(prev,a)}L${pt(prev,b)}L${pt(sample,b)}L${pt(sample,a)}Z`);
   }
  }
  previousRow=row;
 }
 const body=closedBody?`M${left.join('L')}ZM${right.reverse().join('L')}Z`:`M${left.join('L')}L${right.reverse().join('L')}Z`;
 return body+cuts.join('');
}

function markerPath(points,closed,w,seed,from=0){
 const plan=markerProfile(points,closed,w,seed,false,from);if(!plan)return null;
 return sectionPath(plan,plan.samples,0,plan.samples.length-(closed?2:1),closed);
}

// A stroke being drawn only grows at its end. Finished pieces keep their
// path, so a frame costs the same however long the stroke already is; the
// whole line is built once, when the stroke is done.
const drafts=new WeakMap(),PIECE=32;
function markerDraft(shape,points,color){
 const w=Math.max(.5,shape.stroke),seed=shape.brushSeed||1;
 let draft=drafts.get(shape);
 if(!draft||draft.w!==w||draft.start>=points.length||draft.pieces.some(piece=>points[piece.index]!==piece.point)){draft={w,start:0,length:0,pieces:[]};drafts.set(shape,draft);}
 const piece=(first,last)=>markerPath(points.slice(first,last+1),false,w,seed,draft.length);
 while(points.length-1-draft.start>=PIECE+1){
  // Neighbours share one segment, so no seam opens between them.
  const last=draft.start+PIECE,d=piece(draft.start,last);
  draft.pieces.push({index:last,point:points[last],node:d?{tag:'path',attrs:{d}}:null});
  for(let i=draft.start;i<last-1;i++)draft.length+=Math.hypot(points[i+1].x-points[i].x,points[i+1].y-points[i].y);
  draft.start=last-1;
 }
 const tail=piece(draft.start,points.length-1),children=draft.pieces.map(p=>p.node).filter(Boolean);
 if(tail)children.push({tag:'path',attrs:{d:tail}});
 return children.length?{tag:'g',attrs:{fill:color,stroke:'none','fill-rule':'nonzero'},children}:null;
}

// A flexible stroke keeps its original scan rows anchored to the rest
// material. Short overlapping sections carry immutable high-detail paths.
// A section that cannot accurately follow the deformation with an affine
// transform is regenerated locally from the same cached rows. No detail is
// skipped, including on tight bends. The overlap prevents raster seams.
const prepared=new WeakMap();
function prepare(shape){
 const width=Math.max(.5,shape.stroke),closed=Boolean(shape.closed),seed=shape.brushSeed||1;
 const plan=markerProfile(shape.points,closed,width,seed,true);if(!plan)return null;
 const {samples,spacing}=plan,sections=[];
 const stride=Math.max(2,Math.ceil(SECTION_LENGTH/spacing),Math.ceil((samples.length-1)/MAX_SECTIONS));
 for(let start=0;start<samples.length-1;start+=stride){
  const end=Math.min(samples.length-1,start+stride);
  const first=Math.max(0,start-1),last=Math.min(samples.length-1,end+1);
  const d=sectionPath(plan,samples,first,last);
  const o=samples[start],p=samples[end],dx=p.x-o.x,dy=p.y-o.y,length=Math.hypot(dx,dy);
  sections.push({start,end,first,last,d,ux:length?dx/length:0,uy:length?dy/length:0,length,node:{tag:'path',attrs:{d}}});
 }
 return {rest:shape.points,length:shape.points.length,width,closed,seed,plan,sections,
  live:samples.map(p=>({x:p.x,y:p.y,nx:p.nx,ny:p.ny})),coords:new Float64Array(shape.points.length*2).fill(NaN),
  group:{tag:'g',attrs:{},children:sections.map(section=>section.node)}};
}

function updateSamples(entry,points){
 let changed=false;
 for(let i=0;i<points.length;i++){
  const {x,y}=points[i];if(entry.coords[i*2]!==x||entry.coords[i*2+1]!==y)changed=true;
  entry.coords[i*2]=x;entry.coords[i*2+1]=y;
 }
 if(!changed)return false;
 const {samples}=entry.plan,{live,closed}=entry,last=live.length-1;
 for(let i=0;i<live.length;i++){
  const r=samples[i],a=points[r.a],b=points[r.b],p=live[i];
  p.x=a.x+(b.x-a.x)*r.t;p.y=a.y+(b.y-a.y)*r.t;
 }
 for(let i=0;i<live.length;i++){
  const p=live[closed?(i-1+last)%last:Math.max(0,i-1)],q=live[closed?(i+1)%last:Math.min(last,i+1)];
  const dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy)||1;
  live[i].nx=-dy/len;live[i].ny=dx/len;
 }
 return true;
}

function sectionTransform(entry,section){
 if(section.length<.01)return null;
 const {samples,radius}=entry.plan,{live}=entry;
 const o=samples[section.start],p=live[section.start],q=live[section.end];
 const dx=q.x-p.x,dy=q.y-p.y,length=Math.hypot(dx,dy);
 if(length<.01)return null;
 const ux=dx/length,uy=dy/length,scale=length/section.length,rx=section.ux,ry=section.uy;
 const a=ux*scale*rx+uy*ry,b=uy*scale*rx-ux*ry,c=ux*scale*ry-uy*rx,d=uy*scale*ry+ux*rx;
 const e=p.x-a*o.x-c*o.y,f=p.y-b*o.x-d*o.y;
 // Check both sides of every scan row, including its overlap. Bounding the
 // centre and normal error also bounds all the scan's gaps between them.
 for(let i=section.first;i<=section.last;i++){
  const r=samples[i],t=live[i];
  const ex=a*r.x+c*r.y+e-t.x,ey=b*r.x+d*r.y+f-t.y;
  const nx=a*r.nx+c*r.ny-t.nx,ny=b*r.nx+d*r.ny-t.ny;
  if(Math.abs(ex)+radius*Math.abs(nx)>MAX_ERROR||Math.abs(ey)+radius*Math.abs(ny)>MAX_ERROR)return null;
 }
 return `matrix(${a.toFixed(7)} ${b.toFixed(7)} ${c.toFixed(7)} ${d.toFixed(7)} ${e.toFixed(4)} ${f.toFixed(4)})`;
}

function flexMarkerLayers(shape,points,color,fill,extra,deformed){
 // Keep ordinary drawing, immobile shapes and toolbar previews on the
 // existing one-path renderer. Keep the prepared plan for the next flex;
 // do not leave tens of live SVG children on a settled shape.
 let entry=prepared.get(shape);
 const invalid=entry&&(entry.rest!==shape.points||entry.length!==shape.points.length||entry.width!==Math.max(.5,shape.stroke)||entry.closed!==Boolean(shape.closed)||entry.seed!==(shape.brushSeed||1));
 if(invalid){prepared.delete(shape);entry=null;}
 if(!deformed)return null;
 if(!entry){
  if(points.length!==shape.points.length)return null;
  entry=prepare(shape);if(!entry)return null;
  prepared.set(shape,entry);
 }
 if(updateSamples(entry,points))for(const section of entry.sections){
  const transform=sectionTransform(entry,section),attrs=section.node.attrs;
  if(transform){attrs.d=section.d;attrs.transform=transform;}
  else{attrs.d=sectionPath(entry.plan,entry.live,section.first,section.last);delete attrs.transform;}
 }
 entry.group.attrs={fill:color,stroke:'none','fill-rule':'nonzero',...extra};
 const layers=[];
 if(fill){const d=points.map((p,i)=>`${i?'L':'M'}${p.x} ${p.y}`).join(' ')+'Z';layers.push({tag:'path',attrs:{d,fill,stroke:'none',...extra}});}
 layers.push(entry.group);return layers;
}

function forgetFlexMarker(shape){prepared.delete(shape);}

export { markerPath, markerDraft, flexMarkerLayers, forgetFlexMarker };
