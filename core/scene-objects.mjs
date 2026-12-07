import {geometry as createGeometry,updateDeformation} from './geometry.mjs';
import {SHAPES} from './project.mjs';
/** Owns transform serialization, quaternion interpolation and scene object cleanup. */
export function wrapAngle(value){return Number.isFinite(value)?Math.atan2(Math.sin(value),Math.cos(value)):NaN}
export function canonicalRotation(rotation){return rotation.map(wrapAngle)}
export function serializeObject(o){
  return {shape:o.shape,position:o.target.position.toArray(),rotation:canonicalRotation(o.target.rotation.toArray()),scale:o.target.scale,color:'#'+o.mesh.material.color.getHexString(),roughness:o.mesh.material.roughness,metalness:o.mesh.material.metalness,wireframe:o.mesh.material.wireframe,deformation:o.deformation||0,brushStrokes:(o.brushStrokes||[]).map(s=>s.slice())}
}
export function disposeObject(scene,o){scene.remove(o.mesh);o.mesh.geometry.dispose();o.mesh.material.dispose();o.edge.geometry.dispose();o.edge.material.dispose()}
export function createTransformInterpolator(THREE){
  const euler=new THREE.Euler(),rotation=new THREE.Quaternion();
  return (o,alpha)=>{const {mesh:m,target:t}=o;m.position.lerp(t.position,alpha);euler.set(t.rotation.x,t.rotation.y,t.rotation.z);rotation.setFromEuler(euler);m.quaternion.slerp(rotation,alpha);m.scale.setScalar(m.scale.x+(t.scale-m.scale.x)*alpha)}
}

export function createSceneObject(THREE,shape,source,id,index){const g=createGeometry(THREE,shape),mat=new THREE.MeshStandardMaterial({color:source?source.mesh.material.color:index?[0xb7b8d0,0xd6a67f,0x9297d4,0x8eb5c9][index%4]:0xb3b5c7,roughness:source?source.mesh.material.roughness:.24,metalness:source?source.mesh.material.metalness:.76,wireframe:source?.mesh.material.wireframe||false});const m=new THREE.Mesh(g,mat),e=new THREE.LineSegments(new THREE.EdgesGeometry(g,28),new THREE.LineBasicMaterial({color:0xe2d4bd,transparent:true,opacity:.18}));m.add(e);m.castShadow=true;m.receiveShadow=true;const i=index;const t={position:source?source.target.position.clone().add(new THREE.Vector3(.7,.3,0)):new THREE.Vector3(i?Math.cos(i*2.4)*Math.min(2.8,1+i*.28):0,0,i?Math.sin(i*2.4)*1.0:0),rotation:source?source.target.rotation.clone():new THREE.Vector3(.28,.55,0),scale:source?source.target.scale:1};m.position.copy(t.position);m.rotation.set(t.rotation.x,t.rotation.y,t.rotation.z);m.scale.setScalar(t.scale);g.computeBoundingSphere();const o={id,name:SHAPES[shape]+' '+String(id).padStart(2,'0'),mesh:m,edge:e,target:t,shape,velocity:new THREE.Vector3(),radius:g.boundingSphere.radius,deformation:0,brushStrokes:[],geometryRevision:0,basePositions:g.attributes.position.array.slice()};
return o;
}

export function createRestoredObject(THREE,v,id,index){const o=createSceneObject(THREE,v.shape,null,id,index);try{o.target.position.set(...v.position);o.target.rotation.set(...v.rotation.map(wrapAngle));o.target.scale=v.scale;o.mesh.position.copy(o.target.position);o.mesh.rotation.set(...o.target.rotation.toArray());o.mesh.scale.setScalar(v.scale);o.mesh.material.color.set(v.color);o.mesh.material.roughness=v.roughness;o.mesh.material.metalness=v.metalness;o.mesh.material.wireframe=!!v.wireframe;o.brushStrokes=(v.brushStrokes||[]).map(s=>s.slice());if(v.deformation||o.brushStrokes.length)updateDeformation(o,v.deformation||0,true);return o}catch(error){o.mesh.geometry.dispose();o.mesh.material.dispose();o.edge.geometry.dispose();o.edge.material.dispose();throw error}}
