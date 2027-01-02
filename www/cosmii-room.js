/* コス組: the talk with the five as a group chat (cosmii-talk.js drives it).
   This file holds the log (bubbles, read marks, "typing"), what arrives while the player is away,
   the stickers, and しじ: little orders that are played inside the chat.
   Kept on this device only, and only what was written for the game or picked with a button:
   typed text and the AI's replies are on screen until the app is closed, and are not stored. */
(() => {
  'use strict';
  const KEY = 'cosmii_room_v1', KEEP = 40, GAP = 2 * 3600e3;
  const NAMES = ['赤', '水色', 'ピンク', '黄緑', '紫'], IDS = ['red', 'blue', 'pink', 'green', 'purple'];
  const make = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent?.append(e); return e; };
  const btn = (cls, parent, text, fn) => { const b = make('button', cls, parent, text); b.type = 'button'; b.onclick = fn; return b; };
  const one = a => a[Math.floor(Math.random() * a.length)];
  let R; try { R = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {} R = { log: [], pend: [], last: 0, seen: [], ...(R && typeof R === 'object' ? R : {}) };
  if (!Array.isArray(R.log)) R.log = []; if (!Array.isArray(R.pend)) R.pend = [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(R)); } catch {} };

  // ---------- the log ----------
  const el = make('div', 'cg-log'); el.setAttribute('role', 'log'); el.setAttribute('aria-live', 'polite'); el.setAttribute('aria-label', 'コス組のトーク');
  const clock = at => { const d = new Date(at); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const dayName = at => { const a = new Date(at), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); const n = Math.round((b - a) / 864e5); return n === 0 ? 'きょう' : n === 1 ? 'きのう' : `${a.getMonth() + 1}月${a.getDate()}日`; };
  let lastDay = '', lastWho = null, tapped = () => {};
  const down = () => { el.scrollTop = el.scrollHeight; };
  if (window.ResizeObserver) new ResizeObserver(() => down()).observe(el);   // turning the phone, or the keyboard
  /** m: { w: 0-4 | 'me' | 'sys', t: text, k: small text, s: sticker id, at } */
  function draw(m) {
    const d = dayName(m.at); if (d !== lastDay) { make('p', 'cg-day', el, d); lastDay = d; lastWho = null; }
    let box;
    if (m.w === 'sys') { box = make('div', 'cg-sys', el); make('b', '', box, m.t); if (m.k) make('small', '', box, m.k); }
    else {
      const me = m.w === 'me'; box = make('div', 'cg-msg' + (me ? ' me' : '') + (m.w === lastWho ? ' more' : ''), el);
      if (!me) { box.dataset.who = IDS[m.w]; const a = btn('cg-face', box, '', () => tapped(m.w)); a.setAttribute('aria-label', NAMES[m.w] + 'コスミーを えらぶ'); const im = make('img', '', a); im.src = SKINS[m.w].src; im.alt = ''; }
      const body = make('div', 'cg-body', box); if (!me && m.w !== lastWho) make('small', 'cg-name', body, NAMES[m.w] + 'コスミー');
      const line = make('div', 'cg-line', body); if (m.s != null) line.append(sticker(m.s)); else make('p', '', line, m.t.replace(/(.)（/, '$1\n（'));
      const meta = make('small', 'cg-meta', line); if (me) make('i', '', meta); meta.append(clock(m.at));
    }
    lastWho = m.w; while (el.children.length > 120) el.firstChild.remove(); down(); return box;
  }
  function push(m, keep = true) { if (!room.on) return null; m.at ??= Date.now(); stopTyping(); const box = draw(m); if (keep) { R.log.push(m); R.log = R.log.slice(-KEEP); save(); } return box; }
  const cos = (w, t, keep) => push({ w, t }, keep), sys = (t, k, keep) => push({ w: 'sys', t, k: k || undefined }, keep);
  /** the player's own message; the five read it one after another */
  function me(t, keep, s) {
    if (!room.on) return null; const box = push(s != null ? { w: 'me', t: '', s } : { w: 'me', t }, keep), mark = box.querySelector('.cg-meta i');
    for (let n = 1; n <= 5; n++) setTimeout(() => { mark.textContent = `既読${n} `; }, 150 + n * 110); return box;
  }
  let typingEl = null;
  function typing(w) { if (!room.on) return; stopTyping(); typingEl = make('div', 'cg-typing', el); const im = make('img', '', typingEl); im.src = SKINS[w].src; im.alt = ''; const s = make('span', '', typingEl); for (let k = 0; k < 3; k++) make('i', '', s); typingEl.setAttribute('aria-hidden', 'true'); down(); }
  function stopTyping() { typingEl?.remove(); typingEl = null; }
  // ---------- stickers: the picture of a Cosmii with a word ----------
  const STICKERS = [[0, 'いくぞ！'], [1, 'ありがとう'], [2, 'すき♡'], [3, 'おやすみ…'], [4, 'わーい！'], [0, 'やったー！'], [2, 'ごめんね'], [3, 'まって…']];
  function sticker(id) { const [w, t] = STICKERS[id] || STICKERS[0], s = make('span', 'cg-sticker'); s.dataset.who = IDS[w]; const im = make('img', '', s); im.src = `Asset/world/cast-neon/${IDS[w]}-hands.png`; im.alt = ''; make('b', '', s, t); return s; }

  // ---------- while the player is away they talk among themselves ----------
  const CHATTER = [
    { id: 'am', h: [5, 11], l: [[0, 'おきろーーー！！ 朝だぞーー！！'], [1, '赤、声が 3びょうで 街じゅうに…'], [3, '…まだ よる…'], [2, '寝ぐせ、かわいくない？♡']] },
    { id: 'am2', h: [5, 11], l: [[1, '朝ごはん、できてるわよ'], [0, 'パン！ パン！'], [4, 'あぐあぐ！（パン！）'], [3, '…ねながら たべる…']] },
    { id: 'noon', h: [11, 16], l: [[3, '…おひる、もう たべた'], [2, 'いま 10時だったよ？'], [3, '…2かい たべる…'], [1, 'ほんとに もう…']] },
    { id: 'pm', h: [14, 19], l: [[0, 'だれか かけっこ しよ！！'], [1, 'さっき したでしょ'], [0, 'さっきのは さっき！！'], [4, 'あぐ！（する！）']] },
    { id: 'eve', h: [17, 22], l: [[2, '夕焼け、ピンクだった♡ わたしの色'], [0, 'ぼくの色だろ！！'], [1, 'はんぶんこに しなさい'], [3, '…おにぎりも はんぶんこ…']] },
    { id: 'night', h: [20, 28], l: [[1, 'みんな、そろそろ 寝る時間よ'], [3, '…ぼく、もう ねてる…'], [2, 'ねてる子は 返事しないの！'], [4, 'るるる…♪（ねんね…）']] },
    { id: 'any1', l: [[0, 'だれか ぼくのくつ しらない？！'], [3, '…まくらに してる…'], [0, 'かえせーー！！'], [1, '朝から にぎやかね']] },
    { id: 'any2', l: [[2, 'だれが いちばん かわいいと おもう？♡'], [0, 'ぼく！！'], [4, 'あぐ！（ぼく！）'], [1, 'この流れ、3回目よ']] },
    { id: 'any3', l: [[4, 'あぐあぐ！（みて！ みて！）'], [1, 'あら、きれいな石ね'], [3, '…おにぎりに にてる…'], [0, 'たべるなよ？！']] },
    { id: 'any4', l: [[0, 'コス組、せいれーーつ！！'], [1, 'はい'], [2, 'はーい♡'], [4, 'あぐ！（はい！）'], [3, '…すぅ…']] },
    { id: 'any5', l: [[1, 'クッキー、だれか 3まい たべた？'], [0, 'ぼくは 2まい！！'], [3, '…ぼくは 1まい…'], [2, 'ぜんぶ じはくした♡']] },
    { id: 'any6', l: [[2, 'リボン、赤と 水色、どっちが いい？'], [0, '赤！！'], [1, '水色ね'], [3, '…どっちでも…ふぁ'], [2, 'きみに きめてもらおっと♡']] },
  ];
  /** once per visit: something new in the group when it has been quiet for a while */
  function arrive() {
    if (R.pend.length || Date.now() - R.last < GAP) return 0;
    const h = new Date().getHours(), ok = CHATTER.filter(c => !R.seen.includes(c.id) && (!c.h || (h >= c.h[0] && h < c.h[1]) || (h + 24 < c.h[1]))), c = one(ok.length ? ok : CHATTER.filter(x => !x.h)); if (!ok.length) R.seen = [];
    R.seen.push(c.id); R.pend = c.l.map(([w, t], k) => ({ w, t, at: Date.now() - (c.l.length - k) * 60e3 })); R.last = Date.now(); save(); return R.pend.length;
  }
  const unread = () => R.pend.length;
  function readAll() { if (!R.pend.length) return 0; const n = R.pend.length; make('p', 'cg-new', el, 'ここから 新しいトーク'); lastWho = null; for (const m of R.pend) { draw(m); R.log.push(m); } R.pend = []; R.log = R.log.slice(-KEEP); R.last = Date.now(); save(); return n; }
  let drawn = false;
  function show() { if (!drawn) { drawn = true; for (const m of R.log) draw(m); } R.last = Date.now(); save(); requestAnimationFrame(down); }
  function clear() { R = { log: [], pend: [], last: Date.now(), seen: [] }; save(); el.replaceChildren(); lastDay = ''; lastWho = null; }

  // ---------- しじ ----------
  // Each is played in a card in the log. ctx: say(lines), done(lines), again(lines, order).
  const live = card => card.isConnected;
  function card(w, head, small) { const c = make('div', 'cg-card', el); c.dataset.who = IDS[w]; make('b', '', c, `📣 ${NAMES[w]}コスミーの しじ`); make('p', '', c, head); if (small) make('small', '', c, small); lastWho = null; down(); return c; }
  const finish = (c, text) => { c.classList.add('over'); c.querySelectorAll('button').forEach(b => { b.disabled = true; }); make('em', '', c, text); down(); };
  const ORDERS = [
    { id: 'tap', w: 0, ask: 'しじだ！！ いますぐ 10回 タップ！！', run(ctx) {
      const c = card(0, '5びょうで 10回 タップ！'), b = btn('cg-big', c, '0'), t0 = { v: 0 }; let n = 0, over = false;
      const end = ok => { if (over) return; over = true; clearTimeout(t0.v); if (!live(c)) return; finish(c, ok ? '✅ できた！' : `⌛ ${n}回`); ok ? ctx.done([[0, 'はっやーー！！ ごうかく！！'], [1, '画面、こわれないかしら'], [4, 'あぐあぐ！（はやい！）']]) : ctx.again([[0, 'おしい！！ もう1回 いくか？！']], this); };
      b.onclick = () => { if (over) return; if (!n++) { t0.v = setTimeout(() => end(false), 5000); c.classList.add('go'); } b.textContent = n; if (n >= 10) end(true); };
    } },
    { id: 'beat', w: 0, ask: 'リズムの しじだ！！ おなじ速さで たたけ！', run(ctx) {
      const c = card(0, 'おなじ速さで 6回 タップ！', '自分のテンポで いいよ'), b = btn('cg-big', c, '♪'), at = [];
      b.onclick = () => {
        at.push(performance.now()); b.textContent = at.length; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); if (at.length < 6) return; const d = at.slice(1).map((v, k) => v - at[k]), m = d.reduce((a, v) => a + v, 0) / 5, off = Math.sqrt(d.reduce((a, v) => a + (v - m) ** 2, 0) / 5) / m, s = Math.round(Math.max(0, 100 - off * 260));
        finish(c, `🎵 ぴったり度 ${s}%`); ctx.done(s >= 85 ? [[0, `${s}%！？ リズムの 天才だ！！`], [3, '…ねむくなる くらい 正確…'], [4, 'るるる〜♪（ぴったり！）']] : s >= 60 ? [[0, `${s}%！ いい ノリだ！！`], [1, 'その調子よ']] : [[0, `${s}%！ じゆうな リズム！！`], [2, 'そういうのも すき♡']]);
      };
    } },
    { id: 'breath', w: 1, ask: 'ちょっと ひとやすみの しじよ', run(ctx) {
      const c = card(1, 'しんこきゅう 2回。まるに あわせてね'), o = make('div', 'cg-breath', c); let k = 0; const words = ['すって…', 'はいて…', 'すって…', 'はいて…'];
      const step = () => { if (!live(c)) return; if (k === 4) { o.textContent = '◯'; finish(c, '✅ すっきり'); ctx.done([[1, 'じょうずね。肩の力、ぬけた？'], [3, '…ぼく、ねちゃった…'], [0, 'すーーーっ！！ …げほっ']]); return; } o.textContent = words[k]; o.className = 'cg-breath ' + (k % 2 ? 'out' : 'in'); k++; setTimeout(step, 2600); }; setTimeout(step, 300);
    } },
    { id: 'vote', w: 2, ask: 'しじ♡ きょうの リーダーを えらんで！', run(ctx) {
      const c = card(2, 'きょうの コス組リーダーは？'), row = make('div', 'cg-row', c);
      for (let i = 0; i < 5; i++) { const b = btn('cg-pick', row, '', () => { finish(c, `👑 ${NAMES[i]}に きまり！`); ctx.done([[i, ['よっしゃーー！！ ついてこい！！', 'まあ、せきにん重大ね', 'とうぜんでしょ？♡ みんな、ひれふして', '…じゃあ、きょうは みんなで ねる…', 'あぐーーっ！！（リーダー！！）'][i]], ...[[2, 'えーっ、わたしじゃないの？！'], [1, 'ふふ、たのしみね'], [0, 'つぎは ぼくだからな！！']].filter(x => x[0] !== i).slice(0, 2)]); }); const im = make('img', '', b); im.src = SKINS[i].src; im.alt = NAMES[i]; }
    } },
    { id: 'mood', w: 2, ask: 'いまの気分、スタンプで おしえて♡', run(ctx) {
      const c = card(2, 'スタンプを 1つ えらんでね'), row = make('div', 'cg-row', c);
      for (const id of [0, 2, 3, 4]) { const b = btn('cg-pick st', row, '', () => { finish(c, '✅ ありがとう♡'); me('', true, id); ctx.done(id === 3 ? [[3, '…なかま…'], [1, 'むりせず 早めに 休んでね'], [2, 'おやすみスタンプ、かわいい♡']] : [[2, 'いい気分じゃん♡'], [0, 'ぼくも おなじ！！'], [4, 'あぐあぐ！（いっしょ！）']]); }); b.append(sticker(id)); }
    } },
    { id: 'still', w: 3, ask: '…しじ。なにも しないで…', run(ctx) {
      const c = card(3, '5びょう、どこも さわらない', 'スタートを おしてから だよ'), b = btn('cg-start', c, '…スタート');
      b.onclick = () => {
        b.disabled = true; let n = 5, over = false; const t = make('div', 'cg-count', c, '5'); down();
        const fail = () => { if (over) return; over = true; off(); finish(c, '👆 さわった'); ctx.again([[3, '…いま、さわった…'], [0, 'あはは！！ むずかしいよな！']], this); }, off = () => { removeEventListener('pointerdown', fail, true); clearInterval(iv); };
        const iv = setInterval(() => { if (!live(c)) { over = true; off(); return; } t.textContent = --n; if (n <= 0 && !over) { over = true; off(); finish(c, '✅ なにもしない、できた'); ctx.done([[3, '…さいこう。きみ、さいのう ある…'], [0, 'ぼくには むりだーー！！'], [1, 'たまには いいわね']]); } }, 1000);
        setTimeout(() => { if (!over) addEventListener('pointerdown', fail, true); }, 250);
      };
    } },
    { id: 'copy', w: 4, ask: 'あぐあぐ！（まねして！）', run(ctx) {
      const c = card(4, 'おぼえて、おなじ順番で おしてね'), E = ['⭐', '🍮', '💜', '🎵'], q = Array.from({ length: 4 }, () => one(E)), sc = make('div', 'cg-count', c, '…'); let k = 0;
      const show1 = () => { if (!live(c)) return; if (k < q.length) { sc.textContent = q[k++]; sc.classList.remove('hit'); void sc.offsetWidth; sc.classList.add('hit'); setTimeout(show1, 750); } else { sc.textContent = '？？？？'; let n = 0; const row = make('div', 'cg-row', c);
        for (const e of E) btn('cg-pick', row, e, () => { if (e !== q[n]) { finish(c, `こたえ: ${q.join('')}`); ctx.again([[4, 'あぐ〜！（ちがうよ〜！）'], [2, 'おしい♡ もう1回 やる？']], this); return; } n++; sc.textContent = q.slice(0, n).join('') + '？'.repeat(4 - n); if (n === 4) { finish(c, '✅ ぴったり！'); ctx.done([[4, 'あぐーーっ！！（すごい！！）'], [1, 'よく おぼえたわね'], [3, '…ぼく、1こめで あきらめた…']]); } }); down(); } };
      setTimeout(show1, 500);
    } },
    { id: 'rps', w: 4, ask: 'あぐ！（じゃんけん！）', run(ctx) {
      const c = card(4, '紫と じゃんけん！'), row = make('div', 'cg-row', c), H = ['✊', '✌️', '✋'];
      H.forEach((h, i) => btn('cg-pick', row, h, () => { const p = Math.floor(Math.random() * 3), r = (p - i + 3) % 3; finish(c, `きみ ${h}　紫 ${H[p]}　${r === 0 ? 'あいこ' : r === 1 ? 'かち！' : 'まけ'}`); r === 0 ? ctx.again([[4, 'あぐ！（あいこ！）']], this) : ctx.done(r === 1 ? [[4, 'あぐぅ…（まけた…）'], [0, 'つよいな！！ つぎは ぼくと！'], [2, 'さすが♡']] : [[4, 'あぐーっ！！（かった！！）'], [1, 'おとなげ…いえ、なんでもないわ'], [3, '…紫、あとだし してた…']]); }));
    } },
  ];
  let bag = [];
  function order() { if (!bag.length) bag = ORDERS.slice().sort(() => Math.random() - .5); return bag.pop(); }

  const room = window.cosmiiRoom = { on: false, el, down, cos, sys, me, typing, stopTyping, arrive, unread, readAll, show, clear, order, ORDERS, STICKERS, sticker, auto: true, onTap: f => { tapped = f; }, _state: () => R };
})();
