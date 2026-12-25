import { H, W } from '../core/constants.js?h=cac072f25f71f353';
import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { preferences } from '../model/preferences.js?h=0aea4a600ef4ce3c';
import { paperLook } from '../render/paper.js?h=6d628d077c81f9bf';
import { viewState } from './session.js?h=2aaf0cef49ae6621';

// IMAGE EXPORT: the drawing field (background colour, paper texture and the
// drawn elements with their brushes) as a PNG. On iPad the share sheet opens
// so the picture can be saved to Photos; elsewhere it is downloaded. Balls,
// the turtle, pins, joints, playhead routes, grid and selection are left out.
const SCALE=2;
const LEAVE_OUT='.selection-bounds,.selection-marquee,.wall-pin,.wall-joint,.playhead-route,[id^="grid-"]';

function resolveVariables(text){
 const style=getComputedStyle(document.documentElement);
 return text.replace(/var\((--[\w-]+)\)/g,(_,name)=>style.getPropertyValue(name).trim()||'#000');
}

function drawingSvg(v){
 const world=v.world.cloneNode(true);
 for(const node of world.querySelectorAll(LEAVE_OUT))node.remove();
 for(const node of [...world.children])if(node.getAttribute('fill')?.startsWith('url(#grid-'))node.remove();
 const patterns=[...['New_Pattern_2','New_Pattern_3','delay-pattern','mute-pattern'].map(id=>document.getElementById(id))].map(node=>node?.outerHTML||'').join('');
 return resolveVariables(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W*SCALE}" height="${H*SCALE}"><defs>${patterns}</defs>${world.innerHTML}${v.overlay?.innerHTML||''}</svg>`);
}

function loadImage(url){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=url;});}

async function renderPng(v){
 const canvas=document.createElement('canvas');canvas.width=W*SCALE;canvas.height=H*SCALE;
 try{
  const ctx=canvas.getContext('2d');ctx.fillStyle=resolveVariables(preferences.fieldColor||'#ffe8a9');ctx.fillRect(0,0,canvas.width,canvas.height);
  const paper=paperLook(resolveVariables(preferences.fieldColor||'#ffe8a9'));
  if(preferences.paperTexture)try{const image=await loadImage(paper.url),k=Math.max(canvas.width/image.width,canvas.height/image.height),w=image.width*k,h=image.height*k;ctx.globalCompositeOperation=paper.blend;ctx.drawImage(image,(canvas.width-w)/2,(canvas.height-h)/2,w,h);ctx.globalCompositeOperation='source-over';}catch{}
  const url=URL.createObjectURL(new Blob([drawingSvg(v)],{type:'image/svg+xml'}));
  try{ctx.drawImage(await loadImage(url),0,0,canvas.width,canvas.height);}finally{URL.revokeObjectURL(url);}
  return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG failed')),'image/png'));
 }finally{canvas.width=canvas.height=0;}
}

function fileName(){const d=new Date(),p=n=>String(n).padStart(2,'0');return `aghata ${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.png`;}

let exporting=false;
async function exportImage(){
 const v=viewState.current;if(!v||exporting)return;
 exporting=true;
 try{
  const blob=await renderPng(v),file=new File([blob],fileName(),{type:'image/png'});
  if(navigator.canShare?.({files:[file]})){
   try{await navigator.share({files:[file]});uiUpdates.status('image exported');return;}
   catch(error){if(error?.name==='AbortError')return;}
  }
  const link=document.createElement('a'),url=URL.createObjectURL(blob);link.href=url;link.download=file.name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
  uiUpdates.status('image exported');
 }catch(error){console.error(error);uiUpdates.status('image export failed');}
 finally{exporting=false;}
}

export { exportImage, renderPng, drawingSvg };
