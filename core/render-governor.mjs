/** On-demand GPU submission. The tracking and animation clocks remain independent. */
export class RenderGovernor {
 constructor(){this.last=null;this.draws=0;this.skipped=0}
 invalidate(){this.last=null}
 shouldRender(signature,busy=false){if(busy||signature!==this.last){this.last=signature;this.draws++;return true}this.skipped++;return false}
}
const q=n=>Math.round(n*100000);
export function sceneSignature(renderer,camera,objects,selected,options){
 const a=[renderer.domElement.width,renderer.domElement.height,renderer.shadowMap.enabled,camera.fov,camera.aspect,camera.far,...camera.position.toArray().map(q),...camera.quaternion.toArray().map(q),selected?.id||0,...options];
 for(const o of objects){const m=o.mesh,t=m.material;a.push(o.id,o.geometryRevision||0,...m.position.toArray().map(q),...m.quaternion.toArray().map(q),q(m.scale.x),t.color.getHex(),q(t.roughness),q(t.metalness),t.wireframe,o.edge.visible,q(o.edge.material.opacity))}
 return a.join('|');
}
