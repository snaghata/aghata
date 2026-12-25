import { uiActions, uiUpdates } from '../core/bridge.js?h=680d3db0c957a147';
import { cycleBrush } from '../editing/drawing.js?h=d07c23dfaab52e0a';
import { selectedShapes } from '../editing/selection.js?h=218b92acbf94af28';
import { BRUSH_LABELS, POLYGON_CYCLE, SHAPE_CYCLE, brush, brushOf } from '../model/brush.js?h=2a9c62c15b909230';
import { brushLayers } from '../render/brushes.js?h=8d177d8be4b6292d';
import { makeHit } from './controls.js?h=814169bd6dd020c0';
import { chooseTextTool, textOnTop } from './text-tool.js?h=09cec284b6091b23';
import { cream, svg } from './svg.js?h=02bc7a6934c5b6a0';

// The drawing-tool cells of the left toolbar (layout coordinates of the
// Illustrator artwork, one cell = 79.378 units). The original shape icons
// are hidden and redrawn here because the cells now cycle:
//   row 394: DELETE      | filled pen (moved up from 507, under eraser / pen)
//   row 586: SHAPE       | POLYGON
//   row 666: TELE over FILL | BRUSH
//   row 886: TEXT        | PIN (ui/common.js)
const CELL=79.378;
const cells={
 delete:{x:33.373,y:393.758},
 pencilFill:{x:112.75,y:393.758},
 shape:{x:33.373,y:586.32},
 polygon:{x:112.75,y:586.32},
 teleport:{x:33.373,y:665.70,h:CELL/2},
 fill:{x:33.373,y:665.70+CELL/2,h:CELL/2},
 brush:{x:112.75,y:665.70},
 text:{x:33.873,y:886.403}
};
const font={'font-family':'Arial-BoldItalicMT, Arial','font-style':'italic','font-weight':700,'text-anchor':'middle',fill:cream};
const centre=name=>{const c=cells[name];return {x:c.x+(c.w||CELL)/2,y:c.y+(c.h||CELL)/2};};

function shapeIcon(kind){
 const {x,y}=centre('shape'),a={fill:'none',stroke:cream,'stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round'};
 if(kind==='ellipse')return svg('circle',{cx:x,cy:y,r:28,...a});
 if(kind==='line')return svg('line',{x1:x-24,y1:y+27,x2:x+24,y2:y-27,...a});
 return svg('rect',{x:x-27,y:y-27,width:54,height:54,...a});
}

function polygonIcon(sides){
 const {x,y}=centre('polygon'),r=30,points=Array.from({length:sides},(_,i)=>{const t=-Math.PI/2+i*2*Math.PI/sides;return `${(x+r*Math.cos(t)).toFixed(2)},${(y+r*Math.sin(t)+(sides===3?5:0)).toFixed(2)}`;}).join(' ');
 return svg('polygon',{points,fill:'none',stroke:cream,'stroke-width':2,'stroke-linejoin':'round'});
}

function brushPreview(style){
 const {x,y}=centre('brush'),g=svg('g',{'pointer-events':'none'});
 const points=Array.from({length:24},(_,i)=>{const t=i/23;return {x:x-26+52*t,y:y+9+Math.sin(t*Math.PI*1.6+.3)*-9};});
 for(const layer of brushLayers({brush:style,brushSeed:20251,stroke:7,closed:false},points,cream,null))g.append(svg(layer.tag,layer.attrs));
 g.append(svg('text',{x,y:y-19,'font-size':15,...font},BRUSH_LABELS[style]));
 return g;
}

function bindToolCells(v,toolsArt){
 // Hide the original single-shape, teleport and fill icons; keep the frames.
 for(const node of [toolsArt.oldTeleport,toolsArt.oldDelete,toolsArt.oldFilledPen,toolsArt.oldEllipse,toolsArt.oldPolygon,toolsArt.oldFill])node.children[1]?.setAttribute('visibility','hidden');
 const art=svg('g',{class:'tool-cells','pointer-events':'none'});v.dynamic.append(art);
 // TELE above FILL in one cell.
 art.append(svg('line',{x1:cells.fill.x,y1:cells.fill.y,x2:cells.fill.x+CELL,y2:cells.fill.y,stroke:cream,'stroke-width':2}));
 for(const name of ['teleport','fill']){const {x,y}=centre(name);art.append(svg('text',{x,y:y+6,'font-size':18,...font},name==='teleport'?'tele':'fill'));}
 // TEXT in the free square beside the pin; the word above tells its kind.
 art.append(svg('rect',{x:cells.text.x,y:cells.text.y,width:CELL,height:CELL,fill:'none',stroke:cream,'stroke-width':2}));
 const text=centre('text');art.append(svg('text',{x:text.x,y:text.y+30,'font-size':44,...font},'Aa'));
 const textKind=svg('text',{x:text.x,y:text.y-19,'font-size':15,...font});art.append(textKind);
 const del=centre('delete');art.append(svg('text',{x:del.x,y:del.y+6,'font-size':18,...font},'delete'));
 // Filled pen: a filled freehand blob with the pen above it.
 const pen=centre('pencilFill');
 const blob=svg('path',{d:`M${pen.x-27} ${pen.y+20} C${pen.x-34} ${pen.y+4} ${pen.x-18} ${pen.y-8} ${pen.x-4} ${pen.y+2} C${pen.x+8} ${pen.y+10} ${pen.x+6} ${pen.y+27} ${pen.x-10} ${pen.y+28} C${pen.x-18} ${pen.y+29} ${pen.x-24} ${pen.y+26} ${pen.x-27} ${pen.y+20} Z`,fill:cream});
 art.append(blob);
 const pencilArt=toolsArt.pencil.children[1];
 if(pencilArt){
  const penTransform=`translate(${pen.x+9} ${pen.y-9}) scale(.68) translate(-153.05 -354.07)`;
  const copy=pencilArt.cloneNode(true);const holder=svg('g',{transform:penTransform});holder.append(copy);art.append(holder);
  // The pen is an outline, so the blob showed through it. Cut the pen's
  // silhouette plus a small gap out of the blob: the cell background (also
  // the selected color) then shows inside and around the pen.
  const outline=(pencilArt.tagName==='path'?pencilArt:pencilArt.querySelector('path'))?.getAttribute('d')?.split('Z')[0];
  if(outline){
   const id=`filled-pen-cut-${v.mode}`,mask=svg('mask',{id,maskUnits:'userSpaceOnUse',x:pen.x-60,y:pen.y-60,width:120,height:120});
   mask.append(svg('rect',{x:pen.x-60,y:pen.y-60,width:120,height:120,fill:'#fff'}));
   mask.append(svg('path',{d:outline+'Z',transform:penTransform,fill:'#000',stroke:'#000','stroke-width':7,'stroke-linejoin':'round'}));
   art.append(mask);blob.setAttribute('mask',`url(#${id})`);
  }
 }
 v.toolCells={art,textKind,shapeIcon:null,polygonIcon:null,brushPreview:null,shown:{}};
 const hit=(name,label,action)=>{const c=cells[name];const h=makeHit(v,{x:c.x,y:c.y,w:c.w||CELL,h:c.h||CELL},label,action);h.classList.add('tool-choice');return h;};
 const shapeHit=hit('shape','Shape tool',()=>{
  const next=SHAPE_CYCLE.includes(brush.tool)?SHAPE_CYCLE[(SHAPE_CYCLE.indexOf(brush.tool)+1)%SHAPE_CYCLE.length]:(brush.shapeKind||'rectangle');
  brush.shapeKind=next;uiActions.selectTool(next);
 });
 const polygonHit=hit('polygon','Polygon tool',()=>{
  if(brush.tool==='polygon')brush.polygonSides=POLYGON_CYCLE[(POLYGON_CYCLE.indexOf(brush.polygonSides)+1)%POLYGON_CYCLE.length]||3;
  uiActions.selectTool('polygon');uiUpdates.status(`${brush.polygonSides} sides`);
 });
 for(const kind of SHAPE_CYCLE)v.toolHits[kind]=shapeHit;
 v.toolHits.polygon=polygonHit;
 v.toolHits.pencilFill=hit('pencilFill','Filled pen',()=>uiActions.selectTool('pencilFill'));
 v.toolHits.text=hit('text','Text',chooseTextTool);
 v.toolHits.delete=hit('delete','Delete',()=>uiActions.selectTool('delete'));
 v.toolHits.teleport=hit('teleport','teleport',()=>uiActions.selectTool('teleport'));
 v.toolHits.fill=hit('fill','fill',()=>uiActions.selectTool('fill'));
 const brushHit=makeHit(v,{x:cells.brush.x,y:cells.brush.y,w:CELL,h:CELL},'Brush',()=>{cycleBrush();});
 v.brushHit=brushHit;
 refreshToolCells(v);
}

// Icons follow the active shape, polygon and brush (rebuilt only on change).
function refreshToolCells(v){
 const c=v.toolCells;if(!c)return;
 const kind=SHAPE_CYCLE.includes(brush.tool)?brush.tool:(brush.shapeKind||'rectangle');
 const shapes=selectedShapes(),style=shapes.length?brushOf(shapes[0]):brushOf({brush:brush.brushStyle});
 const textKind=textOnTop()?'on top':'balls hit';
 if(c.shown.text!==textKind){c.textKind.textContent=textKind;v.toolHits.text?.setAttribute('aria-label',`Text ${textKind}`);c.shown.text=textKind;}
 if(c.shown.kind!==kind){c.shapeIcon?.remove();c.shapeIcon=shapeIcon(kind);c.art.append(c.shapeIcon);c.shown.kind=kind;}
 if(c.shown.sides!==brush.polygonSides){c.polygonIcon?.remove();c.polygonIcon=polygonIcon(brush.polygonSides);c.art.append(c.polygonIcon);c.shown.sides=brush.polygonSides;}
 if(c.shown.style!==style){c.brushPreview?.remove();c.brushPreview=brushPreview(style);c.art.append(c.brushPreview);c.shown.style=style;v.brushHit?.setAttribute('aria-label',`Brush ${BRUSH_LABELS[style]}`);}
}

export { bindToolCells, refreshToolCells };
