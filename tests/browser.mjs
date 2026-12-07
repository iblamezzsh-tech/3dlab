import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=resolve(import.meta.dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.wasm':'application/wasm','.json':'application/json','.txt':'text/plain'};
const server=createServer(async(req,res)=>{try{
  const url=new URL(req.url,'http://127.0.0.1'),file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+'/')||!(await stat(file)).isFile())throw Error('not found');
  res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');res.end(await readFile(file));
}catch{res.statusCode=404;res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(origin);await page.waitForFunction(()=>document.querySelector('#heroState').textContent.includes('LIVE 3D'));
  assert.equal(await page.locator('canvas#heroGL').count(),1);
  await page.goto(origin+'/studio.html');
  await page.waitForFunction(()=>!document.querySelector('#cameraButton').disabled,{},{timeout:45000});
  assert.equal(await page.locator('#renderError').isVisible(),false);
  assert.equal(await page.locator('#stage canvas').count(),1);
  await page.locator('#focus').click();await page.locator('[data-shape="cube"]').click();
  assert.match(await page.locator('#objectCount').textContent(),/^2 /);
  await page.locator('#undo').click();assert.match(await page.locator('#objectCount').textContent(),/^1 /);
  await page.locator('#redo').click();assert.match(await page.locator('#objectCount').textContent(),/^2 /);
  await page.locator('#wire').check();await page.locator('#duplicate').click();assert.equal(await page.locator('#wire').isChecked(),true);assert.match(await page.locator('#objectCount').textContent(),/^3 /);
  await page.locator('#delete').click();assert.match(await page.locator('#objectCount').textContent(),/^2 /);
  await page.locator('#projectName').fill('Browser QA');await page.locator('#projectName').press('Tab');
  await page.locator('[data-preset="orbit"]').click();await page.locator('#restoreBackup').click();
  assert.equal(await page.locator('#projectName').inputValue(),'Browser QA');
  await page.locator('[data-transform="px"]').fill('');await page.locator('[data-transform="px"]').press('Tab');
  assert.match(await page.locator('#toast').textContent(),/valid number/);
  await page.locator('#physics').click();await page.waitForFunction(()=>document.querySelector('#physics').textContent==='Gravity on',{}, {timeout:45000});
  await page.waitForTimeout(350);await page.locator('#physics').click();
  assert.equal(await page.locator('#physics').textContent(),'Gravity off');
  // A denied camera permission must leave the editor usable.
  await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('Test permission denied','NotAllowedError'))});
  await page.locator('#cameraButton').click();await page.waitForFunction(()=>document.querySelector('#cameraError').textContent.includes('Test permission denied'));
  assert.equal(await page.locator('#cameraButton').isEnabled(),true);
  // Resolve a late permission request after cancellation; the late stream must be stopped.
  await page.evaluate(()=>{window.stopped=0;navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>{window.lateCamera=()=>resolve({getTracks:()=>[{stop:()=>window.stopped++}]})})});
  await page.locator('#cameraButton').click();await page.waitForFunction(()=>typeof window.lateCamera==='function');
  await page.locator('#cameraButton').click();await page.evaluate(()=>window.lateCamera());await page.waitForFunction(()=>window.stopped===1);
  assert.equal(await page.locator('#cameraButton').textContent().then(x=>x.trim()),'Enable camera');
  await page.reload();await page.waitForFunction(()=>!document.querySelector('#cameraButton').disabled,{}, {timeout:45000});
  assert.equal(await page.locator('#projectName').inputValue(),'Browser QA');
  assert.deepEqual(errors,[]);
  // Mobile viewport must have an initialized scene and accessible primary controls.
  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await mobile.goto(origin+'/studio.html');
  await mobile.waitForFunction(()=>!document.querySelector('#cameraButton').disabled,{}, {timeout:45000});assert.equal(await mobile.locator('#stage canvas').count(),1);
  assert.equal(await mobile.locator('#quickCamera').isVisible(),true);
  console.log('PASS browser: homepage, WebGL studio, create/delete/duplicate, undo/redo, backups, numeric validation, Rapier, camera denial/cancellation, persistence and mobile.');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
