/* Classic worker: MediaPipe 0.10.14 uses importScripts for its WASM runtime. */
let detector=null;
self.onmessage=async ({data})=>{
  const {id,type}=data;
  try{
    if(type==='init'){
      const vision=await import(data.root+'/vision_bundle.mjs');
      const files=await vision.FilesetResolver.forVisionTasks(data.root+'/wasm');
      detector=await vision.HandLandmarker.createFromOptions(files,{canvas:new OffscreenCanvas(1,1),baseOptions:{modelAssetPath:data.model,delegate:'CPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.55,minHandPresenceConfidence:.55,minTrackingConfidence:.55});
      self.postMessage({id,result:true});return;
    }
    if(type==='frame'){
      try{if(!detector)throw new Error('Vision not initialized');const r=detector.detectForVideo(data.bitmap,data.time);self.postMessage({id,result:{landmarks:r.landmarks,handedness:r.handedness||r.handednesses}})}finally{data.bitmap?.close()}
    }
  }catch(error){self.postMessage({id,error:error?.message||String(error)})}
};
