import {validProject} from './project.mjs';
export async function recoverInitialProject(store,archive,timeout=1800){
 const local=store.load();if(validProject(local))return {project:local,source:'local'};
 let timer;try{const p=await Promise.race([archive.latest(),new Promise(r=>{timer=setTimeout(()=>r(null),timeout)})]);if(validProject(p))return {project:p,source:'archive'}}catch{}finally{clearTimeout(timer)}
 const p=store.getBackup();return validProject(p)?{project:p,source:'backup'}:{project:null,source:'default'};
}
export function prepareScene(values,create,dispose){const prepared=[];try{for(const v of values)prepared.push(create(v,prepared.length));return prepared}catch(e){for(const o of prepared)dispose(o);throw e}}
