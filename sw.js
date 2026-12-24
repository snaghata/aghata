// A release precaches its complete module graph before it can serve offline.
const PREFIX='aghata-svg-trial-';
const RELEASE='36k-start-sounds';
const CACHE=PREFIX+RELEASE;
const FILES=[
 "./",
 "index.html",
 "manifest.webmanifest",
 "icon.png",
 "sample-processor.js?h=a31f76f5a48dcec7",
 "app.css?h=67ccbbe9f2aed5f7",
 "core/constants.js?h=cac072f25f71f353",
 "audio/envelope.js?h=148278b7d92317e9",
 "audio/drum-kit.js?h=60cb442af62a91a3",
 "audio/context.js?h=c35d209509450bc6",
 "audio/oscillator.js?h=bb458175414a7742",
 "audio/patches.js?h=23757306d5797967",
 "audio/wav.js?h=9b5c3663a114006f",
 "core/bridge.js?h=680d3db0c957a147",
 "audio/sample-files.js?h=bda3f85803c66706",
 "model/scene.js?h=d219b17088bd9ddc",
 "audio/modulation.js?h=c9f54d02b3650903",
 "audio/sample-region.js?h=307db04cd5ffecf3",
 "audio/sampler.js?h=76e5ec0dbfd244fb",
 "audio/drum.js?h=16181b6b4fc3ef9b",
 "audio/synth.js?h=ace84b8cf02d7e5d",
 "model/preferences.js?h=d40609dfaa13c3c5",
 "audio/master-bus.js?h=3bd941c43d95aeac",
 "model/balls.js?h=7b3601d915f3b083",
 "model/music.js?h=9fb74e44ef19b07f",
 "audio/engine.js?h=868f3d85fcc3d67b",
 "storage/sample-library.js?h=ad9de648c4edaad6",
 "storage/drum-kits.js?h=c5f72630c9e15e6e",
 "storage/sounds.js?h=7044082d7cd54035",
 "storage/presets.js?h=8755c65137c124df",
 "storage/samulis-sounds.js?h=cb5e0301aebafa76",
 "storage/start-sounds.js?h=0cce1e6df401d647",
 "geometry/primitives.js?h=f53e9012af41e496",
 "geometry/routes.js?h=865b4df3c307c3aa",
 "geometry/deformation.js?h=587ae78c5fa0de7f",
 "geometry/joint-frames.js?h=7c11887084f1ccac",
 "geometry/strokes.js?h=99927a141af06378",
 "model/collision-flash.js?h=c2eee6b6dc9cbff6",
 "physics/playhead-notes.js?h=ffbd343cc7c65a85",
 "audio/turtle-sounds.js?h=7f77b4659ff073fc",
 "core/diagnostics.js?h=970b4265cc948b10",
 "core/clock.js?h=f308c7178a31a26e",
 "editing/state.js?h=f5a00ade96c986d5",
 "model/brush.js?h=0e4901824a4e96dc",
 "model/history.js?h=379fe9bc529e3934",
 "editing/selection.js?h=baa89be1f7dbe59a",
 "model/sequencer.js?h=ea171e9d3f20b8a5",
 "model/ball-size.js?h=627060de06989935",
 "physics/ball-body.js?h=214752e05a5a4f43",
 "physics/visual-state.js?h=569235a57eb0c3e8",
 "physics/springs.js?h=2ab512c44aaf25fd",
 "physics/ball-pairs.js?h=f19a56c7e91f2ecf",
 "physics/wall-motion.js?h=bc7ce3061e34dbd7",
 "physics/bat.js?h=667ff8b9702bca21",
 "physics/droppings.js?h=0cd246c7d8092842",
 "model/timing.js?h=9eebb925a2d246d4",
 "physics/gravity.js?h=309fb6a946ebfa33",
 "physics/drawn-contacts.js?h=64bb8fcb72de275c",
 "physics/hit-ball.js?h=105cb1ca4ebbb4a8",
 "physics/delay-send.js?h=cc3b36afdd59c24b",
 "physics/magnets.js?h=52957f4040ac3b38",
 "physics/playhead.js?h=e710ea3d93ce871e",
 "physics/joints.js?h=b2f60fad66027d63",
 "physics/wall-collisions.js?h=883ee9e335377fd6",
 "physics/simulation.js?h=0212927ab2a5008a",
 "geometry/cutting.js?h=8a6f4f4b6be42860",
 "geometry/turtle-metrics.js?h=1157a1e83c238191",
 "model/colors.js?h=c8bd5bc0c99498a0",
 "physics/turtle.js?h=16ffac904b1a8eff",
 "render/stroke-sampling.js?h=a1053f30121f33c1",
 "render/marker-stroke.js?h=b21e9e077d63ba44",
 "render/marker-brush.js?h=f9909ee3811244f5",
 "render/brushes.js?h=8c7a1ac890773614",
 "ui/svg.js?h=02bc7a6934c5b6a0",
 "render/field.js?h=e049661bb3f3fef7",
 "render/turtle.js?h=f5a5a612bde2020a",
 "ui/session.js?h=2aaf0cef49ae6621",
 "core/loop.js?h=f8fdce45d6a469cb",
 "editing/drawing.js?h=336ea14ca48dd38f",
 "physics/global-play.js?h=d2a0869296b57813",
 "model/ball-appearance.js?h=98de42793a6dc02a",
 "render/ball-sprites.js?h=885b36e6c106351b",
 "render/ball-webgl.js?h=dfe11b30e96c7f0e",
 "render/ball-roll.js?h=75ffc09039cdcb4d",
 "render/balls.js?h=d468c8a169cbd16d",
 "render/sampler-waveform.js?h=6b8e099c9666e7cd",
 "storage/preferences.js?h=f652f521ec74b6ad",
 "model/ball-controls.js?h=d15b50716c11fb7a",
 "ui/coordinates.js?h=5eb520c557ca7699",
 "ui/controls.js?h=d590fb4c9117d9ee",
 "ui/finger-keyboard.js?h=db79a5d72c8ef4a7",
 "ui/ball-table.js?h=f55f6ad2a430a02f",
 "editing/parameters.js?h=1747b3c8f6dce2bc",
 "storage/projects.js?h=9f32c9fcc954c965",
 "ui/layout-map.js?h=5f2aa777d3e4dade",
 "ui/tool-cells.js?h=c5ad3a468a4360ae",
 "ui/bar-slider.js?h=2ced377aa55794c3",
 "ui/master-panel.js?h=569ec793e5c21652",
 "ui/project-menu.js?h=87d37f70d236edcc",
 "ui/tilt.js?h=eedbfa4963edf471",
 "ui/common.js?h=4e7f00864ec0af32",
 "ui/instrument-selection.js?h=cc4416c793de555f",
 "ui/refresh.js?h=2623276a53a1137b",
 "audio/sample-analysis.js?h=cccdc903a1b9f184",
 "audio/recording.js?h=773b463738200012",
 "audio/parameters.js?h=aba471304740fbab",
 "ui/envelope.js?h=bc56d8cae8d989b6",
 "ui/sampler-gestures.js?h=ef514e9aaffe2f60",
 "ui/sampler-panel.js?h=3392fc85c60cc290",
 "audio/preview.js?h=d6dd58c2daf5b634",
 "ui/sound-lists.js?h=a8a4ba71647ef935",
 "storage/sound-transfer.js?h=ccb13384a18ab4a1",
 "ui/drum-selection.js?h=258b173b85b777f9",
 "ui/drum-library-ui.js?h=6b68d52ce7e0c57b",
 "ui-source.js?h=3e06c8e9cdaf10ac",
 "ui/drum-panel.js?h=de72eaf8e6f79ef5",
 "ui/sequencer.js?h=3c5d5b9071e3a747",
 "ui/transport-panel.js?h=df603498da4cccd5",
 "storage/sound-backup.js?h=2ad78d48f12c3e4d",
 "ui/settings.js?h=a160a14eb5156a17",
 "ui/sound-menu.js?h=c64ddbd19404fdad",
 "ui/synth-panel.js?h=ed32f4f816c5da4b",
 "render/paper.js?h=6d628d077c81f9bf",
 "ui/theme.js?h=dc9842e4a0c4d60e",
 "ui/image-export.js?h=fd9c6ad1f55b59c8",
 "editing/route-editor.js?h=b1a08ad186bc5bc0",
 "ui/playhead-controls.js?h=841a826b3c213405",
 "ui/delay-panel.js?h=97de9c95e88be0f8",
 "ui/artwork.js?h=d5ebe644deb4e7ed",
 "physics/field-forces.js?h=f3acbe3f3d78f2b3",
 "editing/field-editor.js?h=b7717ead5eb49779",
 "ui/field-input.js?h=945c4c99c1a11e61",
 "ui/button-text.js?h=c129f69bc0bcdb0c",
 "ui/views.js?h=b8df608ac10fa160",
 "storage/autosave.js?h=8bdb59e0c0c020c4",
 "ui/page-lifecycle.js?h=3331a0092919f21e",
 "main.js?v=36k-start-sounds",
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
