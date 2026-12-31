/* Tutorial stages stop right in front of the obstacle, song included, until the player taps:
   the first few and the one after a miss; the tap is a PERFECT; long press and air jump
   too; no stop with the tutorial OFF; pausing while stopped keeps waiting. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.stageGimmicks&&getComputedStyle($('splash')).display==='none');
 await page.evaluate(()=>{$('loginov').style.display='none';});fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
 const down=()=>page.evaluate(()=>cv.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))),up=()=>page.evaluate(()=>dispatchEvent(new PointerEvent('pointerup')));
 const start=async i=>{await page.evaluate(i=>selectStage(i),i);await page.waitForFunction(()=>state==='ready');await page.mouse.click(420,250);await page.waitForFunction(()=>state==='play'&&!countdown,{},{timeout:15000});await page.evaluate(()=>{window.__hits=0;});};
 const held=()=>page.waitForFunction(()=>cosmiiGuide.holding(),{},{timeout:20000}).then(()=>page.evaluate(()=>({kind:$('lesson-stop').dataset.kind,text:$('lesson-stop').textContent.trim(),shown:!$('lesson-stop').hidden,paused:musicEl.paused,pos:songPos,k:level.findIndex(o=>Math.abs(o.t-TAP_OFFSET-songPos)<.02||Math.abs(o.t-songPos)<.02),perfect:runStats.p})));
 const log={};
 // Stage 1: waits as long as it takes, then the jump is a PERFECT.
 await start(0);let h=await held();assert.deepEqual([h.kind,h.k,h.shown,h.paused],['tap',0,true,true],JSON.stringify(h));await page.waitForTimeout(900);
 assert.equal(await page.evaluate(()=>songPos),h.pos,'nothing moves');await page.screenshot({path:path.join(root,'test-results/lesson-stop-tap.png')});
 await page.click('#backbtn');await page.waitForFunction(()=>state==='paused');await page.click('#resume-game');await page.waitForFunction(()=>state==='play'&&!countdown,{},{timeout:15000});await page.waitForTimeout(400);assert(await page.evaluate(()=>cosmiiGuide.holding()&&musicEl.paused),'a pause does not lose the stop');
 for(let n=0;n<3;n++){h=await held();assert.equal(h.k,n);await down();await page.waitForTimeout(80);await up();}
 await page.waitForFunction(()=>songPos>level[3].t+.5,{},{timeout:20000});let s=await page.evaluate(()=>({p:runStats.p,seen:[...judgedNotes].length}));assert(s.p>=3,'stopped taps are PERFECT: '+JSON.stringify(s));
 h=await held();assert.equal(h.k,4,'after a miss (the 4th was let go by) the next one stops again');await page.evaluate(()=>backToMenu());assert(await page.evaluate(()=>$('lesson-stop').hidden));
 // Stage 3: the long press; stage 4: the air jump.
 await start(2);h=await held();assert.equal(h.kind,'hold');await page.waitForTimeout(150);await page.screenshot({path:path.join(root,'test-results/lesson-stop-hold.png')});await down();await page.waitForTimeout(260);await up();await page.waitForFunction(()=>songPos>level[0].t+.45);assert.equal(await page.evaluate(()=>invulnUntil<performance.now()/1000-1||invulnUntil===0||invulnUntil<0),true,'cleared');await page.evaluate(()=>backToMenu());
 await start(3);h=await held();assert.equal(h.kind,'tap');await down();await page.waitForTimeout(60);await up();h=await held();assert.equal(h.kind,'orb');assert(await page.evaluate(()=>!player.grounded),'waiting in the air');await page.waitForTimeout(150);await page.screenshot({path:path.join(root,'test-results/lesson-stop-orb.png')});await down();await page.waitForTimeout(60);await up();await page.waitForFunction(()=>orbsLive[0].used);await page.evaluate(()=>backToMenu());
 // OFF: never.
 await page.evaluate(()=>localStorage.setItem('rdash_lesson_guide','0'));await start(0);await page.waitForFunction(()=>songPos>level[1].t,{},{timeout:15000});assert(!await page.evaluate(()=>cosmiiGuide.holding()));await page.evaluate(()=>backToMenu());
 assert.deepEqual(errors,[]);console.log('Tutorial stops in front of the obstacle, waits, PERFECT on the tap, again after a miss, long press and air jump, pause-safe, not when OFF PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
