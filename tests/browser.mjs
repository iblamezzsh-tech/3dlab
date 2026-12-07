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
let browser;const watchdog=setTimeout(()=>{console.error('Browser QA exceeded 180-second deadline');process.exit(1)},180000);
try{
  browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(20000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  console.log('QA: homepage');await page.goto(origin);await page.waitForFunction(()=>document.querySelector('#heroState').textContent.includes('LIVE 3D'));
  assert.equal(await page.locator('canvas#heroGL').count(),1);
  console.log('QA: desktop studio');await page.goto(origin+'/studio.html');
  await page.waitForFunction(()=>!document.querySelector('#cameraButton').disabled,{},{timeout:45000});
  assert.equal(await page.locator('#renderError').isVisible(),false);
  assert.equal(await page.locator('#stage canvas').count(),1);
  console.log('QA: holographic experience switch');await page.locator('#experienceHolo').click();assert.equal(await page.locator('body').evaluate(el=>el.classList.contains('holographic')),true);assert.equal(await page.locator('#holoPanel').isVisible(),true);await page.locator('#experienceField').click();assert.equal(await page.locator('body').evaluate(el=>el.classList.contains('holographic')),false);await page.locator('#focus').click();await page.locator('[data-shape="cube"]').click();
  assert.match(await page.locator('#objectCount').textContent(),/^2 /);
  await page.locator('#experienceHolo').click();const prior=await page.locator('#holoSelection').textContent();await page.locator('#holoNext').click();assert.notEqual(await page.locator('#holoSelection').textContent(),prior);await page.locator('#experienceField').click();
  await page.locator('#undo').click();assert.match(await page.locator('#objectCount').textContent(),/^1 /);
  await page.locator('#redo').click();assert.match(await page.locator('#objectCount').textContent(),/^2 /);
  await page.locator('#wire').check();await page.locator('#duplicate').click();assert.equal(await page.locator('#wire').isChecked(),true);assert.match(await page.locator('#objectCount').textContent(),/^3 /);
  await page.locator('#delete').click();assert.match(await page.locator('#objectCount').textContent(),/^2 /);
  await page.locator('#projectName').fill('Browser QA');await page.locator('#projectName').press('Tab');
  await page.locator('[data-preset="orbit"]').click();await page.locator('#restoreBackup').click();
  assert.equal(await page.locator('#projectName').inputValue(),'Browser QA');
  // Localized surface brush must generate a saved stroke and support undo.
  console.log('QA: surface brush');await page.locator('#newScene').click();await page.locator('#frontView').click();await page.waitForTimeout(800);
  await page.locator('[data-mode="brush"]').click();
  const rect=await page.locator('#stage').boundingBox(),cx=rect.x+rect.width/2,cy=rect.y+rect.height/2;
  await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx,cy-65,{steps:8});await page.mouse.up();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('3dlab.project.v6')).objects[0].brushStrokes?.length>0,{}, {timeout:8000});
  await page.locator('#undo').click();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('3dlab.project.v6')).objects[0].brushStrokes?.length||0),0);
  await page.locator('#restoreBackup').click();assert.equal(await page.locator('#projectName').inputValue(),'Browser QA');
  await page.locator('[data-transform="px"]').fill('');await page.locator('[data-transform="px"]').press('Tab');
  assert.match(await page.locator('#toast').textContent(),/valid number/);
  console.log('QA: rigid-body physics');await page.locator('#physics').click();await page.waitForFunction(()=>document.querySelector('#physics').textContent==='Gravity on',{}, {timeout:45000});
  await page.waitForTimeout(350);await page.locator('#physics').click();
  assert.equal(await page.locator('#physics').textContent(),'Gravity off');
  // A denied camera permission must leave the editor usable.
  console.log('QA: denied and cancelled camera');await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('Test permission denied','NotAllowedError'))});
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
  console.log('QA: mobile');const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});mobile.setDefaultTimeout(12000);await mobile.goto(origin+'/studio.html');
  await mobile.waitForFunction(()=>!document.querySelector('#cameraButton').disabled,{}, {timeout:45000});assert.equal(await mobile.locator('#stage canvas').count(),1);
  assert.equal(await mobile.locator('#quickCamera').isVisible(),true);
  await page.close();await mobile.close();console.log('QA: synthetic camera inference');const camera=await browser.newPage({viewport:{width:1100,height:760}});const visionErrors=[];camera.setDefaultTimeout(12000);camera.on('pageerror',e=>visionErrors.push(e.message));
  await camera.goto(origin+'/studio.html');await camera.waitForFunction(()=>!document.querySelector('#cameraButton').disabled,{}, {timeout:45000});
  await camera.locator('#cameraButton').click();
  await camera.waitForFunction(()=>document.querySelector('#status').textContent==='Vision online'||document.querySelector('#cameraError').textContent.length>0,{}, {timeout:60000});
  assert.equal(await camera.locator('#status').textContent(),'Vision online',await camera.locator('#cameraError').textContent());
  await camera.waitForFunction(()=>Number(document.querySelector('#trackFps').textContent)>0,{}, {timeout:20000});
  console.log('PASS simulated camera: '+await camera.locator('#visionHint').textContent());
  await camera.locator('#focus').click();await camera.locator('#calibrate').click();
  assert.match(await camera.locator('#calibrationStatus').textContent(),/thumb and index finger apart/);
  await camera.locator('#calibrate').click();await camera.locator('#cameraButton').click();
  assert.equal(await camera.locator('#cameraButton').textContent().then(x=>x.trim()),'Enable camera');assert.deepEqual(visionErrors,[]);
  console.log('PASS browser: homepage, WebGL studio, create/delete/duplicate, undo/redo, backups, numeric validation, Rapier, camera denial/cancellation, persistence and mobile.');
}finally{clearTimeout(watchdog);await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
