import { encodeValue } from './controls.js?h=d590fb4c9117d9ee';
import { cream, setText, svg } from './svg.js?h=02bc7a6934c5b6a0';

// The one look of every bar-style slider: a fill inside the frame, the label
// in the ordinary ink, and a second copy of the label in the app's background
// colour clipped to the fill, so the colours change exactly at its edge, also
// in the middle of a letter.
const BACKGROUND='var(--app-background)';

// Position of a value on its control's own scale, 0–1.
function barFraction(spec,value){const min=encodeValue(spec,spec.min);return (encodeValue(spec,value)-min)/(encodeValue(spec,spec.max)-min);}

// Transform from a node to its view's root, readable while the view is hidden.
function toRoot(node,root){
 let matrix=new DOMMatrix();
 for(let n=node;n&&n!==root;n=n.parentNode){
  const own=new DOMMatrix();for(const t of n.transform?.baseVal||[])own.multiplySelf(DOMMatrix.fromMatrix(t.matrix));
  matrix=own.multiply(matrix);
 }
 return matrix;
}

let nextId=0;
// `frame` is the slider's outline; `fill` its artwork bar, when it has one.
// `inset` leaves a gap to the neighbours of bars that share their edges.
// `words` locks the label: {before, widest, after} reserve a fixed place for
// the word, for the widest number and for the unit, so while the value changes
// only its digits do.
function createBar(v,frame,text,{fill=null,inset=0,words=null}={}){
 const b=Object.fromEntries(['x','y','width','height'].map(key=>[key,Number(frame.getAttribute(key))]));
 b.x+=inset;b.y+=inset;b.width-=2*inset;b.height-=2*inset;
 if(!fill){fill=svg('rect',{'pointer-events':'none'});const move=frame.getAttribute('transform');if(move)fill.setAttribute('transform',move);frame.before(fill);}
 const id=`bar-${v.mode}-${++nextId}`,clip=svg('clipPath',{id,clipPathUnits:'userSpaceOnUse'}),edge=svg('rect');
 const m=toRoot(text.parentNode,v.root).inverse().multiply(toRoot(fill,v.root));edge.setAttribute('transform',`matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`);
 for(const rect of [fill,edge])for(const key of ['y','height'])rect.setAttribute(key,b[key]);
 fill.setAttribute('fill',cream);text.setAttribute('fill',cream);clip.append(edge);if(words)text.setAttribute('data-bar','');v.art.defs.append(clip);
 const over=svg('g',{'clip-path':`url(#${id})`,'pointer-events':'none','aria-hidden':'true'}),copy=text.cloneNode(true);
 over.append(copy);
 // The copy lies above the bar, whichever of the two the artwork draws last.
 if(text.compareDocumentPosition(fill)&Node.DOCUMENT_POSITION_FOLLOWING){
  const place=toRoot(fill.parentNode,v.root).inverse().multiply(toRoot(text.parentNode,v.root));
  over.setAttribute('transform',`matrix(${place.a} ${place.b} ${place.c} ${place.d} ${place.e} ${place.f})`);fill.after(over);
 }else text.after(over);
 return {b,fill,edge,text,copy,key:'',words:words&&layoutWords(words,b,m)};
}

const canvas=document.createElement('canvas').getContext('2d'),SIZE=22.5,GAP=.28;
function measure(text,size){canvas.font=`italic 700 ${size}px Arial`;return canvas.measureText(text).width;}

function layoutWords({before='',widest,after=''},b,m){
 const total=size=>(before?measure(before,size)+GAP*size:0)+measure(widest,size)+measure(after,size);
 const size=Math.min(SIZE,SIZE*(b.width-14)/total(SIZE)),middle=new DOMPoint(b.x+b.width/2,b.y+b.height/2).matrixTransform(m);
 const start=middle.x-total(size)/2,number=start+(before?measure(before,size)+GAP*size:0);
 return {before,after,size,y:middle.y+size*.36,start,number,end:number+measure(widest,size)};
}

// Digits line up at the right end of their place (times like 1/16 at the left).
function writeWords({text,words:w},value,{after=w.after,left=false}){
 for(const name of ['transform','text-anchor','letter-spacing'])text.removeAttribute(name);
 text.setAttribute('y',w.y);text.setAttribute('font-size',w.size);text.style.fontSize=`${w.size}px`;
 const parts=[[w.start,w.before&&`${w.before} `],[left?w.number:w.end-measure(value,w.size),value],[w.end,after]].filter(([,part])=>part);
 text.replaceChildren(...parts.map(([x,part])=>svg('tspan',{x},part)));
}

// Fill from `from` to `to` (0–1 of the frame) and show the label.
function setBar(bar,label,to,from=0,options={}){
 const x=bar.b.x+bar.b.width*Math.max(0,from),width=Math.max(0,bar.b.x+bar.b.width*Math.min(1,to)-x),key=`${label}|${options.after||''}|${x}|${width}`;
 if(bar.key===key)return;bar.key=key;
 for(const rect of [bar.fill,bar.edge]){rect.setAttribute('x',x);rect.setAttribute('width',width);}
 if(bar.words)writeWords(bar,label,options);else setText(bar.text,label);
 // The copy follows the label's fitted size and place (button-text.js).
 for(const {name,value} of bar.text.attributes)if(name!=='fill')bar.copy.setAttribute(name,value);
 for(const name of [...bar.copy.getAttributeNames()])if(!bar.text.hasAttribute(name))bar.copy.removeAttribute(name);
 bar.copy.replaceChildren(...[...bar.text.childNodes].map(n=>n.cloneNode(true)));
 for(const n of [bar.copy,...bar.copy.children])n.setAttribute('fill',BACKGROUND);
}

// Values on both sides of zero: up from the left edge, down from the right.
function setSignedBar(bar,label,spec,value){
 const scale=n=>encodeValue(spec,n)/encodeValue(spec,value<0?spec.min:spec.max);
 if(value<0)setBar(bar,label,1,1-scale(value));else setBar(bar,label,scale(value));
}

export { barFraction, createBar, setBar, setSignedBar };
