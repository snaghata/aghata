import { H, W } from '../core/constants.js?h=cac072f25f71f353';
import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { isFlatAppearance, appearanceTextureName } from '../model/ball-appearance.js?h=98de42793a6dc02a';
import { readSpriteSquash } from './ball-sprites.js?h=885b36e6c106351b';

// One unlit, transparent WebGL layer: a four-vertex quad projects the color
// texture onto a sphere. There are no lights, normal maps, meshes or shadows.
const vertex=`
attribute vec2 aPoint;
uniform vec2 uCenter,uRadius,uShape,uAxis;
varying vec2 vPoint;
void main(){
 vPoint=aPoint;
 vec2 p=vec2(dot(aPoint,uAxis),dot(aPoint,vec2(-uAxis.y,uAxis.x)))*uShape;
 p=vec2(p.x*uAxis.x-p.y*uAxis.y,p.x*uAxis.y+p.y*uAxis.x);
 gl_Position=vec4(uCenter+p*uRadius,0.0,1.0);
}`;
const fragment=`
precision highp float;
varying vec2 vPoint;
uniform sampler2D uTexture,uMask;
uniform vec4 uOrientation;
uniform vec2 uScroll;
uniform vec3 uColor;
uniform float uEdge,uFlash;
uniform int uTint,uFur,uFlat,uGloss;
void main(){
 float r=length(vPoint);
 float alpha;
 if(uFur==1)alpha=texture2D(uMask,vec2(.5+.5*vPoint.x,.5-.5*vPoint.y)).a;
 else alpha=1.0-smoothstep(1.0-uEdge,1.0,r);
 if(alpha<.005)discard;
 vec3 normal=vec3(0.0,0.0,1.0);
 vec2 p=vPoint/max(1.0,r),uv;
 if(uFlat==1){
  // 2D variants scroll the same texture through a round mask. The sampler
  // repeats u and mirrors v, so coordinates stay continuous: no fract seam
  // or mipmap jump, and no hard edge where the top and bottom rows meet.
  uv=vec2(.5+.175*vPoint.x,.5-.35*vPoint.y)+uScroll;
 }else{
  vec3 n=vec3(p,sqrt(max(0.0,1.0-dot(p,p))));
  vec3 q=-uOrientation.xyz,t=2.0*cross(q,n);
  normal=n+uOrientation.w*t+cross(q,t);
  uv=vec2(.5+atan(normal.x,normal.z)/6.28318530718,.5-asin(clamp(normal.y,-1.0,1.0))/3.14159265359);
 }
 vec3 color=texture2D(uTexture,uv).rgb;
 if(uTint==1){
  // White wool/fur follows the ball color. Keep the black bead eyes black.
  float mask=smoothstep(.15,.43,max(color.r,max(color.g,color.b)));
  color=mix(color,color*uColor,mask);
 }else if(uTint==2){
  // Only the blue iris on the forward cap changes hue; the pupil, veins,
  // sclera and colored details outside the iris remain as photographed.
  float blue=smoothstep(.06,.22,color.b-max(color.r,color.g));
  float inside;
  if(uFlat==1){
   vec2 w=vec2(fract(uv.x),1.0-abs(1.0-mod(uv.y,2.0)));
   inside=1.0-smoothstep(.17,.20,length(vec2(2.0*(w.x-.5),w.y-.518)));
  }
  else inside=(1.0-smoothstep(.54,.62,length(normal.xy+vec2(0.0,.055))))*smoothstep(.65,.78,normal.z);
  float mask=blue*inside;
  color=mix(color,vec3(max(color.r,max(color.g,color.b)))*uColor,mask);
 }
 // COLLISION FLASH: the whole ball lights up toward white.
 color+=(1.0-color)*uFlash;
 if(uGloss==1){
  // Glossy plastic (BEACH BALL): a fixed highlight and soft rim in view
  // space, so the panels roll under a reflection that stays put.
  vec2 h=p-vec2(-.38,.46);float d=dot(h,h);
  color*=.80+.20*sqrt(max(0.0,1.0-dot(p,p)));
  color+=(1.0-color)*(.85*exp(-d/.035)+.12*exp(-d/.25));
 }
 gl_FragColor=vec4(color*alpha,alpha);
}`;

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
 uniforms={};for(const name of ['uCenter','uRadius','uShape','uAxis','uTexture','uMask','uOrientation','uScroll','uColor','uEdge','uTint','uFur','uFlat','uGloss','uFlash'])uniforms[name]=gl.getUniformLocation(program,name);
 buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 gl.useProgram(program);const point=gl.getAttribLocation(program,'aPoint');gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
 gl.uniform1i(uniforms.uTexture,0);gl.uniform1i(uniforms.uMask,1);
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
}
function upload(image,mask=false){
 const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,mask?gl.CLAMP_TO_EDGE:gl.REPEAT);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,mask?gl.CLAMP_TO_EDGE:gl.MIRRORED_REPEAT);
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
  for(const entry of resources.values()){entry.texture=null;entry.mask=null;}
  uiUpdates.balls?.();
 });
 canvas.addEventListener('webglcontextrestored',()=>{
  try{
   initializeProgram();lost=false;
   for(const entry of resources.values()){
    if(entry.image.complete&&entry.image.naturalWidth)entry.texture=upload(entry.image);
    if(entry.maskImage?.complete&&entry.maskImage.naturalWidth)entry.mask=upload(entry.maskImage,true);
   }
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
function loadImage(entry,name,mask){
 const image=new Image(),key=mask?'maskImage':'image';entry[key]=image;
 image.onload=()=>{
  if(resources.get(name)!==entry||lost||unavailable)return;
  try{entry[mask?'mask':'texture']=upload(image,mask);uiUpdates.balls?.();}catch{/* The shared still remains visible. */}
 };
 image.src=new URL('../assets/balls/'+(mask?'fur.png':name+'-texture.webp'),import.meta.url).href;
}
function textureFor(name){
 let entry=resources.get(name);
 if(!entry){entry={texture:null,mask:null,epoch};resources.set(name,entry);loadImage(entry,name,false);if(name==='fur')loadImage(entry,name,true);}
 entry.epoch=epoch;return entry;
}
function beginBallGL(view){
 if(!view.root.isConnected)return;
 activeView=view;epoch++;frameOpen=false;drew=false;
}
function drawBallGL(view,index,name,ball,pose,offsets,flash=0){
 if(unavailable||view!==activeView||!view.root.isConnected||!ball.enabled||name==='default')return false;
 const textureName=appearanceTextureName(name),flat=isFlatAppearance(name);
 if(lost){const entry=resources.get(textureName);if(entry)entry.epoch=epoch;return false;}
 if(!gl)createLayer(view);
 if(!gl||unavailable)return false;
 const entry=textureFor(textureName),fur=textureName==='fur';
 if(!entry.texture||(fur&&!entry.mask))return false;
 prepareFrame(view);
 if(canvas.width<2)return false;
 const radius=ball.radius,{x,y,angle}=readSpriteSquash(ball,squash),theta=-angle*Math.PI/180;
 const tint=tints[index];if(tint.hex!==ball.color){
  const color=parseInt(ball.color.slice(1),16);tint.hex=ball.color;tint.r=(color>>16&255)/255;tint.g=(color>>8&255)/255;tint.b=(color&255)/255;
 }
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,entry.texture);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,entry.mask||entry.texture);
 gl.uniform2f(uniforms.uRadius,2*radius/W,2*radius/H);gl.uniform2f(uniforms.uShape,x,y);gl.uniform2f(uniforms.uAxis,Math.cos(theta),Math.sin(theta));
 gl.uniform1i(uniforms.uFlat,flat?1:0);
 if(flat)gl.uniform2f(uniforms.uScroll,pose.u,pose.v);
 else gl.uniform4f(uniforms.uOrientation,pose.x,pose.y,pose.z,pose.w);
 gl.uniform3f(uniforms.uColor,tint.r,tint.g,tint.b);
 gl.uniform1i(uniforms.uTint,textureName==='eye'?2:fur?1:0);gl.uniform1i(uniforms.uFur,fur?1:0);gl.uniform1i(uniforms.uGloss,textureName==='beach'?1:0);
 gl.uniform1f(uniforms.uFlash,flash);gl.uniform1f(uniforms.uEdge,Math.min(.2,1.2/(radius*canvas.width/W)));
 if(offsets){for(const offset of offsets){gl.uniform2f(uniforms.uCenter,2*(ball.x+offset.x)/W-1,1-2*(ball.y+offset.y)/H);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}}
 else{gl.uniform2f(uniforms.uCenter,2*ball.x/W-1,1-2*ball.y/H);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
 drew=true;return true;
}
function finishBallGL(view){
 if(view!==activeView||!view.root.isConnected||!host)return;
 for(const [name,entry] of resources){
  if(entry.epoch===epoch)continue;
  if(gl&&!lost){if(entry.texture)gl.deleteTexture(entry.texture);if(entry.mask)gl.deleteTexture(entry.mask);}
  resources.delete(name);
 }
 if(!drew){showLayer(false);if(!resources.size&&canvas.width>1){canvas.width=canvas.height=1;resizePending=true;}}
}
export { beginBallGL, drawBallGL, finishBallGL };
