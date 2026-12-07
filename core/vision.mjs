import {VISION_ROOT,MODEL_URL,VISION_CLASSIC,MODEL_SHA256} from './config.mjs';
import {VisionResolution} from './motion.mjs';
import {verifiedModel} from './model-integrity.mjs';
const abortError=()=>new DOMException('Camera setup cancelled','AbortError');
async function createDetector(signal){
  const vision=await import(VISION_ROOT+'/vision_bundle.mjs');if(signal.aborted)throw abortError();
  const files=await vision.FilesetResolver.forVisionTasks(VISION_ROOT+'/wasm');if(signal.aborted)throw abortError();
  const buffer=await verifiedModel(MODEL_URL,MODEL_SHA256,signal);
  const options={baseOptions:{modelAssetBuffer:buffer,delegate:'GPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.55,minHandPresenceConfidence:.55,minTrackingConfidence:.55};
  let detector;try{detector=await vision.HandLandmarker.createFromOptions(files,options)}catch(error){if(signal.aborted)throw abortError();options.baseOptions.delegate='CPU';detector=await vision.HandLandmarker.createFromOptions(files,options)}
  if(signal.aborted){detector.close();throw abortError()}return detector;
}
class WorkerVision {
  constructor(worker,signal){this.worker=worker;this.signal=signal;this.pending=null;this.closed=false;this.sequence=0;this.kind='worker';this.resolution=new VisionResolution();this.abort=()=>this.close();
    signal.addEventListener('abort',this.abort,{once:true});worker.onmessage=e=>{const msg=e.data,p=this.pending;if(!p||p.id!==msg.id)return;clearTimeout(p.timeout);this.pending=null;msg.error?p.reject(new Error(msg.error)):p.resolve(msg.result)};
    worker.onerror=e=>{e.preventDefault();this.fail(new Error(e.message||'Vision worker failed'))};
  }
  fail(error){const p=this.pending;if(p){clearTimeout(p.timeout);this.pending=null;p.reject(error)}}
  request(type,body={},transfer=[],timeout=15000){if(this.closed||this.signal.aborted)return Promise.reject(abortError());if(this.pending)return Promise.reject(new Error('Vision request already in flight'));
    return new Promise((resolve,reject)=>{const id=++this.sequence;const timer=setTimeout(()=>{this.fail(new Error('Vision worker timed out'))},timeout);
      this.pending={id,resolve,reject,timeout:timer};try{this.worker.postMessage({id,type,...body},transfer)}catch(e){this.fail(e)}});
  }
  async detect(video,time){const started=performance.now(),w=video.videoWidth||640,h=video.videoHeight||480,max=this.resolution.width;const bitmap=await (w>max?createImageBitmap(video,{resizeWidth:max,resizeHeight:Math.max(1,Math.round(h*max/w)),resizeQuality:'low'}).catch(()=>createImageBitmap(video)):createImageBitmap(video));if(this.closed||this.signal.aborted){bitmap.close();throw abortError()}
    try{const result=await this.request('frame',{bitmap,time},[bitmap],3500);this.resolution.observe(performance.now()-started);return result}finally{try{bitmap.close()}catch{}}}
  close(){if(this.closed)return;this.closed=true;this.signal.removeEventListener('abort',this.abort);this.fail(abortError());this.worker.terminate()}
}
export async function createVision(signal,{allowWorker=true}={}){
  if(signal.aborted)throw abortError();
  if(allowWorker&&typeof Worker==='function'&&typeof OffscreenCanvas==='function'&&typeof createImageBitmap==='function'){
    let worker;try{worker=new WorkerVision(new Worker(new URL('./vision-worker.js',import.meta.url),VISION_CLASSIC?{}:{type:'module'}),signal);await worker.request('init',{root:VISION_ROOT,model:MODEL_URL,classic:VISION_CLASSIC,digest:MODEL_SHA256},[],30000);return worker}catch(error){worker?.close();if(signal.aborted)throw abortError();console.warn('Worker vision unavailable; using compatibility mode: '+(error?.message||String(error)))}
  }
  const local=new AbortController(),cancel=()=>local.abort();signal.addEventListener('abort',cancel,{once:true});let timer;let detector;try{detector=await Promise.race([createDetector(local.signal),new Promise((_,reject)=>{timer=setTimeout(()=>{local.abort();reject(new Error('Hand model setup timed out. Check your connection and retry.'))},25000)})])}finally{clearTimeout(timer);signal.removeEventListener('abort',cancel)}if(signal.aborted){detector.close();throw abortError()}let closed=false;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false}),resolution=new VisionResolution();resolution.width=480;
  return {kind:'main',detect(video,time){if(closed||signal.aborted)throw abortError();const start=performance.now(),w=video.videoWidth||640,h=video.videoHeight||480;let input=video;if(ctx&&w>resolution.width){const nw=resolution.width,nh=Math.max(1,Math.round(h*nw/w));if(canvas.width!==nw||canvas.height!==nh){canvas.width=nw;canvas.height=nh}ctx.drawImage(video,0,0,nw,nh);input=canvas}const r=detector.detectForVideo(input,time);resolution.observe(performance.now()-start);return r},close(){if(!closed){closed=true;detector.close();canvas.width=canvas.height=1}}};
}
