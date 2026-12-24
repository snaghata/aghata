import { audioRuntime, resumeAudio, setCaptureSession } from './context.js?h=c35d209509450bc6';
import { setBallSample } from './sample-files.js?h=f4a15fdd787a1862';
import { sampleWorkletPromise, sampleWorkletReady } from './sampler.js?h=53ac6f45b22d77d7';
import { trimLeadingSilence } from './sample-analysis.js?h=cccdc903a1b9f184';
import { decodeSampleBytes } from './wav.js?h=d71b0d9e1fb84ec1';
import { audioEvents } from '../core/bridge.js?h=680d3db0c957a147';

let recording=null;
// A forgotten recording would fill the iPad's memory (about 11.5 MB a minute).
const MAX_RECORDING_MS=180000;

const microphone=()=>navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});

// If iOS still finds the session unsuitable, let the browser choose it.
async function openMicrophone(){
 setCaptureSession(true);
 try{return await microphone();}
 catch(error){if(error?.name!=='InvalidStateError')throw error;setCaptureSession(true,'auto');return microphone();}
}

// target(buffer) receives the finished recording instead of the ball's
// sampler (DRUM records into its selected slot).
async function startSampleRecording(ball,target=null){
 if(recording)return;
 const context=resumeAudio();
 if(!context||!navigator.mediaDevices?.getUserMedia){audioEvents.status('Microphone requires HTTPS or localhost');return;}
 const session={ball,target,status:'requesting',chunks:[],stream:null,recordedName:'recording-'+new Date().toISOString().replace(/[:.]/g,'-')+'.wav'};
 recording=session;audioEvents.recordingChanged();
 try{
  const stream=await openMicrophone();
  session.stream=stream;
  if(recording!==session){stream.getTracks().forEach(track=>track.stop());return;}
  await context.resume();
  if(sampleWorkletPromise)await sampleWorkletPromise;
  if(recording!==session)return;
  if(sampleWorkletReady){
   const input=context.createMediaStreamSource(stream),recorder=new AudioWorkletNode(context,'aghata-mic',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]}),mute=context.createGain();
   mute.gain.value=0;input.connect(recorder).connect(mute).connect(context.destination);
   session.input=input;session.processor=recorder;session.mute=mute;
   recorder.onprocessorerror=()=>finishSampleRecording(session,null,Error('Recording processor failed'));
   recorder.port.onmessage=e=>{
    if(recording!==session)return;
    if(e.data.channels)session.chunks.push(e.data.channels);
    if(e.data.done){
     try{
      const channels=session.chunks[0]?.length||1,frames=session.chunks.reduce((sum,c)=>sum+c[0].length,0);
      if(!frames)throw Error('No audio recorded');
      const buffer=context.createBuffer(channels,frames,context.sampleRate);let offset=0;
      for(const chunk of session.chunks){for(let ch=0;ch<channels;ch++)buffer.copyToChannel(chunk[ch],ch,offset);offset+=chunk[0].length;}
      finishSampleRecording(session,buffer);
     }catch(error){finishSampleRecording(session,null,error);}
    }
   };
  }else{
   if(typeof MediaRecorder==='undefined')throw Error('Recording unavailable');
   const type=['audio/mp4','audio/webm;codecs=opus','audio/webm'].find(t=>MediaRecorder.isTypeSupported?.(t));
   const recorder=type?new MediaRecorder(stream,{mimeType:type}):new MediaRecorder(stream);
   session.recorder=recorder;
   recorder.ondataavailable=e=>{if(recording===session&&e.data.size)session.chunks.push(e.data);};
   recorder.onstop=async()=>{
    clearTimeout(session.stopTimer);session.stream?.getTracks().forEach(track=>track.stop());
    try{const bytes=await new Blob(session.chunks,{type:recorder.mimeType}).arrayBuffer();finishSampleRecording(session,await decodeSampleBytes(bytes));}
    catch(error){finishSampleRecording(session,null,error);}
   };
   recorder.onerror=e=>finishSampleRecording(session,null,e.error||Error('Recording failed'));
   recorder.start();
  }
  session.status='recording';audioEvents.recordingChanged();
  session.limitTimer=setTimeout(()=>{if(recording===session)stopSampleRecording();},MAX_RECORDING_MS);
 }catch(error){finishSampleRecording(session,null,error);}
}

function finishSampleRecording(session,buffer,error){
 clearTimeout(session.stopTimer);clearTimeout(session.limitTimer);
 session.stream?.getTracks().forEach(track=>track.stop());
 if(session.processor){session.processor.port.onmessage=null;session.processor.onprocessorerror=null;session.processor.port.close();}
 if(session.recorder){session.recorder.ondataavailable=null;session.recorder.onstop=null;session.recorder.onerror=null;}
 session.chunks.length=0;
 for(const node of [session.input,session.processor,session.mute])try{node?.disconnect();}catch{}
 if(recording!==session)return;
 recording=null;setCaptureSession(false);resumeAudio();
 // Every recording (SAMPLER and DRUM, with or without SLICE) loses its
 // leading silence before it is stored, normalized or sliced.
 if(buffer){try{buffer=trimLeadingSilence(buffer,(channels,frames,rate)=>audioRuntime.context.createBuffer(channels,frames,rate));}catch{}}
 if(buffer&&session.target){Promise.resolve().then(()=>session.target(buffer)).then(()=>{audioEvents.instrumentChanged();},error=>audioEvents.status(error?.message||'could not store recording'));}
 else if(buffer){setBallSample(session.ball,buffer,session.recordedName);audioEvents.status('recorded and normalized');}
 else audioEvents.status(error?.message||'Recording cancelled');
 audioEvents.instrumentChanged();audioEvents.recordingChanged();
}

function stopSampleRecording(){
 const session=recording;if(!session)return;
 if(session.status==='requesting'){finishSampleRecording(session,null);return;}
 if(session.status!=='recording')return;
 session.status='stopping';audioEvents.recordingChanged();
 session.stopTimer=setTimeout(()=>finishSampleRecording(session,null,Error('Recording did not finish')),10000);
 try{if(session.processor)session.processor.port.postMessage({stop:true});else session.recorder.stop();}
 catch(error){finishSampleRecording(session,null,error);}
}

export { recording, startSampleRecording, finishSampleRecording, stopSampleRecording };
