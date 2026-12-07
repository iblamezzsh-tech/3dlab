/** Fixed-step sphere approximation with bounded collisions; not exact rigid-body dynamics. */
const STEP=1/120,FLOOR=-1.58,WALL=5;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const radius=o=>Math.max(.01,o.radius*o.target.scale*.85);
function constrain(o){
  const p=o.target.position,v=o.velocity,r=radius(o),ground=FLOOR+r,limit=Math.max(0,WALL-r);
  if(p.y<ground){p.y=ground;v.y=v.y<-.35?-v.y*.36:0;const drag=Math.exp(-8*STEP);v.x*=drag;v.z*=drag}
  for(const axis of ['x','z']){if(limit===0){p[axis]=0;v[axis]=0}else if(Math.abs(p[axis])>limit){const side=Math.sign(p[axis]);p[axis]=side*limit;if(v[axis]*side>0)v[axis]*=-.35}}
}
export class PhysicsStepper{
  constructor(){this.accumulator=0}
  reset(){this.accumulator=0}
  advance(objects,seconds,locked=()=>false){
    this.accumulator+=clamp(Number.isFinite(seconds)?seconds:0,0,.1);let steps=0;
    while(this.accumulator+1e-9>=STEP&&steps<12){this.accumulator=Math.max(0,this.accumulator-STEP);steps++;this.step(objects,locked)}return steps;
  }
  step(objects,locked){
    for(const o of objects){if(locked(o))continue;const p=o.target.position,v=o.velocity;v.y-=9.81*STEP;p.x+=v.x*STEP;p.y+=v.y*STEP;p.z+=v.z*STEP;constrain(o)}
    for(let pass=0;pass<3;pass++)for(let i=0;i<objects.length;i++)for(let j=i+1;j<objects.length;j++){
      const a=objects[i],b=objects[j],wa=locked(a)?0:1,wb=locked(b)?0:1,total=wa+wb;if(!total)continue;
      const p=a.target.position,q=b.target.position,dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z,d=Math.hypot(dx,dy,dz),limit=radius(a)+radius(b);
      if(d>=limit)continue;const nx=d>1e-6?dx/d:1,ny=d>1e-6?dy/d:0,nz=d>1e-6?dz/d:0,c=Math.max(0,limit-d-.002)*.85/total;
      p.x-=nx*c*wa;p.y-=ny*c*wa;p.z-=nz*c*wa;q.x+=nx*c*wb;q.y+=ny*c*wb;q.z+=nz*c*wb;
      const av=a.velocity,bv=b.velocity,closing=(bv.x-av.x)*nx+(bv.y-av.y)*ny+(bv.z-av.z)*nz;
      if(closing<0){const impulse=-closing*(Math.abs(closing)>.4?1.25:1)/total;av.x-=nx*impulse*wa;av.y-=ny*impulse*wa;av.z-=nz*impulse*wa;bv.x+=nx*impulse*wb;bv.y+=ny*impulse*wb;bv.z+=nz*impulse*wb}
      if(wa)constrain(a);if(wb)constrain(b);
    }
  }
}
