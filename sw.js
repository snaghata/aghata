// A release precaches its complete module graph before it can serve offline.
const PREFIX='aghata-svg-trial-';
const RELEASE='36j-calm-audio';
const CACHE=PREFIX+RELEASE;
const FILES=[
 "./",
 "index.html",
 "manifest.webmanifest",
 "icon.png",
 "sample-processor.js?h=a31f76f5a48dcec7",
 "app.css?h=adbf16a0c9a04a19",
 "core/bridge.js?h=680d3db0c957a147",
 "core/constants.js?h=cac072f25f71f353",
 "geometry/primitives.js?h=f53e9012af41e496",
 "geometry/routes.js?h=865b4df3c307c3aa",
 "geometry/deformation.js?h=587ae78c5fa0de7f",
 "geometry/joint-frames.js?h=7c11887084f1ccac",
 "model/scene.js?h=d219b17088bd9ddc",
 "geometry/strokes.js?h=99927a141af06378",
 "model/balls.js?h=7b3601d915f3b083",
 "model/preferences.js?h=802313feef0a32f7",
 "model/collision-flash.js?h=d71bf5b46b6e7f22",
 "model/music.js?h=9fb74e44ef19b07f",
 "physics/playhead-notes.js?h=44324d5e71e3f556",
 "audio/context.js?h=c35d209509450bc6",
 "audio/modulation.js?h=c9f54d02b3650903",
 "audio/envelope.js?h=148278b7d92317e9",
 "audio/drum-kit.js?h=60cb442af62a91a3",
 "audio/oscillator.js?h=bb458175414a7742",
 "audio/patches.js?h=ca9ac83fbfce3c08",
 "audio/sample-region.js?h=11f30223ea6a0cd7",
 "audio/sampler.js?h=53ac6f45b22d77d7",
 "audio/drum.js?h=d90ba0be74017da6",
 "audio/synth.js?h=7c3c772fdbe80f81",
 "audio/master-bus.js?h=804c484bccbb18f8",
 "audio/engine.js?h=79413ef9eca2c375",
 "audio/wav.js?h=d71b0d9e1fb84ec1",
 "audio/turtle-sounds.js?h=04b9a7459545d07a",
 "core/diagnostics.js?h=970b4265cc948b10",
 "core/clock.js?h=f308c7178a31a26e",
 "editing/state.js?h=f5a00ade96c986d5",
 "model/brush.js?h=0e4901824a4e96dc",
 "model/history.js?h=379fe9bc529e3934",
 "editing/selection.js?h=baa89be1f7dbe59a",
 "model/sequencer.js?h=ea171e9d3f20b8a5",
 "model/ball-size.js?h=627060de06989935",
 "physics/ball-body.js?h=8eaac944f06b1515",
 "physics/visual-state.js?h=17a094d8e8df1468",
 "physics/springs.js?h=9e37b82ae9fca21f",
 "physics/ball-pairs.js?h=8d5b6b1f9c30a9a0",
 "physics/wall-motion.js?h=9213f5d27207b455",
 "physics/bat.js?h=b1a8565467160746",
 "physics/droppings.js?h=3192275f336c3e49",
 "model/timing.js?h=9eebb925a2d246d4",
 "physics/gravity.js?h=ae2198ff2cdf548d",
 "physics/drawn-contacts.js?h=03e166d56f79919a",
 "physics/hit-ball.js?h=831bb49291866c3d",
 "physics/delay-send.js?h=24feb1757dbdb985",
 "physics/magnets.js?h=eaa580493bf37057",
 "physics/playhead.js?h=6070e5221f26a240",
 "physics/joints.js?h=03b80c69bfb1c531",
 "physics/wall-collisions.js?h=8f82b3b50fd3ed12",
 "physics/simulation.js?h=0276fc43b1aabea0",
 "geometry/cutting.js?h=8a6f4f4b6be42860",
 "geometry/turtle-metrics.js?h=1157a1e83c238191",
 "model/colors.js?h=4c11ec8ebed32677",
 "physics/turtle.js?h=11feba72f4d6a3f1",
 "render/stroke-sampling.js?h=a1053f30121f33c1",
 "render/marker-stroke.js?h=b21e9e077d63ba44",
 "render/marker-brush.js?h=f9909ee3811244f5",
 "render/brushes.js?h=8c7a1ac890773614",
 "ui/svg.js?h=02bc7a6934c5b6a0",
 "render/field.js?h=475645ea216e0082",
 "render/turtle.js?h=e6734bf96f1694f2",
 "ui/session.js?h=2aaf0cef49ae6621",
 "core/loop.js?h=6f51eb644aee3e60",
 "editing/drawing.js?h=966f5066cffc56eb",
 "physics/global-play.js?h=385c24fddfa8a2dc",
 "model/ball-appearance.js?h=98de42793a6dc02a",
 "render/ball-sprites.js?h=885b36e6c106351b",
 "render/ball-webgl.js?h=dfe11b30e96c7f0e",
 "render/ball-roll.js?h=75ffc09039cdcb4d",
 "render/balls.js?h=c3fe4e7a1e42966b",
 "render/sampler-waveform.js?h=ea41b6dfee6f6ddb",
 "storage/preferences.js?h=74cce247c8028857",
 "model/ball-controls.js?h=8606ac928d20d3b8",
 "ui/coordinates.js?h=5eb520c557ca7699",
 "ui/controls.js?h=c0199d23154dc5df",
 "ui/finger-keyboard.js?h=e1fc6d20e8f108cf",
 "ui/ball-table.js?h=380671a3a31058e7",
 "editing/parameters.js?h=1747b3c8f6dce2bc",
 "storage/sounds.js?h=30bac71a738b95fb",
 "storage/projects.js?h=f0ba7f77dcce89da",
 "ui/layout-map.js?h=5f2aa777d3e4dade",
 "ui/tool-cells.js?h=9b73cb8755ad426d",
 "ui/bar-slider.js?h=d5c2414fce317f7d",
 "ui/master-panel.js?h=87b94c122aa902b5",
 "audio/sample-files.js?h=f4a15fdd787a1862",
 "ui/project-menu.js?h=55071647e053d11b",
 "ui/tilt.js?h=c0c661f606fef814",
 "ui/common.js?h=feed8d6556849c57",
 "ui/instrument-selection.js?h=3a8e968f790a0999",
 "ui/refresh.js?h=43dcfb9fb79e1480",
 "audio/sample-analysis.js?h=cccdc903a1b9f184",
 "audio/recording.js?h=9354c9c7ab25fa4f",
 "audio/parameters.js?h=e194910dbc122e43",
 "ui/envelope.js?h=bc56d8cae8d989b6",
 "ui/sampler-gestures.js?h=c7d774d9e3bcceb4",
 "ui/sampler-panel.js?h=0142e4691ebd312d",
 "storage/sample-library.js?h=b23bc96ae7c5cb53",
 "storage/samulis-sounds.js?h=dad9913b7364358c",
 "ui/sound-lists.js?h=976127e7011b53d4",
 "storage/presets.js?h=7dcf5420681b7d5c",
 "storage/sound-transfer.js?h=9ed33031f3b7164e",
 "ui/drum-selection.js?h=ff6b0a34c02941d0",
 "ui/drum-library-ui.js?h=aca9856a43145d42",
 "ui-source.js?h=3e06c8e9cdaf10ac",
 "ui/drum-panel.js?h=a2ce90da2badc504",
 "ui/sequencer.js?h=0e91d834fae5896b",
 "ui/transport-panel.js?h=c8ac83131612d0fb",
 "storage/sound-backup.js?h=e4866699a81f4db8",
 "ui/settings.js?h=94c839fbffd9fcd8",
 "storage/drum-kits.js?h=a8ec3f0e042c58d8",
 "ui/sound-menu.js?h=776e2d72042d96ae",
 "ui/synth-panel.js?h=83b38f26fe87f54c",
 "render/paper.js?h=6d628d077c81f9bf",
 "ui/theme.js?h=cd6e85325a1e433d",
 "ui/image-export.js?h=247f335c40f7c38f",
 "editing/route-editor.js?h=7f41e82df45bd1c9",
 "ui/playhead-controls.js?h=1ed8dad91bfed9fe",
 "ui/delay-panel.js?h=4a754fb8f3a05031",
 "ui/artwork.js?h=78ad977c718ff172",
 "physics/field-forces.js?h=50d208f0b135ffd5",
 "editing/field-editor.js?h=e067a210a68e452f",
 "ui/field-input.js?h=9b30f85f362cafb6",
 "ui/button-text.js?h=c129f69bc0bcdb0c",
 "ui/views.js?h=a1a42c97df134221",
 "storage/autosave.js?h=c663d9f27af95bf8",
 "ui/page-lifecycle.js?h=aaf1614e7221ed61",
 "main.js?v=36j-calm-audio",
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
