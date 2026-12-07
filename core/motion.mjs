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
