/** Geometry construction and reversible parametric deformation. */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function makeFieldGeometry(THREE){
  const rows=144,cols=28,pos=[],idx=[],tau=Math.PI*2;
  for(let i=0;i<=rows;i++){const u=i/rows*tau,cu=Math.cos(u),su=Math.sin(u),R=1.12+.13*Math.cos(3*u),z0=.22*Math.sin(3*u);
    for(let j=0;j<=cols;j++){const v=j/cols*tau,phase=v+u*2,rad=.32*(1+.16*Math.cos(3*phase)+.08*Math.cos(10*u+3*v));
      pos.push((R+rad*Math.cos(v))*cu,(R+rad*Math.cos(v))*su,z0+rad*Math.sin(v));}}
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;idx.push(a,b,a+1,b,b+1,a+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function geometry(THREE,shape){switch(shape){
  case'field':return makeFieldGeometry(THREE);
  case'sphere':return new THREE.SphereGeometry(1.05,48,32);
  case'torus':return new THREE.TorusGeometry(.8,.32,28,64);
  case'pyramid':return new THREE.ConeGeometry(1.2,1.95,4,14);
  case'knot':return new THREE.TorusKnotGeometry(.72,.24,128,18);
  case'icosa':return new THREE.IcosahedronGeometry(1.22,2);
  case'cube':return new THREE.BoxGeometry(1.65,1.65,1.65,12,12,12);
  default:throw new RangeError('Unknown geometry: '+shape);
}}
export function deformVertices(base,output,value){
  value=clamp(Number.isFinite(value)?value:0,-1.5,1.5);
  for(let i=0;i<base.length;i+=3){const x=base[i],y=base[i+1],z=base[i+2],a=value*y*.9,c=Math.cos(a),s=Math.sin(a),pulse=1+.16*value*Math.sin(y*2.1);
    output[i]=(x*c-z*s)*pulse;output[i+1]=y+.20*value*Math.sin(x*1.5);output[i+2]=x*s+z*c}
  return value;
}
/** Local pull/push strokes use a compact smooth falloff and a surface normal. */
export function applyBrushStrokes(positions,strokes){
  for(const [cx,cy,cz,nx,ny,nz,radius,strength] of strokes){
    const radius2=radius*radius;
    for(let i=0;i<positions.length;i+=3){
      const dx=positions[i]-cx,dy=positions[i+1]-cy,dz=positions[i+2]-cz,d2=dx*dx+dy*dy+dz*dz;
      if(d2>=radius2)continue;const t=1-d2/radius2,w=t*t*strength;
      positions[i]+=nx*w;positions[i+1]+=ny*w;positions[i+2]+=nz*w;
    }
  }
  return positions;
}
export function updateDeformation(o,value,force=false){
  if(!o)return false;value=clamp(Number(value)||0,-1.5,1.5);
  if(!force&&Math.abs(value-o.deformation)<.001)return false;
  const g=o.mesh.geometry,a=g.attributes.position;
  o.deformation=deformVertices(o.basePositions,a.array,value);applyBrushStrokes(a.array,o.brushStrokes||[]);o.geometryRevision=(o.geometryRevision||0)+1;a.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();o.radius=g.boundingSphere.radius;o.edge.visible=Math.abs(value)<.001&&!o.brushStrokes?.length;return true;
}
