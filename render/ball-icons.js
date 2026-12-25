import { uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { stillURL } from './ball-sprites.js?h=babda858a68a8078';

// Small pictures of the ball appearances for the ball table and ALL, made once
// from the still pictures and kept. FUR is dyed with the ball's colour, as the
// ball itself is; the others look the same for every ball.
const PIXELS=128,stills=new Map(),pictures=new Map();

function still(name){
 let entry=stills.get(name);
 if(!entry){
  entry={image:new Image(),ready:false};stills.set(name,entry);
  entry.image.onload=()=>{entry.ready=true;uiUpdates.table?.();};entry.image.src=stillURL(name);
 }
 return entry.ready?entry.image:null;
}

// An image address, or null for the flat default ball and while loading.
function ballPicture(name,color){
 if(name==='default')return null;
 const key=name==='fur'?name+color:name,made=pictures.get(key);if(made)return made;
 const image=still(name);if(!image)return null;
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d');canvas.width=canvas.height=PIXELS;
 c.drawImage(image,0,0,PIXELS,PIXELS);
 if(name==='fur'){
  c.globalCompositeOperation='multiply';c.fillStyle=color;c.fillRect(0,0,PIXELS,PIXELS);
  c.globalCompositeOperation='destination-in';c.drawImage(image,0,0,PIXELS,PIXELS);
  // While a colour is being picked every shade passes by: keep only a few.
  const dyed=[...pictures.keys()].filter(k=>k.startsWith('fur'));if(dyed.length>5)pictures.delete(dyed[0]);
 }
 const url=canvas.toDataURL();pictures.set(key,url);return url;
}

export { ballPicture };
