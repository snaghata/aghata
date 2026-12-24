// References to the current Illustrator layout. Use exported IDs where
// available, otherwise identify the actual artwork by tag and coordinates.
// A future Illustrator export with changed geometry fails at the binding
// boundary instead of quietly assigning a control to the wrong artwork.
const rectAt=(x,y)=>(node)=>node.localName==='rect'&&node.getAttribute('x')===x&&node.getAttribute('y')===y;
const label=value=>node=>node.textContent.trim().replace(/\s+/g,' ')===value;
const cellAt=(x,y)=>node=>node.localName==='g'&&node.firstElementChild&&rectAt(x,y)(node.firstElementChild);

function find(nodes,name,match){
 const found=Array.from(nodes).filter(match);
 if(found.length!==1)throw Error(`Illustrator layout: expected one ${name}, found ${found.length}`);
 return found[0];
}

function commonArtwork(root){
 const nodes=root.children,get=(name,match)=>find(nodes,name,match);
 const byId=id=>get(id,node=>node.id===id);
 const circleAt=x=>get(`ball ${x}`,node=>node.localName==='circle'&&node.getAttribute('cx')===x);
 const tools=byId('tools');
 return {
  defs:get('definitions',node=>node.localName==='defs'),
  background:get('app background',node=>node.localName==='rect'&&node.getAttribute('width')==='2160'),
  field:get('drawing field',rectAt('248.3328','184.3223')),
  keyboard:byId('keyboard_palette_and_pb_control'),tools,
  balls:[circleAt('1473.1045'),circleAt('1057.323'),circleAt('1498.9603')],
  objectControls:get('wall controls',node=>node.localName==='g'&&node.children.length===4&&node.textContent.includes('velocity 112')),
  modeFrame:get('mode frame',rectAt('32.6737','1553.8364')),modeLabel:get('mode label',label('advanced')),
  exportFrame:get('export frame',rectAt('32.6737','1512.6998')),exportLabel:get('export label',label('fullscreen'))
 };
}

function toolbarArtwork(group){
 const nodes=group.children,get=(name,match)=>find(nodes,name,match);
 const cell=(name,x,y)=>get(name,cellAt(x,y));
 const rect=(name,x,y,fill)=>get(name,node=>rectAt(x,y)(node)&&(node.getAttribute('fill')===fill));
 const text=(name,value)=>get(name,node=>node.localName==='g'&&label(value)(node));
 return {
  oldTeleport:cell('teleport','33.3734','665.6966'),pencil:cell('pencil','113.3643','314.3767'),
  oldDelete:cell('left old shape','33.3734','507.0412'),oldFilledPen:cell('right old shape','112.751','507.0409'),
  oldEllipse:cell('ellipse','112.751','586.4144'),oldPolygon:cell('polygon','33.3734','586.319'),oldFill:cell('fill','112.751','665.6966'),
  strokeLabel:text('stroke label','5'),forceLabel:text('force label','strenght 5'),gridLabel:text('grid label','grid 0'),
  strokeFrame:rect('stroke frame','33.873','404.9448','none'),strokeFill:rect('stroke fill','33.873','404.9448','var(--app-ink)'),
  forceFill:rect('force fill','33.6151','835.6262','var(--app-ink)'),gridFrame:rect('grid frame','33.9866','456.1489','none')
 };
}

// The ECHO controls were removed from the app; their space holds MASTER PLAY.
function removeEchoArtwork(root,objectControls){
 const nodes=root.children,texts=value=>node=>node.localName==='text'&&label(value)(node);
 const steps=find(root.querySelectorAll('g'),'echo frames',cellAt('1980.1985','75.9708'));
 for(const node of [find(nodes,'echo title',texts('echo:')),find(nodes,'echo inv',texts('inv')),steps,objectControls.children[3]])node.remove();
}

export { removeEchoArtwork, commonArtwork, toolbarArtwork };
