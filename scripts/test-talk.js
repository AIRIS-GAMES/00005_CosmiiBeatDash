/* おはなし: nothing leaves the device before consent and 13+, risky input never does,
   the relay gets the right Cosmii and a short history, every failure still answers.
   The relay is a stand-in here: this test never reaches the real one. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[],asked=[];page.on('pageerror',e=>errors.push(e.message));
 let answer={status:'ok',reply:'えへへ！ いっしょに走ろう！'},http=200;
 await page.route(/^https:/,async r=>{const u=new URL(r.request().url());if(!u.hostname.endsWith('.supabase.co'))return r.abort();
  const body=JSON.parse(r.request().postData()||'{}');asked.push([u.pathname,body,r.request().headers()]);const auth=u.pathname.startsWith('/auth/');
  await r.fulfill({status:auth?200:http,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:u.pathname.includes('/rpc/')?'':JSON.stringify(auth?{access_token:'tok',refresh_token:'ref',expires_in:3600}:answer)});});
 await page.addInitScript(()=>{localStorage.getItem('cosmii_name_v1')||localStorage.setItem('cosmii_name_v1','{"asks":2}');localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));});
 const open=async()=>{await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.cosmiiTalk&&getComputedStyle($('splash')).display==='none');await page.evaluate(()=>{cosmiiRoom.auto=false;cosmiiRoom._state().pend=[];cosmiiRoom._state().last=Date.now();cosmiiTalk.refresh();});await page.evaluate(()=>$('loginov').style.display='none');await page.click('.talk-open');await page.evaluate(()=>{cosmiiTalk.open(0);});};
 const type=async t=>{await page.fill('.talk-form input',t);await page.press('.talk-form input','Enter');},last=()=>page.locator('.talk-log p').last().innerText(),settled=()=>page.waitForFunction(()=>!document.querySelector('.talk-log .wait'));
 await open();assert.equal(await page.locator('.talk-log .them').count(),1,'the Cosmii speaks first');assert.equal(asked.length,0,'opening the chat sends nothing');
 const tabs=page.locator('.talk-tabs button');assert.equal(await tabs.count(),5);
 await type('いっしょに走ろう！ a b');assert(await page.locator('.talk-consent').isVisible());assert.equal(asked.length,0,'nothing is sent before consent');
 const text=await page.locator('.talk-consent').innerText();for(const t of ['Anthropic','Claude','保護者','プライバシーポリシー'])assert(text.includes(t));
 for(const el of ['.talk-consent .main','.talk-consent input']){const b=await page.locator(el).boundingBox();assert(b.y+b.height<=390,'the consent fits a phone screen');}
 await page.click('.talk-consent button[type=button]');assert.equal(asked.length,0);
 await type('おはよう');const y=new Date().getFullYear();await page.fill('.talk-consent input',String(y-13));await page.click('.talk-consent .main');
 assert.equal(asked.length,0,'too young: never sent');assert(await page.locator('.talk-form').isHidden());await page.click('.talk-chips button');assert.equal(asked.length,0,'written lines still work');
 await page.evaluate(()=>localStorage.removeItem('cosmii_talk_access_v3'));await open();await type('おはよう');await page.fill('.talk-consent input',String(y-14));await page.click('.talk-consent .main');await page.waitForFunction(()=>document.querySelectorAll('.talk-log .them').length===2&&!document.querySelector('.talk-log .wait'));
 assert.equal(await last(),answer.reply);assert.deepEqual(asked.map(a=>a[0]),['/auth/v1/signup','/functions/v1/cosmii-talk']);assert.equal(asked[1][2].authorization,'Bearer tok');
 assert.deepEqual([asked[1][1].color,asked[1][1].text,asked[1][1].history,asked[1][1].level],['red','おはよう',[],2]);
 for(const t of ['もう消えたい','でんわは 090-1234-5678','https://example.com みて']){const n=asked.length;await type(t);assert.equal(asked.length,n,'never sent: '+t);}assert((await last()).includes('ひみつ'));
 for(let i=0;i<5;i++){await type('はなし'+i);await settled();}assert.equal(asked.at(-1)[1].history.length,6);assert.equal(asked.filter(a=>a[0].includes('signup')).length,1,'one sign-in');
 for(const [i,c] of ['red','blue','pink','green','purpule'].entries()){await tabs.nth(i).click();await type('やあ');await settled();assert.equal(asked.at(-1)[1].color,c);if(i)assert.equal(asked.at(-1)[1].history.length,0,'each Cosmii has its own talk');}
 await page.click('.talk-foot button');await page.waitForFunction(()=>document.querySelector('.talk-foot button').textContent.startsWith('知らせました'));assert.equal(asked.at(-1)[0],'/rest/v1/rpc/talk_report');
 for(const [a,h,want] of [[{status:'daily'},200,'また明日'],[{status:'budget'},200,'来月'],[{status:'busy'},200,'もう一回'],[{},500,'もう一回']]){answer=a;http=h;await type('ねえ');await settled();assert((await last()).includes(want));}
 answer={status:'ok',reply:'<img src=x onerror=alert(1)>'};http=200;await type('ねえ');await settled();assert.equal(await page.locator('.talk-log img').count(),0,'a reply is text, never markup');
 // Typing does not reach the game, and the panel is a menu thing only.
 assert.equal(await page.evaluate(()=>[state,isDown].join()),'menu,false');
 fs.mkdirSync(path.join(root,'test-results'),{recursive:true});await page.screenshot({path:path.join(root,'test-results/talk.png')});
 // The rare ones are not part of it, even when owned and in use: the panel opens on red.
 await page.evaluate(()=>{localStorage.setItem('cosmii_capsule_v1',JSON.stringify({owned:['cos-night']}));localStorage.setItem('rdash_skin','6');});await open();assert.equal(await page.evaluate(()=>skinIdx),6);assert.equal(await tabs.count(),5);assert.equal(await page.locator('.talk-name').innerText(),'赤コスミー');
 assert.deepEqual(errors,[]);console.log('Talk: consent and 13+ first, risky input stays on the device, 5 Cosmii with their own history, report, limits and failures answered, safe text PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
