/** Remote targeting and non-destructive holographic presentation. */
export function resolveGestureTarget({remote,selected,hit,two=false,center,first,second}){
  return remote?(selected||null):((two?(center||first||second):hit)||null);
}
export function cycleTarget(objects,selected,direction=1){
  if(!objects.length)return null;
  const i=objects.indexOf(selected),step=direction<0?-1:1;
  return objects[(i<0?0:(i+step+objects.length)%objects.length)];
}
export function createHologram(THREE){
  const records=new Map();
  const shader=new THREE.ShaderMaterial({
    uniforms:{time:{value:0},selected:{value:0},active:{value:0}},
    vertexShader:`varying vec3 vNormal;varying vec3 vView;varying vec3 vPos;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);vNormal=normalize(normalMatrix*normal);vView=normalize(-p.xyz);vPos=position;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`uniform float time;uniform float selected;uniform float active;varying vec3 vNormal;varying vec3 vView;varying vec3 vPos;
      void main(){float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vView))),2.);float scan=.5+.5*sin(vPos.y*45.-time*4.);float band=smoothstep(.94,1.,sin(vPos.y*7.-time*1.2));vec3 base=vec3(.015,.38,.66);vec3 color=base*(.35+.65*rim+.12*scan)+vec3(.02,.55,.8)*band*.18+vec3(.02,.35,.6)*active*.16;float alpha=(.36+.45*rim+.06*scan)*mix(.45,1.,selected);gl_FragColor=vec4(color,alpha);}`,
    transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending
  });
  const line=new THREE.MeshBasicMaterial({color:0x66dfff,wireframe:true,transparent:true,opacity:.012,depthWrite:false,blending:THREE.AdditiveBlending});
  function detach(o,r){o.mesh.remove(r.surface,r.wire);o.mesh.material.visible=r.originalVisible;o.edge.material.color.copy(r.edgeColor);o.edge.material.opacity=r.edgeOpacity;}
  function sync(objects,selected,enabled,now,active=false){
    const live=new Set(objects);
    for(const [o,r] of records)if(!enabled||!live.has(o)){detach(o,r);records.delete(o)}
    if(!enabled)return;
    shader.uniforms.time.value=now*.001;
    for(const o of objects){
      let r=records.get(o);
      if(!r){
        const surface=new THREE.Mesh(o.mesh.geometry,shader),wire=new THREE.Mesh(o.mesh.geometry,line);
        surface.renderOrder=2;wire.renderOrder=3;
        r={surface,wire,originalVisible:o.mesh.material.visible,edgeColor:o.edge.material.color.clone(),edgeOpacity:o.edge.material.opacity,selected:false,active:false};
        surface.onBeforeRender=()=>{shader.uniforms.selected.value=r.selected?1:0;shader.uniforms.active.value=r.active?1:0;shader.uniformsNeedUpdate=true};
        o.mesh.add(surface,wire);records.set(o,r);o.mesh.material.visible=false;o.edge.material.color.setHex(0x66dfff);
      }
      r.selected=o.mesh===selected;r.active=active;o.edge.material.opacity=r.selected?.13:.035;
    }
  }
  return {sync,dispose(){for(const [o,r] of records)detach(o,r);records.clear();shader.dispose();line.dispose()}};
}
