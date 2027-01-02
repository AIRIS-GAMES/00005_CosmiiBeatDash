// Bond with each Cosmii (きずな): playing, PERFECTs and petting raise it, and
// every level lets the player do one more thing with that character.
//   Lv1  talk on the home screen (tap) / a word on the result card and on a miss
//   Lv2  petting (long press) / secret 1 in the profile
//   Lv3  a postcard from that Cosmii at the next launch (るすばん日記)
//   Lv4  secret 2 / a welcome pose and greeting on the home screen
//   Lv5  secret 3 / a なかよし badge
// Lines, secrets and postcards of the five follow the series canon of 2026-12-30. Visual only: no effect on judging or score.
(function () {
  'use strict';
  const KEY = 'rdash_bond_v1';
  const LEVELS = [0, 20, 60, 120, 200];   // xp at which Lv1..Lv5 start
  const PET_XP = 2, PET_PER_DAY = 5, FAIL_XP = 2;
  const UNLOCK = { 1: ['おしゃべり', '結果のひとこと'], 2: ['なでなで', 'ひみつ 1'], 3: ['るすばん日記'], 4: ['ひみつ 2', 'おむかえ'], 5: ['ひみつ 3', 'なかよしバッジ'] };
  const SECRET_AT = [2, 4, 5];
  const ids = ['red', 'blue', 'pink', 'green', 'purple', 'gold', 'night', 'rainbow'], names = ['赤', '水色', 'ピンク', '黄緑', '紫', '金', '夜空', '虹'];
  const C = [
    // Voices as in コスミー 世界観設定 2026.12.30 (the same ones the chat relay uses): friends, not family.
    { tap: ['いいこと思いついた！\nいっしょに遊ぼう！', 'つぎ、どの曲にする？', 'きみどりもよんでくる！'], pet: 'えへへ〜。\nもっとやって！', good: 'やったー！\nもう一回やろ！', ok: 'クリア！\nつぎも一緒ね！', bad: 'いまのナシ！\nもう一回！', hello: 'おかえり！\n待ってたよ！',
      secrets: ['ひとりで寝るのが、ちょっぴりこわい。', 'いちばんの宝物は、きみどりとはじめて遊んだ日のコイン。', 'よかれと思って、いつも大さわぎになる。'],
      cards: ['きのう、きみが帰ったあと\nみんなでおやつ食べたよ！\nまた明日も来てね。', 'ゆうべ、新しい曲を見つけたんだ！\nはやく一緒にあそぼ！', '街じゅうを10周はしったよ！\nつぎは、きみもいっしょね！'] },
    { tap: ['お茶をいれたの。\nひと休みしましょ', '準備運動は、\nもうすんだかしら？', 'むりは しないでね'], pet: 'ふふ、ありがとう。\nほっとするわ', good: 'とってもすてき！\n見とれちゃったわ', ok: 'よくできたわね。\nつぎも応援してる', bad: 'だいじょうぶ。\nゆっくりいきましょ', hello: 'おかえりなさい。\nお茶、いれるわね',
      secrets: ['やさしく包んでくれる、年上の人にあこがれている。', 'みんなの好きなおやつを、ノートに書いている。', '安心すると、星がふわっと光ってしまう。'],
      cards: ['お菓子屋さんを\nお手伝いしてきたの。\nあなたの分も、あるわよ。', 'きのうは、みんなで\nお茶をしたの。\nつぎは、あなたもね。', '今日もおつかれさま。\nあったかくして、\nやすんでね。'] },
    { tap: ['わたしがかわいいと思うから、\nこれがいいの♡', 'ねえねえ、\n今日のわたし、どう？', 'いやなことは、\nいやって言うの！'], pet: 'きゃっ♡\nもっとなでて！', good: 'いまの、すっごく\nかわいかった♡', ok: 'クリア！\nかわいくきまったね♡', bad: 'ころんでも\nかわいいから、へいき！', hello: 'おかえり♡\n待ってたんだから！',
      secrets: ['鏡の前で、毎朝きめポーズを練習している。', 'ハートの耳飾りは、自分でえらんだお気に入り。', 'だれかの「かわいい」より、自分の「かわいい」が大事。'],
      cards: ['きらきらのリボン、\n見つけちゃった♡\nこんど見せてあげるね！', '新しいポーズ、\n考えたの♡\nいちばんに見てほしいな。', 'ゆうべの星、\nわたしとおなじくらい\nかわいかったよ♡'] },
    { tap: ['はたらくより\nおやつがいい…むにゃ', 'ふぁ…\nのんびり、いこ…', '…おなか、すいた'], pet: '…ふわぁ。\nねむくなる…', good: '…すごいねぇ。\nおやつ、あげる', ok: '…できたねぇ。\nひるね、しよ', bad: '…だいじょうぶ。\nおやつ食べたら、なおる', hello: '…むにゃ。\nおかえり…',
      secrets: ['あかに誘われるの、じつはうれしい。', '糸目のままでも、おやつだけは見のがさない。', 'いちばん好きなのは、おやつのあとの昼寝。'],
      cards: ['…広場で、おひるね。\n…3回。\nいい日だったぁ。', '…おやつ、とっといたよ。\n…半分だけ、食べちゃった。', '…星、かぞえてたら\nねちゃった。\n…きみも、よくねてね。'] },
    { tap: ['あぐあぐ！\n（あそぼ！）', 'あぐ？\n（なあに？）', 'るるる〜♪\n（うたって！）'], pet: 'あぐ♡\n（もっと！）', good: 'あぐーーっ！\n（すごい！）', ok: 'あぐあぐ！\n（クリア！）', bad: 'あぐ…\n（よしよし）', hello: 'あぐあぐ！\n（やっほ！）',
      secrets: ['みんなのまねっこが、だいすき。', '歌うと「るるる」になる。', 'だいすきな仲間といると、星がぴかぴか光る。'],
      cards: ['あぐあぐ！\n（おやつ、おいしかった！）', 'るるる〜♪\n（うた、おぼえた！）', 'あぐ？\n（あした、くる？）'] },
    // The rare Cosmii of the capsule machine (new for this game; to be checked against the canon).
    { tap: ['ごきげんよう。\nよい音だね', 'コインの音は、いい音だ', 'さあ、わたしと踊ろう'], pet: 'ふふ。\nとくべつだよ？', good: 'みごと！\nかがやいていたよ', ok: 'うむ、\nよい走りだった', bad: 'つまずくのも、\n王の道さ', hello: 'おかえり。\n待っていたよ',
      secrets: ['かんむりは、いちばん最初に入れてもらったコインと同じ色。', 'ひとりのときは、こっそり転ぶ練習をしている。', 'ほんとうは、みんなのお茶会に呼ばれるのを待っている。'],
      cards: ['ゆうべ、赤がかんむりを\n貸してほしいと言ってきたよ。\n……貸してあげた。', 'コインが一枚落ちていた。\nきみのかな。\nとっておくよ。', '今日もいい夜だった。\nきみがいれば、もっとよかった。'] },
    { tap: ['……しずかだね', 'いま、星がひとつ動いた', 'ねむくないよ。\n夜だもの'], pet: '……ふふ。\nあったかい', good: '流れ星みたいだった', ok: '夜は、まだ長いよ', bad: 'だいじょうぶ。\n星も、またのぼる', hello: 'おかえり。\n月が出てるよ',
      secrets: ['天井のあかりの数を、ぜんぶ覚えている。', '頭の月は、日によって少しだけ細くなる。', 'いちばん暗い夜に、だれかの声で目をさました。'],
      cards: ['窓から、ほんものの\n月が見えたよ。\nわたしのより、大きかった。', '黄緑と、ならんで\nだまっていた。\nいい夜だった。', 'きみの帰った道にも、\n星は出ていた？'] },
    { tap: ['わあ、みつけてくれた！', '七つの色、ぜんぶ言える？', 'ころんだあとに、虹はでるの'], pet: 'きゃっ、\nくすぐったい！', good: 'いまの、\n虹が見えたよ！', ok: 'きらきらの\nゴールだね！', bad: '雨のあとは、\nきっと晴れるよ', hello: 'おかえり！\nまた会えたね！',
      secrets: ['おなかの虹は、うれしい日だけ少しこくなる。', '見つけてもらえるまで、ずっとカプセルの中で歌っていた。', '「また明日」と言われるのが、いちばん好き。'],
      cards: ['ゆうべ、みんなの色を\n順番にならべてみたの。\nちゃんと虹になったよ！', 'ぴんくがね、\n「かわいい♡」って\n言ってくれたの！', 'つぎに会えるまで、\nあと何回ねむればいい？'] },
  ];
  const PHOTOS = ['opening/02-friends.jpg', 'opening/01-after-hours.jpg', 'opening/03-discovery.jpg', 'opening/04-one-more-song.jpg', 'first-night.jpg', 'arcade-night.jpg'].map(f => 'Asset/world/' + f);

  // ---------- store ----------
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function read() {
    const defaults = { xp: [0, 0, 0, 0, 0], petDay: '', pets: [0, 0, 0, 0, 0], lastPlay: '', lastChar: 0, cardDay: '', cards: 0, talkDay: '', talks: [] };
    try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
    catch { return defaults; }
  }
  let S = read();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
  const level = i => LEVELS.filter(x => (S.xp[i] || 0) >= x).length;
  function progress(i) {
    const lv = level(i), xp = S.xp[i] || 0;
    if (lv >= LEVELS.length) return { lv, pct: 100, left: 0 };
    const a = LEVELS[lv - 1], b = LEVELS[lv];
    return { lv, pct: Math.round((xp - a) / (b - a) * 100), left: b - xp };
  }
  function gain(i, amount, why, transactional = false) {
    const before = level(i);
    if (transactional) {
      const xp = S.xp.slice();
      xp[i] = (xp[i] || 0) + amount;
      const next = { ...S, xp };
      localStorage.setItem(KEY, JSON.stringify(next));
      S = next;
    } else {
      S.xp[i] = (S.xp[i] || 0) + amount; save();
    }
    const after = level(i);
    if (after > before && !transactional) window.beatPSF?.event('bond_level', ids[i], 'lv_' + after);
    return { before, after, up: after > before, amount };
  }
  const can = (i, lv) => level(i) >= lv;

  // ---------- shared bits ----------
  const make = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; parent?.append(e); return e; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const art = (i, pose = '') => `Asset/world/cast-neon/${ids[i]}${pose}.png`;
  function bubble(host, text, at, side = 'up') {
    host.querySelectorAll(':scope > .bond-bubble').forEach(b => b.remove());
    const b = make('div', 'bond-bubble ' + side, host); b.textContent = text;
    Object.assign(b.style, at);
    return b;
  }
  function hearts(host, x, y, n = 6) {
    for (let k = 0; k < n; k++) setTimeout(() => {
      const h = make('span', 'bond-heart', host, '♥');
      h.style.left = x + (Math.random() * 30 - 15) + 'px'; h.style.top = y + 'px'; h.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px');
      setTimeout(() => h.remove(), 1200);
    }, k * 90);
  }
  const rectIn = (el, host) => { const a = el.getBoundingClientRect(), b = host.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height, W: b.width, H: b.height }; };

  function levelLine(lv) { return (UNLOCK[lv] || []).join('・'); }
  const levelToast = (i, lv) => toast(`♥ ${names[i]}とのきずな Lv${lv}！ ${levelLine(lv)}`);

  // ---------- A: talking and petting on the home screen ----------
  const app = $('app'), charimg = $('charimg');
  let downAt = 0, petTimer = null, homeBubble = null;
  function homeSay(text, pose) {
    const r = rectIn(charimg, app);
    homeBubble = bubble(app, text, { left: Math.min(r.x + r.w * 0.72, r.W - 230) + 'px', top: Math.max(8, r.y - 58) + 'px' }, 'home');
    clearTimeout(homeSay.t); homeSay.t = setTimeout(() => { homeBubble?.remove(); if (pose) restorePose(); }, 2600);
  }
  let posed = false;
  function pose() {
    if (posed) return;
    posed = true;
    charimg.dataset.src = charimg.src;
    if (window.cosmiiWardrobe) window.cosmiiWardrobe.setPortrait(charimg, skinIdx, 'hands', art(skinIdx, '-hands'));
    else charimg.src = art(skinIdx, '-hands');
  }
  function restorePose() {
    if (!posed) return;
    posed = false;
    if (window.cosmiiWardrobe) window.cosmiiWardrobe.setPortrait(charimg, skinIdx, 'front', skinImageUrl(skinIdx));
    else charimg.src = charimg.dataset.src || charimg.src;
  }
  function pet() {
    const i = skinIdx;
    if (!can(i, 2)) { homeSay('なでなでは、きずな Lv2 から'); return; }
    if (S.petDay !== today()) { S.petDay = today(); S.pets = ids.map(() => 0); }
    pose(); charimg.classList.add('bond-pet');
    homeSay(C[i].pet, true);
    const r = rectIn(charimg, app); hearts(app, r.x + r.w / 2, r.y + r.h * 0.3, 8);
    if ((S.pets[i] || 0) < PET_PER_DAY) { S.pets[i] = (S.pets[i] || 0) + 1; const g = gain(i, PET_XP, 'pet'); refreshBadge(); if (g.up) levelToast(i, g.after); }
    setTimeout(() => charimg.classList.remove('bond-pet'), 900);
    window.beatPSF?.event('bond_pet', ids[i], 'home');
  }
  charimg.addEventListener('pointerdown', e => { if (state !== 'menu') return; downAt = performance.now(); clearTimeout(petTimer); petTimer = setTimeout(() => { downAt = 0; pet(); }, 550); });
  const cancelPet = () => clearTimeout(petTimer);
  charimg.addEventListener('pointerleave', cancelPet);
  charimg.addEventListener('click', e => {   // a short tap talks; the ⇄ badge and the name still open character select
    if (state !== 'menu') return;
    e.stopPropagation(); e.preventDefault(); cancelPet();
    if (!downAt) return; downAt = 0;
    charimg.classList.remove('bond-hop'); void charimg.offsetWidth; charimg.classList.add('bond-hop');
    homeSay(pick(C[skinIdx].tap));
    window.beatPSF?.event('bond_talk', ids[skinIdx], 'home');
  }, true);
  charimg.setAttribute('title', 'タップで話す・長押しでなでなで');

  // Lv5 badge by the name, and the Lv4 welcome when the home screen comes back
  function refreshBadge() {
    const n = $('charname'); if (!n) return;
    n.querySelector('.bond-badge')?.remove();
    const p = progress(skinIdx);
    const b = make('span', 'bond-badge' + (p.lv >= 5 ? ' best' : ''), n, `♥${p.lv}`);
    b.setAttribute('aria-label', `きずな Lv${p.lv}${p.lv >= 5 ? '・なかよし' : ''}`);
  }
  window.gameUI?.onRefresh(refreshBadge); refreshBadge();
  let wasHome = false, welcomed = false;
  setInterval(() => {
    const home = state === 'menu' && getComputedStyle($('menu')).display !== 'none' && $('world-dialog')?.hidden !== false && getComputedStyle($('splash')).display === 'none';
    // once a visit: welcome back, by name when they know it (cosmii-friends.js)
    const clear = home && getComputedStyle($('loginov')).display === 'none' && $('ui-panel')?.hidden !== false && $('stageSelect').style.display !== 'flex' && !window.cosmiiTutorial?.active;
    if (clear && !welcomed && window.cosmiiName) { welcomed = true; setTimeout(() => { if (state === 'menu' && $('ui-panel')?.hidden !== false && $('stageSelect').style.display !== 'flex') { pose(); homeSay(window.cosmiiName.welcome(skinIdx), true); } }, 500); }
    else if (home && !wasHome && can(skinIdx, 4) && !document.querySelector('.bond-postcard')) setTimeout(() => { if (state === 'menu') { pose(); homeSay(C[skinIdx].hello, true); } }, 900);
    wasHome = home;
  }, 400);

  // ---------- B + C: the result card ----------
  function onClear() {
    const ov = $('clearov'); ov.querySelectorAll('.bond-chip').forEach(e => e.remove());
    if (practice || stageIdx >= NSTAGE + 1) return;
    const i = skinIdx, notes = judgeableCount();
    const acc = Math.min(1, (runStats.p + runStats.g * 0.6 + runStats.o * 0.3) / Math.max(1, notes));
    const rank = acc >= 0.9 ? 'S' : acc >= 0.7 ? 'A' : acc >= 0.5 ? 'B' : 'C';
    const g = gain(i, 10 + { S: 6, A: 4, B: 2, C: 0 }[rank] + Math.min(5, Math.floor(runStats.p / 10)), 'clear');
    S.lastPlay = today(); S.lastChar = i; save();
    // the bond chip in the unlock row (their pop-in animates it with the rest)
    const row = $('clear-unlocks') || ov.querySelector('.btnrow');
    const chip = make('button', 'result-unlock bond-chip' + (g.up ? ' up' : ''), null);
    chip.type = 'button';
    chip.innerHTML = g.up ? `<i aria-hidden="true">♥</i>LEVEL UP! Lv${g.after}<small>${levelLine(g.after)}</small>` : `<i aria-hidden="true">♥</i>きずな +${g.amount}<small>Lv${g.after}</small>`;
    chip.setAttribute('aria-label', g.up ? `${names[i]}とのきずながLv${g.after}に上がりました。${levelLine(g.after)}ができるようになりました。プロフィールを見る` : `${names[i]}とのきずな +${g.amount}。プロフィールを見る`);
    chip.onclick = () => window.cosmiiWorld?.profiles(i, 'bond');
    row.append(chip);
  }
  // a miss: the bond earned for trying (no word bubble)
  let missShown = false;
  setInterval(() => {
    const rv = $('reviveov'), on = rv?.classList.contains('on');
    if (on && !missShown) {
      missShown = true;
      const i = skinIdx;
      if (!practice && duration > 0 && songPos / duration > 0.3) { gain(i, FAIL_XP, 'try'); S.lastPlay = today(); S.lastChar = i; save(); }
    } else if (!on && missShown) missShown = false;
  }, 250);

  // ---------- C: the profile ----------
  function profileHtml(i) {
    const p = progress(i), lv = p.lv;
    const now = Object.entries(UNLOCK).filter(([l]) => +l <= lv).flatMap(([, v]) => v).join('・');
    const next = lv < 5 ? `<span class="bond-next">Lv${lv + 1}で：${levelLine(lv + 1)}</span>` : '<span class="bond-next">なかよし！</span>';
    const secrets = C[i].secrets.map((t, k) => SECRET_AT[k] <= lv ? `<li><b>ひみつ ${k + 1}</b>${t}</li>` : `<li class="locked"><b>ひみつ ${k + 1}</b>きずな Lv${SECRET_AT[k]} で開く</li>`).join('');
    return `<div class="bond-profile"><div class="bond-row"><span class="bond-lv">♥ きずな Lv${lv}</span><span class="bond-bar" role="progressbar" aria-label="次のレベルまで" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}"><i style="width:${p.pct}%"></i></span>${lv < 5 ? `<small>あと ${p.left}</small>` : ''}</div>
      <p class="bond-can">できること：${now}</p>${next}<ul class="bond-secrets">${secrets}</ul></div>`;
  }

  // ---------- E: the postcard at the next launch ----------
  function postcardDue() {
    const i = S.lastChar ?? 0;
    return !DEMO && S.lastPlay && S.lastPlay !== today() && S.cardDay !== today() && can(i, 3) && skinUnlocked(i);
  }
  function postcard() {
    const i = S.lastChar ?? 0, k = S.cards % C[i].cards.length;
    S.cardDay = today(); S.cards++; save();
    const box = make('section', 'bond-postcard', app);
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', `${names[i]}コスミーからの絵はがき`);
    box.innerHTML = `<div class="bp-card"><div class="bp-photo" style="background-image:url('${PHOTOS[(S.cards + i) % PHOTOS.length]}')"></div><div class="bp-text"><small>るすばん日記</small><p></p><div class="bp-from"><img src="${art(i)}" alt="">${names[i]}コスミーより</div><div class="bp-stamps"><button type="button" data-s="♥">♥ ありがと</button><button type="button" data-s="★">★ また来るね</button></div></div><button type="button" class="bp-x" aria-label="閉じる">✕</button></div>`;
    box.querySelector('p').textContent = C[i].cards[k];
    const done = () => { box.remove(); };
    box.querySelector('.bp-x').onclick = done;
    box.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
      box.querySelectorAll('[data-s]').forEach(x => x.disabled = true);
      make('div', 'bp-stamp', box.querySelector('.bp-card'), b.dataset.s);
      window.beatPSF?.event('postcard_reply', ids[i], b.dataset.s === '♥' ? 'heart' : 'star');
      setTimeout(done, 1100);
    });
    box.querySelector('[data-s]').focus({ preventScroll: true });
    window.beatPSF?.event('postcard_shown', ids[i], 'launch');
  }
  // After the daily bonus and after the world's own launch notice (one story popup per launch).
  if (postcardDue()) {
    const wait = setInterval(() => {
      const notice = window.cosmiiWorld?.launchNotice;
      if (notice === undefined) return;
      clearInterval(wait);
      if (notice === 'shown') return;   // a new memory took this launch's slot
      const ready = setInterval(() => {
        const home = state === 'menu' && getComputedStyle($('menu')).display !== 'none' && $('world-dialog')?.hidden !== false && getComputedStyle($('loginov')).display === 'none';
        if (!home) return; clearInterval(ready); postcard();
      }, 300);
      setTimeout(() => clearInterval(ready), 60000);
    }, 300);
    setTimeout(() => clearInterval(wait), 130000);
  }

  // A talk brings them closer too: a little each, up to three times a day.
  function talked(list) {
    if (S.talkDay !== today()) { S.talkDay = today(); S.talks = []; }
    for (const i of list) {
      if ((S.talks[i] || 0) >= 3) continue;
      S.talks[i] = (S.talks[i] || 0) + 1; const g = gain(i, 1, 'talk'); if (g.up) levelToast(i, g.after);
    }
    refreshBadge();
  }

  window.cosmiiBond = { talked, lines: i => C[i].tap, level, progress, gain, profileHtml, onClear, can, postcard, storageKey: KEY, reload() { S = read(); refreshBadge(); }, _state: () => S };
})();
