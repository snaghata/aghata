// One label size for the text buttons and slider labels (undo, random,
// tempo, seq, reset durations, delete, tele, fill, magnet / anchor / bouncy,
// PLAY / FREE ...): the size of NEW / SAVE / LOAD, shrunk only where the word
// would not fit with about 1 mm free on both sides inside its button. Each
// label is centred in the hit box that holds it (tall icon buttons keep the
// label's own row). Labels whose text changes
// (values, play / stop) are refitted by setText through node.__fit.

const BUTTON_FONT=24.955;
// 1 mm on the iPad 9 screen (264 ppi, 1080 CSS px wide stage) in layout
// units of the 2160-unit artwork: 264/25.4/2 CSS px * 2 units per CSS px.
const MARGIN=10.4;
const LABEL=/^(undo|redo|random|new|save|load|export|advanced|tele|fill|delete|play|stop|free|sync|reset durations|reset|delay|seq|scale|wall hit|warp|clear|hide|view|hit|playhead)$/i;
const VALUE=/^(line|grid|strenght|magnet|anchor|bouncy|seq) \S|\bbpm$/i;

const canvas=document.createElement('canvas').getContext('2d');
function textWidth(text,size){canvas.font=`italic 700 ${size}px Arial`;return canvas.measureText(text).width;}

function isButtonLabel(text){const t=text.trim();return LABEL.test(t)||VALUE.test(t);}

function placeLabel(node,box){
 const text=node.textContent.trim(),room=box.w-2*MARGIN,width=textWidth(text,BUTTON_FONT);
 const size=width>room?Math.max(10,BUTTON_FONT*room/width):BUTTON_FONT;
 for(const span of node.querySelectorAll('tspan')){for(const a of ['x','y','dx','dy','font-size'])span.removeAttribute(a);span.style.fontSize='';}
 node.removeAttribute('transform');node.removeAttribute('letter-spacing');
 node.setAttribute('x',box.x+box.w/2);node.setAttribute('y',(box.middle??box.y+box.h/2)+size*.36);node.setAttribute('text-anchor','middle');
 node.setAttribute('font-size',size);node.style.fontSize=`${size}px`;
}

// Runs once per view while it is displayed (layout boxes are needed to pair
// each label with its button).
function fitButtonTexts(v){
 if(v.buttonTextsFitted||v.root.style.display==='none')return;v.buttonTextsFitted=true;
 const rootInverse=v.root.getCTM()?.inverse();if(!rootInverse)return;
 // Hit rects may sit in shifted groups (sequencer): use root coordinates.
 const boxes=[...v.hits.querySelectorAll('rect')].map(r=>{const m=rootInverse.multiply(r.getCTM()),x=Number(r.getAttribute('x')),y=Number(r.getAttribute('y')),p=new DOMPoint(x,y).matrixTransform(m),q=new DOMPoint(x+Number(r.getAttribute('width')),y+Number(r.getAttribute('height'))).matrixTransform(m);return {x:p.x,y:p.y,w:q.x-p.x,h:q.y-p.y};});
 const skip=new Set([...(v.playNodes||[])].filter(n=>n?.nodeType));
 for(const node of v.root.querySelectorAll('text')){
  if(skip.has(node)||node.hasAttribute('data-bar')||node.getAttribute('writing-mode')||node.closest('[data-panel]')||node.closest('.tool-cells')&&!isButtonLabel(node.textContent)||!isButtonLabel(node.textContent))continue;
  const ctm=node.getCTM(),bb=node.getBBox();if(!ctm||!bb.width)continue;
  const m=rootInverse.multiply(ctm),c=new DOMPoint(bb.x+bb.width/2,bb.y+bb.height/2).matrixTransform(m);
  const holders=boxes.filter(b=>c.x>=b.x&&c.x<=b.x+b.w&&c.y>=b.y&&c.y<=b.y+b.h).sort((a,b)=>a.w*a.h-b.w*b.h);
  if(!holders.length)continue;
  const holder=holders[0];
  // Box in the label's parent coordinates (artwork groups only translate / scale).
  const toParent=rootInverse.multiply(node.parentNode.getCTM()).inverse(),p=new DOMPoint(holder.x,holder.y).matrixTransform(toParent),q=new DOMPoint(holder.x+holder.w,holder.y+holder.h).matrixTransform(toParent);
  const box={x:p.x,y:p.y,w:q.x-p.x,h:q.y-p.y};
  // Tall buttons with an icon (sequencer play / stop): keep the label's row.
  if(holder.h>50)box.middle=new DOMPoint(c.x,c.y).matrixTransform(toParent).y;
  node.__fit=()=>placeLabel(node,box);node.__fit();
 }
}

export { BUTTON_FONT, fitButtonTexts, isButtonLabel };
