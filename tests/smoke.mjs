import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const html=read('studio.html'),js=read('studio.js'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
assert.equal(new Set(ids).size,ids.length,'duplicate DOM IDs');
for(const [,id] of js.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.includes(id),'missing DOM ID: '+id);
for(const file of ['studio.js','field.js',...readdirSync(new URL('../core/',import.meta.url)).map(x=>'core/'+x)]){
  const p=spawnSync(process.execPath,['--check',new URL('../'+file,import.meta.url).pathname],{encoding:'utf8'});assert.equal(p.status,0,p.stderr);
}
console.log('PASS: module syntax and DOM wiring');
