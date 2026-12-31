/* HARD can be cleared by a person: on the real 60fps stepping, every stage clears in HARD
   when every tap is 0.05s (real time) early or late, and with random errors (sd 0.02s). */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));for(const k of ['tap','hold','orb','dash','slow','wind','groove','stop','tilt','heavy','shock','bite'])localStorage.setItem('rdash_guide_'+k,'1');});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.stageGimmicks&&getComputedStyle($('splash')).display==='none');
 await page.evaluate(()=>{window.musicPosition=()=>songPos;window.playTrack=()=>{};window.stopMusic=()=>{};window.sfxDeath=()=>{};window.sfxClear=()=>{};window.sfxCount=()=>{};window.sfxGo=()=>{};window.sfxJudge=()=>{};
 const real=performance.now;
 // err: tap error in REAL seconds; press in REAL seconds
 window.__run=(i,mode,{sd=0,bias=0,seed=1,skin=0,record=false,fps=60})=>{let s=seed*7919+i*131+1;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;},nrm=()=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(6.283*rnd());
  state='menu';setSpeedMode(mode);skinIdx=skin;setupRun(i,{duration:AUDIO_TRACKS[STAGES[i].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';const rate=gameRate;
  const T=[];for(const o of level){if(o.type==='arm')T.push([o.t,.08]);if(isFreeNote(o))continue;T.push([o.t-TAP_OFFSET,['tower','steps'].includes(o.type)?.2:.09]);}for(const t of stageGimmicks.inspect().biteTimes)T.push([t,.09]);
  T.sort((a,c)=>a[0]-c[0]);const ev=T.map(([t,h])=>[t+(bias+sd*nrm())*rate,h*rate]).sort((a,c)=>a[0]-c[0]);
  let n=0,up=-9,died=null;const hits=new Map(),od=window.die;if(record)window.die=function(o){const k=o?.ob||('x'+Math.round(songPos*2));if(!hits.has(k))hits.set(k,[o?.ob?.type||o?.kind||(o?.fall?'fall':'?'),+songPos.toFixed(2)]);invulnUntil=performance.now()/1000+.25;};
  songPos=-LEAD+rnd()*.016;performance.now=()=>(songPos/rate+1000)*1000;const fr=rate/fps;
  while(state==='play'&&songPos<duration+.3){const from=songPos,to=from+fr*(rnd()<.01?2:1);
   while(n<ev.length&&ev[n][0]<=from){const real0=performance.now;tapAt=ev[n][0]/rate+1000;up=ev[n][0]+ev[n][1];isDown=true;n++;}
   if(isDown&&up<=from)isDown=false;
   const st=Math.max(1,Math.ceil((to-from)/.02));for(let q=1;q<=st&&state==='play';q++)update((to-from)/st,from+(to-from)*q/st);}
  performance.now=real;window.die=od;isDown=false;if(state!=='clear'&&!record)died=[+(songPos/duration).toFixed(2),level.filter(o=>Math.abs(o.t-songPos)<.4).map(o=>o.type).join('/')];const ok=state==='clear';goalRun=null;clearToken++;state='menu';return {ok,died,hits:[...hits.values()],notes:T.length};};});
 const bad=[];for(let i=0;i<30;i++)for(const o of [{bias:.05},{bias:-.05},{sd:.02,seed:3},{sd:.02,seed:11,skin:3}]){const r=await page.evaluate(([i,o])=>__run(i,'hard',o),[i,o]);if(!r.ok)bad.push([i+1,JSON.stringify(o),r.died]);}
 assert.deepEqual(bad,[],'every stage clears in HARD with human timing');assert.deepEqual(errors,[]);console.log('HARD: all 30 stages clear with every tap 0.05s early or late, and with random 0.02s errors PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
