// Offline sample analysis, run once when a recording stops or SLICE runs and
// never during playback. One linear pass over short windows keeps even a
// minute-long take to a few milliseconds on the main thread.

// Peak level of each window across all channels.
function windowPeaks(buffer,hop){
 const channels=Array.from({length:buffer.numberOfChannels},(_,ch)=>buffer.getChannelData(ch));
 const count=Math.ceil(buffer.length/hop),peaks=new Float32Array(count);
 for(const data of channels){
  for(let i=0;i<count;i++){
   let peak=peaks[i];const end=Math.min(data.length,(i+1)*hop);
   for(let n=i*hop;n<end;n++){const v=data[n]<0?-data[n]:data[n];if(v>peak)peak=v;}
   peaks[i]=peak;
  }
 }
 return peaks;
}

function quantile(values,q){const sorted=Float32Array.from(values).sort();return sorted[Math.min(sorted.length-1,Math.floor(q*sorted.length))]||0;}

// Frame index where leading silence ends; 0 keeps the whole take. The
// threshold sits just above the take's own noise floor (and never above
// −26 dB of its peak), then walks back through the quiet start of the attack
// and keeps a 12 ms margin, so soft onsets and initial transients survive.
function leadingSilenceFrames(buffer){
 const rate=buffer.sampleRate,hop=Math.max(16,Math.round(rate*.0025));
 const peaks=windowPeaks(buffer,hop);if(!peaks.length)return 0;
 let overall=0;for(const p of peaks)if(p>overall)overall=p;
 if(overall<.00001)return 0;
 const noise=quantile(peaks,.1),threshold=Math.min(overall*.05,Math.max(noise*3,overall*.008));
 let onset=peaks.findIndex(p=>p>threshold);if(onset<=0)return 0;
 const quiet=Math.max(noise*1.6,threshold*.3);
 while(onset>0&&peaks[onset-1]>quiet)onset--;
 const start=onset*hop-Math.round(rate*.012);
 return start>rate*.005?start:0;
}

// The end of a take is never trimmed. makeBuffer(channels,frames,rate) comes
// from the running AudioContext; the untouched buffer returns when no
// leading silence was found.
function trimLeadingSilence(buffer,makeBuffer){
 const start=leadingSilenceFrames(buffer);
 if(!start||start>=buffer.length-1)return buffer;
 const out=makeBuffer(buffer.numberOfChannels,buffer.length-start,buffer.sampleRate);
 for(let ch=0;ch<buffer.numberOfChannels;ch++)out.copyToChannel(buffer.getChannelData(ch).subarray(start),ch);
 return out;
}

// count+1 increasing boundaries in 0…1; slot k plays [b[k], b[k+1]]. The last
// boundary is always 1; the first is 0 or the first onset.
function equalBoundaries(count){return Array.from({length:count+1},(_,i)=>i/count);}

// TRANSIENT: rises of the 5 ms energy envelope (in dB, against the previous
// 15 ms) mark onsets. Clear onsets (≥ 3 dB) are taken strongest first with a
// minimum spacing. If there are fewer than twelve, the longest region is split
// at its strongest smaller rise, or at its middle, until all slots are valid;
// if there are more, only the strongest are kept. Each boundary starts 3 ms
// before its onset so the attack stays in its slot.
function transientBoundaries(buffer,count){
 const rate=buffer.sampleRate,hop=Math.max(16,Math.round(rate*.005)),length=buffer.length;
 const frames=Math.ceil(length/hop);
 if(frames<count*4)return equalBoundaries(count);
 const channels=Array.from({length:buffer.numberOfChannels},(_,ch)=>buffer.getChannelData(ch));
 const level=new Float32Array(frames);let loudest=-Infinity;
 for(let i=0;i<frames;i++){
  let sum=0;const end=Math.min(length,(i+1)*hop);
  for(const data of channels)for(let n=i*hop;n<end;n++)sum+=data[n]*data[n];
  level[i]=10*Math.log10(sum/((end-i*hop)*channels.length)+1e-10);if(level[i]>loudest)loudest=level[i];
 }
 const rise=new Float32Array(frames);
 for(let i=1;i<frames;i++){
  if(level[i]<loudest-45)continue;
  const from=Math.max(0,i-3);let before=0;for(let j=from;j<i;j++)before+=level[j];
  rise[i]=Math.max(0,level[i]-before/(i-from));
 }
 const candidates=[];
 for(let i=1;i<frames-1;i++)if(rise[i]>.5&&rise[i]>=rise[i-1]&&rise[i]>rise[i+1])candidates.push(i);
 const gap=Math.max(2,Math.min(Math.round(.05*rate/hop),Math.floor(frames/(count*2))));
 // The first region starts at the first clear onset, so silence before an
 // untrimmed file's first hit does not take a slot of its own.
 const strong=candidates.filter(i=>rise[i]>=3);
 const cuts=[strong.length&&strong[0]<frames/count?strong[0]:0],far=(i,list)=>list.every(c=>Math.abs(c-i)>=gap)&&frames-i>=gap;
 for(const i of strong.slice().sort((a,b)=>rise[b]-rise[a])){
  if(cuts.length>=count)break;
  if(far(i,cuts))cuts.push(i);
 }
 cuts.sort((a,b)=>a-b);
 while(cuts.length<count){
  const end=k=>k+1<cuts.length?cuts[k+1]:frames;
  let longest=0;
  for(let k=1;k<cuts.length;k++)if(end(k)-cuts[k]>end(longest)-cuts[longest])longest=k;
  const a=cuts[longest],b=end(longest);
  let best=-1;
  for(const i of candidates)if(i-a>=gap&&b-i>=gap&&rise[i]>=1&&(best<0||rise[i]>rise[best]))best=i;
  cuts.splice(longest+1,0,best>=0?best:Math.round((a+b)/2));
 }
 const lead=Math.round(rate*.003),min=2/length,bounds=cuts.map(frame=>Math.max(0,frame*hop-lead)/length);
 bounds.push(1);
 for(let k=1;k<bounds.length;k++)bounds[k]=Math.max(bounds[k],bounds[k-1]+min);
 if(bounds[count]>1)return equalBoundaries(count);
 return bounds;
}

function sliceBoundaries(buffer,method='transient',count=12){
 if(!buffer||buffer.length<count*4)return equalBoundaries(count);
 return method==='equal'?equalBoundaries(count):transientBoundaries(buffer,count);
}

export { leadingSilenceFrames, trimLeadingSilence, sliceBoundaries, equalBoundaries };
