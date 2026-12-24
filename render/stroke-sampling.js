// Evenly spaced samples along the polyline with arc length s and unit normal.
function resample(points,closed,spacing,maxCount=600,trackMaterial=false){
 const pts=closed&&points.length>2?[...points,points[0]]:points,segs=[];let total=0;
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],len=Math.hypot(b.x-a.x,b.y-a.y);if(len>1e-6){segs.push({a,b,len,start:total,index:i-1});total+=len;}}
 if(!segs.length)return {samples:[{x:points[0].x,y:points[0].y,s:0,nx:0,ny:-1}],total:0,spacing};
 const step=Math.max(spacing,total/maxCount),count=Math.max(1,Math.round(total/step)),samples=[];let k=0;
 for(let j=0;j<=count;j++){
  const s=total*j/count;while(k<segs.length-1&&segs[k].start+segs[k].len<s)k++;
  const g=segs[k],t=Math.min(1,Math.max(0,(s-g.start)/g.len));const sample={x:g.a.x+(g.b.x-g.a.x)*t,y:g.a.y+(g.b.y-g.a.y)*t,s};
  if(trackMaterial){sample.a=g.index;sample.b=(g.index+1)%points.length;sample.t=t;}
  samples.push(sample);
 }
 for(let j=0;j<samples.length;j++){
  const last=samples.length-1,p=samples[closed?(j-1+last)%last:Math.max(0,j-1)],q=samples[closed?(j+1)%last:Math.min(last,j+1)];
  let tx=q.x-p.x,ty=q.y-p.y;const d=Math.hypot(tx,ty)||1;tx/=d;ty/=d;samples[j].nx=-ty;samples[j].ny=tx;
 }
 return {samples,total,spacing:total/count};
}


export { resample };
