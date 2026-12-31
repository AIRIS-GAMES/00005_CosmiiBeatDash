/* Rare Cosmii in the capsule machine: the shown odds are the real ones, ten draws
   are saved all together or not at all, stage tickets work once each, a rare one
   is playable (run, skate, bike) with its perks and is never dressed or for sale. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block',reducedMotion:'reduce'});
 await page.route('https://**',r=>r.abort());const errors=[],missing=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()===404)missing.push(r.url());});
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));localStorage.setItem('rdash_guide_tap','1');});
 const open=async()=>{await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.cosmiiCapsule&&getComputedStyle($('splash')).display==='none');await page.evaluate(()=>$('loginov').style.display='none');};
 await open();
 const r=await page.evaluate(()=>{
  const api=cosmiiCapsule,real=Math.random,KEY='cosmii_capsule_v1',coins=n=>localStorage.setItem('rdash_coins',String(n)),out={};
  const seq=(...v)=>{Math.random=()=>v.length?v.shift():0;},wipe=()=>{localStorage.removeItem(KEY);localStorage.removeItem('rdash_bond_v1');cosmiiBond.reload();};
  const one=(...v)=>{wipe();coins(100);seq(...v);return api.pull('coin').item.id;};
  try{
   out.lockedAtFirst=[5,6,7].map(skinUnlocked);
   // edges of every band of the roll (N .70, R .95, SR .995, UR) and of the UR shares (.6/.3/.1)
   out.bands=[one(.6999,0),one(.70,0),one(.9499,0),one(.95,0),one(.9949,0),one(.995,.599),one(.995,.601),one(.995,.899),one(.995,.901)];
   out.sum=Object.values(api.RATE).reduce((a,b)=>a+b,0);out.share=Object.values(api.RARE_SHARE).reduce((a,b)=>a+b,0);
   out.text=['gold','night','rainbow'].map(api.oddsText);
   // the guaranteed draw is SR, or still UR at its usual odds, and both restart the count
   const at9=(...v)=>{wipe();localStorage.setItem(KEY,JSON.stringify({misses:9}));coins(100);seq(...v);const p=api.pull('coin');return [p.item.rarity,api.inspect().misses];};
   out.pity=[at9(0,0),at9(.995,0)];
   // ten draws: 1000 coins, at least one SR
   wipe();coins(1000);seq(...Array(20).fill(0));const ten=api.pullAll('ten');out.ten=[ten.length,totalCoins(),ten.filter(p=>p.item.rarity==='sr').length,ten.filter(p=>p.duplicate).length,cosmiiBond._state().xp[0]];
   coins(999);out.tooFew=api.pullAll('ten');
   // a save that fails half-way through ten draws gives everything back
   coins(1500);const before=JSON.stringify([totalCoins(),localStorage.getItem(KEY),localStorage.getItem('rdash_bond_v1')]),set=Storage.prototype.setItem;let n=0;
   Storage.prototype.setItem=function(k,v){if(k==='rdash_bond_v1'&&++n===4){Storage.prototype.setItem=set;throw new Error('quota');}return set.call(this,k,v);};
   seq(...Array(20).fill(0));const failed=api.pullAll('ten');Storage.prototype.setItem=set;cosmiiBond.reload();
   out.rollback=failed===null&&before===JSON.stringify([totalCoins(),localStorage.getItem(KEY),localStorage.getItem('rdash_bond_v1')]);
   // the same rare one again: +100 bond with it
   wipe();coins(200);seq(.999,0,.999,0);api.pull('coin');const again=api.pull('coin');out.again=[again.duplicate,again.bond,cosmiiBond._state().xp[5]];
   out.owned=[5,6,7].map(skinUnlocked);
   // tickets: one per milestone stage cleared, each good once, even after a reload of the save
   wipe();coins(0);for(let i=0;i<30;i++)localStorage.removeItem('rdash_best_'+i);out.tickets=[api.pullAll('ticket')];
   setBest(4,100);setBest(5,100);setBest(9,99);seq(0,0);out.tickets.push(api.tickets(),api.pullAll('ticket')?.length,api.tickets(),api.pullAll('ticket'));setBest(9,100);out.tickets.push(api.tickets());
   out.noEquip=[api.equip(5,'phones'),api.equip(0,'cos-gold')];out.priceless=!Number.isFinite(skinPrice(5));
  }finally{Math.random=real;}
  return out;});
 assert.deepEqual(r.lockedAtFirst,[false,false,false]);
 assert.deepEqual(r.bands,['phones','bow','bow','crown','crown','cos-gold','cos-night','cos-night','cos-rainbow']);
 assert(Math.abs(r.sum-1)<1e-9&&Math.abs(r.share-1)<1e-9);assert.deepEqual(r.text,['0.3%','0.15%','0.05%']);
 assert.deepEqual(r.pity,[['sr',0],['ur',0]]);
 assert.deepEqual(r.ten,[10,0,1,8,80]);assert.equal(r.tooFew,null);assert(r.rollback,'a failed save must undo all ten');
 assert.deepEqual(r.again,[true,100,100]);assert.deepEqual(r.owned,[true,false,false]);
 assert.deepEqual(r.tickets,[null,1,1,0,null,1]);assert.deepEqual(r.noEquip,[false,false]);assert(r.priceless);
 // First clear of a ticket stage shows the ticket; a second clear does not.
 const badge=await page.evaluate(()=>{const go=i=>{stageIdx=i;state='play';practice=false;level=[];clearStage();const t=$('clear-unlocks').textContent.includes('ガチャチケット');clearToken++;state='menu';goalRun=null;return t;};localStorage.removeItem('rdash_best_9');return [go(9),go(9),go(10)];});
 assert.deepEqual(badge,[true,false,false]);
 // The machine: draw the rainbow one through the real buttons and play as it.
 await page.evaluate(()=>{localStorage.removeItem('cosmii_capsule_v1');localStorage.setItem('rdash_coins','1000');});await open();
 await page.click('.capsule-home-open');const rates=await page.locator('.capsule-rates').innerText();for(const t of ['70%','25%','4.5%','0.5%','0.3%','0.15%','0.05%'])assert(rates.includes(t),rates);
 const fits=await page.evaluate(()=>{const a=document.querySelector('.capsule-rates').getBoundingClientRect(),b=document.querySelector('#ui-panel .panel-shell').getBoundingClientRect();return a.bottom<=b.bottom;});assert(fits,'the odds are visible without scrolling on a phone');
 fs.mkdirSync(path.join(root,'test-results/capsule'),{recursive:true});await page.screenshot({path:path.join(root,'test-results/capsule/gacha.png')});
 await page.evaluate(()=>{const v=[.1,0,.999,.95];window.__r=Math.random;Math.random=()=>v.length?v.shift():.3;});await page.click('.capsule-ten');await page.waitForSelector('.capsule-reveal:not([hidden])');await page.evaluate(()=>{Math.random=__r;});
 await page.waitForTimeout(200);await page.screenshot({path:path.join(root,'test-results/capsule/rare-reveal.png')});
 await page.getByText('この子で遊ぶ').click();assert.equal(await page.evaluate(()=>skinIdx),7);assert.equal(await page.locator('.capsule-tray-item').count(),10);await page.click('#panel-close');
 assert((await page.locator('#charname').innerText()).startsWith('虹コスミー'));
 const play=await page.evaluate(()=>{const o=[];window.playTrack=()=>{};window.stopMusic=()=>{};
  for(const i of [5,6,7])for(const ride of ['run','skate','bike']){localStorage.setItem('cosmii_rides_v1',JSON.stringify({owned:['run','skate','bike'],selected:ride}));state='menu';cosmiiRides.select(ride);skinIdx=i;setupRun(9,{duration:30},[]);practice=true;startAttempt(0);countdown=null;songPos=3;draw();const p=cosmiiCharacterMotion.pose();o.push(p.wardrobePose.startsWith(ride)&&p.image.width===256);}
  const perks=[5,6,7].map(i=>{skinIdx=i;return ['score','judge','coin','hold','shield'].filter(skinEffect).join();});state='menu';return {o,perks};});
 assert(play.o.every(Boolean),JSON.stringify(play.o));assert.deepEqual(play.perks,['score,coin','judge,hold','score,coin,shield']);
 await page.evaluate(()=>{backToMenu();skinIdx=0;refreshMenu();cosmiiWorld.profiles(6);});assert.equal(await page.locator('[data-character]').count(),8);assert((await page.locator('.world-profile-body').innerText()).includes('0.15%'));
 const btn=await page.locator('#profile-capsule').boundingBox();assert(btn&&btn.y+btn.height<=390,'the button is on screen');await page.screenshot({path:path.join(root,'test-results/capsule/rare-profile.png')});
 await page.click('#profile-capsule');assert.equal(await page.locator('#ui-panel').getAttribute('data-section'),'capsule');
 // Still there after a restart.
 await page.evaluate(()=>localStorage.setItem('rdash_skin','7'));await open();assert.deepEqual(await page.evaluate(()=>[skinIdx,skinUnlocked(7),skinUnlocked(5)]),[7,true,false]);
 // Gacha only: not by clearing every stage, not by the old coin unlock, not by a saved choice.
 await page.evaluate(()=>{localStorage.removeItem('cosmii_capsule_v1');for(let i=0;i<30;i++)localStorage.setItem('rdash_best_'+i,'100');for(const j of [5,6,7])localStorage.setItem('rdash_skinbuy_'+j,'1');localStorage.setItem('rdash_coins','999999');localStorage.setItem('rdash_skin','6');});await open();
 assert.deepEqual(await page.evaluate(()=>[skinIdx,[5,6,7].map(skinUnlocked)]),[0,[false,false,false]]);
 await page.evaluate(()=>gameUI.openPanel('skins','キャラクター'));await page.locator('#skins .skinbtn').nth(6).click();assert.deepEqual(await page.evaluate(()=>[skinIdx,totalCoins(),$('ui-panel').dataset.section]),[0,999999,'capsule']);
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
 console.log('Rare gacha: exact odds, SR-or-better every 10, atomic ten draws, one-time tickets, +100 bond repeats, 3 rare Cosmii playable on foot, skateboard and bike PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
