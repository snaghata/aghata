
const voicePool=[[],[],[]];

const bendTargets=[0,0,0];

// iOS 17+: an instrument plays like a music app, so the iPhone's silent
// switch does not mute it (the default web audio session is 'ambient').
// iOS refuses the microphone while the type is 'playback', so REC switches
// it with setCaptureSession and nothing sets it back while recording.
let captureSession=false;
function setSessionType(type){try{if(navigator.audioSession&&navigator.audioSession.type!==type)navigator.audioSession.type=type;}catch{}}
function playbackSession(){if(!captureSession)setSessionType('playback');}
function setCaptureSession(active,type='play-and-record'){captureSession=active;if(!active)outputStale=true;setSessionType(active?type:'playback');}

function resumeAudio(){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;playbackSession();if(!audioRuntime.context){audioRuntime.context=new C();onAudioCreated(audioRuntime.context);}if(audioRuntime.context.state==='suspended'||audioRuntime.context.state==='interrupted')audioRuntime.context.resume().catch(()=>{});return audioRuntime.context;}

// iPadOS lets sound start only when a touch ends, so a resume on pointerdown
// alone can be ignored. Its Web Audio output can also stay disconnected from
// the headphones or speaker (seen on an iPad 9: context running, output
// latency under 2 ms, silence, while an <audio> element was audible). Playing
// a moment of silence through an element makes iOS reopen the output.
const SILENCE='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
let outputStale=true,silentPlayer=null;
function markOutputStale(){outputStale=true;}
function silentWav(){
 // 0.1 s of 16-bit mono at 44.1 kHz: the 44-byte header above, then zeros.
 const header=Uint8Array.from(atob(SILENCE.split(',')[1]),c=>c.charCodeAt(0)),bytes=new Uint8Array(44+8820),view=new DataView(bytes.buffer);
 bytes.set(header);view.setUint32(4,bytes.length-8,true);view.setUint32(40,8820,true);return URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}));
}
function wakeOutput(){
 const context=audioRuntime.context;if(!context||captureSession)return;
 if(context.state!=='running')resumeAudio();
 if(!navigator.audioSession)return;
 const disconnected=context.state==='running'&&context.outputLatency>0&&context.outputLatency<.004;
 if(!outputStale&&!disconnected)return;
 silentPlayer??=new Audio(silentWav());if(!silentPlayer.paused)return;
 outputStale=false;silentPlayer.play().catch(()=>{outputStale=true;});
}

const audioRuntime={context:null,activeVoiceCount:0};
let onAudioCreated=()=>{};
function configureAudioStartup(callback){onAudioCreated=callback;}

export { wakeOutput, markOutputStale, setCaptureSession, voicePool, bendTargets, resumeAudio, audioRuntime, onAudioCreated, configureAudioStartup };
