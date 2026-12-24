// Optional on-device diagnostics: /?diagnostics=1. Bounded rolling data,
// no sampling, DOM creation or timer when disabled. JS heap is Chromium-only.
const enabled=new URLSearchParams(location.search).get('diagnostics')==='1';
const SIZE=300;
const metrics=enabled?['frame','physics','render','steps','voices'].map(()=>new Float64Array(SIZE)):null;
let count=0,lastFrame=null,lastReport=0,panel=null;

function quantile(series,fraction){
 const size=Math.min(count,SIZE);
 if(!size)return 0;
 const values=Array.from(series.subarray(0,size)).sort((a,b)=>a-b);
 return values[Math.min(size-1,Math.floor(size*fraction))];
}

function readDiagnostics(){
 if(!metrics)return null;
 const [frame,physics,render,steps,voices]=metrics;
 return {frames:Math.min(count,SIZE),frameMedian:quantile(frame,.5),frameP95:quantile(frame,.95),frameMax:quantile(frame,1),physicsP95:quantile(physics,.95),renderP95:quantile(render,.95),stepsMax:quantile(steps,1),voicesMax:quantile(voices,1),heapMB:performance.memory?performance.memory.usedJSHeapSize/1048576:null};
}

function recordFrame(t,physics,render,steps,voices){
 if(!metrics)return;
 const index=count%SIZE;
 metrics[0][index]=lastFrame===null?0:t-lastFrame;lastFrame=t;
 metrics[1][index]=physics;metrics[2][index]=render;metrics[3][index]=steps;metrics[4][index]=voices;count++;
 if(t-lastReport<1000)return;
 lastReport=t;
 if(!panel){
  panel=document.createElement('pre');panel.setAttribute('aria-hidden','true');
  panel.style.cssText='position:fixed;right:4px;top:4px;margin:0;padding:5px;background:#000d;color:white;font:11px monospace;z-index:9999;pointer-events:none';
  document.body.append(panel);
 }
 const d=readDiagnostics(),ms=n=>n.toFixed(1);
 panel.textContent=`frame p50/p95/max ${ms(d.frameMedian)}/${ms(d.frameP95)}/${ms(d.frameMax)} ms\nphysics p95 ${ms(d.physicsP95)} ms | render p95 ${ms(d.renderP95)} ms\nsteps max ${d.stepsMax} | voices max ${d.voicesMax}${d.heapMB===null?'':` | JS heap ${ms(d.heapMB)} MB`}`;
}

export { enabled, recordFrame, readDiagnostics };
