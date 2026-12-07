/** Camera-relative transforms and conservative scene fitting. */
import {remoteBounds,maxFittableRadius} from './motion.mjs';
export function objectRadius(o){const sphere=o.mesh.geometry.boundingSphere;return Math.max(.01,(sphere?.radius||o.radius||1)+(sphere?.center?.length()||0))}
export function constrainRemote(THREE,camera,object,position,scale){
 camera.updateMatrixWorld(true);
 const radius=objectRadius(object),maxScale=Math.min(3.5,Math.max(.25,maxFittableRadius(camera.fov,camera.aspect)/radius)),s=Math.max(.25,Math.min(maxScale,scale));
 const p=camera.worldToLocal(position.clone()),b=remoteBounds(p,radius*s,camera.fov,camera.aspect);
 p.set(b.x,b.y,b.z);return {position:camera.localToWorld(p),scale:s};
}
export function fitDistance(radius,fov,aspect){const half=Math.atan(Math.tan(fov*Math.PI/360)*Math.max(.1,Math.min(1,aspect)));return Math.max(7,Math.max(1,radius)/Math.sin(half)*1.12)}
export function sceneFrame(THREE,objects,camera){
 const box=new THREE.Box3();
 for(const o of objects){const r=objectRadius(o)*o.target.scale,p=o.target.position;box.expandByPoint(new THREE.Vector3(p.x-r,p.y-r,p.z-r));box.expandByPoint(new THREE.Vector3(p.x+r,p.y+r,p.z+r))}
 const center=box.getCenter(new THREE.Vector3()),radius=Math.max(1,box.getSize(new THREE.Vector3()).length()/2);
 return {center,distance:fitDistance(radius,camera.fov,camera.aspect),radius};
}
export function visibleSphere(camera,object,center=object.target.position,scale=object.target.scale){
 camera.updateMatrixWorld(true);const p=camera.worldToLocal(center.clone()),r=objectRadius(object)*scale,d=-p.z,ty=Math.tan(camera.fov*Math.PI/360),tx=ty*camera.aspect;
 return d-r>camera.near&&d+r<camera.far&&d*tx-Math.abs(p.x)>=r*Math.sqrt(1+tx*tx)&&d*ty-Math.abs(p.y)>=r*Math.sqrt(1+ty*ty);
}
