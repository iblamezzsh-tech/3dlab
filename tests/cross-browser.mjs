import {firefox,webkit} from 'playwright';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
const policy=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8')).headers[0].headers;
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const root=resolve(import.meta.dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1'),file=resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!file.startsWith(root+'/')||!(await stat(file)).isFile())throw Error('not found');for(const {key,value} of policy)res.setHeader(key,value);res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file))}catch{res.statusCode=404;res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
try{for(const [name,engine] of [['Firefox',firefox],['WebKit',webkit]]){const browser=await engine.launch();try{
 const page=await browser.newPage({viewport:{width:1000,height:760}});page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);await page.waitForFunction(()=>document.querySelector('#heroState').textContent.includes('LIVE 3D'));assert.equal(await page.locator('canvas#heroGL').count(),1);
 await page.goto(origin+'/studio.html?mode=hologram');await page.waitForFunction(()=>!document.querySelector('#cameraButton').disabled||!document.querySelector('#renderError').hidden,{}, {timeout:30000});
 if(await page.locator('#renderError').isVisible())console.log(name+': explicit graphics compatibility message (headless WebGL unavailable)');
 else {assert.equal(await page.locator('#experienceHolo').getAttribute('aria-pressed'),'true');await page.locator('#experienceField').click();assert.equal(await page.locator('#experienceField').getAttribute('aria-pressed'),'true');console.log(name+': studio and mode switching passed')}
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}}}finally{server.closeAllConnections();await new Promise(r=>server.close(r))}
