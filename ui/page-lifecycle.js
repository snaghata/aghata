import { silence } from '../audio/engine.js?h=d755aa4c3ed2c652';
import { resumeAudio, audioRuntime, wakeOutput, markOutputStale } from '../audio/context.js?h=c35d209509450bc6';
import { recording, stopSampleRecording } from '../audio/recording.js?h=96644146fd1b4206';
import { sceneEvents, uiActions } from '../core/bridge.js?h=680d3db0c957a147';
import { autosaveClosing } from '../storage/autosave.js?h=14dab9de8baefb09';

// The page's frame loop stops in the background, so nothing would end a held
// note. Leaving the app silences it, keeps the recording made so far and saves
// the project. Playback continues when the app is shown again.
function leavePage(){
 uiActions.stopKeyNotes?.();sceneEvents.releaseAllPlayheads?.();silence();
 if(recording?.status==='recording')stopSampleRecording();
 autosaveClosing();
}

function bindPageLifecycle(){
 document.addEventListener('visibilitychange',()=>{if(document.hidden)leavePage();else if(audioRuntime.context){markOutputStale();resumeAudio();}});
 for(const type of ['pointerup','touchend','click'])window.addEventListener(type,wakeOutput,{capture:true,passive:true});
 window.addEventListener('pagehide',leavePage);
}

export { bindPageLifecycle };
