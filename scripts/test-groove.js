/* The groove course (stage 28): good taps speed it up level by level without anything
   on screen jumping, a miss or a hit drops it back, it never ends the run, taps stay on
   the beat, and a restart and the other stages begin at normal speed. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));for(const k of ['tap','hold','orb','groove'])localStorage.setItem('rdash_guide_'+k,'1');});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.stageGimmicks&&getComputedStyle($('splash')).display==='none');
 const r=await page.evaluate(()=>{$('loginov').style.display='none';window.musicPosition=()=>songPos;window.playTrack=()=>{};window.stopMusic=()=>{};window.sfxDeath=()=>{};window.sfxClear=()=>{};window.fadeOutMusic=()=>{};
  const load=i=>{state='menu';setupRun(i,{duration:AUDIO_TRACKS[STAGES[i].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';},realNow=performance.now;
  const play=(mode,{off=()=>0,taps=true,press=.08,skin=0}={})=>{setSpeedMode(mode);skinIdx=skin;load(27);const rate=gameRate,step=rate/240,ts=taps?level.filter(o=>!isFreeNote(o)).map((o,k)=>o.t-TAP_OFFSET+off(k)):[];let n=0,back=0,jump=0,top=0,vmax=1,prev=null;performance.now=()=>(songPos/rate+1000)*1000;
   for(songPos=-LEAD;songPos<duration+.2&&state==='play';){const seen=level.filter(o=>o.t>songPos+.05&&runDX(o.t)<W).map(o=>[o,runDX(o.t)]);songPos+=step;while(n<ts.length&&ts[n]<=songPos){tapAt=songPos/rate+1000;n++;}isDown=ts.some(t=>songPos>=t&&songPos<t+press*rate);update(step,songPos);
    if(state!=='play')break;for(const [o,x] of seen){const d=x-runDX(o.t);if(d<0)back=Math.max(back,-d);jump=Math.max(jump,d);}top=Math.max(top,groove.level);vmax=Math.max(vmax,groove.v);}
   performance.now=realNow;isDown=false;const out={state,top,vmax:+vmax.toFixed(2),back:+back.toFixed(2),jump:+jump.toFixed(1),notes:judgeableCount(),p:runStats.p,end:Math.round(duration)};goalRun=null;clearToken++;state='menu';return out;};
  const out={ok:play('normal'),hard:play('hard'),sloppy:play('normal',{off:()=>.09}),early:play('normal',{off:()=>-.09}),human:play('normal',{off:k=>[.03,-.05,.06,0,-.03,.05,-.06][k%7]}),humanHard:play('hard',{off:k=>[.03,-.05,.06,0,-.03,.05,-.06][k%7]}),idle:play('normal',{taps:false}),purple:play('normal',{skin:4,taps:false})};
  setSpeedMode('normal');skinIdx=0;load(27);
  for(let k=0;k<20;k++)stageGimmicks.onJudge('perfect');const full=groove.level;stageGimmicks.onJudge('miss');out.drop=[full,groove.level,groove.points,groove.top];out.clear=stageGimmicks.onClear();
  for(let k=0;k<8;k++)stageGimmicks.onJudge('perfect');const two=groove.level;invulnUntil=0;die({});out.hit=[two,groove.level,state];
  startAttempt(0);out.again=[groove.on,groove.v,groove.extra,groove.level,groove.top];load(5);out.other=[groove.on,runDX(songPos+1)===SPEED];state='menu';return out;});
 console.log(JSON.stringify(r));
 for(const k of ['ok','hard']){assert.deepEqual([r[k].state,r[k].top,r[k].vmax,r[k].p],['clear',5,1.6,r[k].notes],k);assert(r[k].back<.6&&r[k].jump<12,'the course never jumps: '+JSON.stringify(r[k]));}
 assert.equal(r.sloppy.state,'clear');for(const k of ['sloppy','early','human','humanHard'])assert(r[k].state==='clear'&&r[k].top>=4,k+': good but not perfect taps climb too '+JSON.stringify(r[k]));assert.equal(r.idle.top,0);assert.deepEqual([r.idle.state,r.purple.state],['clear','clear'],'no game over');
 assert.deepEqual(r.drop,[5,0,0,5]);assert.equal(r.clear.bonus,3000);assert.deepEqual(r.hit,[2,0,'play']);assert.deepEqual(r.again,[true,1,0,0,0]);assert.deepEqual(r.other,[false,true]);
 fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
 for(const lv of [1,3,5]){await page.evaluate(lv=>new Promise(done=>{state='menu';setupRun(27,{duration:200},[]);practice=true;startAttempt(0);countdown=null;state='play';$('menu').style.display='none';let t=14,last=performance.now();songPos=t;noteJudgeIdx=level.findIndex(o=>o.t>t+.5);window.musicPosition=()=>t;for(let k=0;k<lv*4+1;k++)stageGimmicks.onJudge('perfect');const end=t+2.1;let i=level.findIndex(o=>o.t-TAP_OFFSET>t);
   (function go(){const now=performance.now();t=Math.min(end,t+Math.min(.04,(now-last)/1000));last=now;if(i>=0&&level[i]&&t>=level[i].t-TAP_OFFSET){tapAt=now/1000;i++;}if(t>=end)done();else requestAnimationFrame(go);})();}),lv);await page.waitForTimeout(80);await page.screenshot({path:path.join(root,`test-results/groove-${lv}.png`)});}
 assert.deepEqual(errors,[]);console.log('Groove course: Lv5 at 1.6x with good taps in NORMAL and HARD, smooth, miss and hit drop the speed only, no game over, clean restart PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
