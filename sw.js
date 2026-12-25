// A release precaches its complete module graph before it can serve offline.
const PREFIX='aghata-svg-trial-';
const RELEASE='36n-long-play';
const CACHE=PREFIX+RELEASE;
const FILES=[
 "./",
 "index.html",
 "manifest.webmanifest",
 "icon.png",
 "sample-processor.js?h=50b840b40ef3c648",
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
 "audio/sampler.js?h=606b3dcdfc9bfca5",
 "audio/drum.js?h=00f21108828aa206",
 "audio/synth.js?h=1c46ea05a3fc9cec",
 "model/balls.js?h=7b3601d915f3b083",
 "model/music.js?h=9fb74e44ef19b07f",
 "audio/engine.js?h=d3fe72546b87d01a",
 "storage/sample-library.js?h=6a1a810813ef8108",
 "storage/drum-kits.js?h=bd2e08e6489fbfee",
 "storage/sounds.js?h=af9ae7a8b26a3a16",
 "storage/presets.js?h=15ed2edda8186779",
 "model/ball-appearance.js?h=98de42793a6dc02a",
 "model/timing.js?h=9eebb925a2d246d4",
 "geometry/primitives.js?h=d83686ab54ef48a9",
 "model/ball-size.js?h=627060de06989935",
 "physics/ball-body.js?h=5e594af2a9c963f7",
 "geometry/routes.js?h=acde7b73df32be02",
 "core/clock.js?h=f308c7178a31a26e",
 "geometry/deformation.js?h=587ae78c5fa0de7f",
 "geometry/joint-frames.js?h=7c11887084f1ccac",
 "geometry/strokes.js?h=a18e3dee765ce0a6",
 "model/collision-flash.js?h=1b192190b9e313bc",
 "physics/playhead-notes.js?h=ba07ca7ac98154f4",
 "physics/playhead.js?h=87cf66e9491ee83c",
 "storage/defaults.js?h=b3788fb84aa08ff9",
 "storage/samulis-sounds.js?h=1d8ff28f13174723",
 "storage/start-sounds.js?h=0984b22819196708",
 "audio/turtle-sounds.js?h=76c16fe0d3891d7e",
 "core/diagnostics.js?h=970b4265cc948b10",
 "editing/state.js?h=f5a00ade96c986d5",
 "model/brush.js?h=0e4901824a4e96dc",
 "model/history.js?h=379fe9bc529e3934",
 "editing/selection.js?h=b8d09e1f946dae62",
 "model/sequencer.js?h=ea171e9d3f20b8a5",
 "physics/visual-state.js?h=30e374921225b406",
 "physics/springs.js?h=97c66a12ed830935",
 "physics/ball-pairs.js?h=90483b6cd5dff396",
 "physics/wall-motion.js?h=131ba21c6298e19c",
 "physics/bat.js?h=79958b463ccf9c29",
 "physics/droppings.js?h=94cdb150a2cd059e",
 "physics/gravity.js?h=49cd5a7860c7d1e2",
 "physics/drawn-contacts.js?h=1bce1771e73fb362",
 "physics/hit-ball.js?h=76ddf843a4837283",
 "physics/delay-send.js?h=948bffe46ab60f25",
 "physics/magnets.js?h=1315f230bc684db7",
 "physics/joints.js?h=4b289475a6e311f2",
 "physics/wall-collisions.js?h=4909bb8ef7afdc3e",
 "physics/simulation.js?h=9d1f556ddae87407",
 "geometry/cutting.js?h=6c4398ab5e312302",
 "geometry/turtle-metrics.js?h=1157a1e83c238191",
 "model/colors.js?h=b6384cc1aa90a363",
 "physics/turtle.js?h=b5b6aaf0a28b84fe",
 "render/stroke-sampling.js?h=a1053f30121f33c1",
 "render/marker-stroke.js?h=b21e9e077d63ba44",
 "render/marker-brush.js?h=f9909ee3811244f5",
 "render/brushes.js?h=8c7a1ac890773614",
 "ui/svg.js?h=02bc7a6934c5b6a0",
 "render/field.js?h=84e5a8e86a0921f1",
 "render/turtle.js?h=95ebf0c04d80d2c7",
 "ui/session.js?h=2aaf0cef49ae6621",
 "core/loop.js?h=b168cbdaec329b6e",
 "editing/drawing.js?h=d4f18a910281eeeb",
 "physics/global-play.js?h=ea0191c11c92674d",
 "render/ball-sprites.js?h=885b36e6c106351b",
 "render/ball-webgl.js?h=dfe11b30e96c7f0e",
 "render/ball-roll.js?h=75ffc09039cdcb4d",
 "render/balls.js?h=d4a884aaa38c3c37",
 "render/sampler-waveform.js?h=6903115d9ca23d2a",
 "storage/preferences.js?h=6633078c8217949c",
 "model/ball-controls.js?h=e5c38e64b59e0305",
 "ui/coordinates.js?h=5eb520c557ca7699",
 "ui/controls.js?h=4875b6e09e90a9bc",
 "ui/finger-keyboard.js?h=90ae9862cef03a0a",
 "ui/ball-table.js?h=088bac3cbd68068c",
 "editing/parameters.js?h=24688cbcdd5b0c7f",
 "storage/projects.js?h=6853310c14350fd1",
 "ui/layout-map.js?h=5f2aa777d3e4dade",
 "ui/tool-cells.js?h=434d8207052fe3b5",
 "ui/bar-slider.js?h=0f9f0f34228fb514",
 "ui/master-panel.js?h=b96195d739508b3a",
 "ui/project-menu.js?h=86fcb85e24081e5e",
 "ui/tilt.js?h=03122e935ad9aa43",
 "ui/common.js?h=7b1fb4a02e0bf892",
 "ui/instrument-selection.js?h=ba99303c63b77ca2",
 "ui/delay-panel.js?h=aa0b7e38aef42c9d",
 "ui/refresh.js?h=87e762242ff0f25e",
 "audio/sample-analysis.js?h=cccdc903a1b9f184",
 "audio/recording.js?h=469858a6cb4b1fcc",
 "audio/parameters.js?h=515d7e73f92390ca",
 "ui/envelope.js?h=bc56d8cae8d989b6",
 "ui/sampler-gestures.js?h=7da8a8617fe3a464",
 "ui/sampler-panel.js?h=0b4b73cf2ee74b4b",
 "audio/preview.js?h=a56d4d65a8612364",
 "storage/sound-transfer.js?h=07006f4ebd17bf4c",
 "ui/sound-lists.js?h=3aef5b62e8acfa31",
 "ui/drum-selection.js?h=4637c2f96cfc1236",
 "ui/drum-library-ui.js?h=73bb61247deb9551",
 "ui-source.js?h=3e06c8e9cdaf10ac",
 "ui/drum-panel.js?h=bbaff55b3ef58e14",
 "ui/sequencer.js?h=43bbc7ab8fe77622",
 "ui/transport-panel.js?h=92d4c22b0db5bff5",
 "storage/sound-backup.js?h=69de8d910f222780",
 "ui/settings.js?h=363056e5921d2e1b",
 "ui/sound-menu.js?h=e961ca508d90d93d",
 "ui/synth-panel.js?h=3f5c36d3761b34af",
 "render/paper.js?h=6d628d077c81f9bf",
 "ui/theme.js?h=be5c46b5e0535bab",
 "ui/image-export.js?h=1aa5fe5b218b34d9",
 "editing/route-editor.js?h=d02a518779c91e83",
 "ui/playhead-controls.js?h=c1fb219ae0ca0325",
 "ui/artwork.js?h=604a8f08fc329884",
 "physics/field-forces.js?h=c40d06002732f98d",
 "editing/field-editor.js?h=d257556576defe67",
 "ui/field-input.js?h=a54902f28a30cdba",
 "ui/button-text.js?h=c129f69bc0bcdb0c",
 "ui/views.js?h=c1afe7010ce87307",
 "storage/autosave.js?h=21ea79542247c3a0",
 "ui/page-lifecycle.js?h=fd6a76853c60a287",
 "main.js?v=36n-long-play",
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
