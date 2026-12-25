import { H, W } from '../core/constants.js?h=cac072f25f71f353';
import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { readRollPole } from './ball-roll.js?h=8a9a7bb5fbd9ba40';
import { readSpriteSquash } from './ball-sprites.js?h=babda858a68a8078';

// One unlit, transparent WebGL layer: a four-vertex quad projects the color
// texture onto a sphere. There are no lights, normal maps, meshes or shadows.
const vertex=`
attribute vec2 aPoint;
uniform vec2 uCenter,uRadius,uShape,uAxis,uOrigin,uSide,uUp;
varying vec2 vPoint;
void main(){
 vPoint=aPoint;
 vec2 q=uOrigin+aPoint.x*uSide+aPoint.y*uUp;
 vec2 p=vec2(dot(q,uAxis),dot(q,vec2(-uAxis.y,uAxis.x)))*uShape;
 p=vec2(p.x*uAxis.x-p.y*uAxis.y,p.x*uAxis.y+p.y*uAxis.x);
 gl_Position=vec4(uCenter+p*uRadius,0.0,1.0);
}`;
const fragment=`
precision highp float;
varying vec2 vPoint;
uniform sampler2D uTexture,uMask;
uniform vec4 uOrientation;
uniform vec3 uColor;
uniform float uEdge,uFlash,uShade,uGlint;
uniform int uTint,uFuzzy,uTop;
void main(){
 if(uTop==1){
  // The apple's stem and leaf, JOULU's loop: a flat picture (premultiplied).
  vec4 top=texture2D(uTexture,vec2(.5+.5*vPoint.x,.5-.5*vPoint.y));
  if(top.a<.005)discard;
  gl_FragColor=vec4(top.rgb+(top.a-top.rgb)*uFlash,top.a);
  return;
 }
 float r=length(vPoint);
 float alpha;
 if(uFuzzy==1)alpha=texture2D(uMask,vec2(.5+.5*vPoint.x,.5-.5*vPoint.y)).a;
 else alpha=1.0-smoothstep(1.0-uEdge,1.0,r);
 if(alpha<.005)discard;
 vec2 p=vPoint/max(1.0,r);
 vec3 n=vec3(p,sqrt(max(0.0,1.0-dot(p,p))));
 vec3 q=-uOrientation.xyz,t=2.0*cross(q,n);
 vec3 normal=n+uOrientation.w*t+cross(q,t);
 vec2 uv=vec2(.5+atan(normal.x,normal.z)/6.28318530718,.5-asin(clamp(normal.y,-1.0,1.0))/3.14159265359);
 vec3 color=texture2D(uTexture,uv).rgb;
 if(uTint==1){
  // White fur follows the ball color. Keep the black bead eyes black.
  float mask=smoothstep(.15,.43,max(color.r,max(color.g,color.b)));
  color=mix(color,color*uColor,mask);
 }
 // COLLISION FLASH: the whole ball lights up toward white.
 color+=(1.0-color)*uFlash;
 // A soft rim, and on glossy balls a highlight, both fixed in view space: the
 // surface rolls under a light that stays put.
 color*=1.0-uShade+uShade*n.z;
 if(uGlint>0.0){
  vec2 h=p-vec2(-.38,.46);float d=dot(h,h);
  color+=(1.0-color)*uGlint*(.85*exp(-d/.035)+.12*exp(-d/.25));
 }
 gl_FragColor=vec4(color*alpha,alpha);
}`;

// Light and outline per texture (the others are plain photographs), and what
// stands on the north pole, in ball radii: half its width, its height and how
// far from the middle of the ball its foot is.
const MATERIALS={beach:{shade:.2,glint:1},apple:{shade:.3,glint:.8},joulu:{shade:.26,fuzzy:true},fur:{fuzzy:true,tint:true}};
const TOPS={apple:{half:.42,height:.84,base:.86},joulu:{half:.27,height:.98,base:.74}};
const PLAIN={},pole={x:0,y:1,z:0};

const resources=new Map(),tints=Array.from({length:3},()=>({hex:null,r:1,g:1,b:1})),squash={};
let host,canvas,gl,program,uniforms,buffer,activeView,layerView,observer;
let epoch=0,frameOpen=false,drew=false,resizePending=true,lost=false,unavailable=false,layerVisible=false;

function compile(kind,source){
 const shader=gl.createShader(kind);gl.shaderSource(shader,source);gl.compileShader(shader);
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw Error(message);}
 return shader;
}
function initializeProgram(){
 const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment);
 program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
 gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 uniforms={};for(const name of ['uCenter','uRadius','uShape','uAxis','uTexture','uMask','uOrientation','uColor','uEdge','uTint','uFuzzy','uTop','uShade','uGlint','uFlash','uOrigin','uSide','uUp'])uniforms[name]=gl.getUniformLocation(program,name);
 buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 gl.useProgram(program);const point=gl.getAttribLocation(program,'aPoint');gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
 gl.uniform1i(uniforms.uTexture,0);gl.uniform1i(uniforms.uMask,1);
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
}
function upload(image,kind='texture'){
 const mask=kind!=='texture';
 const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,kind==='top');
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,mask?gl.CLAMP_TO_EDGE:gl.REPEAT);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.generateMipmap(gl.TEXTURE_2D);return texture;
}
function invalidate(){resizePending=true;uiUpdates.balls?.();}
function createLayer(view){
 host=document.createElement('div');host.className='ball-webgl-layer';host.setAttribute('aria-hidden','true');
 host.style.cssText='position:absolute;pointer-events:none;overflow:hidden;z-index:1;visibility:hidden;';host.setAttribute('data-visible','false');
 canvas=document.createElement('canvas');canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none;';canvas.width=canvas.height=1;
 host.append(canvas);placeLayer(view);
 try{
  gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)throw Error('WebGL unavailable');initializeProgram();
 }catch{unavailable=true;host.remove();return;}
 canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();lost=true;showLayer(false);
  for(const entry of resources.values())entry.texture=entry.mask=entry.top=null;
  uiUpdates.balls?.();
 });
 canvas.addEventListener('webglcontextrestored',()=>{
  try{
   initializeProgram();lost=false;
   for(const entry of resources.values())for(const [kind,image] of Object.entries(entry.images))
    if(image.complete&&image.naturalWidth)entry[kind]=upload(image,kind);
   invalidate();
  }catch{unavailable=true;host.remove();uiUpdates.balls?.();}
 });
 if(typeof ResizeObserver==='function'){observer=new ResizeObserver(invalidate);observer.observe(view.root.parentElement);}
 else window.addEventListener('resize',invalidate);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)invalidate();});
}
function showLayer(visible){
 if(layerVisible===visible)return;
 layerVisible=visible;
 host.style.visibility=visible?'visible':'hidden';host.setAttribute('data-visible',String(visible));
}
function placeLayer(view){
 const stage=view.root.parentElement;
 if(layerView===view&&host.parentNode===stage)return;
 if(host.parentNode!==stage)stage.append(host);
 layerView=view;resizePending=true;
}
function resizeLayer(view){
 const root=view.root.getBoundingClientRect(),stage=view.root.parentElement.getBoundingClientRect();
 const box=view.root.viewBox.baseVal,b=view.field,scaleX=root.width/box.width,scaleY=root.height/box.height;
 const width=b.w*scaleX,height=b.h*scaleY;
 host.style.left=`${root.left-stage.left+(b.x-box.x)*scaleX}px`;
 host.style.top=`${root.top-stage.top+(b.y-box.y)*scaleY}px`;
 host.style.width=`${width}px`;host.style.height=`${height}px`;
 const pixels=Math.max(1,Math.min(1440,Math.round(width*Math.min(1.5,devicePixelRatio||1))));
 const rows=Math.max(1,Math.round(pixels*H/W));
 if(canvas.width!==pixels||canvas.height!==rows){canvas.width=pixels;canvas.height=rows;}
 resizePending=false;
}
function prepareFrame(view){
 if(frameOpen)return;
 placeLayer(view);
 if(resizePending)resizeLayer(view);
 gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT);
 showLayer(true);frameOpen=true;
}
function loadImage(entry,name,kind,file){
 const image=entry.images[kind]=new Image();
 image.onload=()=>{
  if(resources.get(name)!==entry||lost||unavailable)return;
  try{entry[kind]=upload(image,kind);uiUpdates.balls?.();}catch{/* The shared still remains visible. */}
 };
 image.src=new URL('../assets/balls/'+file,import.meta.url).href;
}
function textureFor(name){
 let entry=resources.get(name);
 if(!entry){
  entry={texture:null,mask:null,top:null,images:{},material:MATERIALS[name]||PLAIN,stand:TOPS[name]||null,epoch};resources.set(name,entry);
  loadImage(entry,name,'texture',name+'-texture.webp');
  if(entry.material.fuzzy)loadImage(entry,name,'mask','fur.png');
  if(entry.stand)loadImage(entry,name,'top',name+'-top.png');
 }
 entry.epoch=epoch;return entry;
}
// One quad at the ball, or at each of its copies when it crosses a warp edge.
function drawCopies(ball,offsets){
 if(offsets){for(const offset of offsets){gl.uniform2f(uniforms.uCenter,2*(ball.x+offset.x)/W-1,1-2*(ball.y+offset.y)/H);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}}
 else{gl.uniform2f(uniforms.uCenter,2*ball.x/W-1,1-2*ball.y/H);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
}
// Stem or loop: a picture standing on the pole, foreshortened with it. Seen
// along the axis it keeps some of its height, as a real one has thickness.
function drawTop({top,stand},ball,offsets){
 const reach=Math.hypot(pole.x,pole.y),dx=reach>.0001?pole.x/reach:0,dy=reach>.0001?pole.y/reach:1;
 const half=stand.height*Math.max(.3,reach)/2,foot=stand.base*reach-(reach<.3?stand.height*(.3-reach)/2:0);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,top);gl.uniform1i(uniforms.uTop,1);
 gl.uniform2f(uniforms.uOrigin,dx*(foot+half),dy*(foot+half));gl.uniform2f(uniforms.uSide,dy*stand.half,-dx*stand.half);gl.uniform2f(uniforms.uUp,dx*half,dy*half);
 drawCopies(ball,offsets);
}
function beginBallGL(view){
 if(!view.root.isConnected)return;
 activeView=view;epoch++;frameOpen=false;drew=false;
}
function drawBallGL(view,index,name,ball,pose,offsets,flash=0){
 if(unavailable||view!==activeView||!view.root.isConnected||!ball.enabled||name==='default')return false;
 if(lost){const entry=resources.get(name);if(entry)entry.epoch=epoch;return false;}
 if(!gl)createLayer(view);
 if(!gl||unavailable)return false;
 const entry=textureFor(name),{material,stand}=entry;
 if(!entry.texture||(material.fuzzy&&!entry.mask)||(stand&&!entry.top))return false;
 prepareFrame(view);
 if(canvas.width<2)return false;
 const radius=ball.radius,{x,y,angle}=readSpriteSquash(ball,squash),theta=-angle*Math.PI/180;
 const tint=tints[index];if(tint.hex!==ball.color){
  const color=parseInt(ball.color.slice(1),16);tint.hex=ball.color;tint.r=(color>>16&255)/255;tint.g=(color>>8&255)/255;tint.b=(color&255)/255;
 }
 gl.uniform2f(uniforms.uRadius,2*radius/W,2*radius/H);gl.uniform2f(uniforms.uShape,x,y);gl.uniform2f(uniforms.uAxis,Math.cos(theta),Math.sin(theta));
 gl.uniform1f(uniforms.uFlash,flash);
 // Behind the ball while the pole points away, in front when it comes round.
 const facing=stand&&readRollPole(pose,pole).z>0;
 if(stand&&!facing)drawTop(entry,ball,offsets);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,entry.texture);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,entry.mask||entry.texture);
 gl.uniform1i(uniforms.uTop,0);gl.uniform2f(uniforms.uOrigin,0,0);gl.uniform2f(uniforms.uSide,1,0);gl.uniform2f(uniforms.uUp,0,1);
 gl.uniform4f(uniforms.uOrientation,pose.x,pose.y,pose.z,pose.w);
 gl.uniform3f(uniforms.uColor,tint.r,tint.g,tint.b);
 gl.uniform1i(uniforms.uTint,material.tint?1:0);gl.uniform1i(uniforms.uFuzzy,material.fuzzy?1:0);
 gl.uniform1f(uniforms.uShade,material.shade||0);gl.uniform1f(uniforms.uGlint,material.glint||0);
 gl.uniform1f(uniforms.uEdge,Math.min(.2,1.2/(radius*canvas.width/W)));
 drawCopies(ball,offsets);
 if(facing)drawTop(entry,ball,offsets);
 drew=true;return true;
}
function finishBallGL(view){
 if(view!==activeView||!view.root.isConnected||!host)return;
 for(const [name,entry] of resources){
  if(entry.epoch===epoch)continue;
  if(gl&&!lost)for(const kind of Object.keys(entry.images))if(entry[kind])gl.deleteTexture(entry[kind]);
  resources.delete(name);
 }
 if(!drew){showLayer(false);if(!resources.size&&canvas.width>1){canvas.width=canvas.height=1;resizePending=true;}}
}
export { beginBallGL, drawBallGL, finishBallGL };
