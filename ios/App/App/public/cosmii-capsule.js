/* In-game coins, stage tickets and a daily free draw. Capsule inventory is shared; outfits are per Cosmii.
   UR = a rare Cosmii to play as (SKINS with `rare` in index.html), owned as "cos-<id>". */
(() => {
  'use strict';
  const KEY = 'cosmii_capsule_v1', JOURNAL = 'cosmii_capsule_pending_v1', COINS = 'rdash_coins';
  const PRICE = 100, TEN = 10, PITY = 10, BOND = 10, RARE_BOND = 100, ROOT = 'Asset/world/capsule/';
  const colors = ['red','blue','pink','green','purple'], names = ['赤','水色','ピンク','黄緑','紫'];
  const rareNames = { gold:'金', night:'夜空', rainbow:'虹' };
  // Odds of one draw. An SR or better comes at least every PITY draws: that draw is SR (or UR, at its usual odds).
  const RATE = { n:.70, r:.25, sr:.045, ur:.005 };
  const RARE_SHARE = { gold:.6, night:.3, rainbow:.1 };   // of the UR draws: 0.3% / 0.15% / 0.05%
  // The first clear of these stages is worth one ticket (one draw each).
  const TICKET_STAGES = [5,10,15,20,25,30];
  const pct = x => +(x*100).toFixed(3)+'%';
  const oddsText = id => pct(RATE.ur*RARE_SHARE[id]);
  const slots = { head:'頭', face:'顔', color:'カラー' };
  const items = [
    ['phones','ヘッドホン','n','head'], ['cap','ナイトキャップ','n','head'],
    ['glasses','まるメガネ','n','face'],
    ['star','スターヘアピン','n','head'], ['bow','おおきなリボン','r','head'],
    ['shades','ネオングラス','r','face'], ['neon','ネオンカラー','r','color'],
    ['night','よぞらカラー','r','color'], ['crown','スターかんむり','sr','head'],
    ['gold','ゴールドカラー','sr','color'], ['halo','ネオンの輪','sr','head'],
  ].map(([id,name,rarity,slot]) => ({id,name,rarity,slot}));
  const byId = Object.fromEntries(items.map(item => [item.id,item]));
  const rares = SKINS.flatMap((skin,index) => skin.rare ? [{id:'cos-'+skin.id,key:skin.id,name:rareNames[skin.id]+'コスミー',rarity:'ur',index}] : []);
  const ownable = {...byId, ...Object.fromEntries(rares.map(item => [item.id,item]))};
  const pools = Object.fromEntries(['n','r','sr'].map(rarity => [rarity,items.filter(item => item.rarity===rarity)]));
  let storageOK = true, busy = false;
  const snapshotKeys = [COINS, KEY, window.cosmiiBond.storageKey];

  function recover() {
    const raw = localStorage.getItem(JOURNAL);
    if (!raw) return;
    const snapshot = JSON.parse(raw);
    for (const key of snapshotKeys) {
      if (!(key in snapshot)) throw new Error('Invalid capsule journal');
      if (snapshot[key] === null) localStorage.removeItem(key);
      else localStorage.setItem(key, snapshot[key]);
    }
    localStorage.removeItem(JOURNAL);
    window.cosmiiBond.reload();
  }
  try { recover(); } catch { storageOK = false; }
  function read() {
    let value = {};
    try { value = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch {}
    const owned = Array.isArray(value.owned) ? [...new Set(value.owned.filter(id => Object.hasOwn(ownable,id)))] : [];
    const outfits = colors.map((_,i) => Object.fromEntries(Object.keys(slots).flatMap(slot => {
      const id = value.outfits?.[i]?.[slot];
      const valid = Object.hasOwn(byId,id) && byId[id].slot === slot &&
        owned.includes(id);
      return valid ? [[slot,id]] : [];
    })));
    return { owned, outfits, freeDay:typeof value.freeDay==='string'?value.freeDay:'',
      ticketsUsed:Number.isInteger(value.ticketsUsed)?Math.max(0,value.ticketsUsed):0,
      misses:Number.isInteger(value.misses)?Math.min(PITY-1,Math.max(0,value.misses)):0 };
  }
  let saved = read();
  const free = () => saved.freeDay !== dayKey();
  const has = item => saved.owned.includes(item.id);
  const tickets = () => Math.max(0,TICKET_STAGES.filter(n => best(n-1)>=100).length+(window.cosmiiPromise?.tickets()||0)-saved.ticketsUsed);   // + one for every three promises kept (cosmii-friends.js)
  const name = i => (names[i] || rareNames[SKINS[i]?.id])+'コスミー';
  const wearerOf = i => i < colors.length ? i : 0;   // rare Cosmii are not dressed up
  const source = (item, direction='front') => ROOT+'items/'+item.id+'-'+direction+'.png';
  for (const [i,outfit] of saved.outfits.entries()) window.cosmiiWardrobe.setOutfit(i,outfit);

  function draw(misses) {
    const roll = Math.random();
    if (roll >= 1-RATE.ur) {
      let share = Math.random(), item = rares[rares.length-1];
      for (const rare of rares) { if (share < RARE_SHARE[rare.key]) { item = rare; break; } share -= RARE_SHARE[rare.key]; }
      return item;
    }
    const rarity = misses >= PITY-1 || roll >= RATE.n+RATE.r ? 'sr' : roll < RATE.n ? 'n' : 'r', pool = pools[rarity];
    return pool[Math.floor(Math.random()*pool.length)];
  }
  // One draw ('free', 'coin', 'ticket') or ten ('ten'): saved all together or not at all.
  const COST = { free:0, ticket:0, coin:PRICE, ten:PRICE*TEN };
  const pull = method => method === 'ten' ? null : pullAll(method)?.[0] || null;
  function pullAll(method) {
    if (busy || !storageOK || state !== 'menu' || !Object.hasOwn(COST,method)) return null;
    saved = read();
    if (method === 'free' && !free()) return null;
    if (method === 'ticket' && !tickets()) return null;
    const coins = totalCoins(), cost = COST[method];
    if (cost && (!Number.isSafeInteger(coins) || coins < cost)) return null;
    busy = true;
    const owned = saved.owned.slice(), results = [], bonds = [];
    let misses = saved.misses;
    for (let k = 0; k < (method === 'ten' ? TEN : 1); k++) {
      const item = draw(misses), duplicate = owned.includes(item.id);
      if (!duplicate) owned.push(item.id);
      misses = item.rarity === 'sr' || item.rarity === 'ur' ? 0 : misses+1;
      // A repeat: bond with the Cosmii in use, or with the rare one that came back.
      results.push({ item, duplicate, i:item.rarity==='ur'?item.index:skinIdx, bond:duplicate?(item.rarity==='ur'?RARE_BOND:BOND):0 });
    }
    const next = { ...saved, owned, misses, freeDay:method==='free'?dayKey():saved.freeDay,
      ticketsUsed:saved.ticketsUsed+(method==='ticket'?1:0) };
    let journalWritten = false;
    try {
      const snapshot = Object.fromEntries(snapshotKeys.map(key => [key,localStorage.getItem(key)]));
      localStorage.setItem(JOURNAL,JSON.stringify(snapshot));
      journalWritten = true;
      if (cost) localStorage.setItem(COINS,String(coins-cost));
      localStorage.setItem(KEY,JSON.stringify(next));
      for (const r of results) if (r.bond) bonds.push([r.i,window.cosmiiBond.gain(r.i,r.bond,'capsule',true)]);
      localStorage.removeItem(JOURNAL);
      saved = next;
    } catch {
      try { if (journalWritten) recover(); } catch { storageOK = false; }
      toast('保存できなかったため、カプセルを取り消しました。');
      return null;
    } finally { busy = false; }
    const who = i => colors[i] || SKINS[i].id;
    if (cost) gaCoins('Sink',cost,'Capsule',method==='ten'?'pull_ten':'pull');
    for (const r of results) {
      window.beatPSF?.event('capsule_pull',method,r.item.rarity);
      if (r.duplicate) window.beatPSF?.event('capsule_dup',who(r.i),'bond');
      else if (r.item.rarity==='ur') window.beatPSF?.event('character_unlock',who(r.i),'capsule');
    }
    for (const [i,b] of bonds) if (b?.up) window.beatPSF?.event('bond_level',who(i),'lv_'+b.after);
    refreshMenu();
    return results;
  }
  function equip(i,id,toggle=true) {
    if (!Number.isInteger(i) || !colors[i] || !skinUnlocked(i) || !Object.hasOwn(byId,id)) return false;
    saved = read();
    const item = byId[id];
    if (!has(item)) return false;
    const outfit = {...saved.outfits[i]}, outfits = saved.outfits.slice();
    if (toggle && outfit[item.slot]===id) delete outfit[item.slot];
    else outfit[item.slot]=id;
    outfits[i]=outfit;
    const next = {...saved,outfits};
    try { localStorage.setItem(KEY,JSON.stringify(next)); } catch {
      toast('着せかえを保存できませんでした。');
      return false;
    }
    saved = next;
    window.cosmiiWardrobe.setOutfit(i,outfit);
    window.beatPSF?.event('skin_equip',colors[i],item.slot);
    return true;
  }

  const make = (tag,cls,parent) => {
    const el = document.createElement(tag);
    if (cls) el.className=cls;
    if (parent) parent.append(el);
    return el;
  };
  const button = (parent,label,action,cls) => {
    const b=make('button',cls,parent); b.type='button'; b.textContent=label; b.onclick=action; return b;
  };
  const image = (parent,src,cls) => {
    const im=make('img',cls,parent); im.src=src; im.alt=''; return im;
  };
  const machine=make('section','capsule-shop');
  machine.id='capsule-shop';
  const cabinet=make('div','capsule-machine',machine);
  image(cabinet,ROOT+'machine.png','capsule-machine-art');
  const handle=image(cabinet,ROOT+'machine-handle.png','capsule-handle');
  const chute=image(cabinet,ROOT+'capsule-n.png','capsule-chute'); chute.hidden=true;
  const controls=make('div','capsule-controls',machine);
  make('h3','capsule-word',controls).textContent='GACHA';
  const pityText=make('p','capsule-pity',controls);
  const balance=make('p','capsule-balance',controls);
  const freeButton=button(controls,'今日の無料 1回',()=>animate('free'),'capsule-free');
  const ticketButton=button(controls,'',()=>animate('ticket'),'capsule-ticket');
  const payRow=make('div','capsule-pay-row',controls);
  const payButton=button(payRow,'1回 100コイン',()=>animate('coin'),'capsule-pay');
  const tenButton=button(payRow,'10連 '+(PRICE*TEN).toLocaleString()+'コイン',()=>animate('ten'),'capsule-pay capsule-ten');
  const rates=make('div','capsule-rates',controls);
  rates.innerHTML=`<p><b>N</b> ${pct(RATE.n)}　<b>R</b> ${pct(RATE.r)}　<b>SR</b> ${pct(RATE.sr)}　<b class="ur">UR</b> ${pct(RATE.ur)}</p><p>UR＝ガチャ限定コスミー（${rares.map(r=>rareNames[r.key]+' '+oddsText(r.key)).join('・')}）</p><p>SR確定の回：SR ${pct(1-RATE.ur)}・UR ${pct(RATE.ur)}</p>`;
  const reveal=make('div','capsule-reveal',machine);
  reveal.hidden=true;
  reveal.setAttribute('aria-live','polite');

  const closet=make('section','capsule-closet');
  closet.id='capsule-closet';
  const wearer=make('div','capsule-wearer',closet), grid=make('div','capsule-items',closet);
  const selected=image(wearer,SKINS[0].src,'capsule-wearer-art');
  const who=make('h3','',wearer), outfitText=make('p','',wearer), tabs=make('div','capsule-tabs',wearer);
  let wearerIndex=0, animating=false, animationToken=0;
  const charButtons=colors.map((color,i)=>{
    const b=button(tabs,'',()=>{wearerIndex=i;renderCloset();});
    b.setAttribute('aria-label',name(i)); image(b,SKINS[i].src); return b;
  });
  const cards=items.map(item=>{
    const b=button(grid,'',()=>{if(equip(wearerIndex,item.id))renderCloset();},'capsule-item');
    b.dataset.item=item.id;b.dataset.rarity=item.rarity;
    if(item.slot==='color')make('i','capsule-color '+item.id,b);
    else image(b,source(item));
    const tag=make('small','capsule-rarity',b);tag.textContent=item.rarity.toUpperCase();
    const title=make('strong','',b), hint=make('small','capsule-slot',b);
    return {item,b,title,hint};
  });
  gameUI.addSection('capsule',machine);
  gameUI.addSection('closet',closet);

  const closetButton=button($('charcol'),'きせかえ',()=>openCloset(skinIdx,closetButton),'capsule-home-closet');
  const actions=make('div','capsule-home-actions',$('charcol'));
  actions.append($('rides-open'),closetButton);
  const opener=button($('home-footer'),'ガチャ',()=>openMachine(opener,true),'capsule-home-open');
  opener.prepend(image(null,ROOT+'capsule-r.png','capsule-footer-icon'));
  const badge=make('i','capsule-free-dot',opener);badge.hidden=true;
  badge.setAttribute('aria-hidden','true');

  function renderShop() {
    const n=tickets();
    pityText.textContent='SR以上確定まで あと '+(PITY-saved.misses)+' 回';
    balance.textContent='所持コイン '+totalCoins().toLocaleString();
    freeButton.textContent=free()?'今日の無料 1回':'今日の無料分は使用済み';
    freeButton.disabled=animating || !storageOK || !free();
    ticketButton.hidden=!n;
    ticketButton.textContent='🎟 チケットで1回（'+n+'枚）';
    ticketButton.disabled=animating || !storageOK;
    payButton.disabled=animating || !storageOK || totalCoins()<PRICE;
    tenButton.disabled=animating || !storageOK || totalCoins()<PRICE*TEN;
    badge.hidden=!free()&&!n;
    opener.setAttribute('aria-label','ガチャ'+(free()?'・今日の無料分あり':'')+(n?'・チケット'+n+'枚':''));
  }
  function renderCloset() {
    const i=wearerIndex;
    const equipped=saved.outfits[i];
    window.cosmiiWardrobe.setPortrait(selected,i,'front',skinImageUrl(i));
    who.textContent=name(i);
    outfitText.textContent=Object.values(equipped).map(id=>byId[id].name).join('・') || '着せかえアイテムなし';
    charButtons.forEach((b,j)=>{b.disabled=!skinUnlocked(j);b.setAttribute('aria-pressed',String(j===i));});
    for (const {item,b,title,hint} of cards) {
      const available=has(item), active=equipped[item.slot]===item.id;
      b.disabled=!available;
      b.setAttribute('aria-pressed',String(active));
      title.textContent=available?item.name:'？？？';
      hint.textContent=slots[item.slot]+(active?' ・着用中':'');
    }
  }
  function openMachine(from=opener,track=false) {
    if (state!=='menu') return;
    animationToken++;animating=false;reveal.hidden=true;chute.hidden=true;
    handle.classList.remove('turn');chute.classList.remove('roll');
    saved=read();renderShop();
    gameUI.openPanel('capsule','コスミーのガチャ',from);
    if(track)window.beatPSF?.event('capsule_open','home',colors[skinIdx]);
  }
  function openCloset(i=skinIdx,from=closetButton) {
    wearerIndex=wearerOf(skinUnlocked(i)?i:skinIdx);
    saved=read();renderCloset();
    gameUI.openPanel('closet','きせかえ',from);
  }
  function animate(method) {
    if (animating) return;
    const prizes=pullAll(method);
    if (!prizes) { renderShop(); return; }
    const token=++animationToken;
    animating=true;reveal.hidden=true;renderShop();
    const reduced=!!window.reducedEffects || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const order=['n','r','sr','ur'], top=prizes.reduce((a,b)=>order.indexOf(b.item.rarity)>order.indexOf(a)?b.item.rarity:a,'n');
    chute.src=ROOT+'capsule-'+top+'.png';chute.hidden=false;
    handle.classList.toggle('turn',!reduced);chute.classList.toggle('roll',!reduced);
    setTimeout(()=>{
      if(token!==animationToken)return;
      animating=false;chute.hidden=true;
      handle.classList.remove('turn');chute.classList.remove('roll');
      if(prizes.length===1)showPrize(prizes[0]);else showRares(prizes);
      renderShop();
      if (!$('ui-panel').hidden && $('ui-panel').dataset.section==='capsule') reveal.querySelector('button').focus();
    },reduced?130:1420);
  }
  // Ten at once: a rare Cosmii steps out on its own first, then the whole tray.
  function showRares(prizes, left=prizes.filter(p=>p.item.rarity==='ur')) {
    if (left.length) { showPrize(left[0],()=>showRares(prizes,left.slice(1))); return; }
    showTray(prizes);
  }
  function showTray(prizes) {
    reveal.replaceChildren();
    const best=prizes.some(p=>p.item.rarity==='ur')?'ur':'sr';
    reveal.dataset.rarity=best;reveal.dataset.reduced=String(!!window.reducedEffects);
    const tray=make('div','capsule-tray',reveal);
    for (const {item,duplicate,bond} of prizes) {
      const cell=make('div','capsule-tray-item',tray);cell.dataset.rarity=item.rarity;
      if(item.rarity==='ur')image(cell,SKINS[item.index].src);
      else if(item.slot==='color')make('i','capsule-color '+item.id,cell);
      else image(cell,source(item));
      make('small','capsule-rarity',cell).textContent=item.rarity.toUpperCase();
      make('strong','',cell).textContent=item.name;
      make('em',duplicate?'':'new',cell).textContent=duplicate?'きずな +'+bond:'NEW';
    }
    const buttons=make('div','capsule-reveal-actions',reveal);
    button(buttons,'きせかえを見る',()=>openCloset(skinIdx,opener));
    button(buttons,'ガチャにもどる',()=>openMachine(opener,false));
    reveal.hidden=false;
  }
  function showPrize({item,duplicate,i,bond},next) {
    reveal.replaceChildren();
    reveal.dataset.rarity=item.rarity;
    reveal.dataset.reduced=String(!!window.reducedEffects);
    const prize=make('div','capsule-reveal-art',reveal);
    image(prize,ROOT+'capsule-open-'+item.rarity+'.png','capsule-open-shell');
    if(item.rarity==='ur')image(prize,SKINS[item.index].src,'capsule-reveal-item capsule-reveal-cosmii');
    else if(item.slot==='color')make('i','capsule-color '+item.id+' capsule-reveal-item',prize);
    else image(prize,source(item),'capsule-reveal-item');
    make('div','capsule-reveal-rarity',reveal).textContent=item.rarity.toUpperCase();
    make('h3','',reveal).textContent=item.name;
    if (duplicate) make('p','',reveal).textContent=(item.rarity==='ur'?'また会えたので ':'もう持っているので ')+name(i)+'とのきずな +'+bond+' に変わりました';
    else if (item.rarity==='ur') make('p','',reveal).textContent='レアコスミーに出会えた！ '+SKINS[item.index].desc;
    const buttons=make('div','capsule-reveal-actions',reveal);
    if(item.rarity==='ur')button(buttons,'この子で遊ぶ',()=>{skinIdx=item.index;localStorage.setItem('rdash_skin',item.index);gaDesign('Skin:Select:'+SKINS[item.index].n,1);refreshMenu();if(next)next();else{$('panel-close').click();toast(item.name+'で遊ぼう！');}});
    else{const w=wearerOf(i);button(buttons,name(w)+'に着せる',()=>{if(equip(w,item.id,false))openCloset(w,opener);});}
    button(buttons,next?'つぎへ ▶':'もう1回',next||(()=>openMachine(opener,false)));
    reveal.hidden=false;
  }

  window.cosmiiCapsule={openCloset,openMachine,oddsText,tickets,ticketStages:TICKET_STAGES,rares,RATE,RARE_SHARE,pullAll,pull,equip,items,free,inspect:()=>structuredClone(saved)};
  window.cosmiiWardrobe.setPortrait($('charimg'),skinIdx,'front',skinImageUrl(skinIdx));
  gameUI.onRefresh(renderShop);
  addEventListener('storage',e=>{
    if(e.key===KEY||e.key===COINS||e.key===window.cosmiiBond.storageKey||e.key===null){
      if(e.key===window.cosmiiBond.storageKey||e.key===null)window.cosmiiBond.reload();
      saved=read();
      saved.outfits.forEach((outfit,i)=>window.cosmiiWardrobe.setOutfit(i,outfit));
      renderShop();renderCloset();
    }
  });
  const refreshDaily=()=>{saved=read();renderShop();};
  addEventListener('focus',refreshDaily);
  setInterval(()=>{if(badge.hidden===free())renderShop();},15000);
  renderShop();
})();
