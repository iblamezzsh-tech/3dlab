/** Secondary, bounded IndexedDB recovery archive. LocalStorage remains the synchronous primary store. */
import {validProject} from './project.mjs';
export class ProjectArchive {
  constructor(factory=globalThis.indexedDB,{name='3dlab.recovery.v1',limit=12}={}){this.factory=factory;this.name=name;this.limit=limit;this.db=null;this.opening=null;this.last='';this.queue=Promise.resolve()}
  open(){if(this.db)return Promise.resolve(this.db);if(this.opening)return this.opening;
    if(!this.factory)return Promise.reject(new Error('IndexedDB unavailable'));
    this.opening=new Promise((resolve,reject)=>{const request=this.factory.open(this.name,1);
      request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('checkpoints'))db.createObjectStore('checkpoints',{keyPath:'id',autoIncrement:true})};
      request.onsuccess=()=>{this.db=request.result;this.db.onversionchange=()=>{this.db.close();this.db=null;this.opening=null};resolve(this.db)};
      request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('Recovery archive blocked'));
    }).catch(error=>{this.opening=null;throw error});return this.opening;
  }
  save(project){if(!validProject(project))return Promise.resolve(false);const data=JSON.stringify(project);if(data===this.last)return Promise.resolve(true);
    this.queue=this.queue.catch(()=>{}).then(async()=>{if(data===this.last)return true;try{
      const db=await this.open();await new Promise((resolve,reject)=>{const tx=db.transaction('checkpoints','readwrite'),store=tx.objectStore('checkpoints');
        store.add({createdAt:Date.now(),project:JSON.parse(data)});const count=store.count();count.onsuccess=()=>{let remove=count.result-this.limit;if(remove<=0)return;const cursor=store.openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(c&&remove-->0){c.delete();c.continue()}}};
        tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Archive aborted'));
      });this.last=data;return true;
    }catch{return false}});return this.queue;
  }
  async list(){try{await this.queue;const db=await this.open();return await new Promise((resolve,reject)=>{const rows=[],tx=db.transaction('checkpoints','readonly'),q=tx.objectStore('checkpoints').openCursor(null,'prev');q.onsuccess=()=>{const c=q.result;if(!c){resolve(rows);return}if(validProject(c.value.project))rows.push(c.value);c.continue()};q.onerror=()=>reject(q.error)})}catch{return []}}
  async latest(){try{await this.queue;const db=await this.open();return await new Promise((resolve,reject)=>{const tx=db.transaction('checkpoints','readonly'),cursor=tx.objectStore('checkpoints').openCursor(null,'prev');cursor.onsuccess=()=>{const c=cursor.result;if(!c){resolve(null);return}if(validProject(c.value.project))resolve(c.value.project);else c.continue()};cursor.onerror=()=>reject(cursor.error)})}catch{return null}}
}
