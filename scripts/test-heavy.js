/* Heavy floors (29, 30): a jump on the purple floor is low and short, the quick threes are
   cleared up to about 0.11s off the beat in both speed modes with short and long presses, a
   finger kept down does not hop on, no tap hits a bump, the first floor is explained and
   forgiven, and jumps before and after it are normal ones. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));for(const k of ['tap','hold','orb','dash','slow','wind','groove','stop','tilt'])localStorage.setItem('rdash_guide_'+k,'1');});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.stageGimmicks&&getComputedStyle($('splash')).display==='none');
 const r=await page.evaluate(()=>{$('loginov').style.display='none';window.musicPosition=()=>songPos;window.playTrack=()=>{};window.stopMusic=()=>{};window.sfxDeath=()=>{};
  const out={stages:[],gaps:[],runs:[],none:[],held:[]},realNow=performance.now;
  const load=i=>{state='menu';setupRun(i,{duration:AUDIO_TRACKS[STAGES[i].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';};
  for(let i=0;i<NSTAGE;i++){load(i);const h=stageGimmicks.heavies();out.stages.push([i+1,STAGES[i].gimmick?.heavy||0,h.length]);for(const z of h){const b=level.filter(o=>o.t>z.start&&o.t<z.end+.3);out.gaps.push([i+1,b.length,b.every(o=>o.type==='bump'),Math.min(...b.slice(1).map((o,k)=>o.t-b[k].t))]);}}
  const go=(i,k,{off=()=>0,press=.06,skin=0,mode='normal',taps=true,hold=false}={})=>{state='menu';setSpeedMode(mode);skinIdx=skin;load(i);const z=stageGimmicks.heavies()[k],rate=gameRate,step=rate/240,ts=taps?level.filter(o=>o.type==='bump'&&o.t>z.start&&o.t<z.end+.3).map((o,n)=>o.t-TAP_OFFSET+off(n)):[];songPos=z.start-.3;noteJudgeIdx=level.findIndex(o=>o.t>songPos);shieldReady=false;let n=0,top=0,jumps=0,was=true;performance.now=()=>(songPos/rate+1000)*1000;let end=null;
   while(state==='play'&&songPos<z.end){songPos+=step;while(n<ts.length&&ts[n]<=songPos){tapAt=songPos/rate+1000;n++;isDown=true;end=songPos+press*rate;}if(hold){if(songPos<z.start+.1)isDown=true;}else if(end!==null&&songPos>=end){isDown=false;end=null;}update(step,songPos);top=Math.max(top,GROUND-B-player.y);if(!player.grounded&&was)jumps++;was=player.grounded;}
   performance.now=realNow;const res={state,top:Math.round(top),jumps,n:ts.length,judged:runStats.p+runStats.g+runStats.o};isDown=false;state='menu';return res;};
  const OFF={zero:()=>0,late:()=>.11,early:()=>-.12,mixed:k=>[.06,-.07,.03,-.04,.08][k%5]};
  for(const [i,k] of [[28,0],[28,1],[29,0]]){for(const o in OFF)for(const [press,skin] of [[.05,0],[.3,3]])for(const mode of ['normal','hard'])out.runs.push([i+1,o,press,mode,go(i,k,{off:OFF[o],press,skin,mode})]);out.none.push(go(i,k,{taps:false}));out.held.push(go(i,k,{taps:false,hold:true}));}
  setSpeedMode('normal');skinIdx=0;load(28);songPos=stageGimmicks.heavies()[0].start-3;out.before=stageGimmicks.heavyNow();const z=stageGimmicks.heavies()[0];songPos=z.start+1;out.inside=stageGimmicks.heavyNow();startAttempt(0);out.clean=level.every(o=>!o.hop);out.revive=stageGimmicks.safeOffset(z.start+1)<z.start-.8;load(5);out.other=stageGimmicks.heavies().length;state='menu';return out;});
 assert.deepEqual(r.stages.filter(s=>s[1]).map(s=>s[0]),[29,30]);for(const s of r.stages)assert.equal(s[1],s[2],JSON.stringify(s));
 for(const g of r.gaps)assert(g[1]===(g[0]===29?9:6)&&g[2]&&g[3]>.27&&g[3]<.45,JSON.stringify(g));
 for(const x of r.runs){const o=x[4];assert.deepEqual([o.state,o.judged],['play',o.n],JSON.stringify(x));assert(o.jumps<=o.n,JSON.stringify(x));assert(o.top>36&&o.top<46,'a low jump: '+JSON.stringify(x));}
 assert(r.none.every(o=>o.state==='dead')&&r.held.every(o=>o.state==='dead'&&o.jumps<=1),JSON.stringify([r.none,r.held]));
 assert.deepEqual([r.before,r.inside,r.clean,r.revive,r.other],[0,1,true,true,0]);
 const run=async()=>page.evaluate(async()=>{state='menu';setupRun(28,{duration:AUDIO_TRACKS[STAGES[28].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';$('menu').style.display='none';
  const z=stageGimmicks.heavies()[0];let t=z.start-.6,last=performance.now();window.musicPosition=()=>t;songPos=t;noteJudgeIdx=level.findIndex(o=>o.t>t);const words=new Set();
  return new Promise(done=>{(function go(){const n=performance.now();t+=Math.min(.05,(n-last)/1000);last=n;if(!$('play-guide').hidden)words.add(document.querySelector('#play-guide strong').textContent);if(state!=='play'||t>z.end+.2){done({state,words:[...words],seen:localStorage.getItem('rdash_guide_heavy')});return;}requestAnimationFrame(go);})();});});
 const one=await run();assert.deepEqual([one.state,one.seen],['play','1'],JSON.stringify(one));assert(one.words.includes('HEAVY!'));assert.equal((await run()).state,'dead');
 fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
 // played on the real clock and frozen at the moment to look at
 for(const [n,at,name,guide] of [[29,'z.start-.5','heavy-before'],[29,'z.start+.42','heavy-in'],[29,'b[4]+.1','heavy-jump'],[29,'z.end+.4','heavy-after'],[30,'b[1]+.1','heavy-dash'],[29,'z.start+1.2','heavy-guide',1]]){
  await page.evaluate(([n,at,guide])=>new Promise(done=>{if(guide)localStorage.removeItem('rdash_guide_heavy');else localStorage.setItem('rdash_guide_heavy','1');state='menu';setupRun(n-1,{duration:200},[]);practice=true;startAttempt(0);countdown=null;state='play';window.die=()=>{};
   const z=stageGimmicks.heavies()[0],b=level.filter(o=>o.type==='bump').map(o=>o.t-TAP_OFFSET),to=eval(at);let t=to-1.8,last=performance.now();songPos=t;noteJudgeIdx=level.findIndex(o=>o.t>t+.2);window.musicPosition=()=>t;const ts=level.filter(o=>!isFreeNote(o)&&o.t-TAP_OFFSET>t+.1).map(o=>o.t-TAP_OFFSET);
   (function go(){const now=performance.now();t=Math.min(to,t+Math.min(.04,(now-last)/1000));last=now;while(ts.length&&ts[0]<=t){ts.shift();tapAt=now/1000;}if(t>=to)done();else requestAnimationFrame(go);})();}),[n,at,guide||0]);await page.waitForTimeout(60);await page.screenshot({path:path.join(root,`test-results/${name}.png`)});}
 assert.deepEqual(errors,[]);console.log('Heavy floors 29/30: low short jumps, quick threes cleared 0.12s early or 0.11s late in NORMAL/HARD, held finger ignored, no tap fails, explained once, safe revive PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
