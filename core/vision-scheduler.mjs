/** Video-clock scheduling, one outstanding inference, cancellation by generation. */
export class VisionScheduler {
  constructor(video,{onResult,onError,canRun=()=>true,clock=()=>performance.now(),raf=cb=>requestAnimationFrame(cb),cancelRaf=id=>cancelAnimationFrame(id)}){
    Object.assign(this,{video,onResult,onError,canRun,clock,raf,cancelRaf});this.epoch=0;this.running=false;this.handle=null;this.pending=false;
  }
  start(pipeline){this.stop();this.pipeline=pipeline;this.running=true;this.lastMedia=-1;this.lastStart=-Infinity;this.schedule(this.epoch)}
  stop(){this.running=false;this.epoch++;if(this.handle!==null){if(this.video.requestVideoFrameCallback)this.video.cancelVideoFrameCallback?.(this.handle);else this.cancelRaf(this.handle)}this.handle=null;this.pending=false}
  schedule(epoch){if(!this.running||epoch!==this.epoch)return;const tick=(now,meta)=>{this.handle=null;this.tick(now,meta,epoch)};
    this.handle=this.video.requestVideoFrameCallback?this.video.requestVideoFrameCallback(tick):this.raf(tick)}
  tick(now,meta,epoch){
    if(!this.running||epoch!==this.epoch)return;
    const media=meta?.mediaTime??this.video.currentTime,interval=this.pipeline.kind==='worker'?16:50;
    if(this.pending||!this.canRun()||this.video.readyState<2||media===this.lastMedia||now-this.lastStart<interval){this.schedule(epoch);return}
    this.pending=true;this.lastMedia=media;this.lastStart=now;const start=this.clock(),pipeline=this.pipeline;
    Promise.resolve().then(()=>pipeline.detect(this.video,start)).then(result=>{
      if(this.running&&epoch===this.epoch&&this.canRun())this.onResult(result,this.clock(),this.clock()-start)
    }).catch(error=>{if(this.running&&epoch===this.epoch){this.stop();this.onError(error)}}).finally(()=>{if(this.running&&epoch===this.epoch){this.pending=false;this.schedule(epoch)}})
  }
}
