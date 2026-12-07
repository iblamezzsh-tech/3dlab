import {test} from 'node:test';
import assert from 'node:assert/strict';
import {RAPIER_URL} from '../dist/core/config.mjs';
const imported=await import(RAPIER_URL);const R=imported.default||imported;
import {ringColliderParts} from '../core/colliders.mjs';
test('Rapier compound torus uses multiple colliders without filling its hole',async()=>{
 await R.init();const world=new R.World({x:0,y:0,z:0});
 try{const body=world.createRigidBody(R.RigidBodyDesc.fixed());const parts=ringColliderParts('torus',1),colliders=parts.map(p=>world.createCollider(R.ColliderDesc.ball(p.radius).setTranslation(p.x,p.y,p.z),body));world.step();
 assert.equal(colliders.length,24);
 assert.ok(colliders.every(c=>!c.containsPoint({x:0,y:0,z:0})));
 assert.ok(colliders.some(c=>c.containsPoint({x:.8,y:0,z:0})));
 }finally{world.free()}
});
