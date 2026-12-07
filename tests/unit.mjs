import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validProject,ProjectHistory,ProjectStore,parseNumeric} from '../core/project.mjs';
import {GestureTracker,LOST_GRACE_MS,derivePinchThresholds} from '../core/gestures.mjs';
import {deformVertices,applyBrushStrokes} from '../core/geometry.mjs';
import {PhysicsStepper} from '../core/physics.mjs';
const item={shape:'field',position:[0,0,0],rotation:[0,0,0],scale:1,color:'#aa9977',roughness:.25,metalness:.6,wireframe:false,deformation:0};
const project=(name='test')=>({version:1,name,objects:[structuredClone(item)],selected:0});
const memory=()=>{const m=new Map();return{getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)}};
test('project validation rejects invalid, oversized and non-finite data',()=>{
  assert.ok(validProject(project()));
  for(const change of [{shape:'__proto__'},{scale:NaN},{scale:4},{color:'red'},{roughness:2},{position:[0,0]},{position:[129,0,0]},{deformation:1.6},{wireframe:'true'}])
    assert.equal(validProject({...project(),objects:[{...item,...change}]}),false);
  for(const p of [{...project(),name:{}},{...project(),objects:[]},{...project(),objects:Array(13).fill(item)},{...project(),selected:2}])assert.equal(validProject(p),false);
});
test('history isolates snapshots, deduplicates and branches after undo',()=>{
  const h=new ProjectHistory(3),a=project('A');assert.ok(h.push(a));a.name='mutated';assert.equal(h.current.name,'A');assert.equal(h.push(project('A')),false);
  h.push(project('B'));h.push(project('C'));assert.equal(h.step(-1).name,'B');assert.equal(h.step(1).name,'C');assert.equal(h.step(-1).name,'B');
  h.push(project('D'));assert.equal(h.canRedo,false);assert.equal(h.current.name,'D');h.push(project('E'));assert.equal(h.size,3);assert.equal(h.step(-1).name,'D');assert.equal(h.step(-1).name,'B');assert.equal(h.step(-1),null);
});
test('store migration, backup recovery and storage failures',()=>{
  const mem=memory(),s=new ProjectStore(mem);mem.setItem('3dlab.project.v5',JSON.stringify(project('legacy')));assert.equal(s.load().name,'legacy');
  assert.ok(s.save(project('working')));assert.ok(s.backup(s.load()));assert.ok(s.save(project('new')));assert.equal(s.getBackup().name,'working');assert.equal(s.load().name,'new');
  assert.equal(new ProjectStore({getItem(){throw Error('blocked')},setItem(){throw Error('quota')}}).save(project()),false);
  assert.equal(new ProjectStore(null).load(),null);
});
test('numeric input does not silently turn empty text into zero',()=>{
  for(const v of ['', ' ', 'NaN','Infinity','hello'])assert.equal(parseNumeric(v),null);
  assert.equal(parseNumeric('0'),0);assert.equal(parseNumeric('-1.25'),-1.25);
});
function hand(kind='none',x=.5){
  const lm=Array.from({length:21},()=>({x,y:.5,z:0}));lm[0]={x,y:.8};lm[9]={x,y:.5};lm[4]={x:x-.06,y:.4};lm[8]={x:x+(kind==='index'?-.05:.12),y:.4};lm[12]={x:x+(kind==='middle'?-.05:.16),y:.4};return lm;
}
const result=(hands,labels=[])=>({landmarks:hands,handedness:labels.map(categoryName=>[{categoryName}])});
test('pinch requires confirmation, hysteresis prevents false release',()=>{
  const g=new GestureTracker();assert.equal(g.update(result([hand('index')]),0).points[0].kind,'none');
  assert.equal(g.update(result([hand('index')]),33).points[0].kind,'index');
  const borderline=hand('index');borderline[8].x=.55; // ratio .11/.3, inside release hysteresis
  assert.equal(g.update(result([borderline]),66).points[0].kind,'index');
  assert.equal(g.update(result([hand()]),99).points[0].kind,'index');assert.equal(g.update(result([hand()]),132).points[0].kind,'none');
});
test('middle pinch and manual-mode gating',()=>{
  const g=new GestureTracker();g.update(result([hand('middle')]),0);assert.equal(g.update(result([hand('middle')]),33).points[0].kind,'middle');
  g.reset();g.update(result([hand('middle')]),0,{auto:false});assert.equal(g.update(result([hand('middle')]),33,{auto:false}).points[0].kind,'none');
});
test('hand identity survives reversed detection order and short dropout',()=>{
  const g=new GestureTracker();const a=g.update(result([hand('index',.3),hand('index',.7)],['Left','Right']),0).points;
  const b=g.update(result([hand('index',.7),hand('index',.3)],['Right','Left']),33).points;
  assert.equal(b[0].key,a[0].key);assert.equal(b[1].key,a[1].key);assert.ok(b[0].x>b[1].x);assert.ok(b.every(p=>p.held));
  assert.ok(g.update(result([hand('index',.3)],['Left']),66).missingHeld);
  const c=g.update(result([hand('index',.3),hand('index',.7)],['Left','Right']),99);
  assert.equal(c.missingHeld,false);assert.equal(c.points[1].key,b[1].key);
  assert.equal(g.update(result([]),99+LOST_GRACE_MS+1).missingHeld,false);
});
test('invalid landmarks are ignored safely',()=>{
  const g=new GestureTracker();assert.equal(g.update(result([[]]),0).points.length,0);
  const bad=hand();bad[8].x=NaN;assert.equal(g.update(result([bad]),33).points.length,0);
});
test('deformation is reversible and bounded',()=>{
  const base=new Float32Array([1,.4,.1,-.5,.7,1,0,0,0]),out=new Float32Array(base.length);
  assert.equal(deformVertices(base,out,8),1.5);assert.ok(out.some((v,i)=>Math.abs(v-base[i])>.001));assert.ok(out.every(Number.isFinite));
  deformVertices(base,out,0);assert.deepEqual([...out],[...base]);assert.equal(deformVertices(base,out,NaN),0);
});
const body=(x=0,y=2,z=0,r=1,s=1)=>({radius:r,target:{position:{x,y,z},scale:s},velocity:{x:0,y:0,z:0}});
test('fixed-step simulation yields same result across frame rates',()=>{
  const a=body(),b=body(),p=new PhysicsStepper(),q=new PhysicsStepper();
  for(let i=0;i<60;i++)p.advance([a],1/60);for(let i=0;i<30;i++)q.advance([b],1/30);
  assert.ok(Math.abs(a.target.position.y-b.target.position.y)<1e-8);assert.ok(Math.abs(a.velocity.y-b.velocity.y)<1e-8);
});
test('oversized object stays finite and does not bounce infinitely against negative wall bounds',()=>{
  const o=body(4,2,4,2,3.5),s=new PhysicsStepper();o.velocity.x=5;o.velocity.z=4;
  for(let i=0;i<120;i++)s.advance([o],1/60);
  assert.equal(o.target.position.x,0);assert.equal(o.target.position.z,0);assert.equal(o.velocity.x,0);assert.equal(o.velocity.z,0);assert.ok(Number.isFinite(o.target.position.y));
});
test('locked object stays fixed and overlapping bodies separate',()=>{
  const a=body(0,2,0),b=body(.1,2,0),s=new PhysicsStepper();
  for(let i=0;i<8;i++)s.advance([a,b],1/60,o=>o===a);
  assert.deepEqual(a.target.position,{x:0,y:2,z:0});assert.ok(Math.hypot(b.target.position.x,b.target.position.y-2,b.target.position.z)>1.5);
});

test('localized brush displaces only vertices inside radius and accepts negative strength',()=>{
  const v=new Float32Array([0,0,0, .2,0,0, 2,0,0]);applyBrushStrokes(v,[[0,0,0,0,1,0,.5,.4]]);
  assert.ok(v[1]>.39);assert.ok(v[4]>0&&v[4]<v[1]);assert.equal(v[7],0);
  const neg=new Float32Array([0,0,0]);applyBrushStrokes(neg,[[0,0,0,0,1,0,.5,-.4]]);assert.ok(neg[1]<-.39);
});
test('saved brush data is validated and bounded',()=>{
  const stroke=[0,0,0,0,1,0,.5,.3];assert.ok(validProject({...project(),objects:[{...item,brushStrokes:[stroke]}]}));
  assert.equal(validProject({...project(),objects:[{...item,brushStrokes:Array(25).fill(stroke)}]}),false);
  assert.equal(validProject({...project(),objects:[{...item,brushStrokes:[[0,0,0,0,3,0,.5,.3]]}]}),false);
});
test('pinch calibration requires distinct poses and yields ordered thresholds',()=>{
  const v=derivePinchThresholds(Array(12).fill(.8),Array(12).fill(.1));assert.ok(v.close>=.12&&v.release>v.close);
  assert.equal(derivePinchThresholds(Array(12).fill(.3),Array(12).fill(.28)),null);assert.equal(derivePinchThresholds([.8],[.1]),null);
});

import {fitFeed,mapHand,pinchScale,angleDelta,perspectiveHeight} from '../core/spatial.mjs';
test('camera mapping preserves video aspect and centers content',()=>{
  const f=fitFeed(1600,900,640,480);assert.equal(f.w/f.h,4/3);assert.deepEqual(mapHand(.5,.5,f),{x:.5,y:.5});assert.equal(mapHand(0,.5,f).x,.125);
  const portrait=fitFeed(390,800,640,480);assert.ok(portrait.y>0);assert.equal(mapHand(.5,.5,portrait).y,.5);
});
test('rotation follows shortest path and scale stays bounded',()=>{
  assert.ok(Math.abs(angleDelta(-Math.PI+.01,Math.PI-.01)-.02)<1e-8);assert.equal(pinchScale(1,100,.1),3.5);assert.equal(pinchScale(1,0,.1),.25);assert.ok(perspectiveHeight(42,5)>0);
});

import {resolveGestureTarget,cycleTarget,createHologram} from '../core/hologram.mjs';
test('hologram remote target does not require a raycast or overlap',()=>{
 const a={id:1},b={id:2};
 assert.equal(resolveGestureTarget({remote:true,selected:a,hit:null}),a);
 assert.equal(resolveGestureTarget({remote:true,selected:a,hit:b,two:true,center:b}),a);
 assert.equal(resolveGestureTarget({remote:false,selected:a,hit:null}),null);
 assert.equal(resolveGestureTarget({remote:false,selected:a,hit:b}),b);
 assert.equal(resolveGestureTarget({remote:false,selected:a,two:true,center:null,first:b}),b);
 assert.equal(cycleTarget([a,b],a,1),b);assert.equal(cycleTarget([a,b],a,-1),b);assert.equal(cycleTarget([],a),null);
});

import {responseAlpha,trackingGrace,VisionResolution} from '../core/motion.mjs';
test('motion response is continuous across frame rates and bounded',()=>{
 const a=responseAlpha(1/60,0,true);assert.ok(a>0&&a<1);
 assert.ok(responseAlpha(1/60,2,true)>a);
 assert.ok(Math.abs((1-a)**2-(1-responseAlpha(1/30,0,true)))<1e-10);
 assert.equal(responseAlpha(0,1,true),0);
});
test('adaptive hand dropout grace increases with inference latency and remains bounded',()=>{
 assert.equal(trackingGrace(10,false),200);assert.ok(trackingGrace(180,true)>trackingGrace(30,true));assert.equal(trackingGrace(5000,true),800);
 const g=new GestureTracker(),opts={remote:true,grace:600};
 g.update(result([hand('index')]),0,opts);g.update(result([hand('index')]),33,opts);
 assert.ok(g.update(result([]),350,opts).missingHeld);
 assert.ok(g.update(result([hand('index')]),430,opts).points[0].held);
});
test('worker resolution downshifts under sustained latency and recovers with hysteresis',()=>{
 const q=new VisionResolution();for(let i=0;i<25;i++)q.observe(95);assert.equal(q.width,384);
 for(let i=0;i<200;i++)q.observe(15);assert.equal(q.width,640);
});

test('hologram displays opaque built-in surface and restores original Field state',()=>{
  class Mat{constructor(options){Object.assign(this,options);this.visible=true;this.disposed=false}dispose(){this.disposed=true}}
  class Mesh{constructor(geometry,material){this.geometry=geometry;this.material=material}}
  const original={visible:true,color:123},edge={visible:true},children=[];
  const mesh={geometry:{},material:original,add:o=>children.push(o),remove:o=>children.splice(children.indexOf(o),1)};
  const o={mesh,edge},projection=createHologram({MeshPhongMaterial:Mat,Mesh});
  projection.sync([o],mesh,true,0,false);assert.equal(children.length,1);assert.equal(children[0].material.visible,true);assert.equal(children[0].geometry,mesh.geometry);assert.equal(original.visible,false);assert.equal(edge.visible,false);
  projection.sync([o],mesh,true,20,true);assert.equal(children.length,1);assert.equal(children[0].material.visible,true);
  projection.sync([o],mesh,false,40);assert.equal(children.length,0);assert.equal(original.visible,true);assert.equal(original.color,123);assert.equal(edge.visible,true);projection.dispose();
});

import {RemotePointerFilter,remoteBounds,filteredDepth} from '../core/motion.mjs';
test('remote pointer filters stationary noise while following deliberate motion',()=>{
 const p=new RemotePointerFilter();p.update({x:.5,y:.5},.033);
 let v=p.update({x:.501,y:.499},.033);assert.ok(Math.abs(v.x-.5)<.0005);
 for(let i=0;i<6;i++)v=p.update({x:.8,y:.5},.033);assert.ok(v.x>.77&&v.x<=.8);
});
test('remote bounds keep scaled forms within the frustum',()=>{
 for(const aspect of [.5,1,2]){const b=remoteBounds({x:99,y:-99,z:-1},2,42,aspect);const ty=Math.tan(42*Math.PI/360),tx=ty*aspect;assert.ok((-b.z*tx-Math.abs(b.x))/Math.sqrt(1+tx*tx)>=2-1e-8);assert.ok((-b.z*ty-Math.abs(b.y))/Math.sqrt(1+ty*ty)>=2-1e-8);assert.ok(b.z<-3);}
});
test('depth filter suppresses small size changes and follows deliberate depth movement',()=>{
 assert.equal(filteredDepth(0,.105,.1,.03),0);
 let v=0;for(let i=0;i<30;i++)v=filteredDepth(v,.17,.1,.033);assert.ok(v>1&&v<=1.5);
});

import {wrapAngle,canonicalRotation} from '../core/scene-objects.mjs';
import {predictPosition} from '../core/motion.mjs';
import {VisionScheduler} from '../core/vision-scheduler.mjs';
test('unlimited rotation remains persistable and equivalent',()=>{
 const a=wrapAngle(1001);assert.ok(Math.abs(a)<=Math.PI);assert.ok(Math.abs(Math.sin(a)-Math.sin(1001))<1e-10);
 assert.ok(canonicalRotation([1e5,-1e5,0]).every(v=>Math.abs(v)<=Math.PI));
});
test('prediction is bounded, ignores stale frames and does not mutate source',()=>{
 const p={x:1,y:2,z:3},v={x:100,y:0,z:0};assert.ok(Math.abs(predictPosition(p,v,100).x-1.36)<1e-9);assert.deepEqual(predictPosition(p,v,1000),p);assert.deepEqual(predictPosition(p,v,100,false),p);assert.equal(p.x,1);
});
test('video scheduler ignores stale asynchronous results after stopping',async()=>{
 let cb,resolve,results=0;const video={readyState:2,currentTime:1,requestVideoFrameCallback(fn){cb=fn;return 1},cancelVideoFrameCallback(){}};
 const scheduler=new VisionScheduler(video,{clock:()=>100,raf:fn=>{cb=fn;return 1},cancelRaf:()=>{},onResult:()=>results++,onError:()=>{}});
 scheduler.start({kind:'worker',detect:()=>new Promise(r=>resolve=r)});cb(100,{mediaTime:1});await Promise.resolve();scheduler.stop();resolve({landmarks:[]});await Promise.resolve();await Promise.resolve();await Promise.resolve();assert.equal(results,0);
});

import {maxFittableRadius} from '../core/motion.mjs';
test('large remote objects can be constrained below far-plane budget',()=>{const r=maxFittableRadius(42,.49,70),b=remoteBounds({x:0,y:0,z:-1},r,42,.49);assert.ok(-b.z<=70+1e-8);assert.ok(Number.isNaN(wrapAngle(NaN)))});

test('video scheduler ignores an observation started in an old interaction mode',async()=>{let cb,resolve,mode=1,received=0;const video={readyState:2,currentTime:1};const q=new VisionScheduler(video,{clock:()=>100,raf:fn=>{cb=fn;return 1},cancelRaf:()=>{},context:()=>mode,onResult:()=>received++,onError:()=>{}});q.start({kind:'worker',detect:()=>new Promise(r=>resolve=r)});cb(100,{mediaTime:1});await Promise.resolve();mode++;resolve({landmarks:[]});await Promise.resolve();await Promise.resolve();await Promise.resolve();assert.equal(received,0);q.stop()});

import {recoverInitialProject,prepareScene} from '../core/recovery.mjs';
test('startup recovers archived project before creating a default',async()=>{const store=new ProjectStore(memory());const recovered=await recoverInitialProject(store,{latest:async()=>project('Archived')});assert.equal(recovered.source,'archive');assert.equal(recovered.project.name,'Archived');assert.equal(store.load(),null)});
test('startup falls back to backup when archive unavailable',async()=>{const store=new ProjectStore(memory());store.backup(project('Backup'));const recovered=await recoverInitialProject(store,{latest:async()=>{throw Error('Unavailable')}});assert.equal(recovered.project.name,'Backup')});
test('transactional scene preparation cleans up staged objects on failure',()=>{const disposed=[];let failed=false;try{prepareScene([1,2,3],v=>{if(v===3)throw Error('allocation failed');return v},o=>disposed.push(o))}catch{failed=true}assert.ok(failed);assert.deepEqual(disposed,[1,2])});
test('fast same-handed remote motion preserves active pinch identity',()=>{const g=new GestureTracker(),opts={remote:true,grace:320};g.update(result([hand('index',.15)],['Left']),0,opts);const before=g.update(result([hand('index',.15)],['Left']),33,opts).points[0];const after=g.update(result([hand('index',.65)],['Left']),66,opts);assert.equal(after.points[0].key,before.key);assert.ok(after.points[0].held);assert.equal(after.missingHeld,false)});

import {fitDistance} from '../core/viewport.mjs';
test('scene framing is conservative for wide and portrait views',()=>{for(const aspect of [.3,1,2]){const d=fitDistance(10,42,aspect),a=Math.atan(Math.tan(42*Math.PI/360)*Math.min(1,aspect));assert.ok(d*Math.sin(a)>=11.2-1e-9)}});

import {RenderGovernor} from '../core/render-governor.mjs';
import {pinchRatios} from '../core/gestures.mjs';
test('idle rendering skips unchanged frames and resumes immediately',()=>{const g=new RenderGovernor();assert.ok(g.shouldRender('a'));assert.equal(g.shouldRender('a'),false);assert.ok(g.shouldRender('b'));assert.ok(g.shouldRender('b',true));g.invalidate();assert.ok(g.shouldRender('b'))});
test('estimated 3D landmarks augment pinch ratio without rejecting image-only input',()=>{const lm=hand('index');const world=lm.map(p=>({x:p.x*.15,y:p.y*.15,z:0}));world[8].z=.015;const a=pinchRatios(lm,1),b=pinchRatios(lm,1,world);assert.ok(b[0]>a[0]);assert.deepEqual(pinchRatios(lm,1,[]),a)});
test('middle pinch supports independent calibration',()=>{const g=new GestureTracker();g.setThresholds({close:.24,release:.4},'middle');assert.equal(g.middleThresholds.close,.24);assert.equal(g.thresholds.close,.32)});

import {ringColliderParts} from '../core/colliders.mjs';
test('compound ring parts preserve center and overlap adjacent spheres',()=>{for(const shape of ['torus','field'])for(const scale of [.25,1,3.5]){const p=ringColliderParts(shape,scale);assert.ok(p.length>=24);assert.ok(p.every(q=>Math.hypot(q.x,q.y,q.z)>q.radius));for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<a.radius+b.radius)}}assert.deepEqual(ringColliderParts('cube'),[])});
