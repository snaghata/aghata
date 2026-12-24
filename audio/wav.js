import { audioRuntime, resumeAudio } from './context.js?h=c35d209509450bc6';
import { clamp } from '../core/constants.js?h=cac072f25f71f353';

function normalizeSample(buffer){
 let peak=0;
 for(let ch=0;ch<buffer.numberOfChannels;ch++){
  const data=buffer.getChannelData(ch);for(const n of data)peak=Math.max(peak,Math.abs(n));
 }
 if(peak>.00001){
  const gain=.96/peak;
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
   const data=buffer.getChannelData(ch);for(let i=0;i<data.length;i++)data[i]*=gain;
  }
 }
 return buffer;
}

// PCM WAV is used for project portability, preset storage and sample export.
function sampleWav(buffer){
 const channels=buffer.numberOfChannels,frames=buffer.length,dataSize=frames*channels*3,bytes=new ArrayBuffer(44+dataSize+(dataSize%2)),view=new DataView(bytes);
 const str=(at,s)=>{for(let i=0;i<s.length;i++)view.setUint8(at+i,s.charCodeAt(i));};
 str(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');view.setUint32(16,16,true);
 view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,buffer.sampleRate,true);
 view.setUint32(28,buffer.sampleRate*channels*3,true);view.setUint16(32,channels*3,true);view.setUint16(34,24,true);
 str(36,'data');view.setUint32(40,frames*channels*3,true);
 const data=Array.from({length:channels},(_,ch)=>buffer.getChannelData(ch));
 for(let i=0;i<frames;i++)for(let ch=0;ch<channels;ch++){
  const value=Math.round(clamp(data[ch][i],-1,1)*8388607),at=44+(i*channels+ch)*3;
  view.setUint8(at,value&255);view.setUint8(at+1,(value>>8)&255);view.setUint8(at+2,(value>>16)&255);
 }
 return bytes;
}

function bytesToBase64(bytes){
 const data=new Uint8Array(bytes),chunks=[];
 // A multiple of three avoids padding in the middle of the result.
 for(let i=0;i<data.length;i+=32766)chunks.push(btoa(String.fromCharCode(...data.subarray(i,i+32766))));
 return chunks.join('');
}

function base64ToBytes(value){
 const input=/[\t\n\f\r ]/.test(value)?value.replace(/[\t\n\f\r ]/g,''):value;
 const padding=input.endsWith('==')?2:input.endsWith('=')?1:0;
 if(input.indexOf('=')>=0&&input.indexOf('=')!==input.length-padding)throw Error('Invalid base64');
 const data=new Uint8Array(Math.floor(input.length*3/4)-padding);
 let offset=0;
 for(let i=0;i<input.length;i+=32768){
  const raw=atob(input.slice(i,i+32768));
  for(let j=0;j<raw.length;j++)data[offset++]=raw.charCodeAt(j);
 }
 return data.buffer;
}

// Before the first touch there is no audio context, and iPadOS must not get
// one yet: a sound loaded at start is decoded without it.
async function decodeSampleBytes(bytes){
 const context=audioRuntime.context?resumeAudio():new OfflineAudioContext(1,1,44100);if(!context)throw Error('Audio unavailable');
 return context.decodeAudioData(bytes.slice(0)).catch(()=>decodePcmWave(context,bytes));
}

function decodePcmWave(context,bytes){
 const data=new DataView(bytes),id=offset=>String.fromCharCode(data.getUint8(offset),data.getUint8(offset+1),data.getUint8(offset+2),data.getUint8(offset+3));
 if(data.byteLength<12||id(0)!=='RIFF'||id(8)!=='WAVE')throw Error('Invalid WAV');
 let format=null,pcm=null;
 for(let offset=12;offset+8<=data.byteLength;){
  const name=id(offset),size=data.getUint32(offset+4,true),start=offset+8,end=start+size;if(end>data.byteLength)throw Error('Truncated WAV');
  if(name==='fmt '&&size>=16){format={type:data.getUint16(start,true),channels:data.getUint16(start+2,true),rate:data.getUint32(start+4,true),alignment:data.getUint16(start+12,true),bits:data.getUint16(start+14,true)};if(format.type===0xfffe&&size>=40)format.type=data.getUint16(start+24,true);}
  if(name==='data')pcm={start,size};offset=end+(size&1);
 }
 if(!format||!pcm||format.type!==1||!format.channels||!format.rate||![8,16,24,32].includes(format.bits)||format.alignment!==format.channels*format.bits/8)throw Error('Unsupported WAV format');
 const frames=Math.floor(pcm.size/format.alignment),buffer=context.createBuffer(format.channels,frames,format.rate),width=format.bits/8;
 for(let ch=0;ch<format.channels;ch++){
  const output=buffer.getChannelData(ch);
  for(let i=0;i<frames;i++){
   const offset=pcm.start+i*format.alignment+ch*width;let value;
   if(width===1)value=(data.getUint8(offset)-128)/128;
   else if(width===2)value=data.getInt16(offset,true)/32768;
   else if(width===3){const raw=data.getUint8(offset)|(data.getUint8(offset+1)<<8)|(data.getUint8(offset+2)<<16);value=(raw<<8>>8)/8388608;}
   else value=data.getInt32(offset,true)/2147483648;
   output[i]=value;
  }
 }
 return buffer;
}

export { normalizeSample, sampleWav, bytesToBase64, base64ToBytes, decodeSampleBytes, decodePcmWave };
