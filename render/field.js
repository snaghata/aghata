import { changes } from '../core/bridge.js?h=680d3db0c957a147';
import { H, W } from '../core/constants.js?h=cac072f25f71f353';
import { rotationHandle, selectedShapes } from '../editing/selection.js?h=218b92acbf94af28';
import { editorState, gridStep } from '../editing/state.js?h=9a2180734713b99e';
import { shapePoints } from '../geometry/deformation.js?h=587ae78c5fa0de7f';
import { routeClosed, routePoints } from '../geometry/routes.js?h=acde7b73df32be02';
import { pointBounds, shapeHasFill, wrapOffsets } from '../geometry/strokes.js?h=abf440ebc037a1dc';
import { ballState } from '../model/balls.js?h=609e2b69bb179cd8';
import { jointAnchor } from '../geometry/joint-frames.js?h=7c11887084f1ccac';
import { noteColor } from '../model/colors.js?h=9b62c3a22d83895b';
import { brush } from '../model/brush.js?h=2a9c62c15b909230';
import { preferences } from '../model/preferences.js?h=0aea4a600ef4ce3c';
import { currentShapes, scene, isOverlay } from '../model/scene.js?h=f5fa828e4dc1cbea';
import { cachedBrushLayers, draftLayers } from './brushes.js?h=8d177d8be4b6292d';
import { svg } from '../ui/svg.js?h=02bc7a6934c5b6a0';

// DELAY: black blue-noise dither (work/make-blue-noise.cjs, inlined so it
// also survives IMAGE EXPORT), drawn under all other elements. MUTE: grey with
// an even black dot raster in straight rows.
const BLUE_NOISE='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAEMElEQVR4nKWUWQ6cQAxEuf+lOx9RosHU8gwtjQaMl7Jd1dd1Xef6e/79k+cj4pxNnWk/wuZinO+0Jyxn+hPw7j0NcIJOw1J22kTK4bBJQwKumnCg2xBTzbeNKGa0RSBg6jS6TlBvZOTqtZjGrIftCxUJxROw+U3lTPEbWcbYbbPOVxV1gFyDBAfFQHwR7TdT/y3mJNAoTWrThbQ4C74Vp1oj8XTLtgGTn/hUEJs7wOXb6r8BJgOacc4/Fp221oACl74R3W4wEhZI/7ZhB7LRn26M0LyxNOFwvrZgok0CSmnp7CQ3qf3r43BIBjRQG/8EiEpB2VpTs5Z6vvnSqbdLiE67bb2xzuF0A53n8T3RW23LgU85Nw2o3ITuGwwynkxwO3n13uq0xp3NsRANrzkRaqZpNxY5SSl/Vzc9K4w3H6JdmmwDnDDm1zfVSL5Iwk0j7a5wsY6azX+erfxSnZv/dlpt+s1GdS3BClyuxoqRVJ8OuALh8hJAm/siYWo+Ut6bpmeSJpPk2wbihqFwOCzS/1waoAtM4NPdkIAqLA4wGUSr8Xhu226sUHlorjc5CaNa7sdyGh0T+MaI1hhh4Jc7I+IiuiVUdvHtu8uTBt0ovZIR0ZlL2mwKNG3a4VA4W37UI2kuFUhFN2DoPZJ8J64qSUorldzZFG0JW1queUhelfv/f2qWbIsMr+WY/w2Hq5nsLh9y3mhYvTeqb4ZGWUGez+0hFHcFNvRrA7YAQwPTly5A9ks2ji4U46fqzJNqfhmc8kEfU+LGDmXbal/l2eSfP1snAVOA1HYcBRMzCEuSpNJSyKBuA3BDIHYFrvm3vBvppFg3RAtkm4QwJuUhw0z3ThpuY85RQa5QA0bp3uq1plw+VdPZXgdFKgmwSULqP2FzfuQ+cDnPdNwAISy4rt403T7dKMEqjwNCtpUAz++JESlHit2y9dZbo6HySUUVAEr9JJkvsoosSFRMCR3IBtDFqecWT5ufRy6b6jfZCMDNQJWtfd/UP9OYAudpACnIZqP3wFsbctjKI1EwbWNzn7hab9gStdQ0TTXamkz1XRPqneS8+dXplEJpI+m0rTbmuG27d5crGh3lnZ96n4Bdc23oZCkJV2Rgm+AEkkA1aUzfRnui8d/3tCSVB2/S+aIJL3y//jtsrs5qi26rrZGkx5afbJXq3eJ2EyMT3PgoQHTIb2IRA9Rpd0D73xZuA2qgk9QaxkchSmc1ILJpZds0SVngnpscq4aV33bTDaTL3+6gFq/q1EYamKt8o1tqg//SdGMP0nt6dttuenxLYdKgi5vfo5PTY4un9FffEw7HOsIsW4MASz+V3AHfbNGBnrk3NVV+TDN3iHa3d0cbRsqf/FTNqulERcKCeUiswpMG13KkmAqWbEdteUPFNMSGZ+bcYrZJCNj23piV7gYiHdlIwXH79gdBIy02lUQoTAAAAABJRU5ErkJggg==';
const DELAY_PATTERN=`<pattern id="delay-pattern" width="96" height="96" patternUnits="userSpaceOnUse"><image href="${BLUE_NOISE}" width="96" height="96" preserveAspectRatio="none" style="image-rendering:pixelated"/></pattern><pattern id="mute-pattern" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#747478"/><circle cx="3.5" cy="3.5" r="1.55" fill="#000"/></pattern>`;
if(typeof document!=='undefined'&&!document.getElementById('delay-pattern')){const holder=document.createElementNS('http://www.w3.org/2000/svg','svg');holder.setAttribute('width','0');holder.setAttribute('height','0');holder.setAttribute('aria-hidden','true');holder.style.position='absolute';holder.innerHTML=`<defs>${DELAY_PATTERN}</defs>`;document.body.append(holder);}

function shapeColor(s){return s.material==='poop'?'#174b2a':s.material==='delay'?'url(#delay-pattern)':s.material==='mute'?'url(#mute-pattern)':s.material==='sand'?'url(#New_Pattern_3)':s.material==='ice'?'url(#New_Pattern_2)':s.material==='teleport'?'#231f20':noteColor(s.note);}

let cutMaskId=0;

// The field layer is redrawn whenever a wall moves, which is every frame while
// walls swing or flex. Rebuilding it each time churned the DOM and the garbage
// collector on Safari, so nodes are described and then matched against the
// existing children: unchanged nodes stay, changed attributes are written.
let cursor=0;

function build(desc){
 const el=svg(desc.tag,desc.attrs);el._attrs={...desc.attrs};
 for(const child of desc.children||[])el.append(build(child));
 return el;
}

// Keep compound nodes (masks, pins, joints and grid) alive too. A moving
// anchor updates just its coordinates, without serializing or replacing SVG.
function patch(el,desc){
 const cache=el._attrs??={};
 for(const key in desc.attrs){
  const value=desc.attrs[key];if(cache[key]!==value){el.setAttribute(key,value);cache[key]=value;}
 }
 for(const key in cache)if(!(key in desc.attrs)){el.removeAttribute(key);delete cache[key];}
 const children=desc.children||[];
 for(let i=0;i<children.length;i++){
  const child=children[i],existing=el.children[i];
  if(existing?.localName===child.tag)patch(existing,child);
  else if(existing)existing.replaceWith(build(child));
  else el.append(build(child));
 }
 while(el.children.length>children.length)el.lastElementChild.remove();
}

function place(v,desc){
 const existing=v.world.children[cursor++]||null;
 if(existing?.localName===desc.tag){patch(existing,desc);return existing;}
 const el=build(desc);
 if(existing)existing.replaceWith(el);else v.world.append(el);
 return el;
}

// The drawn extent of one element, brush details included.
function surfaceBounds(shape,points,margin=0){
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(const p of points){minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);}
 const padding=Math.max(2,shape.stroke*1.5)+margin;
 return {x:minX-padding,y:minY-padding,width:maxX-minX+padding*2,height:maxY-minY+padding*2};
}

// A transparent texture painted as both stroke and fill double-exposes the
// edge. Form the brush silhouette first and paint the pattern through that
// mask once. Cuts use the same mask, and the surface keeps its world-space
// pattern phase across the central fill and the outline.
function texturedSurface(v,shape,points,color,offset,selected,deformed){
 const id=`surface-${v.mode}-${++cutMaskId}`,bounds=surfaceBounds(shape,points);
 const silhouette=cachedBrushLayers(shape,points,'#fff','#fff',{},deformed);
 const cuts=(shape.cutouts||[]).map(c=>({tag:'circle',attrs:{cx:c.x+offset.x,cy:c.y+offset.y,r:c.r,fill:'#000'}}));
 return [
  {tag:'mask',attrs:{id,...bounds,maskUnits:'userSpaceOnUse',maskContentUnits:'userSpaceOnUse'},children:[...silhouette,...cuts]},
  {tag:'rect',attrs:{...bounds,fill:color,mask:`url(#${id})`,...(selected?{class:'selected-object'}:{})}}
 ];
}

// The mask of a patterned area is expensive to rebuild (7 ms a frame in Safari
// on a fast Mac), so while the area is dragged the pattern paints the
// brush layers directly. A layer that rides on a transform gets the inverse in
// its pattern, which keeps the pattern in its place in the world.
const patternBase=new Map();
function liftedSurface(v,shape,points,color,selected){
 const layers=cachedBrushLayers(shape,points,'#fff','#fff'),transform=layers[0]?.attrs.transform||'';
 if(layers.some(layer=>layer.tag!=='path'||(layer.attrs.transform||'')!==transform))return null;
 let paint=color;const descs=[];
 if(transform){
  const source=color.slice(5,-1),id=`lifted-${v.mode}-${++cutMaskId}`,m=new DOMMatrix(transform.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number)).inverse();
  if(!patternBase.has(source))patternBase.set(source,document.getElementById(source)?.getAttribute('patternTransform')||'');
  descs.push({tag:'pattern',attrs:{id,href:`#${source}`,patternTransform:`matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f}) ${patternBase.get(source)}`.trim()}});paint=`url(#${id})`;
 }
 const painted=layers.map(({tag,attrs})=>({tag,attrs:{...attrs,...(attrs.fill==='#fff'?{fill:paint}:{}),...(attrs.stroke==='#fff'?{stroke:paint}:{})}}));
 descs.push({tag:'g',attrs:selected?{class:'selected-object'}:{},children:painted});return descs;
}

function drawingDescs(v,shape,offset={x:0,y:0},selected=false){
 const actual=shapePoints(shape),deformed=actual!==shape.points;
 const points=offset.x||offset.y?actual.map(p=>({x:p.x+offset.x,y:p.y+offset.y})):actual;
 const color=shapeColor(shape),filled=shapeHasFill(shape),extra={};
 if(editorState.draft?.shape===shape)return draftLayers(shape,color,filled,editorState.draft.tool.startsWith('pencil'));
 if(filled&&points.length>=3&&color.startsWith('url(')&&!deformed&&!shape.cutouts?.length&&editorState.draggedShapes.has(shape)){
  const lifted=liftedSurface(v,shape,points,color,selected);if(lifted)return lifted;
 }
 if(filled&&points.length>=3&&color.startsWith('url('))return texturedSurface(v,shape,points,color,offset,selected,deformed);
 if(selected)extra.class='selected-object';
 const descs=[];
 if(shape.cutouts?.length){
  const id=`erased-${v.mode}-${++cutMaskId}`;extra.mask=`url(#${id})`;
  // Only as large as the element (and its selection glow): a field-sized
  // mask per erased element costs the GPU a full-screen layer each.
  const bounds=surfaceBounds(shape,points,selected?16:0);
  descs.push({tag:'mask',attrs:{id,...bounds,maskUnits:'userSpaceOnUse',maskContentUnits:'userSpaceOnUse'},children:[{tag:'rect',attrs:{...bounds,fill:'#fff'}},...shape.cutouts.map(c=>({tag:'circle',attrs:{cx:c.x+offset.x,cy:c.y+offset.y,r:c.r,fill:'#000'}}))]});
 }
 descs.push(...cachedBrushLayers(shape,points,color,filled?color:null,extra,deformed));
 return descs;
}

function drawingPath(v,shape,offset={x:0,y:0}){let path=null;for(const desc of drawingDescs(v,shape,offset))path=place(v,desc);return path;}

function selectionRectDesc(bounds,marquee){
 return {tag:'rect',attrs:{x:bounds.minX,y:bounds.minY,width:bounds.maxX-bounds.minX,height:bounds.maxY-bounds.minY,class:marquee?'selection-marquee':'selection-bounds','aria-hidden':'true'}};
}

function drawSelectionRect(bounds,marquee){return build(selectionRectDesc(bounds,marquee));}

function renderShapes(v){
 if(!v)return;cursor=0;cutMaskId=0;if(scene.grid>0&&preferences.showGrid){const step=gridStep(),id=`grid-${v.mode}`;place(v,{tag:'pattern',attrs:{id,width:step,height:step,patternUnits:'userSpaceOnUse'},children:[{tag:'path',attrs:{d:`M${step} 0H0V${step}`,fill:'none',stroke:'#231f20','stroke-width':.8,opacity:.22}}]});place(v,{tag:'rect',attrs:{x:0,y:0,width:W,height:H,fill:`url(#${id})`,'pointer-events':'none'}});}
 // DELAY texture lies under every other element.
 const shapes=currentShapes();
 for(const delay of [true,false])for(const shape of shapes){
  if((shape.material==='delay')!==delay||isOverlay(shape))continue;
  const selected=editorState.selection.has(shape);
  for(const offset of wrapOffsets(scene.warp?pointBounds([shape],true):null)){
   for(const desc of drawingDescs(v,shape,offset,selected))place(v,desc);
   if(shape.pin&&preferences.showPins)renderPin(v,shape.pin,offset);
  }
 }
 if(preferences.showPins)renderJoints(v);
 if(scene.routesVisible)for(const [index,ball] of ballState.balls.entries()){
  if(ball.playMode!=='playhead')continue;
  for(const path of ball.paths)renderPlayheadPath(v,path,ball,index===ballState.selectedBall);
 }
 if(editorState.draft?.route)renderPlayheadPath(v,editorState.draft.route,ballState.balls[editorState.draft.routeBall],true);
 if(editorState.draft?.shape)drawingPath(v,editorState.draft.shape);
 const bounds=pointBounds(selectedShapes(),true);
 if(bounds&&!editorState.draft?.marquee){
  // SELECTION BOX 'drag' draws the rectangle only while it is dragged out.
  if(preferences.selectionBox!=='drag')place(v,selectionRectDesc(bounds,false));
  if(brush.tool==='select'){
   const h=rotationHandle(bounds);
   place(v,{tag:'g',attrs:{class:'selection-rotate','aria-hidden':'true'},children:[
    {tag:'line',attrs:{x1:h.x,y1:h.edgeY,x2:h.x,y2:h.y+(h.y<h.edgeY?h.r:-h.r)}},
    {tag:'circle',attrs:{cx:h.x,cy:h.y,r:h.r}},
    {tag:'path',attrs:{d:`M${h.x-8} ${h.y-3}A8.5 8.5 0 1 1 ${h.x-3} ${h.y+8}`,class:'selection-rotate-arrow'}}]});
  }
 }
 if(editorState.draft?.marquee)place(v,selectionRectDesc(editorState.draft.marquee,true));
 while(v.world.children.length>cursor)v.world.lastElementChild.remove();
 renderOverlay(v,shapes);
 changes.field=false;
}

// Text on top has its own layer above the balls and the turtle.
function renderOverlay(v,shapes){
 if(!v.overlay)return;cursor=0;const layer={mode:v.mode,world:v.overlay};
 for(const shape of shapes)if(isOverlay(shape))for(const offset of wrapOffsets(scene.warp?pointBounds([shape],true):null))for(const desc of drawingDescs(layer,shape,offset,editorState.selection.has(shape)))place(layer,desc);
 while(v.overlay.children.length>cursor)v.overlay.lastElementChild.remove();
}

function renderPin(v,pin,offset){
 const x=pin.x+offset.x,y=pin.y+offset.y;
 place(v,{tag:'g',attrs:{class:'wall-pin','pointer-events':'none'},children:[{tag:'circle',attrs:{cx:x,cy:y,r:10,fill:'#fff',stroke:'#222','stroke-width':2.5}},{tag:'circle',attrs:{cx:x,cy:y,r:4,fill:'#222'}}]});
}

// A joint is drawn once, at its first member's anchor, as a ring around a dot.
function renderJoints(v){
 const seen=new Map();
 for(const shape of currentShapes())for(const joint of shape.joints||[]){const entry=seen.get(joint.id);if(entry)entry.count++;else seen.set(joint.id,{shape,joint,count:1});}
 for(const {shape,joint,count} of seen.values()){
  if(count<2)continue;const p=jointAnchor(shape,joint);if(!p)continue;
  place(v,{tag:'g',attrs:{class:'wall-joint','pointer-events':'none'},children:[{tag:'circle',attrs:{cx:p.x,cy:p.y,r:11,fill:'none',stroke:'#fff','stroke-width':5}},{tag:'circle',attrs:{cx:p.x,cy:p.y,r:11,fill:'none',stroke:'#222','stroke-width':2.5}},{tag:'circle',attrs:{cx:p.x,cy:p.y,r:4.5,fill:'#222'}}]});
 }
}

function renderPlayheadPath(v,route,ball,selected){
 const points=routePoints(route);if(!points.length)return;
 const d=points.map((point,index)=>`${index?'L':'M'}${point.x} ${point.y}`).join(' ')+(routeClosed(route,ball.pathMode)&&points.length>2?'Z':'');
 place(v,{tag:'path',attrs:{d,fill:'none',stroke:ball.color,'stroke-width':selected?4:3,'stroke-dasharray':'9 7','stroke-linecap':'round','stroke-linejoin':'round',opacity:selected?.9:.55,class:'playhead-route'}});
}

export { shapeColor, cutMaskId, drawingPath, drawSelectionRect, renderShapes, renderPin, renderPlayheadPath };
