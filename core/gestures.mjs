import {RemotePointerFilter} from './motion.mjs';
/** Time-based pinch hysteresis, stable hand association and adaptive filtering. */
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const distance=(a,b,aspect=1)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
export const LOST_GRACE_MS=200;
export const DEFAULT_PINCH=Object.freeze({close:.32,release:.46});
/** Fuse normalized image-plane and estimated 3D hand distances when both are valid. */
export function pinchRatios(lm,aspect=1,world=null){const palm=Math.max(.025,distance(lm[0],lm[9],aspect)),image=[distance(lm[4],lm[8],aspect)/palm,distance(lm[4],lm[12],aspect)/palm];if(!world||world.length<21||![0,4,8,9,12].every(i=>['x','y','z'].every(k=>Number.isFinite(world[i]?.[k]))))return image;const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),size=d(world[0],world[9]);if(size<.015||size>.25)return image;const ratios=[d(world[4],world[8])/size,d(world[4],world[12])/size];return image.map((v,i)=>v*.65+ratios[i]*.35)}
export function derivePinchThresholds(open,closed){const median=a=>{const b=a.filter(Number.isFinite).slice().sort((x,y)=>x-y);return b.length>=8?b[Math.floor(b.length/2)]:NaN};const hi=median(open),lo=median(closed);if(!Number.isFinite(hi)||!Number.isFinite(lo)||hi-lo<.15||lo>.45)return null;const close=clamp(lo+(hi-lo)*.28,.12,.55),release=clamp(lo+(hi-lo)*.57,close+.07,.8);return {close,release}}
export function validThresholds(t){return !!t&&Number.isFinite(t.close)&&Number.isFinite(t.release)&&t.close>=.12&&t.close<=.55&&t.release>=t.close+.069&&t.release<=.8}
export class GestureTracker {
  constructor(){this.thresholds={...DEFAULT_PINCH};this.middleThresholds={...DEFAULT_PINCH};this.reset()}
  setThresholds(value,finger='index'){if(validThresholds(value)){if(finger==='middle')this.middleThresholds={...value};else this.thresholds={...value}}}
  reset(){this.tracks=[];this.nextId=1}
  update(result,now,{aspect=1,auto=true,map=(x,y)=>({x,y}),grace=LOST_GRACE_MS,remote=false}={}){
    this.tracks=this.tracks.filter(t=>now-t.lastSeen<=grace);
    const candidates=(result?.landmarks||[]).slice(0,2).map((lm,i)=>({lm,world:result.worldLandmarks?.[i],label:(result.handedness||result.handednesses)?.[i]?.[0]?.categoryName||''})).filter(c=>c.lm?.length>=21&&[0,4,8,9,12].every(i=>Number.isFinite(c.lm[i]?.x)&&Number.isFinite(c.lm[i]?.y)));
    let assignment=[],best=Infinity;
    const search=(i,used,picks,cost)=>{if(i===candidates.length){if(cost<best){best=cost;assignment=picks.slice()}return}
      const c=candidates[i];search(i+1,used,[...picks,null],cost+(remote?.65:.24));
      for(const t of this.tracks){if(used.has(t.id))continue;const dt=clamp((now-t.lastSeen)/1000,0,.12),same=!!c.label&&c.label===t.label,raw=distance(c.lm[0],t.wrist,aspect),predicted={x:t.wrist.x+(t.vx||0)*dt,y:t.wrist.y+(t.vy||0)*dt};const d=remote?Math.min(raw,distance(c.lm[0],predicted,aspect)+.04):raw;
        if(raw>(remote?(same?.85:.55):.32))continue;const penalty=c.label&&t.label&&c.label!==t.label?(remote?.35:.055):0;
        search(i+1,new Set([...used,t.id]),[...picks,t],cost+d+penalty-(remote&&same?.12:0))}};
    search(0,new Set(),[],0);
    const seen=new Set(),points=[];
    for(let i=0;i<candidates.length;i++){
      const {lm,label,world}=candidates[i];let t=assignment[i];if(!t){t={id:this.nextId++,kind:'none',pending:'none',pendingSince:now,count:0,lastSeen:now,wrist:lm[0],label,point:null,filter:new RemotePointerFilter(),palmFiltered:null};this.tracks.push(t)}
      seen.add(t.id);const dt=clamp((now-t.lastSeen)/1000,.008,.15);t.vx=clamp((lm[0].x-t.wrist.x)/dt,-8,8);t.vy=clamp((lm[0].y-t.wrist.y)/dt,-8,8);t.lastSeen=now;t.wrist=lm[0];t.label=label||t.label;
      const palm=Math.max(.025,distance(lm[0],lm[9],aspect)),[index,middle]=pinchRatios(lm,aspect,world);
      let proposed='none';
      if(t.kind==='index'&&index<this.thresholds.release)proposed='index';else if(auto&&t.kind==='middle'&&middle<this.middleThresholds.release)proposed='middle';
      else if(index<this.thresholds.close&&(!auto||index<=middle))proposed='index';else if(auto&&middle<this.middleThresholds.close)proposed='middle';
      if(proposed!==t.pending){t.pending=proposed;t.pendingSince=now;t.count=1}else t.count++;
      if(proposed!==t.kind&&t.count>=2&&now-t.pendingSince>=20)t.kind=proposed;
      const finger=t.kind==='middle'?12:8,raw=remote?map(1-lm[9].x,lm[9].y):map(1-(t.kind==='none'?lm[8].x:(lm[4].x+lm[finger].x)/2),t.kind==='none'?lm[8].y:(lm[4].y+lm[finger].y)/2);
      const speed=t.point?distance(raw,t.point)/dt:0,alpha=1-Math.exp(-dt*((remote?20:12)+clamp(speed*(remote?24:13),0,remote?60:42)));
      if(remote){t.point=t.filter.update(raw,dt);const measures=[distance(lm[0],lm[5],aspect),distance(lm[0],lm[9],aspect),distance(lm[0],lm[13],aspect),distance(lm[0],lm[17],aspect)].filter(Number.isFinite).sort((a,b)=>a-b);const size=Math.max(.025,(measures[1]+measures[2])/2||palm);t.palmFiltered=t.palmFiltered===null?size:t.palmFiltered+(size-t.palmFiltered)*(1-Math.exp(-dt*8))}else t.point=t.point?{x:t.point.x+(raw.x-t.point.x)*alpha,y:t.point.y+(raw.y-t.point.y)*alpha}:raw;
      const aim=map(1-lm[8].x,lm[8].y);points.push({key:String(t.id),kind:t.kind,held:t.kind!=='none',palm:remote?t.palmFiltered:palm,...t.point,aimX:aim.x,aimY:aim.y});
    }
    // Bound stale unmatched identities even under rapid movement and repeated occlusion.
    this.tracks=this.tracks.sort((a,b)=>b.lastSeen-a.lastSeen).slice(0,4);
    points.sort((a,b)=>Number(a.key)-Number(b.key));
    return {points,missingHeld:this.tracks.some(t=>t.kind!=='none'&&!seen.has(t.id))};
  }
}
