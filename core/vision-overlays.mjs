/** Canvas overlays: batched paths, frame deduplication and explicit resource boundaries. */
const connections=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
function skeleton(ctx,points,w,h,color,opacity,lineWidth,radius){
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.globalAlpha=opacity;ctx.lineWidth=lineWidth;ctx.beginPath();
  for(const [a,b] of connections){ctx.moveTo(points[a].x*w,points[a].y*h);ctx.lineTo(points[b].x*w,points[b].y*h)}ctx.stroke();
  ctx.globalAlpha=1;ctx.beginPath();for(const p of points){const x=p.x*w,y=p.y*h;ctx.moveTo(x+radius,y);ctx.arc(x,y,radius,0,Math.PI*2)}ctx.fill();
}
export function createVisionOverlays({video,landmarks,stage,spatial,arCanvas,mini}){
  const lctx=landmarks.getContext('2d'),sctx=spatial.getContext('2d'),actx=arCanvas.getContext('2d'),mctx=mini.getContext('2d');
  let lastAR=-1,lastMini=-1,lastARSize='',lastMiniSize='',lastSpatial=null,lastSpatialKey='';
  function drawLandmarks(hands){
    if(!video.videoWidth||!lctx)return;
    if(landmarks.width!==video.videoWidth||landmarks.height!==video.videoHeight){landmarks.width=video.videoWidth;landmarks.height=video.videoHeight}
    lctx.clearRect(0,0,landmarks.width,landmarks.height);for(const lm of hands)skeleton(lctx,lm,landmarks.width,landmarks.height,'#70efd0',.65,2,3);
  }
  function drawSpatial(hands,map,{holographic=false,ar=false,link=null}={}){
    if(!sctx)return;const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio||1,1.5),key=[w,h,dpr,holographic,ar,!!link].join(':');
    if(lastSpatial===hands&&lastSpatialKey===key&&!link)return;lastSpatial=hands;lastSpatialKey=key;
    if(spatial.width!==Math.round(w*dpr)||spatial.height!==Math.round(h*dpr)){spatial.width=Math.round(w*dpr);spatial.height=Math.round(h*dpr)}
    sctx.setTransform(dpr,0,0,dpr,0,0);sctx.clearRect(0,0,w,h);
    for(let k=0;k<hands.length;k++){const points=hands[k].map(p=>map(1-p.x,p.y)),color=holographic?(k?'#b8d7ff':'#66e5ff'):(k?'#ffc88d':'#b8ffce');skeleton(sctx,points,w,h,color,holographic?.65:ar?.7:.28,1.25,2)}
    if(link){sctx.strokeStyle=holographic?'#66e5ffbb':'#b8ffce99';sctx.setLineDash([4,5]);sctx.beginPath();sctx.moveTo(link.x*w,link.y*h);sctx.lineTo(link.toX*w,link.toY*h);sctx.stroke();sctx.setLineDash([])}
  }
  function drawAR(f){
    if(!actx||video.readyState<2)return;const w=stage.clientWidth,h=stage.clientHeight,key=w+':'+h;
    if(lastAR===video.currentTime&&lastARSize===key)return;lastAR=video.currentTime;lastARSize=key;
    if(arCanvas.width!==w||arCanvas.height!==h){arCanvas.width=w;arCanvas.height=h}
    actx.setTransform(1,0,0,1,0,0);actx.fillStyle='#080d10';actx.fillRect(0,0,w,h);actx.setTransform(-1,0,0,1,f.x+f.w,f.y);actx.drawImage(video,0,0,f.w,f.h);actx.setTransform(1,0,0,1,0,0);actx.fillStyle='rgba(7,15,13,.24)';actx.fillRect(f.x,f.y,f.w,f.h);
  }
  function drawMini(){
    if(!mctx||video.readyState<2||!video.videoWidth)return;
    const key=video.videoWidth+':'+video.videoHeight;if(lastMini===video.currentTime&&lastMiniSize===key)return;lastMini=video.currentTime;lastMiniSize=key;
    if(mini.width!==video.videoWidth||mini.height!==video.videoHeight){mini.width=video.videoWidth;mini.height=video.videoHeight}
    mctx.drawImage(video,0,0);mctx.drawImage(landmarks,0,0);
  }
  function clear(){for(const [canvas,ctx] of [[landmarks,lctx],[spatial,sctx],[arCanvas,actx],[mini,mctx]]){ctx?.setTransform(1,0,0,1,0,0);ctx?.clearRect(0,0,canvas.width,canvas.height)}lastSpatial=null;lastSpatialKey='';lastAR=lastMini=-1}
  return {drawLandmarks,drawSpatial,drawAR,drawMini,clear};
}
