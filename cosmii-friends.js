/* What ties the talk (cosmii-talk.js) to the game:
   やくそく: one of the five asks for something to do in the game. Keeping it gives coins and a stamp;
             three stamps are one capsule ticket (cosmii-capsule.js counts them through tickets()).
   おもいで: what they remember of earlier days. Only play records and answers given with the buttons,
             never typed text, and only on this device. */
(() => {
  'use strict';
  const KEY = 'cosmii_promise_v1', MEM = 'cosmii_memory_v1', COINS = 30, STAMPS = 3;
  const NAMES = ['赤', '水色', 'ピンク', '黄緑', '紫'];
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? { ...d, ...v } : d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const count = n => Number.isInteger(n) && n > 0 ? n : 0;
  const daysAgo = (a, b = dayKey()) => { const t = k => { const d = String(k).replace(/\D/g, ''); return Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8)); }; return Math.round((t(b) - t(a)) / 864e5); };

  // ---------- やくそく ----------
  // One wish of each Cosmii at a time, five at once, as many a day as they like.
  // kept: how many each has seen kept. st: stamps (three = a ticket). soft: wishes inside the talk, once a day each.
  let P = load(KEY, { done: 0, st: null, stDay: '', stToday: 0, kept: [], list: [], thanks: [], soft: {}, softDay: '', told: {} });
  P.done = count(P.done); if (P.st === null) P.st = P.done; P.st = count(P.st); P.kept = [0, 1, 2, 3, 4].map(i => count(P.kept?.[i]));
  if (P.now?.kind) { P.list = [P.now]; } delete P.now; if (!Array.isArray(P.thanks)) P.thanks = P.thanks ? [P.thanks] : [];
  // ev: what counts (see on()). max: the best of one run, otherwise a sum. n: target; grow: it grows as more are kept.
  // need(stage): offered only when possible. soft: done inside the talk; it brings the bond, no coins (they could be tapped out).
  const late = s => s >= 5, mine = w => skinUnlocked(w);
  const KINDS = {
    combo:    { who: 0, ev: 'combo', max: true, n: 10, grow: 5, label: 'コンボ', text: n => `${n}コンボ つなげる`, say: n => `${n}コンボ、見せて！！`, need: late },
    runs:     { who: 0, ev: 'run', n: 3, label: 'チャレンジ', text: n => `${n}回 はしる`, say: n => `${n}回 はしろう！ ころんでもいい！` },
    score:    { who: 0, ev: 'score', max: true, n: 3000, grow: 500, label: 'スコア', text: n => `1回で ${n}点`, say: n => `${n}点、いけるよな？！`, need: late },
    hard:     { who: 0, ev: 'hard', n: 1, label: 'HARD', text: () => 'HARDで 1回ゴール', say: () => 'HARD、いっしょに行こう！', need: () => clearedCount() >= 6 },
    orbR:     { who: 0, ev: 'orb', n: 5, grow: 2, label: 'オーブ', text: n => `オーブ 合計${n}こ`, say: n => `空中オーブ、${n}こ！ ピョーン！`, need: late },
    asRed:    { who: 0, ev: 'as0', n: 1, label: '赤で', text: () => '赤で 1回ゴール', say: () => 'ぼくで はしって！ はやいぞ！', need: () => mine(0) },
    clear:    { who: 1, ev: 'stage', n: 1, label: 'クリア', text: (n, i) => `ステージ${i + 1}を クリア`, say: (n, i) => `ステージ${i + 1}、クリアできる？`, need: s => best(s) < 100 },
    rankA:    { who: 1, ev: 'rankA', n: 1, label: 'ランクA', text: () => 'ランクA以上で ゴール', say: () => 'ていねいに、ランクA以上よ' },
    goals:    { who: 1, ev: 'goal', n: 2, grow: 1, label: 'ゴール', text: n => `${n}回 ゴール`, say: n => `${n}回 ゴール、できるかしら` },
    nicB:     { who: 1, ev: 'perfect', n: 5, grow: 3, label: 'PERFECT', text: n => `PERFECT 合計${n}回`, say: n => `きれいなジャンプ、${n}回ね` },
    asBlue:   { who: 1, ev: 'as1', n: 1, label: '水色で', text: () => '水色で 1回ゴール', say: () => 'わたしと いっしょに、どう？', need: () => mine(1) },
    treatAny: { who: 1, ev: 'treat', n: 1, soft: true, label: 'おやつ', text: () => 'だれかに おやつを あげる', say: () => 'だれかに おやつを あげて？' },
    perfect:  { who: 2, ev: 'perfect', n: 10, grow: 5, label: 'PERFECT', text: n => `PERFECT 合計${n}回`, say: n => `PERFECTを ${n}回 ちょうだい♡` },
    streak:   { who: 2, ev: 'streak', max: true, n: 3, grow: 1, label: 'れんぞく', text: n => `PERFECTを ${n}回れんぞく`, say: n => `PERFECT、${n}回つづけて♡`, need: late },
    rankS:    { who: 2, ev: 'rankS', n: 1, label: 'ランクS', text: () => 'ランクSで ゴール', say: () => 'Sランク、プレゼントして♡', need: late },
    asPink:   { who: 2, ev: 'as2', n: 1, label: 'ピンクで', text: () => 'ピンクで 1回ゴール', say: () => 'わたしで はしって♡ かわいいよ', need: () => mine(2) },
    patPink:  { who: 2, ev: 'pat2', n: 5, soft: true, label: 'なでなで', text: () => 'ピンクを たくさん なでる', say: () => 'なでて♡ いっぱい なでて♡' },
    any:      { who: 3, ev: 'goal', n: 1, label: 'ゴール', text: () => 'どこか1つ ゴール', say: () => '…ゴールで まってるから、きて…' },
    half:     { who: 3, ev: 'half', n: 1, label: '半分', text: () => 'どこかで 半分まで いく', say: () => '…半分で いいよ。むりしない…' },
    one:      { who: 3, ev: 'run', n: 1, label: 'チャレンジ', text: () => '1回だけ はしる', say: () => '…1回だけ。あとは おひるね…' },
    coinsG:   { who: 3, ev: 'coin', n: 10, grow: 5, label: 'コイン', text: n => `コイン 合計${n}枚`, say: n => `…おやつ代、${n}枚…` },
    asGreen:  { who: 3, ev: 'as3', n: 1, label: '黄緑で', text: () => '黄緑で 1回ゴール', say: () => '…ぼくを、はこんで…', need: () => mine(3) },
    treatG:   { who: 3, ev: 'treat3', n: 1, soft: true, label: 'おやつ', text: () => '黄緑に おやつを あげる', say: () => '…おなか、すいた…' },
    coins:    { who: 4, ev: 'coin', n: 20, grow: 10, label: 'コイン', text: n => `コイン 合計${n}枚`, say: n => `あぐあぐ！（コイン${n}まい！）` },
    orbP:     { who: 4, ev: 'orb', n: 3, grow: 2, label: 'オーブ', text: n => `オーブ 合計${n}こ`, say: n => `あぐー！（オーブ ${n}こ！）`, need: late },
    asPurple: { who: 4, ev: 'as4', n: 1, label: '紫で', text: () => '紫で 1回ゴール', say: () => 'あぐあぐ！（いっしょに！）', need: () => mine(4) },
    pokeP:    { who: 4, ev: 'poke4', n: 10, soft: true, label: 'つんつん', text: n => `紫を ${n}回 つんつん`, say: () => 'あぐあぐ！（つんつんして！）' },
    patP:     { who: 4, ev: 'pat4', n: 5, soft: true, label: 'なでなで', text: () => '紫を たくさん なでる', say: () => 'あぐ〜…（なでて〜）' },
  };
  P.list = P.list.filter(p => KINDS[p?.kind]);
  const THANKS = ['うおー！ やくそく、まもった！！', 'ちゃんと守ってくれたのね', 'やっぱり きみ、だいすき♡', '…ほんとに きてくれた…', 'あぐーっ！（ありがと！）'];
  const ST_DAY = 9;   // at most three tickets a day from promises; coins and bond go on
  const softLeft = k => { if (P.softDay !== dayKey()) { P.softDay = dayKey(); P.soft = {}; } return !P.soft[k]; };
  const of = who => P.list.find(p => p.who === who) || null;
  const free = () => [0, 1, 2, 3, 4].filter(i => !of(i));
  const canAsk = who => who == null ? free().length > 0 : !of(who);
  /** a wish of one Cosmii that is possible on the stage they would play next; not the one just turned down */
  function offer(stage, who = free()[Math.floor(Math.random() * free().length)], not) {
    const all = Object.keys(KINDS).filter(k => { const K = KINDS[k]; return K.who === who && (!K.need || K.need(stage)) && (!K.soft || softLeft(k)); });
    const ok = all.length > 1 ? all.filter(k => k !== not) : all, kind = ok[Math.floor(Math.random() * ok.length)], K = KINDS[kind];
    const n = K.n + (K.grow || 0) * Math.min(4, Math.floor(P.kept[who] / 3));
    return { kind, who, n, stage, text: K.text(n, stage), line: K.say(n, stage), soft: !!K.soft };
  }
  function accept(o) { if (!canAsk(o.who)) return false; P.list.push({ kind: o.kind, who: o.who, n: o.n, stage: o.stage, v: 0 }); last = o.who; save(KEY, P); changed(); window.beatPSF?.event('promise', 'made', o.kind); return true; }
  function drop(who) { P.list = P.list.filter(p => p.who !== who); save(KEY, P); changed(); }
  const describe = p => KINDS[p.kind].text(p.n, p.stage);
  let dirty = false, last = 0;
  function count1(ev, val) {
    let hit = false;
    for (const p of P.list.slice()) {
      const K = KINDS[p.kind]; if (K.ev !== ev || (ev === 'stage' && val !== p.stage)) continue;
      const v = Math.min(p.n, ev === 'stage' ? 1 : K.max ? Math.max(p.v, val) : p.v + val); if (v === p.v) continue;
      p.v = v; last = p.who; hit = true; if (v >= p.n) keep(p); else dirty = true;
    }
    if (hit) { badge(true); if (state === 'menu') { flush(); changed(); } }
  }
  /** called by mission(): the same moments count for the promises */
  const EVENTS = { perfect10: 'perfect', combo15: 'combo', coins30: 'coin', orb5: 'orb', score3k: 'score' };
  function on(id, val) { if (practice || !EVENTS[id]) return; count1(EVENTS[id], val); if (id === 'perfect10') count1('streak', perfectRun); }
  /** a run is over: how far (0-100), and for a goal its rank */
  function ran(pct, goal) {
    if (practice) return; count1('run', 1); if (pct >= 50) count1('half', 1); if (!goal) { flush(); return; }
    count1('goal', 1); if (!dailyMode()) count1('stage', stageIdx); if (goal.hard) count1('hard', 1);
    if (goal.rank === 'S' || goal.rank === 'A') count1('rankA', 1); if (goal.rank === 'S') count1('rankS', 1); if (skinIdx < 5) count1('as' + skinIdx, 1); flush();
  }
  const flush = () => { if (dirty) { dirty = false; save(KEY, P); } };
  function keep(p) {
    const K = KINDS[p.kind]; let stamp = 0; P.list = P.list.filter(x => x !== p); P.done++; P.kept[p.who]++;
    if (K.soft) { softLeft(p.kind); P.soft[p.kind] = 1; }
    else { if (P.stDay !== dayKey()) { P.stDay = dayKey(); P.stToday = 0; } if (P.stToday < ST_DAY) { P.stToday++; P.st++; stamp = (P.st - 1) % STAMPS + 1; } }
    P.thanks.push({ who: p.who, text: describe(p), stamp, coins: K.soft ? 0 : COINS }); P.thanks = P.thanks.slice(-60); dirty = false; save(KEY, P);   // saved first: never paid twice
    if (!K.soft) { addCoins(COINS); gaCoins('Source', COINS, 'Promise', p.kind); } window.cosmiiBond?.gain?.(p.who, 5, 'promise');
    kept = { ...p, coins: K.soft ? 0 : COINS, until: performance.now() + 2600 }; changed(); window.beatPSF?.event('promise', 'kept', p.kind);
  }
  const stamps = () => P.st % STAMPS, tickets = () => Math.floor(P.st / STAMPS);
  /** the thank-yous, once; all that were kept since the last talk together */
  function takeThanks() {
    if (!P.thanks.length) return null; const t = P.thanks; P.thanks = []; save(KEY, P);
    return { all: t, who: t[t.length - 1].who, lines: [...new Set(t.map(x => x.who))].map(w => [w, THANKS[w]]), coins: t.reduce((a, x) => a + x.coins, 0), ticket: t.some(x => x.stamp === STAMPS) };
  }

  // ---------- やくそく帳: the more promises kept with one Cosmii, the more of their own little stories ----------
  const STEPS = [3, 10, 25], TITLES = ['ともだち', 'なかよし', 'しんゆう', 'いちばんの なかま'];
  const STORIES = [
    [['ぼくさ、ひとりで走るのも すきだった', 'でも、きみと走るほうが 速いんだ', 'なんでだろ？ へへっ'], ['じつは、ころぶの ちょっと こわい', 'でも きみ、ころんでも わらうだろ？', 'だから ぼくも わらうことにした！'], ['ぼくの「よかれ」って、よく失敗する', 'でも きみは「またやろう」って言う', 'それ、せかいで いちばん すきな言葉！']],
    [['お茶のカップ、ひとつ ふやしたの', 'あなたの分よ。まだ内緒だったのに', 'ふふ、いっちゃったわね'], ['みんなの お世話ばかりで 大変？って', 'あなただけが 聞いてくれたの', 'うれしくて、クッキー こがしたわ'], ['たまには わたしも、あまえて いい？', '…なんてね。いえ、ほんとよ', 'あなたの となり、おちつくの']],
    [['わたし、かわいいでしょ？♡', 'でもね、きみが見てないと つまんない', 'だから ちゃんと見ててね？'], ['きょうの リボン、3回むすびなおした', 'きみが くるって おもったから♡', 'いまの、みんなには ないしょ'], ['いやなことは「いや」って いうけど', 'きみのこと、いやって思った日 ないよ', '…ほ、ほんとだもん♡']],
    [['…ぼく、だいたい ねてるけど', 'きみの足音は、わかるよ…', '…それだけは、おきる'], ['…おにぎり、はんぶん とってあるよ', 'いつもは ぜんぶ たべるけど…', '…きみのは、とくべつ'], ['…なんにも しない日も、いいよね', 'きみと なんにも しないのが', '…いちばん、すき。…むにゃ']],
    [['あぐあぐ！（きた！ きた！）', 'あぐー…（まってた…）', 'あぐ！（ぎゅっ！）'], ['あぐ…（これ、あげる）', 'あぐあぐ！（たからもの！）', 'あぐ？（ずっと いっしょ？）'], ['るるる〜♪（きみの うた！）', 'あぐあぐ！（つくった！）', 'あぐーっ！（だいすき！）']],
  ];
  const step = who => STEPS.filter(n => P.kept[who] >= n).length;
  const book = () => [0, 1, 2, 3, 4].map(i => ({ who: i, kept: P.kept[i], title: TITLES[step(i)], stories: step(i), next: STEPS[step(i)] ? STEPS[step(i)] - P.kept[i] : 0, unread: step(i) > count(P.told[i]), now: of(i) }));
  /** one of the opened stories; the newest unread one by default */
  function story(who, n) { const k = n ?? Math.min(count(P.told[who]), step(who) - 1); if (k < 0 || k >= step(who)) return null; if (k >= count(P.told[who])) { P.told[who] = k + 1; save(KEY, P); } return STORIES[who][k]; }

  // The note while playing: the wish that moved last, and the faces of the others.
  let kept = null; const note = document.createElement('div'); note.id = 'promise-note'; note.hidden = true; note.innerHTML = '<img alt=""><span><b></b><i><u></u></i></span><em></em>'; $('playui').append(note);
  const face = note.querySelector('img'), line = note.querySelector('b'), bar = note.querySelector('u'), more = note.querySelector('em');
  function badge(pop) {
    if (kept && performance.now() > kept.until) kept = null;
    const inGame = P.list.filter(x => !KINDS[x.kind].soft), p = kept || inGame.find(x => x.who === last) || inGame[0], show = !!p && !practice && ['ready', 'play', 'paused', 'dead', 'clear'].includes(state);
    note.hidden = !show; if (!show) return;
    const src = SKINS[p.who].src; if (face.getAttribute('src') !== src) face.src = src;
    line.textContent = kept ? (kept.coins ? `やくそく たっせい！ +${kept.coins}` : 'やくそく たっせい！') : p.n > 1 ? `${KINDS[p.kind].label} ${p.v}/${p.n}` : describe(p); bar.style.width = p.v / p.n * 100 + '%'; note.classList.toggle('kept', !!kept);
    const rest = inGame.filter(x => x !== p).length; more.textContent = rest ? '+' + rest : ''; more.hidden = !rest;
    if (pop) { note.classList.remove('pop'); void note.offsetWidth; note.classList.add('pop'); }
  }
  setInterval(() => { badge(); if (state !== 'play') flush(); }, 250); addEventListener('pagehide', flush);
  const hooks = []; function changed() { badge(); for (const f of hooks) f(); }

  // ---------- おもいで ----------
  let M = load(MEM, { talk: '', days: {}, miss: {}, won: {}, likes: {}, told: {}, touch: {}, streak: 0 });
  const day = () => { const k = dayKey(); M.days[k] ||= { clear: [], runs: 0 }; const old = Object.keys(M.days).sort(); while (old.length > 14) delete M.days[old.shift()]; return M.days[k]; };
  function miss(i) { if (i >= NSTAGE || best(i) >= 100) return; M.miss[i] = (M.miss[i] || 0) + 1; day().runs++; save(MEM, M); }
  function cleared(i, hard, rank) {
    if (i >= NSTAGE) return; const d = day(); d.runs++; if (!d.clear.some(c => c[0] === i && c[1] === !!hard)) d.clear.push([i, !!hard, rank]);
    if ((M.miss[i] || 0) >= 4) M.won[i] = { tries: M.miss[i] + 1, day: dayKey() }; delete M.miss[i]; save(MEM, M);
  }
  // Answers given with the buttons that say something about the player.
  const LIKES = { 'かけっこ': ['かけっこ', 0], 'お茶': ['お茶', 1], 'おひるね': ['おひるね', 3], 'かくれんぼ': ['かくれんぼ', 0], 'うたう': ['うたうの', 4], 'ダンス': ['ダンス', 2], 'はやい曲': ['はやい曲', 0], 'ゆっくり': ['ゆっくりな曲', 3] };
  function heard(text) { if (!LIKES[text]) return; M.likes[text] = dayKey(); save(MEM, M); }
  function patted(i) { const t = M.touch[i]; M.touch[i] = t && t[0] === dayKey() ? [t[0], t[1] + 1] : [dayKey(), 1]; save(MEM, M); }
  const yesterday = () => Object.keys(M.days).filter(k => daysAgo(k) === 1 && M.days[k].clear.length).map(k => M.days[k].clear[M.days[k].clear.length - 1])[0];
  /** what comes up when the talk opens: at most one memory a day, the same one never twice */
  function recall() {
    const gap = M.talk ? daysAgo(M.talk) : 0; M.streak = gap === 1 ? (M.streak || 1) + 1 : gap === 0 ? M.streak || 1 : 1; const first = !M.talk || gap > 0; M.talk = dayKey();
    const all = [], add = (id, say, ask) => { if (!M.told[id]) all.push({ id, say, ask }); };
    if (first) {
      if (gap >= 2) add('gap' + dayKey(), [[0, `${gap}日ぶりだー！！`], [2, 'おそいよ〜。まってたんだから♡'], [1, 'ふふ。元気そうで よかった'], [4, 'あぐあぐ！（ぎゅー！）'], [3, '…きのうも その席、あけてた…']], ['ただいま！', '元気だよ']);
      const w = Object.entries(M.won).find(([i, v]) => daysAgo(v.day) >= 1 && !M.told['won' + i]);
      if (w) add('won' + w[0], [[1, `ステージ${+w[0] + 1}、おぼえてる？`], [0, `${w[1].tries}回目で クリアしたやつ！`], [3, '…あきらめなかったの、見てた…'], [4, 'あぐ！（つよい！）'], [2, 'あれ、かっこよかったな♡']], ['がんばった！', 'たいへんだった']);
      const y = yesterday();
      if (y) add('day' + dayKey(), [[0, `きのう、ステージ${y[0] + 1}${y[1] ? 'のHARD' : ''} クリアしてた！`], [1, y[2] === 'S' ? 'Sランクだったわね' : 'いい走りだったわね'], [4, 'あぐあぐ！（みてた！）'], [3, '…ぼくは夢で みてた…'], [2, 'きょうは どうする？']], ['もっと進む', 'のんびり']);
      if (M.streak >= 3) add('str' + dayKey(), [[2, `${M.streak}日つづけて来てくれた♡`], [0, 'もう チームだな！！'], [3, '…まいにち、えらい…ふぁ'], [4, 'あぐあぐ！（なかま！）'], [1, 'むりは しないでね？']], ['うん！', 'たのしいから']);
      const t = Object.keys(M.touch).map(Number).find(i => M.touch[i][1] >= 5 && daysAgo(M.touch[i][0]) === 1);
      if (t !== undefined) add('pat' + dayKey(), [[t, ['きのうの なでなで、うれしかった！', 'きのう、なでてくれたでしょ？', 'きのう いっぱい なでてくれた♡', '…きのうの手、あったかかった…', 'あぐあぐ！（なでなで、すき！）'][t]], ...[[0, 'いいなー！ ぼくも！'], [1, 'ふふ、うれしそうね'], [2, 'つぎは わたしの番だよ♡'], [3, '…ぼくも…ふぁ'], [4, 'あぐ！（ぼくも！）']].filter(x => x[0] !== t)], ['またなでるね', 'えへへ']);
      const l = Object.keys(M.likes).find(k => daysAgo(M.likes[k]) >= 1 && LIKES[k] && !M.told['like' + k]);
      if (l) {
        const [what, who] = LIKES[l], last = who === 3 ? 1 : 3, rest = [[0, 'いってた いってた！'], [1, 'ちゃんと おぼえてるわよ'], [2, 'わたしも おぼえてた♡'], [4, 'あぐあぐ！（すき！）'], [3, '…おぼえてた…ふぁ']].filter(x => x[0] !== who && x[0] !== last);
        add('like' + l, [[who, who === 4 ? 'あぐあぐ！（うた、すき！）' : `このまえ、${what}が いいって いってた`], ...rest, [last, last === 1 ? 'いまも すきかしら？' : '…いまも すき…？']], ['いまも すき', 'かわったかも']);
      }
    }
    const m = all[0] || null; if (m) { M.told[m.id] = 1; const t = Object.keys(M.told); while (t.length > 120) delete M.told[t.shift()]; }
    save(MEM, M); return m;
  }
  /** the same for the AI, as one short line (only sent after the consent) */
  function facts() {
    const f = [], y = yesterday(), l = Object.keys(M.likes).filter(k => LIKES[k]).slice(-2).map(k => LIKES[k][0]);
    if (clearedCount()) f.push(`いまステージを${clearedCount()}こクリア`); if (y) f.push(`きのうはステージ${y[0] + 1}をクリア`); if (l.length) f.push(`好きなもの: ${l.join('と')}`);
    if (P.list.length) f.push('やくそく: ' + P.list.slice(0, 2).map(p => `${NAMES[p.who]}と「${describe(p)}」`).join('、'));
    return f.length ? `（おぼえていること）${f.join('。')}` : '';
  }
  function forget() { M = { talk: dayKey(), days: {}, miss: {}, won: {}, likes: {}, told: {}, touch: {}, streak: 1 }; save(MEM, M); }

  // ---------- なまえ: what the five call the player. On this device only; never sent, not even to the AI ----------
  const NAME = 'cosmii_name_v1', NMAX = 8; let N = load(NAME, { name: '', asks: 0, day: '' });
  const RUDE = /死|しね|殺|ころす|きもい|うざい|ばか|バカ|あほ|アホ|くそ|クソ|うんこ|ちんこ|ちんぽ|まんこ|おっぱい|セックス|sex|fuck|shit|nigg/i;
  /** the name cleaned, or the reason it cannot be used */
  function check(raw) {
    const t = String(raw || '').normalize('NFC').trim().replace(/(さん|くん|ちゃん|さま|様|君)$/, m => m);
    if (!t) return { why: 'なまえを 入れてね' };
    if ([...t].length > NMAX) return { why: `${NMAX}文字までで おねがい` };
    if (!/^[\p{L}\p{M}\p{N}ー〜・♪♡☆]+$/u.test(t) || !/\p{L}/u.test(t)) return { why: 'ひらがな・カタカナ・漢字・英語で おねがい' };
    if (/\d{4,}/.test(t.normalize('NFKC'))) return { why: '番号は ひみつにしておいてね' };
    if (RUDE.test(t.normalize('NFKC'))) return { why: 'べつの よびなが いいな' };
    return { name: t };
  }
  N.name = check(N.name).name || '';
  const nameHooks = [];
  function setName(raw) { const c = check(raw); if (!c.name) return c; N.name = c.name; save(NAME, N); for (const f of nameHooks) f(); return c; }
  function clearName() { N = { name: '', asks: 2, day: dayKey() }; save(NAME, N); for (const f of nameHooks) f(); }
  /** they ask by themselves on two different days at most; after that only from the button */
  const wantsName = () => !N.name && N.asks < 2 && N.day !== dayKey();
  const askedName = () => { N.asks++; N.day = dayKey(); save(NAME, N); };
  /** a line with the name in front, each in their own way; unchanged when it would not fit */
  function hail(i, text) {
    const n = N.name; if (!n || text.includes(n)) return text;
    const t = i === 2 ? `${n}♡ ${text}` : i === 3 ? `…${n}、${text.replace(/^…/, '')}` : i === 4 ? (text.includes('（') ? text.replace('（', `（${n}、`) : text) : `${n}、${text}`;
    return [...t].length > 27 ? text : t;
  }
  /** the welcome on the home screen */
  function welcome(i) {
    const n = N.name, h = new Date().getHours(); if (!n && !clearedCount() && !best(0)) return 'やっほー！ あそぼう！';
    const w = h < 4 ? 'おかえり' : h < 10 ? 'おはよう' : 'おかえり', c = n ? n + '、' : '';
    return [`${c}${w}ー！！`, n ? `${w}なさい、${n}`.replace('おはようなさい', 'おはよう') : `${w}なさい`.replace('おはようなさい', 'おはよう'), n ? `${n}♡ ${w}！` : `${w}♡`, `…${c}${w}…ふぁ`, `あぐあぐ！\n（${c}${w}！）`][i] || `${c}${w}！`;
  }

  window.cosmiiName = { get: () => N.name, set: setName, check, clear: clearName, wantsName, askedName, hail, welcome, MAX: NMAX, onChange: f => nameHooks.push(f) };
  window.cosmiiPromise = { on, ran, event: count1, offer, accept, drop, of, list: () => P.list, free, canAsk, describe, takeThanks, waiting: () => P.thanks.length > 0, stamps, tickets, book, story, KINDS, STAMPS, COINS, STEPS, onChange: f => hooks.push(f), _state: () => P };
  window.cosmiiMemory = { patted, miss, cleared, heard, recall, facts, forget, _state: () => M };
})();
