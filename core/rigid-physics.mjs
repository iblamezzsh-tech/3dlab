import {RAPIER_URL} from './config.mjs';
import {ringColliderParts} from './colliders.mjs';
/** Optional real rigid-body dynamics. Convex hulls approximate non-convex meshes. */
const STEP=1/120;
export async function createRigidPhysics(THREE){
  const imported=await import(RAPIER_URL),R=imported.default||imported;
  await R.init();
  const world=new R.World({x:0,y:-9.81,z:0});world.timestep=STEP;
  const bodies=new Map();let accumulator=0,disposed=false;
  const fixed=(x,y,z,hx,hy,hz)=>{const b=world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x,y,z));world.createCollider(R.ColliderDesc.cuboid(hx,hy,hz).setFriction(.7),b)};
  fixed(0,-1.83,0,50,.25,50);
  fixed(5.25,8,0,.25,10,5);fixed(-5.25,8,0,.25,10,5);fixed(0,8,5.25,5,10,.25);fixed(0,8,-5.25,5,10,.25);
  const q=new THREE.Quaternion(),e=new THREE.Euler();
  const orientation=o=>{e.set(o.target.rotation.x,o.target.rotation.y,o.target.rotation.z);q.setFromEuler(e);return{x:q.x,y:q.y,z:q.z,w:q.w}};
  function collider(o){
    const s=o.target.scale;
    if(o.shape==='sphere'&&!o.deformation&&!o.brushStrokes?.length)return R.ColliderDesc.ball(1.05*s);
    if(o.shape==='cube'&&!o.deformation&&!o.brushStrokes?.length)return R.ColliderDesc.cuboid(.825*s,.825*s,.825*s);
    const attr=o.mesh.geometry.attributes.position,verts=new Float32Array(attr.array.length);
    for(let i=0;i<verts.length;i++)verts[i]=attr.array[i]*s;
    return R.ColliderDesc.convexHull(verts)||R.ColliderDesc.ball(Math.max(.05,o.radius*s));
  }
  function createColliders(o,body){const ring=!o.deformation&&!o.brushStrokes?.length?ringColliderParts(o.shape,o.target.scale):[];const descriptors=ring.length?ring.map(p=>R.ColliderDesc.ball(p.radius).setTranslation(p.x,p.y,p.z).setDensity(1/ring.length)): [collider(o)];return descriptors.map(d=>world.createCollider(d.setFriction(.62).setRestitution(.26),body))}
  const signature=o=>[o.target.scale,o.deformation,o.geometryRevision||0].join('/');
  function create(o){
    const p=o.target.position,desc=R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setRotation(orientation(o)).setLinearDamping(.18).setAngularDamping(.32).setCcdEnabled(true);
    const body=world.createRigidBody(desc),colliders=createColliders(o,body);
    body.setLinvel(o.velocity,true);const entry={body,colliders,signature:signature(o),locked:false,last:null,velocity:null};bodies.set(o,entry);return entry;
  }
  function read(o,entry){
    const p=entry.body.translation(),r=entry.body.rotation(),v=entry.body.linvel();
    o.target.position.set(p.x,p.y,p.z);q.set(r.x,r.y,r.z,r.w);e.setFromQuaternion(q);o.target.rotation.set(e.x,e.y,e.z);o.velocity.set(v.x,v.y,v.z);
    entry.last=[p.x,p.y,p.z,e.x,e.y,e.z];entry.velocity=[v.x,v.y,v.z];
  }
  function sync(o,entry,locked){
    const {body}=entry,p=o.target.position,r=o.target.rotation,sig=signature(o);
    if(!locked&&sig!==entry.signature){for(const c of entry.colliders)world.removeCollider(c,true);entry.colliders=createColliders(o,body);entry.signature=sig;}
    if(locked){if(!entry.locked){body.setBodyType(R.RigidBodyType.KinematicPositionBased,true);entry.locked=true}body.setNextKinematicTranslation(p);body.setNextKinematicRotation(orientation(o));return;}
    if(entry.locked){body.setBodyType(R.RigidBodyType.Dynamic,true);body.setTranslation(p,true);body.setRotation(orientation(o),true);body.setLinvel(o.velocity,true);body.setAngvel({x:0,y:0,z:0},true);entry.locked=false;return}
    if(entry.last&&[p.x,p.y,p.z,r.x,r.y,r.z].some((v,i)=>Math.abs(v-entry.last[i])>1e-5)){body.setTranslation(p,true);body.setRotation(orientation(o),true);body.setLinvel(o.velocity,true);body.setAngvel({x:0,y:0,z:0},true)}
    else if(entry.velocity&&[o.velocity.x,o.velocity.y,o.velocity.z].some((v,i)=>Math.abs(v-entry.velocity[i])>1e-5))body.setLinvel(o.velocity,true);
  }
  return {kind:'rapier',advance(objects,dt,isLocked){
    if(disposed)return;const live=new Set(objects);
    for(const [o,entry] of bodies)if(!live.has(o)){world.removeRigidBody(entry.body);bodies.delete(o)}
    for(const o of objects)sync(o,bodies.get(o)||create(o),isLocked(o));
    accumulator+=Math.max(0,Math.min(.1,dt));let steps=0;while(accumulator+1e-9>=STEP&&steps++<12){world.step();accumulator=Math.max(0,accumulator-STEP)}
    for(const o of objects)if(!isLocked(o))read(o,bodies.get(o))
  },dispose(){if(!disposed){disposed=true;bodies.clear();world.free()}}};
}
