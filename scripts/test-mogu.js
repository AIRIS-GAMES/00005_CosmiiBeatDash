/* MOGU (15, 16, 27) runs whole on the screen behind Cosmii and throws stars on the beat: held
   for a beat with a filling ring, in the air for a beat, at Cosmii's feet on the red note, never
   jumping from place to place; the first star is explained and forgiven. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));for(const k of ['tap','hold','orb','dash','slow','wind','groove','stop','tilt','heavy','shock'])localStorage.setItem('rdash_guide_'+k,'1');});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.stageGimmicks&&getComputedStyle($('splash')).display==='none');
 const r=await page.evaluate(()=>{$('loginov').style.display='none';window.musicPosition=()=>songPos;window.playTrack=()=>{};window.stopMusic=()=>{};window.sfxDeath=()=>{};const out=[],realDie=window.die;
  for(const n of [15,16,27]){state='menu';setupRun(n-1,{duration:AUDIO_TRACKS[STAGES[n-1].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';window.die=()=>{};player.x=W*.3;
   let left=9e9,jump=0,prev=null,star=0,ps=null,f=0,feet=0,held=0;const seen=new Set();
   for(songPos=3;songPos<Math.min(duration,75);songPos+=1/60){player.grounded=false;player.y=GROUND-B*2;state='play';stageGimmicks.ownsPlayer(1/60,performance.now()/1000);if(f++%15===0)draw();const m=stageGimmicks.moguPose(),q=stageGimmicks.thrown();left=Math.min(left,m.x);
    if(prev!==null)jump=Math.max(jump,Math.abs(m.x-prev));prev=m.x;
    if(q){if(!seen.has(q.b)){seen.add(q.b);ps=null;}if(ps)star=Math.max(star,Math.hypot(q.x-ps.x,q.y-ps.y));if(q.held&&q.fill>.95)held++;if(Math.abs(songPos-q.b.t-.1)<.0084&&Math.abs(q.x-player.x-B/2)<14&&GROUND-q.y<40)feet++;ps={x:q.x,y:q.y};}else ps=null;}
   out.push({n,left:+left.toFixed(1),jump:+jump.toFixed(1),star:+star.toFixed(1),throws:seen.size,feet,held});}
  window.die=realDie;state='menu';return out;});
 console.log(JSON.stringify(r));for(const x of r)assert(x.left>55&&x.jump<20&&x.star<34&&x.throws>=2&&x.feet>=x.throws-1&&x.held>=x.throws-1,JSON.stringify(x));
 const run=async()=>page.evaluate(async()=>{state='menu';setupRun(15,{duration:AUDIO_TRACKS[STAGES[15].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';$('menu').style.display='none';
  const q=stageGimmicks.inspect().biteTimes[0];level=level.filter(o=>o.t>q+2);noteJudgeIdx=0;judgedNotes.clear();let t=q-1.6,last=performance.now();window.musicPosition=()=>t;songPos=t;const words=new Set();
  return new Promise(done=>{(function go(){const n=performance.now();t+=Math.min(.05,(n-last)/1000);last=n;if(!$('play-guide').hidden)words.add(document.querySelector('#play-guide strong').textContent);if(state!=='play'||t>q+.9){done({state,words:[...words],seen:localStorage.getItem('rdash_guide_bite')});return;}requestAnimationFrame(go);})();});});
 const one=await run();assert.deepEqual([one.state,one.seen],['play','1'],JSON.stringify(one));assert(one.words.includes('MOGU!'));assert.equal((await run()).state,'dead');
 assert.deepEqual(errors,[]);console.log('MOGU 15/16/27: on the screen, stars held a beat, thrown, at the feet on the beat, smooth, first one explained and forgiven PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
