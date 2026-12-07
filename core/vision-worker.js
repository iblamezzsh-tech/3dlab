/* Classic worker in production; module worker for the raw-source fallback. */
let detector=null;
self.onmessage=async ({data})=>{
  const {id,type}=data;
  try{
    if(type==='init'){
      let vision;if(data.classic){importScripts(data.root+'/vision_bundle.classic.js');vision=self.__3dlabVision}else vision=await import(data.root+'/vision_bundle.mjs');
      const files=await vision.FilesetResolver.forVisionTasks(data.root+'/wasm');
      detector=await vision.HandLandmarker.createFromOptions(files,{canvas:new OffscreenCanvas(1,1),baseOptions:{modelAssetPath:data.model,delegate:'CPU'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.55,minHandPresenceConfidence:.55,minTrackingConfidence:.55});
      self.postMessage({id,result:true});return;
    }
    if(type==='frame'){
      try{if(!detector)throw new Error('Vision not initialized');const r=detector.detectForVideo(data.bitmap,data.time);self.postMessage({id,result:{landmarks:r.landmarks,handedness:r.handedness||r.handednesses}})}finally{data.bitmap?.close()}
    }
  }catch(error){self.postMessage({id,error:error?.message||String(error)})}
};
