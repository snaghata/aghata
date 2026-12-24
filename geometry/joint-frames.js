// A joint anchor is stored in each member shape's own frame: origin at the
// first point, x axis towards a reference point (the farthest at creation).
// It therefore follows every translation and rotation of the points without
// being updated, survives saving as plain numbers, and is re-based only when
// the point array itself is replaced (elastic densification).
function frameOf(points,index){
 const o=points[0],r=points[index];if(!o||!r||index<=0)return null;
 const dx=r.x-o.x,dy=r.y-o.y,length=Math.hypot(dx,dy);if(length<1)return null;
 return {ox:o.x,oy:o.y,cos:dx/length,sin:dy/length};
}

function farthestIndex(points){
 let best=0,distance=0;const o=points[0];
 for(let i=1;i<points.length;i++){const d=Math.hypot(points[i].x-o.x,points[i].y-o.y);if(d>distance){distance=d;best=i;}}
 return distance>=1?best:0;
}

function jointAnchor(shape,joint){
 const f=frameOf(shape.points,joint.i);if(!f)return null;
 return {x:f.ox+joint.lx*f.cos-joint.ly*f.sin,y:f.oy+joint.lx*f.sin+joint.ly*f.cos};
}

function frameJoint(shape,id,point){
 const i=farthestIndex(shape.points),f=frameOf(shape.points,i);if(!f)return null;
 const dx=point.x-f.ox,dy=point.y-f.oy;
 return {id,i,lx:dx*f.cos+dy*f.sin,ly:-dx*f.sin+dy*f.cos};
}

// Joint edits bump the version so cached joint groups are rebuilt.
const jointState={version:0};

// Keep the joints' world positions when the point array is replaced; map
// carries them through a geometric transform (flip / rotate) of the points.
function rebaseJoints(shape,update,map=null){
 if(!shape.joints?.length)return update();
 const anchors=shape.joints.map(joint=>jointAnchor(shape,joint));update();
 shape.joints=shape.joints.map((joint,k)=>anchors[k]&&frameJoint(shape,joint.id,map?map(anchors[k]):anchors[k])).filter(Boolean);
 if(!shape.joints.length)delete shape.joints;jointState.version++;
}

// Re-assign joints when a shape is replaced by pieces (eraser, turtle): each
// joint goes to the piece still holding its anchor; an eaten anchor is dropped.
function reassignJoints(original,pieces,holds){
 const joints=original.joints||[],anchors=joints.map(joint=>jointAnchor(original,joint));
 for(const piece of pieces)delete piece.joints;
 joints.forEach((joint,k)=>{
  const anchor=anchors[k];if(!anchor)return;const owner=pieces.find(piece=>holds(piece,anchor));if(!owner)return;
  const framed=frameJoint(owner,joint.id,anchor);if(framed)(owner.joints??=[]).push(framed);
 });
 jointState.version++;
}

// Every shape joined (directly or through a chain) to the given ones.
function jointConnected(shapes,all){
 const result=new Set(shapes),ids=new Set();let grown=true;
 for(const shape of result)for(const joint of shape.joints||[])ids.add(joint.id);
 while(grown){grown=false;for(const shape of all)if(!result.has(shape)&&shape.joints?.some(joint=>ids.has(joint.id))){result.add(shape);grown=true;for(const joint of shape.joints)ids.add(joint.id);}}
 return [...result];
}

// Pasted copies get their own joint ids; a joint with only one copied member is dropped.
function remapJointIds(shapes){
 const counts=new Map();for(const shape of shapes)for(const joint of shape.joints||[])counts.set(joint.id,(counts.get(joint.id)||0)+1);
 const ids=new Map([...counts].filter(([,n])=>n>1).map(([id])=>[id,`j${Date.now().toString(36)}${Math.random().toString(36).slice(2,8)}`]));
 for(const shape of shapes){if(!shape.joints)continue;shape.joints=shape.joints.filter(joint=>ids.has(joint.id)).map(joint=>({...joint,id:ids.get(joint.id)}));if(!shape.joints.length)delete shape.joints;}
 jointState.version++;
}

export { jointState, frameOf, farthestIndex, jointAnchor, frameJoint, rebaseJoints, reassignJoints, jointConnected, remapJointIds };
