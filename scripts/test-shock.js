/* Shock floors (26, 30): standing on the floor when it goes live is out, being in the air is
   safe from 0.18s early to 0.1s late in both speed modes, with short and long presses;
   nothing else there hurts; the first one is explained and forgiven. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));for(const k of ['tap','hold','orb','dash','slow','wind','groove','stop','tilt','heavy'])localStorage.setItem('rdash_guide_'+k,'1');});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.stageGimmicks&&getComputedStyle($('splash')).display==='none');
 const r=await page.evaluate(()=>{$('loginov').style.display='none';window.musicPosition=()=>songPos;window.playTrack=()=>{};window.stopMusic=()=>{};window.sfxDeath=()=>{};
  const out={stages:[],zones:[],runs:[],none:[],one:[]},realNow=performance.now;
  const load=i=>{state='menu';setupRun(i,{duration:AUDIO_TRACKS[STAGES[i].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';};
  for(let i=0;i<NSTAGE;i++){load(i);const h=stageGimmicks.shocks();out.stages.push([i+1,STAGES[i].gimmick?.shock||0,h.length]);for(const z of h){const b=level.filter(o=>o.t>z.start&&o.t<z.end+.3);out.zones.push([i+1,z.hits.length,b.length,b.every(o=>o.type==='zap'),Math.min(...z.hits.slice(1).map((o,k)=>o.t-z.hits[k].t)),z.end<duration-1,flipZones.some(f=>f.start<z.end&&f.end>z.start)]);}}
  const go=(i,k,{off=0,press=.06,skin=0,mode='normal',skip=-1}={})=>{state='menu';setSpeedMode(mode);skinIdx=skin;load(i);const z=stageGimmicks.shocks()[k],rate=gameRate,step=rate/240,ts=z.hits.map(h=>h.t+off).filter((_,n)=>skip!=='all'&&n!==skip);songPos=z.start-.3;noteJudgeIdx=level.findIndex(o=>o.t>songPos);shieldReady=false;let n=0,end=null;performance.now=()=>(songPos/rate+1000)*1000;
   while(state==='play'&&songPos<z.end){songPos+=step;while(n<ts.length&&ts[n]<=songPos){tapAt=songPos/rate+1000;n++;isDown=true;end=songPos+press*rate;}if(end!==null&&songPos>=end){isDown=false;end=null;}update(step,songPos);}
   performance.now=realNow;const res={state,n:z.hits.length,judged:runStats.p+runStats.g+runStats.o,at:+(songPos-z.start).toFixed(2),kind:window.cosmiiFx?.kind?.()};isDown=false;state='menu';return res;};
  for(const [i,k] of [[25,0],[25,1],[29,0]]){for(const off of [-.18,-.08,0,.06,.1])for(const [press,skin] of [[.05,0],[.3,3]])for(const mode of ['normal','hard'])out.runs.push([i+1,off,press,mode,go(i,k,{off,press,skin,mode})]);out.none.push(go(i,k,{skip:'all'}));out.one.push(go(i,k,{skip:3}));}
  setSpeedMode('normal');skinIdx=0;load(25);const z=stageGimmicks.shocks()[0];out.revive=stageGimmicks.safeOffset(z.start+2)<z.start-.8;load(5);out.other=stageGimmicks.shocks().length;state='menu';return out;});
 assert.deepEqual(r.stages.filter(s=>s[1]).map(s=>s[0]),[26,30]);for(const s of r.stages)assert.equal(s[1],s[2],JSON.stringify(s));
 for(const g of r.zones)assert(g[1]===6&&g[2]===6&&g[3]&&g[4]>.6&&g[5]&&!g[6],JSON.stringify(g));
 for(const x of r.runs)assert.deepEqual([x[4].state,x[4].judged],['play',x[4].n],JSON.stringify(x));
 for(const o of [...r.none,...r.one])assert.deepEqual([o.state,o.kind],['dead','zap'],JSON.stringify(o));
 assert.deepEqual([r.revive,r.other],[true,0]);
 const run=async()=>page.evaluate(async()=>{state='menu';setupRun(25,{duration:AUDIO_TRACKS[STAGES[25].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';$('menu').style.display='none';
  const z=stageGimmicks.shocks()[0];let t=z.start-.6,last=performance.now();window.musicPosition=()=>t;songPos=t;noteJudgeIdx=level.findIndex(o=>o.t>t);const words=new Set();
  return new Promise(done=>{(function go(){const n=performance.now();t+=Math.min(.05,(n-last)/1000);last=n;if(!$('play-guide').hidden)words.add(document.querySelector('#play-guide strong').textContent);if(state!=='play'||t>z.end+.2){done({state,words:[...words],seen:localStorage.getItem('rdash_guide_shock')});return;}requestAnimationFrame(go);})();});});
 const one=await run();assert.deepEqual([one.state,one.seen],['play','1'],JSON.stringify(one));assert(one.words.includes('SHOCK!'));assert.equal((await run()).state,'dead');
 fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
 // played on the real clock and frozen at the moment to look at
 for(const [n,at,name,guide] of [[26,'z.start-.45','shock-before'],[26,'z.hits[1].t-.35','shock-charge'],[26,'z.hits[1].t-.04','shock-full'],[26,'z.hits[1].t+.2','shock-live'],[30,'z.hits[2].t+.2','shock-dash'],[26,'z.hits[1].t-.1','shock-guide',1]]){
  await page.evaluate(([n,at,guide])=>new Promise(done=>{if(guide)localStorage.removeItem('rdash_guide_shock');else localStorage.setItem('rdash_guide_shock','1');state='menu';setupRun(n-1,{duration:200},[]);practice=true;startAttempt(0);countdown=null;state='play';window.die=()=>{};
   const z=stageGimmicks.shocks()[0],to=eval(at);let t=to-1.8,last=performance.now();songPos=t;noteJudgeIdx=level.findIndex(o=>o.t>t+.2);window.musicPosition=()=>t;const ts=level.filter(o=>!isFreeNote(o)&&o.t-TAP_OFFSET>t+.1).map(o=>o.t-TAP_OFFSET);
   (function go(){const now=performance.now();t=Math.min(to,t+Math.min(.04,(now-last)/1000));last=now;while(ts.length&&ts[0]<=t){ts.shift();tapAt=now/1000;}if(t>=to)done();else requestAnimationFrame(go);})();}),[n,at,guide||0]);await page.waitForTimeout(60);await page.screenshot({path:path.join(root,`test-results/${name}.png`)});}
 assert.deepEqual(errors,[]);console.log('Shock floors 26/30: safe in the air 0.18s early to 0.1s late in NORMAL/HARD, standing is out, explained once, safe revive PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
