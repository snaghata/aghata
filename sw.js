// A release precaches its complete module graph before it can serve offline.
const PREFIX='aghata-svg-trial-';
const RELEASE='36m-drum-octaves';
const CACHE=PREFIX+RELEASE;
const FILES=[
 "./",
 "index.html",
 "manifest.webmanifest",
 "icon.png",
 "sample-processor.js?h=a31f76f5a48dcec7",
 "app.css?h=67ccbbe9f2aed5f7",
 "core/constants.js?h=cac072f25f71f353",
 "audio/envelope.js?h=7a615115ef94fbcc",
 "audio/drum-kit.js?h=f53f73627fecb76b",
 "audio/context.js?h=c35d209509450bc6",
 "audio/oscillator.js?h=bb458175414a7742",
 "audio/patches.js?h=3fe9c8a8a1a37b76",
 "audio/wav.js?h=9b5c3663a114006f",
 "core/bridge.js?h=680d3db0c957a147",
 "audio/sample-files.js?h=078ae3af66a9ba33",
 "model/scene.js?h=d219b17088bd9ddc",
 "audio/modulation.js?h=c9f54d02b3650903",
 "model/preferences.js?h=49163d8c1f01b730",
 "audio/master-bus.js?h=27b1628a264e3329",
 "audio/drum-filter.js?h=e2119ef5f4b518f9",
 "audio/sample-region.js?h=e1e26a0cb5fa6125",
 "audio/sampler.js?h=fa78205b5d63d4c7",
 "audio/drum.js?h=ffda1bcb440250e9",
 "audio/synth.js?h=1c46ea05a3fc9cec",
 "model/balls.js?h=7b3601d915f3b083",
 "model/music.js?h=9fb74e44ef19b07f",
 "audio/engine.js?h=d755aa4c3ed2c652",
 "storage/sample-library.js?h=6a1a810813ef8108",
 "storage/drum-kits.js?h=5d36a5e282962b1a",
 "storage/sounds.js?h=c33bddb22cf4959f",
 "storage/presets.js?h=77d38f956d84b730",
 "model/ball-appearance.js?h=98de42793a6dc02a",
 "model/timing.js?h=9eebb925a2d246d4",
 "geometry/primitives.js?h=f53e9012af41e496",
 "model/ball-size.js?h=627060de06989935",
 "physics/ball-body.js?h=214752e05a5a4f43",
 "geometry/routes.js?h=865b4df3c307c3aa",
 "core/clock.js?h=f308c7178a31a26e",
 "geometry/deformation.js?h=587ae78c5fa0de7f",
 "geometry/joint-frames.js?h=7c11887084f1ccac",
 "geometry/strokes.js?h=99927a141af06378",
 "model/collision-flash.js?h=1b192190b9e313bc",
 "physics/playhead-notes.js?h=d5e5fbdc968acb5d",
 "physics/playhead.js?h=8da2ef9a7837b9d1",
 "storage/defaults.js?h=af0f743030d3da9b",
 "storage/samulis-sounds.js?h=1d8ff28f13174723",
 "storage/start-sounds.js?h=ff34ff61051f0930",
 "audio/turtle-sounds.js?h=76c16fe0d3891d7e",
 "core/diagnostics.js?h=970b4265cc948b10",
 "editing/state.js?h=f5a00ade96c986d5",
 "model/brush.js?h=0e4901824a4e96dc",
 "model/history.js?h=379fe9bc529e3934",
 "editing/selection.js?h=baa89be1f7dbe59a",
 "model/sequencer.js?h=ea171e9d3f20b8a5",
 "physics/visual-state.js?h=569235a57eb0c3e8",
 "physics/springs.js?h=2ab512c44aaf25fd",
 "physics/ball-pairs.js?h=fa55849d902ceb9e",
 "physics/wall-motion.js?h=bc7ce3061e34dbd7",
 "physics/bat.js?h=667ff8b9702bca21",
 "physics/droppings.js?h=0cd246c7d8092842",
 "physics/gravity.js?h=309fb6a946ebfa33",
 "physics/drawn-contacts.js?h=64bb8fcb72de275c",
 "physics/hit-ball.js?h=bb666cd393a6fa8c",
 "physics/delay-send.js?h=cc3b36afdd59c24b",
 "physics/magnets.js?h=e616f86799d37f4c",
 "physics/joints.js?h=b2f60fad66027d63",
 "physics/wall-collisions.js?h=883ee9e335377fd6",
 "physics/simulation.js?h=b8d90ad29025f984",
 "geometry/cutting.js?h=8a6f4f4b6be42860",
 "geometry/turtle-metrics.js?h=1157a1e83c238191",
 "model/colors.js?h=b6384cc1aa90a363",
 "physics/turtle.js?h=476e5f3fa1a7e782",
 "render/stroke-sampling.js?h=a1053f30121f33c1",
 "render/marker-stroke.js?h=b21e9e077d63ba44",
 "render/marker-brush.js?h=f9909ee3811244f5",
 "render/brushes.js?h=8c7a1ac890773614",
 "ui/svg.js?h=02bc7a6934c5b6a0",
 "render/field.js?h=c524cf690f26c3a0",
 "render/turtle.js?h=3caa726bf4d6db40",
 "ui/session.js?h=2aaf0cef49ae6621",
 "core/loop.js?h=97dcd80f9ff17297",
 "editing/drawing.js?h=5f5551d322ebfb2c",
 "physics/global-play.js?h=381cef170abcf60c",
 "render/ball-sprites.js?h=885b36e6c106351b",
 "render/ball-webgl.js?h=dfe11b30e96c7f0e",
 "render/ball-roll.js?h=75ffc09039cdcb4d",
 "render/balls.js?h=8316c336c9b9fe47",
 "render/sampler-waveform.js?h=6903115d9ca23d2a",
 "storage/preferences.js?h=6633078c8217949c",
 "model/ball-controls.js?h=93215208da7da2a5",
 "ui/coordinates.js?h=5eb520c557ca7699",
 "ui/controls.js?h=4875b6e09e90a9bc",
 "ui/finger-keyboard.js?h=90ae9862cef03a0a",
 "ui/ball-table.js?h=a0e32e3bb744de78",
 "editing/parameters.js?h=1747b3c8f6dce2bc",
 "storage/projects.js?h=97feca9b42459a2d",
 "ui/layout-map.js?h=5f2aa777d3e4dade",
 "ui/tool-cells.js?h=7c34d0d2afe6d423",
 "ui/bar-slider.js?h=0f9f0f34228fb514",
 "ui/master-panel.js?h=b96195d739508b3a",
 "ui/project-menu.js?h=84b74213771bc904",
 "ui/tilt.js?h=a9c0d7ce1d9a6850",
 "ui/common.js?h=5a2899aefc3cde6c",
 "ui/instrument-selection.js?h=694bb3dff47bfbdc",
 "ui/delay-panel.js?h=aa0b7e38aef42c9d",
 "ui/refresh.js?h=bb5767a925b50ac2",
 "audio/sample-analysis.js?h=cccdc903a1b9f184",
 "audio/recording.js?h=96644146fd1b4206",
 "audio/parameters.js?h=cae7b42db1c1fe7a",
 "ui/envelope.js?h=bc56d8cae8d989b6",
 "ui/sampler-gestures.js?h=26d1996fd2d028ad",
 "ui/sampler-panel.js?h=ee45f406fee8036a",
 "audio/preview.js?h=a56d4d65a8612364",
 "storage/sound-transfer.js?h=2abb0db22b5edca8",
 "ui/sound-lists.js?h=9f47c8f2f67e2bb6",
 "ui/drum-selection.js?h=bf32f28ebf9ad0b5",
 "ui/drum-library-ui.js?h=eef67c7744e48cc3",
 "ui-source.js?h=3e06c8e9cdaf10ac",
 "ui/drum-panel.js?h=ed617fbb9f843a7f",
 "ui/sequencer.js?h=6c34b49434dd6032",
 "ui/transport-panel.js?h=3a289e0ced2d7d7d",
 "storage/sound-backup.js?h=69de8d910f222780",
 "ui/settings.js?h=257a4dc546ca3e48",
 "ui/sound-menu.js?h=822090daf98e434a",
 "ui/synth-panel.js?h=bd8e081ea280a1f4",
 "render/paper.js?h=6d628d077c81f9bf",
 "ui/theme.js?h=be5c46b5e0535bab",
 "ui/image-export.js?h=1aa5fe5b218b34d9",
 "editing/route-editor.js?h=0f0f7f17fa9adebc",
 "ui/playhead-controls.js?h=9ef38384354404ec",
 "ui/artwork.js?h=f1b8f4f555ecc20e",
 "physics/field-forces.js?h=f3acbe3f3d78f2b3",
 "editing/field-editor.js?h=d1366cdde9769e09",
 "ui/field-input.js?h=84cf99e2226333d1",
 "ui/button-text.js?h=c129f69bc0bcdb0c",
 "ui/views.js?h=417a871d98b2cd30",
 "storage/autosave.js?h=14dab9de8baefb09",
 "ui/page-lifecycle.js?h=ebbc03d8bbd84fea",
 "main.js?v=36m-drum-octaves",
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
 "assets/patterns/blue-noise.png",
 "assets/patterns/paper-dark.jpg",
 "assets/patterns/paper.jpg",
 "assets/balls/beach-texture.webp",
 "assets/balls/beach.png",
 "assets/balls/earth-texture.webp",
 "assets/balls/earth.png",
 "assets/balls/eye-texture.webp",
 "assets/balls/eye.png",
 "assets/balls/fur-texture.webp",
 "assets/balls/fur.png",
 "assets/balls/glass-texture.webp",
 "assets/balls/glass.png",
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
