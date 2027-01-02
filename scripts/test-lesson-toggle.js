/* チュートリアル ON/OFF (stages 1-5 only): shown at the top right before and during the run,
   OFF hides every explanation at once and is remembered, pressing it never jumps or
   starts the run, a cleared stage starts OFF until chosen; the talk button opens the chat. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.getItem('cosmii_name_v1')||localStorage.setItem('cosmii_name_v1','{"asks":2}');localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.stageGimmicks&&getComputedStyle($('splash')).display==='none');
 await page.evaluate(()=>{$('loginov').style.display='none';});
 fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
 await page.setViewportSize({width:667,height:375});await page.waitForTimeout(200);await page.screenshot({path:path.join(root,'test-results/home-talk.png')});
 assert.equal(await page.evaluate(()=>{for(const e of document.querySelectorAll('.talk-unread,.talk-balloon'))e.style.display='none';/* the red count and the balloon stick out on purpose */return document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.home-nav button')].every(b=>b.scrollWidth<=b.clientWidth+1);}),true,'the home buttons fit a small phone');
 await page.click('#talkbtn');await page.waitForFunction(()=>!$('ui-panel').hidden&&$('ui-panel').dataset.section==='talk');assert.equal(await page.locator('.tg-seat').count(),5,'the button opens the talk with everyone');await page.evaluate(()=>cosmiiTalk.open(0));assert.equal(await page.locator('.talk-tabs button').count(),5);
 for(const [i,w] of [[1,/わ|の|かしら|ね/],[4,/あぐ|るる/]]){await page.locator('.talk-tabs button').nth(i).click();assert.match(await page.locator('.talk-log .them').last().textContent(),w);}
 await page.screenshot({path:path.join(root,'test-results/talk-panel.png')});await page.click('#panel-close');await page.setViewportSize({width:844,height:390});
 const seen=()=>page.evaluate(()=>({btn:!$('lesson-toggle').hidden,on:$('lesson-toggle').getAttribute('aria-pressed'),card:!$('play-guide').hidden,state,air:!player.grounded}));
 await page.evaluate(()=>{window.playTrack=()=>{};window.stopMusic=()=>{};window.__t=0;window.musicPosition=()=>window.__t;window.__run=(i,t)=>{state='menu';setupRun(i,{duration:23},[]);practice=true;$('menu').style.display='none';if(t===undefined)return;startAttempt(0);countdown=null;state='play';window.__t=songPos=t;tapAt=-9;isDown=false;};});
 await page.evaluate(()=>__run(0));await page.waitForTimeout(120);let s=await seen();assert.deepEqual([s.btn,s.on,s.state],[true,'true','ready']);await page.screenshot({path:path.join(root,'test-results/lesson-ready.png')});
 await page.click('#lesson-toggle');await page.waitForTimeout(120);s=await seen();assert.deepEqual([s.on,s.state],['false','ready'],'does not start the run');await page.click('#lesson-toggle');
 await page.evaluate(()=>__run(0,1));await page.waitForTimeout(150);s=await seen();assert.deepEqual([s.btn,s.on,s.card],[true,'true',true]);
 await page.click('#lesson-toggle');await page.waitForTimeout(120);s=await seen();assert.deepEqual([s.on,s.card,s.air,s.state],['false',false,false,'play'],'off: no card, no jump');
 for(let i=1;i<5;i++){await page.evaluate(i=>__run(i,1),i);await page.waitForTimeout(100);s=await seen();assert.deepEqual([s.btn,s.on,s.card],[true,'false',false],'stage '+(i+1)+' remembers it');}
 await page.evaluate(()=>__run(5,1));await page.waitForTimeout(100);assert.equal((await seen()).btn,false,'not from stage 6 on');
 await page.evaluate(()=>{localStorage.removeItem('rdash_lesson_guide');setBest(0,100);__run(0,1);});await page.waitForTimeout(100);s=await seen();assert.deepEqual([s.on,s.card],['false',false],'cleared before: off');
 await page.click('#lesson-toggle');await page.waitForTimeout(120);s=await seen();assert.deepEqual([s.on,s.card],['true',true],'and can be turned on again');
 assert.deepEqual(errors,[]);console.log('Tutorial switch on stages 1-5, remembered, never a tap; talk button and five voices PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
