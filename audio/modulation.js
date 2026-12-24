// Modulation of a voice (LFO, envelope, noise, pitch bend). A connected
// input makes the browser compute that parameter for every sample, even when
// the amount is zero: twelve notes took 2.6 times the work of the same sound
// without it. A route is therefore connected to its targets only once its
// amount leaves zero, and until then the sources run into a silent sink so
// that they keep their phase and stop on time.
const waiting=new WeakMap();

function restSource(context,voice,source){
 if(!voice.rest){voice.rest=context.createGain();voice.rest.gain.value=0;voice.rest.connect(voice.output);voice.nodes.push(voice.rest);}
 source.connect(voice.rest);
}

function modulate(context,voice,source,amount,...targets){
 const gain=context.createGain();gain.gain.value=amount;source.connect(gain);voice.nodes.push(gain);
 waiting.set(gain,targets);openRoute(gain,amount);return gain;
}

// Call before setting an amount; the gain is still zero, so nothing clicks.
function openRoute(node,amount){
 const targets=amount?waiting.get(node):null;if(!targets)return;
 waiting.delete(node);for(const target of targets)node.connect(target);
}

// A source that reaches its targets directly (pitch bend).
function holdRoute(node,value,...targets){waiting.set(node,targets);openRoute(node,value);}

export { restSource, modulate, openRoute, holdRoute };
