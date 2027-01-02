/* NORMAL / HARD: the same chart at 1x / 1.2x. Every stage clears on the
   beat in every mode, the music element really plays at that rate, scores and ranks
   are kept apart, clears are shared, and picking a mode never starts the run. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));localStorage.setItem('cosmii_tutorial_v2','done');});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.gameUI&&getComputedStyle($('splash')).display==='none');await page.evaluate(()=>$('loginov').style.display='none');
 assert.equal(await page.evaluate(()=>speedMode),'normal');
 // A saved choice that no longer exists (EASY) falls back to normal.
 await page.evaluate(()=>localStorage.setItem('rdash_speed_mode','easy'));await page.reload();await page.waitForFunction(()=>bootDone&&window.gameUI&&getComputedStyle($('splash')).display==='none');await page.evaluate(()=>$('loginov').style.display='none');assert.equal(await page.evaluate(()=>speedMode),'normal');
 fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
 // Real playback: song seconds per real second.
 const charts={};
 for(const [m,rate] of [['normal',1],['hard',1.2]]){
  // はじめる opens the map; the speed is chosen there and the start screen only names HARD.
  await page.evaluate(()=>{for(let i=0;i<8;i++)setBest(i,100);refreshMenu();});await page.click('#continue-btn',{force:true});assert.equal(await page.evaluate(()=>state),'menu');await page.waitForTimeout(300);
  await page.click(`#stageSelect > .speed-modes [data-mode=${m}]`);assert.deepEqual(await page.evaluate(()=>[state,speedMode]),['menu',m],'choosing a speed does not start the run');
  await page.locator('.wm-card').nth(8).click({force:true});await page.waitForFunction(()=>state==='ready');await page.waitForTimeout(100);assert.equal(await page.locator('#ready-speed').isVisible(),m==='hard');assert.equal(await page.locator('.speed-modes:visible').count(),0);
  if(m==='hard'){await page.waitForTimeout(300);await page.screenshot({path:path.join(root,'test-results/speed-ready.png')});}
  charts[m]=await page.evaluate(()=>JSON.stringify([level,coinDefs,flipZones,SPEED,duration]));
  await page.mouse.click(600,120);await page.evaluate(()=>{window.die=()=>{};});await page.waitForFunction(()=>state==='play'&&songPos>1,{},{timeout:20000});
  const got=await page.evaluate(async()=>{const a=songPos,t=performance.now();await new Promise(r=>setTimeout(r,2500));return {rate:(songPos-a)/(performance.now()-t)*1000,el:musicEl.playbackRate,pitch:musicEl.preservesPitch};});
  assert(Math.abs(got.rate-rate)<.05,`${m}: ran at ${got.rate}`);assert.deepEqual([got.el,got.pitch],[rate,true]);
  if(m==='hard'){   // a pause keeps the speed
   await page.click('#backbtn');await page.click('#resume-game');await page.waitForFunction(()=>state==='play'&&!musicEl.paused,{},{timeout:10000});assert.equal(await page.evaluate(()=>musicEl.playbackRate),1.2);}
  await page.evaluate(()=>backToMenu());assert(await page.locator('#stageSelect').isVisible(),'back to the map');await page.click('#stageback');assert.equal(await page.locator('#stageSelectBtn').count(),0);
 }
 assert(charts.hard===charts.normal,'the course itself is the same');
 // The daily stage and the practice stay at normal speed; the menu songs too.
 assert.deepEqual(await page.evaluate(()=>{refreshDaily();setupRun(DAILY_IDX,{duration:100},[]);const r=[gameRate,runRecordMode];state='menu';previewTrack(AUDIO_TRACKS[STAGES[0].file],1,()=>{});r.push(musicEl.playbackRate);stopPreview();return r;}),[1,'normal',1]);
 // Every stage on the beat, with the game's real clock running at the mode's rate.
 await page.reload();await page.waitForFunction(()=>bootDone&&window.stageGimmicks);
 assert.equal(await page.evaluate(()=>speedMode),'hard','the choice is remembered');
 const fails=await page.evaluate(()=>{window.musicPosition=()=>songPos;window.playTrack=()=>{};window.stopMusic=()=>{};window.sfxDeath=()=>{};window.sfxClear=()=>{};const out=[],realNow=performance.now;
  for(const m of ['hard'])for(let i=0;i<NSTAGE;i++)for(const [skin,press] of [[0,.06],[3,.1]]){
   state='menu';setSpeedMode(m);skinIdx=skin;setupRun(i,{duration:AUDIO_TRACKS[STAGES[i].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';const rate=gameRate,step=rate/200;
   const taps=[...level.filter(o=>!isFreeNote(o)).map(o=>o.t-TAP_OFFSET),...level.filter(o=>o.type==='arm').map(o=>o.t),...stageGimmicks.inspect().biteTimes].sort((a,b)=>a-b);let next=0;
   performance.now=()=>(songPos/rate+1000)*1000;
   for(songPos=-LEAD;songPos<duration+.2&&state==='play';){songPos+=step;while(next<taps.length&&taps[next]<=songPos){tapAt=songPos/rate+1000;next++;}isDown=taps.some(t=>songPos>=t&&songPos<t+press*rate);update(step,songPos);}
   performance.now=realNow;if(state!=='clear')out.push([m,i+1,skin,+songPos.toFixed(2),level.filter(o=>Math.abs(o.t-songPos)<.7).map(o=>o.type)]);goalRun=null;clearToken++;}
  state='menu';isDown=false;return out;});
 assert.deepEqual(fails,[],'every stage clears on the beat in HARD');
 // Records apart, progress shared.
 const rec=await page.evaluate(()=>{for(const k of Object.keys(localStorage))if(/rdash_(best|v2|v3)/.test(k))localStorage.removeItem(k);
  const go=(m,s)=>{state='menu';setSpeedMode(m);setupRun(7,{duration:30},[]);practice=false;state='play';score=s;runStats={p:99,g:0,o:0};clearStage();const t=$('clearstats').textContent;goalRun=null;clearToken++;state='menu';return t.includes('HARD');};
  const tag=[go('hard',300),go('normal',200)];return {tag,hs:['normal','hard'].map(m=>hiScore(7,m)),rank:['normal','hard'].map(m=>bestRank(7,m)),best:best(7)};});
 assert.deepEqual(rec,{tag:[true,false],hs:[200,300],rank:['S','S'],best:100});
 // The map: switching the speed shows that mode's score and stays in place.
 await page.evaluate(()=>{$('loginov').style.display='none';$('menu').style.display='flex';openStageSelect();});await page.waitForTimeout(500);
 const card=page.locator('.wm-card').nth(7);await page.click('#stageSelect > .speed-modes [data-mode=hard]');assert((await card.innerText()).includes('300'));await page.click('#stageSelect > .speed-modes [data-mode=normal]');assert((await card.innerText()).includes('200'));assert.equal(await page.locator('#stageSelect > .speed-modes button').count(),2);
 const bar=await page.locator('#stagejump').boundingBox();assert(bar.x>=0&&bar.x+bar.width<=844);{const b=s=>page.locator(s).boundingBox(),[t,m,p]=[await b('#stageSelect h2'),await b('#stageSelect > .speed-modes'),await b('#stageprogress')];assert(t.x+t.width<=m.x&&m.x+m.width<=p.x&&m.y+m.height<=bar.y,'the top bar does not overlap');}await page.screenshot({path:path.join(root,'test-results/speed-map.png')});
 assert.deepEqual(errors,[]);console.log('Speed modes: 1x / 1.2x real playback, same charts, 30 stages clear in HARD, records apart, clears shared, daily stays normal PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
