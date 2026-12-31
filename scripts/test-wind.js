/* Updrafts: a tap on the green floor is one long float to the next one, the same for
   every press length and up to 0.15s off the beat, in every speed mode; no tap lands
   you in the spikes; the first one is explained and forgiven. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));for(const k of ['tap','hold','orb','dash','slow'])localStorage.setItem('rdash_guide_'+k,'1');});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.stageGimmicks&&getComputedStyle($('splash')).display==='none');
 const r=await page.evaluate(()=>{$('loginov').style.display='none';window.musicPosition=()=>songPos;window.playTrack=()=>{};window.stopMusic=()=>{};window.sfxDeath=()=>{};
  const out={stages:[],runs:[],skip:[]},realNow=performance.now;
  const load=i=>{state='menu';setupRun(i,{duration:AUDIO_TRACKS[STAGES[i].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';};
  for(let i=0;i<NSTAGE;i++){load(i);const w=stageGimmicks.wind();out.stages.push([i+1,STAGES[i].gimmick?.wind||0,w.length,w.every(x=>x.hops.length===3&&x.hops.every(h=>h.air>1))]);}
  const go=(i,k,{off=0,press=.08,skip=-1,skin=0,mode='normal'})=>{state='menu';setSpeedMode(mode);skinIdx=skin;load(i);const w=stageGimmicks.wind()[k],rate=gameRate,step=rate/240;songPos=w.start-.4;shieldReady=false;
   const taps=w.hops.filter((_,n)=>n!==skip).map(h=>h.t+off);let n=0,top=0,lands=[];performance.now=()=>(songPos/rate+1000)*1000;let was=true;
   while(state==='play'&&songPos<w.end+.1){songPos+=step;while(n<taps.length&&taps[n]<=songPos){tapAt=songPos/rate+1000;n++;}isDown=taps.some(t=>songPos>=t&&songPos<t+press*rate);update(step,songPos);top=Math.max(top,GROUND-B-player.y);if(player.grounded&&!was)lands.push(songPos);was=player.grounded;}
   performance.now=realNow;const res={state,top:Math.round(top),lands:lands.length,judged:runStats.p+runStats.g+runStats.o};isDown=false;state='menu';return res;};
  for(const [i,k] of [[22,0],[22,1],[24,0],[28,0],[28,1],[29,0]]){for(const off of [-.15,0,.15])for(const [press,skin] of [[.04,0],[.3,3]])for(const mode of ['normal','hard'])out.runs.push([i+1,off,press,mode,go(i,k,{off,press,skin,mode})]);for(const s of [0,1,2])out.skip.push(go(i,k,{skip:s}).state);}
  setSpeedMode('normal');skinIdx=0;return out;});
 assert.deepEqual(r.stages.filter(s=>s[1]).map(s=>s[0]),[23,25,29,30]);for(const s of r.stages)assert(s[1]===s[2]&&s[3],JSON.stringify(s));
 for(const x of r.runs){const o=x[4];assert.deepEqual([o.state,o.lands,o.judged],['play',3,3],JSON.stringify(x));assert(Math.abs(o.top-r.runs[0][4].top)<=2,'every press floats the same: '+JSON.stringify(x));}
 assert(r.skip.every(s=>s==='dead'),'no tap: into the spikes');
 const run=async()=>page.evaluate(async()=>{state='menu';setupRun(22,{duration:AUDIO_TRACKS[STAGES[22].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';$('menu').style.display='none';
  const w=stageGimmicks.wind()[0];let t=w.start-.8,last=performance.now();window.musicPosition=()=>t;songPos=t;noteJudgeIdx=level.findIndex(o=>o.t>t);const words=new Set();
  return new Promise(done=>{(function go(){const n=performance.now();t+=Math.min(.05,(n-last)/1000);last=n;if(!$('play-guide').hidden)words.add(document.querySelector('#play-guide strong').textContent);if(state!=='play'||t>w.end+.5){done({state,words:[...words],seen:localStorage.getItem('rdash_guide_wind')});return;}requestAnimationFrame(go);})();});});
 const one=await run();assert.deepEqual([one.state,one.seen],['play','1'],JSON.stringify(one));assert(one.words.includes('FLOAT!'));assert.equal((await run()).state,'dead');
 // A revive in an updraft starts before it.
 assert(await page.evaluate(()=>{const w=stageGimmicks.wind()[0];return stageGimmicks.safeOffset(w.hops[1].t)<=w.hops[0].t-.9;}));
 fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
 for(const [n,u,name] of [[23,-.35,'start'],[23,.5,'float'],[25,.35,'sudoku'],[29,.6,'arcade']]){
  // played on the real clock and frozen at the moment to look at
  await page.evaluate(([n,u])=>new Promise(done=>{state='menu';setupRun(n-1,{duration:200},[]);practice=true;startAttempt(0);countdown=null;state='play';window.die=()=>{};combo=0;
   const h=stageGimmicks.wind()[0].hops[0],to=u<0?h.t+u:h.t+h.air*u;let t=h.t-1,last=performance.now(),tapped=false;songPos=t;noteJudgeIdx=level.findIndex(o=>o.t>h.t);window.musicPosition=()=>t;
   (function go(){const now=performance.now();t=Math.min(to,t+Math.min(.04,(now-last)/1000));last=now;if(!tapped&&t>=h.t){tapped=true;tapAt=now/1000;}if(t>=to)done();else requestAnimationFrame(go);})();}),[n,u]);await page.waitForTimeout(120);await page.screenshot({path:path.join(root,`test-results/wind-${name}.png`)});}
 assert.deepEqual(errors,[]);console.log('Updrafts: 23/25/29/30, same float for every press, 0.15s early or late, NORMAL/HARD, no tap fails, first one explained and forgiven, safe revive PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
