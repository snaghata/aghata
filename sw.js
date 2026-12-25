// A release precaches its complete module graph before it can serve offline.
const PREFIX='aghata-svg-trial-';
const RELEASE='36s-joulu';
const CACHE=PREFIX+RELEASE;
const FILES=[
 "./",
 "index.html",
 "manifest.webmanifest",
 "icon.png",
 "sample-processor.js?h=50b840b40ef3c648",
 "app.css?h=3fbcff13b353cf59",
 "core/constants.js?h=cac072f25f71f353",
 "audio/envelope.js?h=7a615115ef94fbcc",
 "audio/drum-kit.js?h=f53f73627fecb76b",
 "audio/context.js?h=c35d209509450bc6",
 "audio/oscillator.js?h=bb458175414a7742",
 "audio/patches.js?h=3fe9c8a8a1a37b76",
 "audio/wav.js?h=9b5c3663a114006f",
 "core/bridge.js?h=680d3db0c957a147",
 "audio/sample-files.js?h=078ae3af66a9ba33",
 "model/scene.js?h=f5fa828e4dc1cbea",
 "audio/modulation.js?h=c9f54d02b3650903",
 "model/preferences.js?h=0aea4a600ef4ce3c",
 "audio/master-bus.js?h=228dadeb1d970a10",
 "audio/drum-filter.js?h=e291812d856652fe",
 "audio/sample-region.js?h=e1e26a0cb5fa6125",
 "audio/sampler.js?h=606b3dcdfc9bfca5",
 "audio/drum.js?h=00f21108828aa206",
 "audio/synth.js?h=1c46ea05a3fc9cec",
 "model/balls.js?h=609e2b69bb179cd8",
 "model/music.js?h=3cbad25649824f06",
 "audio/engine.js?h=88ebcc54be4c89e4",
 "storage/sample-library.js?h=6a1a810813ef8108",
 "storage/drum-kits.js?h=0d0f0891b3bc634a",
 "storage/sounds.js?h=af9ae7a8b26a3a16",
 "storage/presets.js?h=f640f2ada3064be9",
 "model/ball-appearance.js?h=0ff5469020a4ef90",
 "model/timing.js?h=9eebb925a2d246d4",
 "geometry/primitives.js?h=d83686ab54ef48a9",
 "model/ball-size.js?h=627060de06989935",
 "physics/ball-body.js?h=7bbda63c5e1120d1",
 "audio/turtle-sounds.js?h=2b5589efd59c310d",
 "storage/preferences.js?h=7a6f949326b115bf",
 "geometry/routes.js?h=acde7b73df32be02",
 "core/clock.js?h=c7f69338a7e50b35",
 "geometry/deformation.js?h=587ae78c5fa0de7f",
 "geometry/joint-frames.js?h=7c11887084f1ccac",
 "geometry/strokes.js?h=abf440ebc037a1dc",
 "model/collision-flash.js?h=954852af8490c177",
 "physics/playhead-notes.js?h=5df397da5ee2ec47",
 "physics/playhead.js?h=3e5fef22a7f5df21",
 "storage/defaults.js?h=0767dc5002c8aba2",
 "storage/samulis-sounds.js?h=1d8ff28f13174723",
 "storage/start-sounds.js?h=a8d5c82069f38718",
 "core/diagnostics.js?h=970b4265cc948b10",
 "editing/state.js?h=9a2180734713b99e",
 "model/brush.js?h=2a9c62c15b909230",
 "model/history.js?h=e4c4b96dca2cff9c",
 "editing/selection.js?h=218b92acbf94af28",
 "model/sequencer.js?h=657adca1bf33b45c",
 "physics/visual-state.js?h=482f8ce1dc4c2ae4",
 "physics/springs.js?h=653a1414baaf04e5",
 "physics/ball-pairs.js?h=e78c8857b8a9be8d",
 "physics/wall-motion.js?h=9e0be9c209f26965",
 "physics/bat.js?h=55895831d5e653f4",
 "physics/droppings.js?h=96a309a9f9369a1c",
 "physics/gravity.js?h=2792350831be3fef",
 "physics/drawn-contacts.js?h=5ac90dfc8ee0acb6",
 "physics/hit-ball.js?h=1b87bac210cd8fda",
 "physics/delay-send.js?h=f17d06c17a7c3550",
 "physics/magnets.js?h=f5680263ce023458",
 "physics/joints.js?h=5a797aa345703cf2",
 "physics/wall-collisions.js?h=2194c72251fd31c2",
 "physics/simulation.js?h=5845b482ccfe36cf",
 "geometry/cutting.js?h=8c392e7d1bbe14c6",
 "geometry/turtle-metrics.js?h=1157a1e83c238191",
 "model/colors.js?h=9b62c3a22d83895b",
 "physics/turtle.js?h=75b3069db189a8f5",
 "render/stroke-sampling.js?h=a1053f30121f33c1",
 "render/marker-stroke.js?h=b21e9e077d63ba44",
 "render/marker-brush.js?h=f9909ee3811244f5",
 "render/brushes.js?h=8d177d8be4b6292d",
 "ui/svg.js?h=02bc7a6934c5b6a0",
 "render/field.js?h=910b5cfa35a6cbf9",
 "render/turtle.js?h=7d6c346c29fa1aa9",
 "ui/session.js?h=2aaf0cef49ae6621",
 "core/loop.js?h=2468cb527ecfba08",
 "editing/drawing.js?h=d07c23dfaab52e0a",
 "physics/global-play.js?h=0a75110538682232",
 "render/ball-sprites.js?h=babda858a68a8078",
 "render/ball-roll.js?h=8a9a7bb5fbd9ba40",
 "render/ball-webgl.js?h=8ed447978850bc00",
 "render/balls.js?h=2064a346ceb29651",
 "render/sampler-waveform.js?h=5dffc476c90d2d22",
 "editing/route-editor.js?h=74b9770bdd860d92",
 "model/ball-controls.js?h=19f9732d3c6262d8",
 "render/ball-icons.js?h=b4dd48ba21c43b64",
 "ui/coordinates.js?h=5eb520c557ca7699",
 "ui/controls.js?h=814169bd6dd020c0",
 "ui/finger-keyboard.js?h=da019d430e010e75",
 "ui/ball-table.js?h=4b0db9f3fc077175",
 "editing/text.js?h=4a1b9755b8b202b3",
 "editing/parameters.js?h=fa540c6b654215af",
 "storage/projects.js?h=e3a9ded479061ba4",
 "ui/layout-map.js?h=5f2aa777d3e4dade",
 "ui/text-tool.js?h=09cec284b6091b23",
 "ui/tool-cells.js?h=3cfcf5d1b7146ae1",
 "ui/bar-slider.js?h=63bd85aa75daffda",
 "ui/master-panel.js?h=3b8b22c4e2ce5b46",
 "ui/project-menu.js?h=f7681b903d2c5506",
 "ui/tilt.js?h=33c39244c43f269b",
 "ui/common.js?h=3b1d3bf9a8d5c7ad",
 "ui/instrument-selection.js?h=8c7647960e60497c",
 "ui/delay-panel.js?h=313b68c07f817c90",
 "ui/refresh.js?h=1bbbc9b66169ed3d",
 "audio/sample-analysis.js?h=cccdc903a1b9f184",
 "audio/recording.js?h=469858a6cb4b1fcc",
 "audio/parameters.js?h=c4e46bc9e3086816",
 "ui/envelope.js?h=f903ce0ebe917dc7",
 "ui/sampler-gestures.js?h=52502413069c3322",
 "ui/sampler-panel.js?h=42aa0ecda47d087f",
 "audio/preview.js?h=203934c8f22f4f51",
 "storage/sound-transfer.js?h=f591614c3b908005",
 "ui/sound-lists.js?h=68dd6f952282a6af",
 "ui/drum-selection.js?h=e4947e5165778dd1",
 "ui/drum-library-ui.js?h=661d5646c9de5e66",
 "ui-source.js?h=3e06c8e9cdaf10ac",
 "ui/drum-panel.js?h=734620fff3a49451",
 "ui/sequencer.js?h=57a30d4c4f39a8aa",
 "ui/transport-panel.js?h=5a1eb77fc81c0425",
 "storage/sound-backup.js?h=69de8d910f222780",
 "ui/settings.js?h=f86f65933cf734f1",
 "ui/sound-menu.js?h=0a5d1fd21389557c",
 "ui/synth-panel.js?h=f5eb85f1cad24532",
 "render/paper.js?h=6d628d077c81f9bf",
 "ui/theme.js?h=bc4f72ce897b48ba",
 "ui/image-export.js?h=9a76c02976617e16",
 "ui/playhead-controls.js?h=a7cc93515ed2280c",
 "ui/artwork.js?h=a2c47c31bfff902d",
 "physics/field-forces.js?h=99389d7eb85aaf39",
 "editing/field-editor.js?h=5a03d941580c68d6",
 "ui/field-input.js?h=f88b51583812a699",
 "ui/button-text.js?h=c129f69bc0bcdb0c",
 "ui/views.js?h=d44cd29963f8aa3f",
 "storage/autosave.js?h=171cd908a366be3d",
 "ui/page-lifecycle.js?h=91f9b3cabef7ee2f",
 "main.js?v=36s-joulu",
 "assets/kilpikonna/1_Hanta.png",
 "assets/kilpikonna/2_TakaVasen.png",
 "assets/kilpikonna/3_TakaOikea.png",
 "assets/kilpikonna/4_EtuVasen.png",
 "assets/kilpikonna/5_EtuOikea.png",
 "assets/kilpikonna/6_Paa.png",
 "assets/kilpikonna/7_Kilpi.png",
 "assets/kilpikonna/kak.wav",
 "assets/kilpikonna/kave1.wav",
 "assets/kilpikonna/kave2.wav",
 "assets/kilpikonna/kave3.wav",
 "assets/kilpikonna/kave4.wav",
 "assets/kilpikonna/rousk1.wav",
 "assets/kilpikonna/rousk2.wav",
 "assets/kilpikonna/rousk3.wav",
 "assets/kilpikonna/rousk4.wav",
 "assets/kilpikonna/rousk5.wav",
 "assets/brushes/marker.json",
 "assets/fonts/chomsky.json",
 "assets/fonts/fulbo.json",
 "assets/fonts/haas.json",
 "assets/fonts/jakarta.json",
 "assets/fonts/kaiku.json",
 "assets/fonts/pixeloid.json",
 "assets/fonts/playfair.json",
 "assets/fonts/topaz.json",
 "assets/patterns/blue-noise.png",
 "assets/patterns/paper-dark.jpg",
 "assets/patterns/paper.jpg",
 "assets/balls/apple-texture.webp",
 "assets/balls/apple-top.png",
 "assets/balls/apple.png",
 "assets/balls/beach-texture.webp",
 "assets/balls/beach.png",
 "assets/balls/earth-texture.webp",
 "assets/balls/earth.png",
 "assets/balls/fur-texture.webp",
 "assets/balls/fur.png",
 "assets/balls/glass-texture.webp",
 "assets/balls/glass.png",
 "assets/balls/joulu-texture.webp",
 "assets/balls/joulu-top.png",
 "assets/balls/joulu.png",
 "assets/balls/moon-texture.webp",
 "assets/balls/moon.png",
 "assets/balls/orange-texture.webp",
 "assets/balls/orange.png"
];

// Content-addressed module and CSS URLs can be shared across releases. A
// cache miss must never serve bytes from a different release at that URL.
async function matchesHash(response,hash){
 if(!response.ok||!/^[a-f0-9]{16}$/.test(hash))return false;
 const digest=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
 return Array.from(new Uint8Array(digest).subarray(0,8),n=>n.toString(16).padStart(2,'0')).join('')===hash;
}

async function cacheRequired(cache,file){
 const request=new Request(file,{cache:'reload'}),hash=new URL(request.url).searchParams.get('h');
 const response=await fetch(request);
 if(!response.ok||(hash&&!await matchesHash(response,hash)))throw Error('Release resource unavailable: '+file);
 await cache.put(request,response);
}

// Keep installation and audio sample downloads bounded on a 3 GB iPad.
async function batches(files,action,optional=false){
 for(let i=0;i<files.length;i+=6){
  const jobs=files.slice(i,i+6).map(action);
  if(optional)await Promise.allSettled(jobs);else await Promise.all(jobs);
 }
}

// SAMULIS SOUNDS are cached for offline use when the worker installs, but
// a missing or slow file never blocks the release.
async function cacheSamulisSounds(cache){
 try{
  const path='samulis/index.json',response=await fetch(path,{cache:'no-cache'});
  if(!response.ok)return;
  const entries=await response.clone().json();if(!Array.isArray(entries))return;
  await cache.put(path,response);
  const files=entries.map(e=>e?.file).filter(file=>typeof file==='string'&&!file.includes('..'));
  await batches(files,file=>cache.add('samulis/'+file.split('/').map(encodeURIComponent).join('/')),true);
 }catch{}
}
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(async cache=>{
 // Install only when every required runtime asset, including known audio,
 // is available. The old worker remains active if this fails.
 await batches(FILES,file=>cacheRequired(cache,file));
 await cacheSamulisSounds(cache);
}).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(async keys=>{
 // A previously opened drawing can still ask for its versioned AudioWorklet.
 // Retain two previous Aghata releases and leave unrelated origin caches alone.
 const older=keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE);
 await Promise.all(older.slice(0,Math.max(0,older.length-2)).map(key=>caches.delete(key)));
 await self.clients.claim();
})));
// A still-active previous worker can serve the next release during its first
// online navigation. Verify the server's shell before caching any versioned URL.
let releaseProbe=null;
function serverRelease(){
 if(!releaseProbe)releaseProbe=fetch(new URL('index.html',self.registration.scope),{cache:'no-store'})
  .then(response=>response.ok?response.text():'')
  .then(html=>html.match(/src="main\.js\?v=([^"\s]+)"/)?.[1]||null)
  .catch(()=>null).finally(()=>{releaseProbe=null;});
 return releaseProbe;
}
async function fetchForRelease(request){
 const url=new URL(request.url),version=url.searchParams.get('v'),hash=url.searchParams.get('h');
 if(hash&&/\.(js|css)$/.test(url.pathname)){
  const own=await caches.match(request,{cacheName:CACHE});if(own)return own;
  const keys=await caches.keys();
  for(const key of keys){
   if(!key.startsWith(PREFIX)||key===CACHE)continue;
   const cached=await caches.match(request,{cacheName:key});
   if(cached&&await matchesHash(cached,hash))return cached;
  }
  try{
   const response=await fetch(request,{cache:'no-cache'});
   if(await matchesHash(response,hash))return response;
  }catch{}
  return new Response('Requested app resource is unavailable',{status:503});
 }
 const versioned=version&&/\.(js|css)$/.test(url.pathname);
 if(versioned){
  const cacheName=PREFIX+version;
  const cached=await caches.match(request,{cacheName});if(cached)return cached;
  // Never fetch an old module URL from a server now serving newer bytes.
  if(await serverRelease()!==version)return new Response('Requested app release is unavailable',{status:503});
  const response=await fetch(request,{cache:'no-cache'});
  if(response.ok){const cache=await caches.open(cacheName);await cache.put(request,response.clone());}
  return response;
 }
 try{
  const response=await fetch(request,{cache:'no-cache'});
  if(response.ok){
   const cache=await caches.open(CACHE);
   // Preserve the complete offline shell for this release while a newer one installs.
   const isAppPage=request.mode==='navigate'&&(url.pathname==='/'||url.pathname.endsWith('/index.html'));
   if(!isAppPage||(await response.clone().text()).includes(`main.js?v=${RELEASE}`))await cache.put(request,response.clone());
  }
  return response;
 }catch{
  const cache=await caches.open(CACHE);
  return (await cache.match(request))||(request.mode==='navigate'?await cache.match('./'):null)||new Response('Resource unavailable offline',{status:503});
 }
}
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 event.respondWith(fetchForRelease(event.request));
});

// Used by the offline upgrade regression and by diagnostic clients.
self.addEventListener('message',event=>{
 if(event.data?.type==='aghata-release'&&event.ports?.[0])event.ports[0].postMessage(RELEASE);
});
