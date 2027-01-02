/* The talk and the game: the last run comes up in the talk, the talk leads back to a stage, and counts for the mission and the bond. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[],asked=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(/^https:/,async r=>{const u=new URL(r.request().url());if(!u.hostname.endsWith('.supabase.co'))return r.abort();asked.push([u.pathname,JSON.parse(r.request().postData()||'{}')]);
  await r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify(u.pathname.startsWith('/auth/')?{access_token:'t',refresh_token:'r',expires_in:3600}:{status:'ok',reply:'うん',lines:[{who:'red',text:'a'},{who:'blue',text:'b'},{who:'pink',text:'c'}],choices:[]})});});
 await page.addInitScript(()=>{localStorage.getItem('cosmii_name_v1')||localStorage.setItem('cosmii_name_v1','{"asks":2}');localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));localStorage.setItem('cosmii_tutorial_v2','done');});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.cosmiiTalk&&getComputedStyle($('splash')).display==='none');await page.evaluate(()=>{cosmiiRoom.auto=false;cosmiiRoom._state().pend=[];cosmiiRoom._state().last=Date.now();cosmiiTalk.refresh();});await page.evaluate(()=>{$('loginov').style.display='none';for(let i=0;i<8;i++)setBest(i,100);refreshMenu();});
 const done=()=>page.waitForFunction(()=>document.querySelector('.talk-chips .go'),{},{timeout:12000}),said=()=>page.locator('.tg-me').innerText();
 // A clear: the result card offers the talk, and all five know how it went.
 await page.evaluate(()=>{setSpeedMode('hard');setupRun(8,{duration:30},[]);practice=false;state='play';score=900;runStats={p:99,g:0,o:0};clearStage();});await page.waitForFunction(()=>goalRun?.shown,{},{timeout:15000});assert.equal(await page.locator('.talk-chip').count(),1);
 await page.evaluate(()=>document.querySelector('.talk-chip').click());await done();assert.match(await said(),/ステージ9 HARD クリア！ ランクS/);assert.equal(await page.evaluate(()=>state),'menu');
 // Answering with a button needs no consent and sends nothing; it counts for the mission and the bond.
 const xp=()=>page.evaluate(()=>cosmiiBond._state().xp.slice(0,5)),before=await xp();await page.locator('.talk-chips .answer').first().click();await page.waitForTimeout(300);await done();assert.equal(asked.length,0);
 assert.equal(await page.evaluate(()=>missionProg.talk3.v),1);assert.deepEqual(await xp(),before.map(x=>x+1));
 const coins=await page.evaluate(()=>totalCoins());for(let k=0;k<4;k++){await page.locator('.talk-chips button:not(.go):not(.answer):not(.promise):not(.tool):not(.two)').nth(k).click();await page.waitForTimeout(300);await done();}
 assert.deepEqual(await page.evaluate(()=>[missionProg.talk3.v,missionProg.talk3.c]),[3,true]);assert.equal(await page.evaluate(()=>totalCoins()),coins+40);assert.deepEqual(await xp(),before.map(x=>x+3),'the bond: three times a day');
 // From the talk straight into the next stage, with a cheer; only for that run.
 assert.match(await page.locator('.talk-chips .go').innerText(),/ステージ10/);await page.locator('.talk-chips .go').click();await page.waitForFunction(()=>state==='ready'&&stageIdx===9);await page.waitForTimeout(200);assert(await page.locator('#ready-cheer').isVisible());await page.screenshot({path:path.join(root,'test-results/talk-cheer.png')});
 await page.evaluate(()=>{state='play';songPos=duration*.5;backToMenu();});await page.evaluate(()=>{closeStageSelect();selectStage(3);});await page.waitForFunction(()=>state==='ready'&&stageIdx===3);await page.waitForTimeout(200);assert.equal(await page.locator('#ready-cheer').isVisible(),false);await page.evaluate(()=>backToMenu());
 // A miss: the button on the home screen knows, they comfort, and the way back is the same stage.
 assert(await page.locator('.talk-balloon.hot').count());await page.click('.talk-open');await done();assert.match(await said(),/ステージ10 HARD 50%/);assert.match(await page.locator('.talk-chips .go').innerText(),/ステージ10に もう一回/);
 // The AI gets the result as the start of the talk (after the consent).
 await page.evaluate(()=>localStorage.setItem('cosmii_talk_access_v3','ok'));await page.fill('.talk-form input','くやしい');await page.press('.talk-form input','Enter');await page.waitForTimeout(600);await done();
 const g=asked.find(a=>a[0].endsWith('/cosmii-group'))[1];assert.deepEqual(g.history.map(h=>h.role),['user','assistant','user','assistant']);assert.match(g.history[0].text,/ステージ10のHARDを50%のところで失敗/);
 await page.evaluate(()=>{cosmiiTalk.open(1);});assert.equal(await page.locator('.talk-log .me').count(),0);await page.fill('.talk-form input','ねえ');await page.press('.talk-form input','Enter');await page.waitForTimeout(400);
 const one=asked.find(a=>a[0].endsWith('/cosmii-talk'))[1];assert.match(one.history[0].text,/50%/);assert.deepEqual(Object.keys(one.history[0]).sort(),['role','text']);
 // Told once: the next time they just say hello.
 await page.click('#panel-close');await page.click('.talk-open');await done();assert.match(await said(),/つついたり/);
 // The mission panel: four cards, the talk among them every day.
 await page.click('#panel-close');await page.click('#missions-open');assert.equal(await page.locator('.mission-card').count(),4);assert.equal(await page.locator('[data-mission=talk3]').count(),1);
 assert.deepEqual(errors,[]);console.log('Talk and game: last run told, result card, buttons without consent, mission, bond, cheer, back to the stage, AI context PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
