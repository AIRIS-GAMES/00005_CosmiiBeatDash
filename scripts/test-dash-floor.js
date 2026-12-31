/* Dash floors: the course moves faster inside a zone and nowhere else, never jumps or
   goes back, taps stay on the beat, the first one is forgiven, and stages without
   one move exactly as before. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));for(const k of ['tap','hold','orb'])localStorage.setItem('rdash_guide_'+k,'1');});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await page.waitForFunction(()=>bootDone&&window.stageGimmicks&&getComputedStyle($('splash')).display==='none');
 const r=await page.evaluate(()=>{$('loginov').style.display='none';window.musicPosition=()=>songPos;window.playTrack=()=>{};window.stopMusic=()=>{};window.sfxDeath=()=>{};
  const load=i=>{state='menu';setupRun(i,{duration:AUDIO_TRACKS[STAGES[i].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';};
  const zones=STAGES.map((s,i)=>{if(i>=NSTAGE)return null;load(i);
   let same=true;for(songPos=0;songPos<duration;songPos+=3.7)for(const t of [songPos-1,songPos+.4,songPos+2])if(runDX(t)!==(t-songPos)*SPEED)same=false;
   return {n:i+1,want:s.gimmick?.dash||0,got:dashZones.filter(z=>z.boost>0).length,wantSlow:s.gimmick?.slow||0,gotSlow:dashZones.filter(z=>z.boost<0).length,other:!!(s.gimmick?.stop||s.gimmick?.tilt),same};}).filter(Boolean);
  const detail=[];
  for(const i of [20,21,26,29]){load(i);for(const z of dashZones){let min=9,max=0;for(let t=z.start-2;t<z.end+2;t+=.01){const v=(songX(t+.001)-songX(t))/.001;min=Math.min(min,v);max=Math.max(max,v);}
    const at=t=>(songX(t+.001)-songX(t))/.001;const obs=level.filter(o=>o.t>z.start&&o.t<z.end);
    detail.push({n:i+1,len:z.end-z.start,boost:z.boost,min,max,before:at(z.start-.1),after:at(z.end+.1),first:Math.min(...obs.map(o=>o.t))-TAP_OFFSET-z.start,notes:obs.filter(o=>!isFreeNote(o)).length,types:[...new Set(obs.map(o=>o.type))],flip:flipZones.some(f=>f.start<z.end+.5&&f.end>z.start-.5)});}}
  state='menu';return {zones,detail};});
 for(const z of r.zones){assert.equal(z.got,z.want,`stage ${z.n}: ${z.got} dash floors`);assert.equal(z.gotSlow,z.wantSlow,`stage ${z.n}: ${z.gotSlow} slow floors`);assert.equal(z.same,!z.want&&!z.wantSlow&&!z.other,`stage ${z.n}: only dash stages move differently`);}
 assert.deepEqual(r.zones.filter(z=>z.want).map(z=>z.n),[21,27,30]);assert.deepEqual(r.zones.filter(z=>z.wantSlow).map(z=>z.n),[22,30]);
 const plain=['spike','spike2','block','block2','hold','tower','steps','spike3','bridge'];
 for(const d of r.detail){const slow=d.boost<0;assert(Math.abs((slow?d.min:d.max)-1-d.boost)<.01&&(slow?d.max<1.01:d.min>.99)&&Math.abs(d.before-1)<.01&&Math.abs(d.after-1)<.01,JSON.stringify(d));assert(d.first>.45,'time to get used to the speed: '+JSON.stringify(d));assert(d.notes>=2&&d.types.every(t=>(slow?['spike','spike2','block','block2']:plain).includes(t))&&!d.flip,JSON.stringify(d));}
 // The first dash floor ever: explained, and a hit there does not end the run. Later it does.
 const run=async(stage=20,key='dash')=>page.evaluate(async([stage,key])=>{state='menu';setupRun(stage,{duration:AUDIO_TRACKS[STAGES[stage].file].duration},[]);practice=true;startAttempt(0);countdown=null;state='play';$('menu').style.display='none';
  const z=dashZones[0],first=level.findIndex(o=>o.t>z.start);let t=z.start-1.5,last=performance.now();window.musicPosition=()=>t;songPos=t;level=level.filter(o=>o.t>z.start);noteJudgeIdx=0;nearIdx=0;judgedNotes.clear();const words=new Set();
  return new Promise(done=>{(function go(){const n=performance.now();t+=Math.min(.05,(n-last)/1000);last=n;if(!$('play-guide').hidden)words.add(document.querySelector('#play-guide strong').textContent);if(state!=='play'||t>z.end+.5){done({state,words:[...words],seen:localStorage.getItem('rdash_guide_'+key)});return;}requestAnimationFrame(go);})();});},[stage,key]);
 const one=await run();assert.deepEqual([one.state,one.seen],['play','1'],JSON.stringify(one));assert(one.words.includes('DASH!')&&one.words.includes('NICE!'));
 const two=await run();assert.equal(two.state,'dead','after the first time a hit counts');
 const three=await run(21,'slow');assert.deepEqual([three.state,three.seen],['play','1'],JSON.stringify(three));assert(three.words.includes('SLOW!'));assert.equal((await run(21,'slow')).state,'dead');
 fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
 for(const [n,dt,name] of [[21,-.9,'before'],[21,1.6,'in'],[27,1.4,'mogu'],[22,-.9,'slow-before'],[22,2.6,'slow-in']]){await page.evaluate(([n,dt])=>{state='menu';setupRun(n-1,{duration:200},[]);practice=true;startAttempt(0);countdown=null;state='play';window.die=()=>{};combo=0;const t=dashZones[0].start+dt;window.musicPosition=()=>t;songPos=t;noteJudgeIdx=level.findIndex(o=>o.t>t);noteJudgeIdx<0&&(noteJudgeIdx=level.length);},[n,dt]);await page.waitForTimeout(500);await page.screenshot({path:path.join(root,`test-results/dash-${name}.png`)});}
 assert.deepEqual(errors,[]);console.log('Dash floors 21/27/30 and slow floors 22/30: 1.4-1.5x / 0.65x inside and 1x outside, no jumps, plain obstacles with a run-up, first one explained and forgiven, other stages untouched PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
