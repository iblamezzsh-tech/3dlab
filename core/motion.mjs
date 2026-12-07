/** Time-corrected motion response and adaptive workload policy. */
export function responseAlpha(dt,error,remote=false){
  const speed=remote?Math.min(32,14+Math.max(0,error)*18):14;
  return 1-Math.exp(-Math.max(0,Math.min(.1,dt))*speed);
}
export function trackingGrace(latency=0,remote=false){
  return remote?Math.max(320,Math.min(800,Math.max(0,latency)*2.5+160)):200;
}
export class VisionResolution {
  constructor(){this.width=640;this.slow=0;this.fast=0;this.average=0}
  observe(ms){if(!Number.isFinite(ms)||ms<0)return this.width;
    this.average=this.average?this.average*.85+ms*.15:ms;
    this.slow=this.average>62?this.slow+1:0;this.fast=this.average<32?this.fast+1:0;
    if(this.slow>=8&&this.width>384){this.width=this.width===640?480:384;this.slow=this.fast=0}
    else if(this.fast>=75&&this.width<640){this.width=this.width===384?480:640;this.slow=this.fast=0}
    return this.width;
  }
}

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/** One Euro-inspired adaptive filter: suppress stationary jitter, preserve intentional motion. */
export class RemotePointerFilter {
  reset(){this.raw=null;this.value=null;this.speed=0}
  constructor(){this.reset()}
  update(point,dt){
    if(!this.value){this.raw={...point};this.value={...point};return {...this.value}}
    dt=clamp(dt,.008,.2);
    const speed=Math.hypot(point.x-this.raw.x,point.y-this.raw.y)/dt;
    this.speed+=(Math.min(8,speed)-this.speed)*(1-Math.exp(-dt*18));
    const rate=clamp(8+this.speed*35,8,60),alpha=1-Math.exp(-dt*rate);
    this.raw={...point};
    this.value.x+=(point.x-this.value.x)*alpha;this.value.y+=(point.y-this.value.y)*alpha;
    return {...this.value};
  }
}
/** Fit a conservative bounding sphere within the camera frustum, including large scaled objects. */
export function maxFittableRadius(fov,aspect,depth=70){const t=Math.tan(fov*Math.PI/360)*Math.min(1,Math.max(.1,aspect));return depth*t/(1.08*Math.sqrt(1+t*t))}
export function remoteBounds(point,radius,fov,aspect){
  const tan=Math.tan(fov*Math.PI/360),a=Math.max(.1,aspect),r=clamp(radius||.1,.01,20);
  const tx=tan*a,ty=tan,margin=1.08;
  const minDepth=Math.max(3,r+1,r*margin*Math.sqrt(1+tx*tx)/tx,r*margin*Math.sqrt(1+ty*ty)/ty);
  const depth=clamp(-point.z,minDepth,Math.max(70,minDepth));
  const xLimit=Math.max(0,depth*tx-r*margin*Math.sqrt(1+tx*tx)),yLimit=Math.max(0,depth*ty-r*margin*Math.sqrt(1+ty*ty));
  return {x:clamp(point.x,-xLimit,xLimit),y:clamp(point.y,-yLimit,yLimit),z:-depth};
}
/** Reject tiny apparent-size changes; preserve slow deliberate depth movement. */
export function filteredDepth(previous,palm,initial,dt){
  const ratio=Math.log(Math.max(.025,palm)/Math.max(.025,initial));
  const dead=.09,z=clamp(Math.sign(ratio)*Math.max(0,Math.abs(ratio)-dead)*3.2,-1.5,1.5);
  return previous+(z-previous)*(1-Math.exp(-clamp(dt,.008,.2)*7));
}

/** Bounded visual prediction, disabled when the observation is stale. */
export function predictPosition(position,velocity,ageMs,enabled=true){
 const seconds=enabled&&ageMs<=120?clamp(ageMs/1000,0,.045):0;
 const speed=Math.hypot(velocity.x,velocity.y,velocity.z),gain=speed>8?8/speed:1;
 return {x:position.x+velocity.x*seconds*gain,y:position.y+velocity.y*seconds*gain,z:position.z+velocity.z*seconds*gain};
}
