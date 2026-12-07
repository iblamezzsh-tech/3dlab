/** Owns transform serialization, quaternion interpolation and scene object cleanup. */
export function wrapAngle(value){return Number.isFinite(value)?Math.atan2(Math.sin(value),Math.cos(value)):0}
export function canonicalRotation(rotation){return rotation.map(wrapAngle)}
export function serializeObject(o){
  return {shape:o.shape,position:o.target.position.toArray(),rotation:canonicalRotation(o.target.rotation.toArray()),scale:o.target.scale,color:'#'+o.mesh.material.color.getHexString(),roughness:o.mesh.material.roughness,metalness:o.mesh.material.metalness,wireframe:o.mesh.material.wireframe,deformation:o.deformation||0,brushStrokes:(o.brushStrokes||[]).map(s=>s.slice())}
}
export function disposeObject(scene,o){scene.remove(o.mesh);o.mesh.geometry.dispose();o.mesh.material.dispose();o.edge.geometry.dispose();o.edge.material.dispose()}
export function createTransformInterpolator(THREE){
  const euler=new THREE.Euler(),rotation=new THREE.Quaternion();
  return (o,alpha)=>{const {mesh:m,target:t}=o;m.position.lerp(t.position,alpha);euler.set(t.rotation.x,t.rotation.y,t.rotation.z);rotation.setFromEuler(euler);m.quaternion.slerp(rotation,alpha);m.scale.setScalar(m.scale.x+(t.scale-m.scale.x)*alpha)}
}
