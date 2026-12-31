/* Tutorial stages (1-5): cannot be failed, even without a single tap; the move
   each one teaches clears every note without a hit, with sloppy timing too; the
   coach card counts good moves in real play and ends on NICE!. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'});
 await page.route('https://**',r=>r.abort());const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));localStorage.setItem('cosmii_tutorial_v2','done');});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.stageGimmicks&&window.cosmiiGuide);
 await page.evaluate(()=>{$('loginov').style.display='none';
  // The taps a stage teaches: [time, press length]. late: everything this much off the beat.
  window.__moves=(late=0,tapOnly=false)=>level.flatMap(o=>{const t=o.t-TAP_OFFSET+late;
   if(tapOnly)return [[t,.06]];
   return o.teach==='hold'?[[t,.24]]:o.teach==='orb'?[[t,.06],[o.t+late,.06]]:[[t,.06]];});
  window.__sim=(i,{late=0,tap=true,tapOnly=false,skin=0}={})=>{
   const keep={musicPosition,playTrack,stopMusic,sfxClear,now:performance.now};
   window.musicPosition=()=>songPos;window.playTrack=()=>{};window.stopMusic=()=>{};window.sfxClear=()=>{};
   skinIdx=skin;setupRun(i,{duration:AUDIO_TRACKS[STAGES[i].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';
   const moves=tap?__moves(late,tapOnly):[];let hits=0,next=0;const push=floats.push;
   performance.now=()=>(songPos+1000)*1000;const step=1/240;
   for(songPos=-LEAD;songPos<duration+.2&&state==='play';){songPos+=step;while(next<moves.length&&moves[next][0]<=songPos){tapAt=songPos+1000;next++;}
    isDown=moves.some(([t,p])=>songPos>=t&&songPos<t+p);const before=invulnUntil;update(step,songPos);if(invulnUntil>before)hits++;}
   performance.now=keep.now;isDown=false;Object.assign(window,{musicPosition:keep.musicPosition,playTrack:keep.playTrack,stopMusic:keep.stopMusic,sfxClear:keep.sfxClear});
   const out={state,hits,notes:level.length,judged:runStats.p+runStats.g+runStats.o,orbs:orbsLive.length,used:orbsLive.filter(o=>o.used).length,gap:Math.min(...level.slice(1).map((o,k)=>o.t-level[k].t)),end:duration};
   state='menu';goalRun=null;clearToken++;return out;};});
 for(let i=0;i<5;i++){
  const idle=await page.evaluate(i=>__sim(i,{tap:false}),i);
  assert.equal(idle.state,'clear',`stage ${i+1} must reach the goal without any tap: ${JSON.stringify(idle)}`);assert(idle.hits>=3);
  assert(idle.gap>=1.35&&idle.end<=31,`stage ${i+1} is short and has room between the jumps: ${JSON.stringify(idle)}`);
  for(const late of [0,-.08,.08])for(const skin of [0,1,3]){const r=await page.evaluate(([i,o])=>__sim(i,o),[i,{late,skin}]);
   assert.deepEqual([r.state,r.hits,r.judged,r.used],['clear',0,r.notes,r.orbs],`stage ${i+1} (${late}s off, character ${skin}): ${JSON.stringify(r)}`);}
 }
 // Stage 3 with short taps: never that high, so it is not counted as the long press, but the run goes on.
 const short=await page.evaluate(()=>__sim(2,{tapOnly:true}));assert.equal(short.state,'clear');
 const apex=await page.evaluate(()=>{const top=p=>{let y=0,v=V0,h=HOLD_MAX,m=0;for(let t=0;y>=0&&t<2;t+=1/240){v-=GRAV*(t<p&&h>0?HOLD_GRAV:1)/240;h-=1/240;y+=v/240;m=Math.max(m,y);}return m/JUMP_H;};return [top(.06),top(.1),top(.24)];});
 assert(apex[1]<1.45&&apex[2]>1.55,`the coach tells a long press from a tap by its height: ${apex}`);
 // Real play through the frame loop, with real pointer events.
 await page.evaluate(()=>{for(let i=0;i<6;i++)localStorage.removeItem('rdash_best_'+i);skinIdx=0;});
 fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
 for(const [i,word] of [[0,'TAP!'],[1,'RHYTHM!'],[2,'HOLD!'],[3,'TAP ×2!'],[4,'LAST LESSON!']]){
  await page.evaluate(i=>selectStage(i),i);await page.waitForFunction(()=>state==='ready');
  if(i===0){await page.waitForTimeout(400);await page.screenshot({path:path.join(root,'test-results/tutorial-ready.png')});}
  await page.mouse.click(420,200);
  await page.evaluate(()=>{window.__words=[];const moves=__moves();let next=0;(function go(){if(state!=='play')return;
   const w=document.querySelector('#play-guide strong').textContent;if(!$('play-guide').hidden&&__words.at(-1)!==w)__words.push(w);
   while(next<moves.length&&songPos>=moves[next][0]){const p=moves[next][1];cv.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));setTimeout(()=>dispatchEvent(new PointerEvent('pointerup')),p*1000);next++;}
   requestAnimationFrame(go);})();});
  await page.waitForFunction(()=>songPos>level[1].t-.1,{},{timeout:30000});await page.screenshot({path:path.join(root,`test-results/tutorial-${i+1}.png`)});
  if(i<4){await page.waitForFunction(()=>__words.includes('NICE!'),{},{timeout:30000});}
  else await page.waitForFunction(()=>songPos>level[5].t,{},{timeout:30000});
  const words=await page.evaluate(()=>__words);assert.equal(words[0],word,`stage ${i+1} coach: ${words}`);
  if(i===4)for(const w of ['HOLD!','TAP ×2!'])assert(words.includes(w),`stage 5 reviews ${w}: ${words}`);
  await page.evaluate(()=>backToMenu());
 }
 // Cleared once: the card stays away.
 await page.evaluate(()=>{setBest(0,100);return selectStage(0);});await page.waitForFunction(()=>state==='ready');await page.mouse.click(420,200);
 await page.waitForFunction(()=>state==='play'&&songPos>1,{},{timeout:15000});assert(await page.locator('#play-guide').isHidden());await page.evaluate(()=>backToMenu());
 // Stage select: 30 cards, one heading for the tutorial, a jump button per ten stages.
 await page.evaluate(()=>openStageSelect());await page.waitForTimeout(600);assert.equal(await page.locator('.wm-card').count(),30);assert.equal(await page.locator('#stagejump > button').count(),3);
 await page.screenshot({path:path.join(root,'test-results/stage-select-map.png')});
 await page.click('#stagejump button:nth-child(3)');await page.waitForTimeout(2500);
 assert(await page.evaluate(()=>{const r=document.querySelectorAll('.wm-card')[20].getBoundingClientRect();console.log(r.left);return r.left>=0&&r.left<innerWidth/2;}),'the 21-30 button brings stage 21 into view');
 await page.screenshot({path:path.join(root,'test-results/stage-select-map-end.png')});
 assert.deepEqual(errors,[]);
 console.log('Tutorial stages 1-5: goal without a tap, no hit with the taught move (+-0.08s, 3 characters), coach cards in real play, hidden once cleared; 30-stage map with jump buttons PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
