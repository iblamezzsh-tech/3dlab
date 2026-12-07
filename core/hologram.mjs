/** Remote targeting and non-destructive holographic presentation. */
export function resolveGestureTarget({remote,selected,hit,two=false,center,first,second}){
  return remote?(selected||null):((two?(center||first||second):hit)||null);
}
export function cycleTarget(objects,selected,direction=1){
  if(!objects.length)return null;
  const i=objects.indexOf(selected),step=direction<0?-1:1;
  return objects[(i<0?0:(i+step+objects.length)%objects.length)];
}
/** Built-in opaque materials avoid custom GLSL compilation failures and additive overdraw.
 * Original materials remain untouched for project editing and Field mode.
 */
export function createHologram(THREE){
  const records=new Map();
  const normal=new THREE.MeshPhongMaterial({color:0x2588b7,emissive:0x124b70,emissiveIntensity:.65,specular:0x88dfff,shininess:48,side:THREE.DoubleSide});
  const selectedMaterial=new THREE.MeshPhongMaterial({color:0x48c9ff,emissive:0x127ba5,emissiveIntensity:.7,specular:0xc5f4ff,shininess:64,side:THREE.DoubleSide});
  const linkedMaterial=new THREE.MeshPhongMaterial({color:0x70dbff,emissive:0x1986b3,emissiveIntensity:.8,specular:0xd9faff,shininess:64,side:THREE.DoubleSide});
  function detach(o,r){o.mesh.remove(r.surface);o.mesh.material.visible=r.originalVisible;o.edge.visible=r.edgeVisible;}
  function sync(objects,selected,enabled,now,active=false){
    for(const [o,r] of records)if(!enabled||!objects.includes(o)){detach(o,r);records.delete(o)}
    if(!enabled)return;
    for(const o of objects){
      let r=records.get(o);
      if(!r){
        const surface=new THREE.Mesh(o.mesh.geometry,normal);
        surface.castShadow=false;surface.receiveShadow=false;surface.frustumCulled=false;
        r={surface,originalVisible:o.mesh.material.visible,edgeVisible:o.edge.visible};
        o.mesh.add(surface);records.set(o,r);
      }
      r.surface.material=o.mesh===selected?(active?linkedMaterial:selectedMaterial):normal;
      o.mesh.material.visible=false;o.edge.visible=false;
    }
  }
  return {sync,dispose(){for(const [o,r] of records)detach(o,r);records.clear();normal.dispose();selectedMaterial.dispose();linkedMaterial.dispose()}};
}
