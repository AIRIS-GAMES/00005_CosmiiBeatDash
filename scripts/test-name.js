/* なまえ: asked for in the talk, used on the home screen, in the talk and before a run; on the device only, never in a request. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[],asked=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(/^https:/,async r=>{const u=new URL(r.request().url());if(!u.hostname.endsWith('.supabase.co'))return r.abort();asked.push(r.request().postData()||'');
  await r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify(u.pathname.startsWith('/auth/')?{access_token:'t',refresh_token:'r',expires_in:3600}:{status:'ok',reply:'うん',lines:[{who:'red',text:'a'},{who:'blue',text:'b'},{who:'pink',text:'c'}],choices:[]})});});
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));localStorage.setItem('cosmii_tutorial_v2','done');localStorage.setItem('rdash_best_0','100');});
 const load=async()=>{await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.cosmiiTalk&&getComputedStyle($('splash')).display==='none');await page.evaluate(()=>{cosmiiRoom.auto=false;cosmiiRoom._state().pend=[];cosmiiRoom._state().last=Date.now();cosmiiTalk.refresh();});await page.evaluate(()=>$('loginov').style.display='none');};
 const done=()=>page.waitForFunction(()=>document.querySelector('.talk-chips .go'),{},{timeout:12000}),said=()=>page.locator('.tg-me').innerText(),seats=async()=>(await page.locator('.tg-seat p').allInnerTexts()).join('|'),shot=n=>page.screenshot({path:path.join(root,'test-results/'+n+'.png')}),name=()=>page.evaluate(()=>cosmiiName.get());
 // No name yet: welcomed without one; the first talk asks; "later" is fine and is not asked again the same day.
 await load();await page.waitForSelector('.bond-bubble.home');assert.match(await page.locator('.bond-bubble.home').innerText(),/おかえり|おはよう/);
 await page.click('.talk-open');assert.match(await said(),/なんて よばれたい/);assert(await page.locator('.talk-name-form').isVisible());assert.equal(await page.locator('.talk-form:not(.talk-name-form)').isVisible(),false);await page.waitForSelector('.talk-chips .answer');await shot('name-ask');
 await page.getByText('あとで').click();assert.equal(await page.locator('.talk-name-form').isVisible(),false);await done();await page.click('#panel-close');await page.click('.talk-open');await done();assert.equal(await page.locator('.talk-name-form').isVisible(),false);
 // What can be a name.
 const bad=await page.evaluate(()=>['','  ','あいうえおかきくけ','<b>x','09012345678','2026','a@b.c','死ね','!!','😀'].map(n=>!!cosmiiName.check(n).name)),ok=await page.evaluate(()=>['はる','ハル','春','Haru','はるちゃん','ゆう2','ミー☆'].map(n=>!!cosmiiName.check(n).name));assert(bad.every(x=>!x),'refused '+bad);assert(ok.every(Boolean),'fine '+ok);
 // Told with the button.
 await page.locator('.talk-chips button',{hasText:'✏️ なまえ'}).click();await page.fill('.talk-name-form input','死ね');await page.press('.talk-name-form input','Enter');assert.equal(await name(),'');assert.match(await said(),/べつの/);
 await page.fill('.talk-name-form input','はる');await page.press('.talk-name-form input','Enter');await done();assert.equal(await name(),'はる');const s=await page.locator('.tg-seat p').allInnerTexts();assert.equal(s.length,5);assert(s.every(t=>t.includes('はる')),'all five say it');await shot('name-set');
 // Remembered: on the home screen and when the talk opens.
 await load();await page.waitForSelector('.bond-bubble.home');assert.match(await page.locator('.bond-bubble.home').innerText(),/はる/);await shot('name-home');await page.click('.talk-open');await page.waitForFunction(()=>/はる/.test(document.querySelector('.tg-seat p').textContent));await done();
 // Everyone's own way, and never too long or doubled.
 const h=await page.evaluate(()=>[[0,'いくぞ！'],[1,'いいわね'],[2,'すごい♡'],[3,'…ねむい'],[4,'あぐ！（やった！）'],[0,'はる、おかえり'],[1,'あ'.repeat(26)]].map(x=>cosmiiName.hail(...x)));assert.deepEqual(h,['はる、いくぞ！','はる、いいわね','はる♡ すごい♡','…はる、ねむい','あぐ！（はる、やった！）','はる、おかえり','あ'.repeat(26)]);
 for(let i=0;i<8;i++)assert.match(await page.evaluate(i=>cosmiiName.welcome(i),i),/はる/);
 // Typing: asked about or changed in words, answered here. Nothing that is sent holds the name.
 await page.evaluate(()=>localStorage.setItem('cosmii_talk_access_v3','ok'));const type=async t=>{await page.locator('.talk-form:not(.talk-name-form) input').fill(t);await page.locator('.talk-form:not(.talk-name-form) input').press('Enter');};
 await type('わたしの名前おぼえてる？');await done();assert.match(await seats(),/はる/);assert.equal(asked.length,0);await type('そらってよんで');await done();assert.equal(await name(),'そら');assert.equal(asked.length,0);
 await page.evaluate(()=>{Math.random=()=>.01;});for(const t of ['やあ','げんき？']){await type(t);await page.waitForTimeout(400);await done();}await page.click('#panel-close');await page.click('#touchbtn');await done();await page.locator('.tg-seat button:not(.tg-mark)').nth(1).click();assert.match(await seats(),/そら/);await page.click('.talk-chips .two');await page.locator('.talk-form:not(.talk-name-form) input').fill('ねえ');await page.locator('.talk-form:not(.talk-name-form) input').press('Enter');await page.waitForTimeout(500);
 assert(asked.length>=3);assert(asked.every(b=>!b.includes('そら')&&!b.includes('はる')),'the name stays here');
 // Before a run, from the settings, and forgotten with the memories.
 await page.click('#panel-close');const cheer=await page.evaluate(()=>cosmiiTalk.takeCheer(3)?.text);assert.match(cheer,/そら/);
 await page.click('#more-open');assert.match(await page.locator('#name-setting').innerText(),/そら/);await page.waitForTimeout(250);await shot('name-settings');await page.click('#name-setting');assert(await page.locator('.talk-name-form').isVisible());assert.equal(await page.locator('.talk-name-form input').inputValue(),'そら');
 await page.getByText('おもいでを わすれてもらう').click();await page.getByText('ほんとに わすれる？').click();assert.equal(await name(),'');
 assert.deepEqual(errors,[]);console.log('Name: asked once a day, checked, said by all five, home welcome, typed requests, settings, never sent, forgotten PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
