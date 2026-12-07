/** Compound sphere approximation preserves the empty center of undeformed ring forms. */
export function ringColliderParts(shape,scale=1){
 if(!['torus','field'].includes(shape)||!Number.isFinite(scale)||scale<=0)return [];
 const count=shape==='field'?32:24,parts=[];
 for(let i=0;i<count;i++){const u=i/count*Math.PI*2,R=shape==='field'?1.12+.13*Math.cos(3*u):.8,z=shape==='field'?.22*Math.sin(3*u):0,r=shape==='field'?.32*1.24:.32;
   parts.push({x:R*Math.cos(u)*scale,y:R*Math.sin(u)*scale,z:z*scale,radius:r*scale})}
 return parts;
}
