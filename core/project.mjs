/** Versioned project validation, immutable snapshots and bounded editing history. */
export const SHAPES=Object.freeze({cube:'Cube',sphere:'Sphere',torus:'Torus',pyramid:'Pyramid',knot:'Torus knot',icosa:'Icosahedron',field:'Field'});
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const range=(n,a,b)=>finite(n)&&n>=a&&n<=b;
const vector=(v,limit)=>Array.isArray(v)&&v.length===3&&v.every(n=>range(n,-limit,limit));
export function validBrush(strokes){return strokes===undefined||Array.isArray(strokes)&&strokes.length<=24&&strokes.every(s=>Array.isArray(s)&&s.length===8&&s.slice(0,3).every(n=>range(n,-10,10))&&s.slice(3,6).every(n=>range(n,-1.001,1.001))&&Math.abs(Math.hypot(...s.slice(3,6))-1)<.05&&range(s[6],.15,1.5)&&range(s[7],-.6,.6))}
export function validProject(p){
  return !!p&&p.version===1&&typeof p.name==='string'&&p.name.length<=64&&Array.isArray(p.objects)&&p.objects.length>=1&&p.objects.length<=12&&
    (p.selected===undefined||Number.isInteger(p.selected)&&p.selected>=0&&p.selected<p.objects.length)&&p.objects.every(o=>
      o&&Object.hasOwn(SHAPES,o.shape)&&vector(o.position,128)&&vector(o.rotation,100)&&range(o.scale,.25,3.5)&&
      typeof o.color==='string'&&/^#[0-9a-f]{6}$/i.test(o.color)&&range(o.roughness,0,1)&&range(o.metalness,0,1)&&
      (o.wireframe===undefined||typeof o.wireframe==='boolean')&&(o.deformation===undefined||range(o.deformation,-1.5,1.5))&&validBrush(o.brushStrokes));
}
export class ProjectHistory {
  #entries=[]; #index=-1; #limit;
  constructor(limit=40){this.#limit=Math.max(2,Math.floor(limit)||40)}
  get canUndo(){return this.#index>0}
  get canRedo(){return this.#index>=0&&this.#index<this.#entries.length-1}
  get size(){return this.#entries.length}
  get current(){return this.#index<0?null:JSON.parse(this.#entries[this.#index])}
  push(project){if(!validProject(project))return false;const data=JSON.stringify(project);if(this.#entries[this.#index]===data)return false;
    this.#entries=this.#entries.slice(0,this.#index+1);this.#entries.push(data);
    if(this.#entries.length>this.#limit)this.#entries.shift();this.#index=this.#entries.length-1;return true;}
  step(delta){if(delta!==-1&&delta!==1)return null;const next=this.#index+delta;if(next<0||next>=this.#entries.length)return null;this.#index=next;return this.current;}
}
export class ProjectStore {
  constructor(storage,key='3dlab.project.v6'){this.storage=storage;this.key=key}
  read(key=this.key){try{const p=JSON.parse(this.storage.getItem(key));return validProject(p)?p:null}catch{return null}}
  load(){return this.read()||this.read('3dlab.project.v5')}
  save(project){if(!validProject(project))return false;try{this.storage.setItem(this.key,JSON.stringify(project));return true}catch{return false}}
  backup(project){if(!validProject(project))return false;try{this.storage.setItem(this.key+'.backup',JSON.stringify(project));return true}catch{return false}}
  getBackup(){return this.read(this.key+'.backup')}
}
export function parseNumeric(value){if(typeof value!=='string'||value.trim()==='')return null;const number=Number(value);return finite(number)?number:null}
