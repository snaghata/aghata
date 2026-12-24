
const NS='http://www.w3.org/2000/svg';

const $=id=>document.getElementById(id);

const font='Arial-BoldItalicMT, Arial';

const cream='var(--app-ink)';

const inkContrast='var(--ink-contrast)';

function themeArtwork(node){
 for(const paint of ['fill','stroke']){
  if(node.getAttribute(paint)?.toLowerCase()==='#fdfade')node.setAttribute(paint,cream);
  for(const el of node.querySelectorAll(`[${paint}="#fdfade" i]`))el.setAttribute(paint,cream);
 }
}

function svg(tag,attrs={},text=null){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==null)n.textContent=text;return n;}

function box(el){return {x:Number(el.getAttribute('x')),y:Number(el.getAttribute('y')),w:Number(el.getAttribute('width')),h:Number(el.getAttribute('height'))};}

function formatNumber(x,dec=0){return Number(x).toFixed(dec);}

function setText(el,text){const spans=[...el.querySelectorAll('tspan')];if(spans.length){spans[0].textContent=text;spans.slice(1).forEach(n=>n.remove());}else el.textContent=text;el.__fit?.();}

function label(v,x,y,text,size=22,fill=cream){const n=svg('text',{x,y,fill,'font-family':font,'font-size':size,'font-weight':700,'font-style':'italic','text-anchor':'middle',class:'dynamic-label'},text);v.dynamic.append(n);return n;}

// Pop-up menus stay inside the 4:3 stage (the iPad screen area), not just
// the browser window: below the anchor when there is room, otherwise above
// it, and never taller than the stage. Call again when the content grows.
// The anchor's position is kept from opening time: the anchor itself may be
// hidden meanwhile (switching instrument type swaps the panel's title hit).
function placeMenu(menu,anchor=null){
 if(anchor)menu._anchorRect=anchor.getBoundingClientRect();const a=menu._anchorRect;if(!a||menu.hidden)return;
 const stage=$('stage').getBoundingClientRect(),gap=6;
 menu.style.maxHeight=`${Math.max(120,stage.height-2*gap)}px`;menu.style.maxWidth=`${Math.max(160,stage.width-2*gap)}px`;
 const width=menu.offsetWidth,height=menu.offsetHeight;
 let left=Math.max(stage.left+gap,Math.min(a.left,stage.right-width-gap)),top=a.bottom+5;
 if(top+height>stage.bottom-gap){
  if(a.top-5-height>=stage.top+gap)top=a.top-5-height;
  else{
   // A tall menu (the sound boxes) goes beside its anchor so the anchor
   // stays visible and tappable.
   top=Math.min(a.top,stage.bottom-gap-height);
   if(a.left-5-width>=stage.left+gap)left=a.left-5-width;
   else if(a.right+5+width<=stage.right-gap)left=a.right+5;
   else top=stage.bottom-gap-height;
  }
 }
 menu.style.left=`${left}px`;menu.style.top=`${Math.max(stage.top+gap,top)}px`;
}

export { NS, $, font, cream, inkContrast, themeArtwork, svg, box, formatNumber, setText, label, placeMenu };
