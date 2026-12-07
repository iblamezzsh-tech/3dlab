/** Pure spatial interaction math shared by pointer and hand input. */
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function fitFeed(width,height,videoWidth,videoHeight){
  const sw=Math.max(1,width),sh=Math.max(1,height),aspect=Math.max(1,videoWidth)/Math.max(1,videoHeight);
  const w=Math.min(sw,sh*aspect),h=w/aspect;return{x:(sw-w)/2,y:(sh-h)/2,w,h,sw,sh};
}
export function mapHand(x,y,feed=null){
  if(feed)return{x:(feed.x+clamp(x,0,1)*feed.w)/feed.sw,y:(feed.y+clamp(y,0,1)*feed.h)/feed.sh};
  return{x:.025+clamp((x-.05)/.9,0,1)*.95,y:.045+clamp((y-.05)/.9,0,1)*.865};
}
export function pinchScale(initial,distance,initialDistance,gain=1){return clamp(initial*Math.pow(Math.max(.001,distance)/Math.max(.04,initialDistance),gain),.25,3.5)}
export function perspectiveHeight(fov,depth){return 2*Math.tan(fov*Math.PI/360)*Math.max(1,depth)}
