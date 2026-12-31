/* Full stops (25, 30) and the hills course (24). A stop halts the road on the beat while the
   song plays on, ignores a held finger and early taps, and launches a leap that lands past
   the spikes, up to 0.15s off, in both speed modes; no tap lands in the spikes; the first
   one is explained and forgiven. The hills change the speed only as designed, never jump,
   and leave the physics level. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));for(const k of ['tap','hold','orb','dash','slow','wind','groove'])localStorage.setItem('rdash_guide_'+k,'1');});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.stageGimmicks&&getComputedStyle($('splash')).display==='none');
 const r=await page.evaluate(()=>{$('loginov').style.display='none';window.musicPosition=()=>songPos;window.playTrack=()=>{};window.stopMusic=()=>{};window.sfxDeath=()=>{};
  const out={stages:[],runs:[],still:[],none:[],held:[],early:[]},realNow=performance.now;
  const load=i=>{state='menu';setupRun(i,{duration:AUDIO_TRACKS[STAGES[i].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';};
  for(let i=0;i<NSTAGE;i++){load(i);const s=stageGimmicks.stops();out.stages.push([i+1,STAGES[i].gimmick?.stop||0,s.length,!!STAGES[i].gimmick?.tilt,!!stageGimmicks.hills()]);
   for(const z of s)out.still.push([songX(z.go-.02)-songX(z.start+.16),(songX(z.go+.5)-songX(z.go+.3))/.2,(songX(z.go+2)-songX(z.go+1.8))/.2]);}
  const go=(i,k,{taps=[0],press=.08,skin=0,mode='normal',hold=false}={})=>{state='menu';setSpeedMode(mode);skinIdx=skin;load(i);const z=stageGimmicks.stops()[k],rate=gameRate,step=rate/240,ts=taps.map(x=>z.go+x);songPos=z.start-.35;noteJudgeIdx=level.findIndex(o=>o.t>songPos);shieldReady=false;let n=0,lands=[],air=0,was=true;performance.now=()=>(songPos/rate+1000)*1000;
   if(hold)tapAt=-9;
   while(state==='play'&&songPos<z.land+.12){songPos+=step;while(n<ts.length&&ts[n]<=songPos){tapAt=songPos/rate+1000;n++;}isDown=hold?songPos>z.start+.1&&songPos<z.go-.05:ts.some(t=>songPos>=t&&songPos<t+press*rate);update(step,songPos);if(!player.grounded&&songPos<z.go-.3)air++;if(player.grounded&&!was)lands.push(+(songPos-z.land).toFixed(2));was=player.grounded;}
   performance.now=realNow;const res={state,lands,air,judged:runStats.p+runStats.g+runStats.o};isDown=false;state='menu';return res;};
  for(const [i,k] of [[24,0],[24,1],[29,0]]){for(const off of [-.15,0,.15])for(const [press,skin] of [[.04,0],[.3,3]])for(const mode of ['normal','hard'])out.runs.push([i+1,off,press,mode,go(i,k,{taps:[off],press,skin,mode})]);
   out.none.push(go(i,k,{taps:[]}));out.held.push(go(i,k,{taps:[],hold:true}));out.early.push(go(i,k,{taps:[-1,-.6,0]}));}
  setSpeedMode('normal');skinIdx=0;load(23);const v=t=>(songX(t+.01)-songX(t-.01))/.02;let lo=9,hi=0,jump=0;for(let t=-.5;t<duration;t+=.01){const x=v(t);lo=Math.min(lo,x);hi=Math.max(hi,x);jump=Math.max(jump,Math.abs(v(t+.01)-x));}
  out.hills={lo,hi,jump,ends:[v(1),v(duration-.5)],n:stageGimmicks.hills().length,flips:flipZones.length,level:GROUND};load(5);out.clean=[bend.on,stageGimmicks.stops().length,stageGimmicks.slope(10)];state='menu';return out;});
 assert.deepEqual(r.stages.filter(s=>s[1]).map(s=>s[0]),[25,30]);assert.deepEqual(r.stages.filter(s=>s[3]).map(s=>s[0]),[24]);for(const s of r.stages)assert(s[1]===s[2]&&s[3]===s[4],JSON.stringify(s));
 for(const [moved,fast,after] of r.still)assert(Math.abs(moved)<.02&&fast>1.9&&Math.abs(after-1)<.02,JSON.stringify([moved,fast,after]));
 for(const x of r.runs){const o=x[4];assert.deepEqual([o.state,o.lands.length,o.air,o.judged],['play',1,0,1],JSON.stringify(x));assert(Math.abs(o.lands[0])<.03,'lands on time: '+JSON.stringify(x));}
 for(const o of r.none)assert.equal(o.state,'dead');for(const o of r.held)assert.deepEqual([o.state,o.air],['dead',0],'a held finger is no launch');for(const o of r.early)assert.deepEqual([o.state,o.air,o.judged],['play',0,1],JSON.stringify(o));
 assert(r.hills.lo>.68&&r.hills.lo<.78&&r.hills.hi>1.38&&r.hills.hi<1.5&&r.hills.jump<.06&&r.hills.flips===0&&r.hills.n>12,JSON.stringify(r.hills));for(const e of r.hills.ends)assert(Math.abs(e-1)<.02);
 assert.deepEqual(r.clean,[false,0,0]);
 const run=async()=>page.evaluate(async()=>{state='menu';setupRun(24,{duration:AUDIO_TRACKS[STAGES[24].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';$('menu').style.display='none';
  const z=stageGimmicks.stops()[0];let t=z.start-.8,last=performance.now();window.musicPosition=()=>t;songPos=t;noteJudgeIdx=level.findIndex(o=>o.t>t);const words=new Set();
  return new Promise(done=>{(function go(){const n=performance.now();t+=Math.min(.05,(n-last)/1000);last=n;if(!$('play-guide').hidden)words.add(document.querySelector('#play-guide strong').textContent);if(state!=='play'||t>z.land+.4){done({state,words:[...words],seen:localStorage.getItem('rdash_guide_stop')});return;}requestAnimationFrame(go);})();});});
 const one=await run();assert.deepEqual([one.state,one.seen],['play','1'],JSON.stringify(one));assert(one.words.includes('STOP!'));assert.equal((await run()).state,'dead');
 assert(await page.evaluate(()=>{const z=stageGimmicks.stops()[0];return stageGimmicks.safeOffset(z.go)<=z.start-1;}),'a revive starts before the stop');
 fs.mkdirSync(path.join(root,'test-results'),{recursive:true});await page.evaluate(()=>localStorage.setItem('rdash_guide_tilt','1'));
 // played on the real clock and frozen at the moment to look at
 for(const [n,at,name] of [[25,'z.start-.6','stop-before'],[25,'z.ticks[1]+.25','stop-wait'],[25,'z.go+.3','stop-go'],[30,'z.ticks[2]+.2','stop-dash'],[24,'h(-1)+1.3','tilt-up'],[24,'h(1)+.35','tilt-swing'],[24,'h(1)+1.5','tilt-down']]){
  await page.evaluate(([n,at])=>new Promise(done=>{state='menu';setupRun(n-1,{duration:200},[]);practice=true;startAttempt(0);countdown=null;state='play';window.die=()=>{};
   const z=stageGimmicks.stops()[0],h=s=>stageGimmicks.hills().filter(x=>x[1]===s)[1][0],to=eval(at);let t=to-2.4,last=performance.now();songPos=t;noteJudgeIdx=level.findIndex(o=>o.t>t+.2);window.musicPosition=()=>t;const ts=level.filter(o=>!isFreeNote(o)&&o.t-TAP_OFFSET>t+.1).map(o=>o.t-TAP_OFFSET);
   (function go(){const now=performance.now();t=Math.min(to,t+Math.min(.04,(now-last)/1000));last=now;while(ts.length&&ts[0]<=t){ts.shift();tapAt=now/1000;}if(t>=to)done();else requestAnimationFrame(go);})();}),[n,at]);await page.waitForTimeout(60);await page.screenshot({path:path.join(root,`test-results/${name}.png`)});}
 assert.deepEqual(errors,[]);console.log('Full stops 25/30: still road, launch 0.15s early or late in NORMAL/HARD, early and held taps ignored, no tap fails, explained once, safe revive; hills 24: 0.75x up and 1.4x down (a little more as the road rocks), smooth, level at both ends PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
