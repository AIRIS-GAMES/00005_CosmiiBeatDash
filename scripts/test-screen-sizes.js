/* Screen sizes: the back button clears the clock on an upright iPhone; iPad and PC get their own layouts and see as much of the course as a phone. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(req.url.split('?')[0].endsWith('/'))file=path.join(file,'index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');require('./serve-file')(req,res,file);});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const errors=[],open=async(w,h,touch,insets={})=>{const c=await browser.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,serviceWorkers:'block'}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.route(/^https:/,r=>r.abort());
  await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride',{insets});
  await p.addInitScript(()=>{localStorage.setItem('cosmii_dash_story_v1',JSON.stringify({intro:true,opening:true}));localStorage.setItem('cosmii_tutorial_v2','done');for(let i=0;i<7;i++)localStorage.setItem('rdash_best_'+i,'100');});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?analytics=off');await p.waitForFunction(()=>bootDone&&window.stageGimmicks&&getComputedStyle($('splash')).display==='none');await p.evaluate(()=>$('loginov').style.display='none');await p.waitForTimeout(300);return p;};
 const box=(p,s)=>p.locator(s).first().boundingBox(),shown=p=>p.locator('#stageSelect').isVisible();
 // iPhones: on its side (notch left) and upright (the game is turned, its left edge is under the clock).
 for(const [w,h,ins] of [[852,393,{left:59,right:59,bottom:21}],[393,852,{top:59,bottom:34}],[667,375,{}]]){
  const p=await open(w,h,true,ins);await p.evaluate(()=>openStageSelect());await p.waitForTimeout(400);const b=await box(p,'#stageback');
  assert(b.x>=(ins.left||0)+4&&b.y>=(ins.top||0)+4,'clear of the clock and the notch '+JSON.stringify(b));assert(b.width>=44&&b.height>=44);
  await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);assert.equal(await shown(p),false,'a tap goes back');
  await p.evaluate(()=>openStageSelect());await p.waitForTimeout(200);await p.touchscreen.tap(b.x+b.width/2,b.y+b.height+8);assert.equal(await shown(p),false,'a near miss too');
  {const c=await box(p,'.avatar-swap'),u=w<h;assert((u?c.width:c.height)>=34&&(u?c.height:c.width)>=80,'the character button is big');for(const [x,y] of [[c.width/2,c.height/2],[u?-6:c.width/2,u?c.height/2:c.height+6]]){await p.touchscreen.tap(c.x+x,c.y+y);await p.waitForFunction(()=>!$('ui-panel').hidden&&$('ui-panel').dataset.section==='skins',{},{timeout:3000});await p.evaluate(()=>gameUI.closePanel());await p.waitForTimeout(100);}}
  assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('tall')),false);await p.context().close();}
 // iPad and PC
 for(const [name,w,h,touch] of [['ipad-mini',1133,744,true],['ipad',1194,834,true],['ipad-13',1366,1024,true],['ipad-upright',834,1194,true],['pc',1440,900,false],['pc-small',1366,768,false],['full-hd',1920,1080,false]]){
  const p=await open(w,h,touch);fs.mkdirSync(path.join(root,'test-results'),{recursive:true});await p.screenshot({path:path.join(root,'test-results/size-'+name+'.png')});
  const home=await p.evaluate(()=>{const o=e=>{let x=0,y=0,n=e;while(n&&n.id!=='menu'){x+=n.offsetLeft;y+=n.offsetTop;n=n.offsetParent;}return {x,y,b:y+e.offsetHeight,r:x+e.offsetWidth};},q=s=>o(document.querySelector(s));return {W,cls:document.documentElement.className,head:q('#home-header'),go:q('#continue-btn'),talk:q('#talkbtn'),today:q('.home-today'),foot:q('#home-footer'),n:document.querySelectorAll('.home-today span').length};});
  assert(home.W>=619.5,name+' sees '+home.W);assert(/tall/.test(home.cls)&&/roomy/.test(home.cls),name);assert.equal(/\bpc\b/.test(home.cls),!touch);assert.equal(home.n,4);
  assert(home.go.y>=home.head.b-22&&home.talk.y>=home.go.b&&home.today.y>=home.talk.b&&home.foot.y>=home.today.b-2,name+' home '+JSON.stringify(home));
  await p.evaluate(()=>openStageSelect());await p.waitForTimeout(300);
  const rows=await p.evaluate(()=>{const c=[...document.querySelectorAll('.wm-card')].slice(0,10),r=c.map(e=>{const b=e.getBoundingClientRect();return innerHeight>innerWidth?-b.right:b.top;});return [Math.max(...r.slice(0,5))-Math.min(...r.slice(0,5)),r[5]-r[0]];});assert(rows[0]<8&&rows[1]>100,name+' rows of five '+rows);
  await p.locator('#stagejump > button').nth(2).click();await p.waitForTimeout(900);assert.equal(await p.locator('#stagejump > button').nth(2).getAttribute('class').then(c=>/on/.test(c)),true,name+' jump');
  if(!touch){await p.keyboard.press('Escape');assert.equal(await shown(p),false);}
  await p.evaluate(()=>{closeStageSelect();selectStage(1);});await p.waitForFunction(()=>state==='ready');await p.waitForTimeout(200);const tap=await box(p,'.ready-tap');assert(tap.x>=-1&&tap.x+tap.width<=w+1,name+' TAP TO START');
  await p.context().close();}
 assert.deepEqual(errors,[]);console.log('Screen sizes: back button clear of the clock, upright too; iPad and PC home, rows of five, wide enough course PASS');
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
