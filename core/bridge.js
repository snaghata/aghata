
const transport={
 running:false
};

// Installed in main before the first simulation step or user gesture.
// noteOn returns an opaque voice handle; physics only retains/releases it.
const music = { noteOn:null, noteOff:null, setContactGain:null, setPitchBend:null, silenceBall:null, turtleSound:null, setBallVolume:null, setDelaySend:null };
const uiUpdates = {};
const uiActions = {};
const sceneEvents = {};
const audioEvents = {};
const audioTelemetry = {};

// balls: a ball moved outside physics (drag while stopped); redrawn next frame.
const changes = { field:true, balls:false };

function setTransportRunning(running){
 transport.running=Boolean(running);
 if(!transport.running)sceneEvents.releaseAllPlayheads();
}

export { setTransportRunning, transport, music, uiUpdates, uiActions, sceneEvents, audioEvents, audioTelemetry, changes };
