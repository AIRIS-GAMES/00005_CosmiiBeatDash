/* おはなし: chat with the five regular Cosmii (not the rare ones of the gacha). The reply is written by Claude through the same
   relay as Cosmii Block Puzzle (Supabase Edge Function "cosmii-talk"): the AI key
   lives there only, nothing said is stored, 15 replies per player per day.
   Free typing needs a consent and an age of 13+. Without it (or offline) the
   Cosmii still talk with the lines written for them (cosmii-bond.js). */
(() => {
  'use strict';
  const AI_ENABLED = true;   // false removes free typing from the app
  // みんなでおはなし: all five answer one message. Free typing there needs the Edge Function
  // "cosmii-group" (supabase/functions); set this to false and they talk only with the scenes below.
  const GROUP_AI = true;
  const URL_ = 'https://alnryjapjrnsdweqxrfs.supabase.co', KEY = 'sb_publishable_VyhFRLlfgp0kRnpCCxSfzg_Nhbby5Ws';   // publishable: made to be shipped
  const POLICY = 'https://airis-games.com/privacy-policy/';
  // Names used by the relay.
  const RELAY = ['red', 'blue', 'pink', 'green', 'purpule'];
  const IDS = ['red', 'blue', 'pink', 'green', 'purple'];
  const NAMES = ['赤', '水色', 'ピンク', '黄緑', '紫'];
  const ACCESS = 'cosmii_talk_access_v1', SESSION = 'cosmii_talk_session_v1', MAX = 60, MIN_AGE = 13;
  const CHIPS = ['なにしてるの？', 'すきなおやつは？', 'いっしょに走ろう！', 'きょう つかれた〜', 'なにか歌って！'];
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

  // ---------- the relay ----------
  async function call(path, body, token) {
    const res = await fetch(URL_ + path, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify(body), signal: AbortSignal.timeout(16000) });
    if (!res.ok) throw Object.assign(new Error('talk ' + res.status), { status: res.status });
    const text = await res.text(); return text ? JSON.parse(text) : null;
  }
  // An anonymous sign-in (no name, no mail): only so that the daily count works.
  let signing = null;
  function token() {
    return signing ||= (async () => {
      let s = null; try { s = JSON.parse(get(SESSION) || 'null'); } catch {}
      if (s?.access && s.until > Date.now() + 60000) return s.access;
      let d = null;
      // Only a refused token means a new player; a network error must not start another one.
      if (s?.refresh) try { d = await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh }); } catch (e) { if (![400, 401, 403].includes(e.status)) throw e; }
      d ||= await call('/auth/v1/signup', {});
      set(SESSION, JSON.stringify({ access: d.access_token, refresh: d.refresh_token, until: Date.now() + (d.expires_in || 3600) * 1000 }));
      return d.access_token;
    })().finally(() => { signing = null; });
  }

  // ---------- stopped on the device, never sent ----------
  const CRISIS = /死にたい|しにたい|消えたい|きえたい|自殺|じさつ|自傷|リスカ|いじめられ|殴られ|なぐられ|虐待|kill myself|suicid|want to die|hurt myself|self.?harm|being abused/i;
  const PRIVATE = /https?:|www\.|[^\s@]+@[^\s@]+|\d[\d\s-]{7,}\d|〒/i;
  function screen(text) {
    const plain = text.normalize('NFKC');
    if (CRISIS.test(plain)) return '話してくれてありがとう。とても大事なことだから、信じられる人や相談先に話してほしいな。「まもろうよ こころ」で相談先が見つかるよ。いま危ないときは 110番か119番へ。';
    if (PRIVATE.test(plain)) return '電話番号や住所、リンクは ひみつにしておいてね。';
    return null;
  }
  const access = () => get(ACCESS);   // null: not asked, 'ok', 'no': too young
  const oldEnough = (year, now = new Date().getFullYear()) => Number.isInteger(year) && year > now - 120 && now - year > MIN_AGE;   // the birthday may still be ahead

  // ---------- the panel ----------
  const make = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent?.append(e); return e; };
  const btn = (cls, parent, text, fn) => { const b = make('button', cls, parent, text); b.type = 'button'; b.onclick = fn; return b; };
  const root = make('section', 'talk'); root.id = 'talk-panel';
  const side = make('div', 'talk-side', root), stage = make('img', 'talk-face', side); stage.alt = '';
  const nameEl = make('b', 'talk-name', side), tabs = make('div', 'talk-tabs', side);
  const main = make('div', 'talk-main', root), log = make('div', 'talk-log', main); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite');
  const chips = make('div', 'talk-chips', main);
  const form = make('form', 'talk-form', main), input = make('input', '', form), sendBtn = make('button', '', form, 'おくる');
  Object.assign(input, { type: 'text', maxLength: MAX, autocomplete: 'off', enterKeyHint: 'send', placeholder: '60文字まで' }); input.setAttribute('aria-label', 'コスミーに話す'); sendBtn.type = 'submit';
  const foot = make('div', 'talk-foot', main), note = make('small', '', foot, '返事はAIが作っています。まちがうこともあります。');
  const reportBtn = btn('', foot, 'へんな返事を知らせる', report);
  const consent = make('form', 'talk-consent', root);
  consent.innerHTML = `<b>AIで自由におはなし</b><p>入力した文と直前の会話、コスミーの種類ときずなレベルを、返事を作るために <b>Anthropic（アメリカ）のAI「Claude」</b>へ送ります。このゲームは会話を保存しませんが、Anthropicが不正利用の確認などのため一定の期間保管することがあります。名前・住所・電話番号は入力しないでください。18歳未満の人は、保護者の許可をもらってください。</p><a href="${POLICY}" target="_blank" rel="noopener noreferrer">プライバシーポリシー</a><label>生まれた年（西暦） <input type="number" inputmode="numeric" min="1900" max="2100" required></label><div class="talk-row"><button type="button">やめる</button><button type="submit" class="main">同意して話す</button></div>`;

  // ---------- all five at once ----------
  // Written scenes for the buttons (and for everyone who does not use the AI): who, line. ask: [question buttons, the answers' scene].
  const SCENES = {
    'なにしてるの？': { say: [[0, 'かけっこの作戦会議！'], [3, '…ぼく、寝てたけど…'], [1, 'あら、お茶の時間よ？'], [2, 'わたしは鏡みてた♡'], [4, 'あぐあぐ！（ばらばら！）'], [0, 'きみは どれに入る？']], ask: ['かけっこ', 'お茶', 'おひるね'] },
    'すきなおやつは？': { say: [[3, '…ぜんぶ。むにゃ'], [0, 'はじけるやつ！ パチパチ！'], [2, 'かわいいやつがいい♡'], [1, 'クッキー、やいてあるわよ'], [4, 'あぐ！（ちょうだい！）'], [3, '…きみの分も、たべていい？']], ask: ['いいよ', 'だめ', 'はんぶんこ'] },
    'いっしょに遊ぼう！': { say: [[0, 'まってました！！'], [4, 'あぐあぐ！（やったー！）'], [1, '準備運動、してからね'], [3, '…すわってできる遊びなら…'], [2, 'わたしが勝つのがいいな♡'], [0, 'なにして遊ぶ？']], ask: ['かくれんぼ', 'うたう', 'ダンス'] },
    'きょう つかれた〜': { say: [[1, 'おつかれさま。すわって？'], [3, '…いっしょに ねよ…'], [0, 'ぼくが変な顔する！ 見て！'], [2, 'ふふっ、赤の顔へん♡'], [4, 'あぐ…（よしよし）'], [1, 'あったかいお茶、のむ？']], ask: ['のむ', 'もうねる'] },
    'おすすめの曲は？': { say: [[0, '速いの！ ぜったい速いの！'], [3, '…ねむれる曲…'], [2, 'わたしの出番が多い曲♡'], [1, 'みんな、ばらばらね。ふふ'], [4, 'るるる〜♪（これ！）'], [1, 'あなたは どっちが好き？']], ask: ['はやい曲', 'ゆっくり'] },
  };
  const ANSWERS = [
    [[0, 'おっ、いいね！！'], [4, 'あぐあぐ！（いいね！）'], [2, 'わたしも そう思ってた♡'], [3, '…ほんとかなぁ…むにゃ'], [1, 'じゃあ、それにしましょ']],
    [[1, 'すてきな えらび方ね'], [0, 'ぼくも それにする！'], [3, '…ぼくは、おやつ…'], [2, 'それ、おやつじゃないよ？'], [4, 'あぐーっ！（わらった！）']],
    [[2, 'センスいいじゃない♡'], [3, '…ふぁ。さんせい…'], [0, '決まり！ しゅっぱつ！'], [1, 'まって、あか。くつ、ぎゃく'], [4, 'あぐあぐ！（ぎゃく！）']],
  ];
  const HELLO = [[0, 'きた！ みんな、きたよー！'], [1, 'いらっしゃい。待ってたわ'], [2, '今日のわたし、どう？♡'], [3, '…ふぁ。…おはよ…'], [4, 'あぐあぐ！（やっほ！）']];
  const group = make('section', 'talk-group', root); group.hidden = true;
  const said = make('p', 'tg-me', group), seats = make('div', 'tg-seats', group);
  const seat = NAMES.map((n, i) => { const d = make('div', 'tg-seat', seats); d.dataset.who = IDS[i]; const p = make('p', '', d); p.hidden = true; const b = btn('', d, '', () => choose(i)); b.setAttribute('aria-label', n + 'コスミーと2人で話す'); const im = make('img', '', b); im.alt = ''; im.src = SKINS[i].src; return { d, p, n: 0 }; });
  seats.setAttribute('role', 'log'); seats.setAttribute('aria-live', 'polite');
  const everyone = btn('talk-all', side, '', () => gather()); for (let i = 0; i < NAMES.length; i++) { const im = make('img', '', everyone); im.alt = ''; im.src = SKINS[i].src; } make('span', '', everyone, 'みんなで話す');
  let together = false, asks = 0, groupHistory = [], timers = [];
  const quiet = () => { timers.forEach(clearTimeout); timers = []; };
  const freeGroup = () => GROUP_AI && typing();
  // One after another, like friends talking over each other; a tap on the seats shows the rest at once.
  let rest = null;
  function perform(lines, choices) {
    quiet(); seat.forEach(s => { s.p.hidden = true; s.d.classList.remove('hop', 'wait', 'last'); });
    const show = ([i, text], k) => { const s = seat[i]; seat.forEach(o => o.d.classList.remove('last')); s.p.textContent = text.replace(/(.)（/, '$1\n（'); s.p.classList.toggle('long', [...text].length > 16); s.p.hidden = false; s.d.classList.remove('hop'); void s.d.offsetWidth; s.d.classList.add('hop', 'last'); };
    const end = () => { rest = null; groupChips(choices); };
    let k = 0; rest = () => { quiet(); while (k < lines.length) show(lines[k], k++); end(); };
    const step = () => { if (k < lines.length) { show(lines[k], k++); timers.push(setTimeout(step, 950)); } else end(); };
    chips.replaceChildren(); step();
  }
  seats.addEventListener('click', e => { if (rest && !e.target.closest('button')) rest(); });
  function groupChips(choices) {
    chips.replaceChildren();
    for (const c of choices || []) { const b = btn('answer', chips, c, () => tell(c, true)); }
    for (const t of Object.keys(SCENES)) btn('', chips, t, () => tell(t));
  }
  function gather() {
    together = true; turn++; busy = false; sendBtn.disabled = false; lastAi = ''; groupHistory = []; root.classList.add('all'); side.hidden = true; log.hidden = true; group.hidden = false; consent.hidden = true; main.hidden = false;
    form.hidden = note.hidden = !freeGroup(); reportBtn.hidden = true; input.placeholder = 'みんなに話す（60文字まで）'; said.textContent = '5体みんなが返事するよ。タップすると、その子と2人で話せるよ'; said.classList.add('tip');
    perform(HELLO); window.beatPSF?.event('talk_open', 'all', freeGroup() ? 'ai' : 'lines');
  }
  function apart() { together = false; quiet(); rest = null; root.classList.remove('all'); side.hidden = false; log.hidden = false; group.hidden = true; input.placeholder = '60文字まで'; }
  // "Are you an AI?" is never left to the AI: the answer is always yes, and it is written here.
  const HONEST = [[1, 'そうよ。返事はAIが作っているの'], [0, 'ぼくたちのことばを AIが考えてるんだ！'], [4, 'あぐあぐ！（ほんとだよ！）'], [3, '…まちがえることも あるよ。むにゃ'], [2, 'でも おはなしは だいすき♡']];
  const asksAI = t => { t = t.normalize('NFKC'); return /(^|[^a-z])ai([^a-z]|$)|gpt|claude|bot(?![a-z])/i.test(t) || /エーアイ|人工知能|クロード|ロボット|ボット|プログラム|にんげん|人間|中の人|(人|ひと)が(話|はな|返事|へんじ|打|書)/.test(t); };
  const deniesAI = lines => lines.some(l => { const t = l[1].normalize('NFKC'); return /ai|人工知能|ロボット/i.test(t) && /じゃな|ではな|ちが|違/.test(t); });
  function honest(text) {
    said.textContent = text; said.classList.remove('tip'); perform(HONEST);
    groupHistory.push({ role: 'user', text }, { role: 'assistant', text: HONEST.map(l => RELAY[l[0]] + '|' + l[1]).join('\n') }); groupHistory = groupHistory.slice(-6);
  }
  async function tell(raw, answer) {
    const text = String(raw || '').trim().slice(0, MAX); if (!text || busy) return;
    const scene = () => { said.textContent = text; said.classList.remove('tip'); if (SCENES[text]) perform(SCENES[text].say, SCENES[text].ask); else perform(ANSWERS[Math.floor(Math.random() * ANSWERS.length)]); };
    const stopped = screen(text); if (stopped) { input.value = ''; quiet(); rest = null; seat.forEach(s => { s.p.hidden = true; }); said.textContent = stopped; said.classList.add('tip'); return; }
    if (!freeGroup()) { scene(); return; }
    if (asksAI(text)) { input.value = ''; honest(text); return; }
    if (access() !== 'ok') { askConsent(text, tell); return; }
    const mine = ++turn; busy = true; sendBtn.disabled = true; input.value = ''; quiet(); rest = null; chips.replaceChildren();
    said.textContent = text; said.classList.remove('tip'); seat.forEach(s => { s.p.hidden = true; s.d.classList.remove('last', 'hop'); s.d.classList.add('wait'); });
    let r = null; const ask = ++asks % 3 !== 0;   // two times in three, one of them asks something back
    try { r = await call('/functions/v1/cosmii-group', { ask, history: groupHistory.slice(-6), text }, await token()); } catch (e) { if (e.status === 401) set(SESSION, 'null'); }
    if (mine !== turn || !together) return;
    busy = false; sendBtn.disabled = false; seat.forEach(s => s.d.classList.remove('wait'));
    const lines = (r?.status === 'ok' ? r.lines || [] : []).map(l => [RELAY.indexOf(l.who), String(l.text)]).filter(l => l[0] >= 0);
    if (r?.support) { said.textContent = r.support; said.classList.add('tip'); groupChips(); }
    else if (lines.length && deniesAI(lines)) honest(text);
    else if (lines.length) {
      lastAi = lines.map(l => NAMES[l[0]] + '「' + l[1] + '」').join(''); reportBtn.hidden = false; reportBtn.disabled = false; reportBtn.textContent = 'へんな返事を知らせる';
      groupHistory.push({ role: 'user', text }, { role: 'assistant', text: lines.map(l => RELAY[l[0]] + '|' + l[1]).join('\n') }); groupHistory = groupHistory.slice(-6);
      perform(lines, (r.choices || []).slice(0, 3).map(String));
    } else { said.textContent = r?.status === 'daily' ? 'きょうは いっぱい話したね。また明日！（下のボタンでは話せるよ）' : r?.status === 'budget' ? '自由なおはなしは 来月までお休み。下のボタンでは話せるよ' : 'うまく聞こえなかったみたい。もう一回 話してみて'; said.classList.add('tip'); groupChips(); }
    window.beatPSF?.event('talk_send', 'all', lines.length ? 'ok' : String(r?.status || 'error').replace(/[^a-z]/g, '') || 'error');
  }

  let who = 0, busy = false, turn = 0, lastAi = '';
  const history = NAMES.map(() => []);
  const typing = () => AI_ENABLED && access() !== 'no';
  const written = () => { const l = window.cosmiiBond.lines(who); return l[Math.floor(Math.random() * l.length)].replace(/\n/g, ' '); };
  function say(text, me, extra = '') { const p = make('p', (me ? 'me' : 'them') + extra, log, text); log.scrollTop = log.scrollHeight; return p; }
  const tabButtons = NAMES.map((n, i) => { const b = btn('', tabs, '', () => choose(i)); const im = make('img', '', b); im.alt = ''; im.src = SKINS[i].src; return b; });

  function render() {
    const free = typing();
    window.cosmiiWardrobe?.setPortrait(stage, who, 'front', skinImageUrl(who)); nameEl.textContent = NAMES[who] + 'コスミー';
    tabButtons.forEach((b, i) => { b.setAttribute('aria-pressed', String(i === who)); b.setAttribute('aria-label', NAMES[i] + 'コスミーと話す'); });
    form.hidden = !free; note.hidden = !free; reportBtn.hidden = !lastAi;
    chips.replaceChildren(); consent.hidden = true; main.hidden = false;
    if (free) for (const t of CHIPS) btn('', chips, t, () => send(t));
    else btn('', chips, 'もっと話す', () => say(written(), false));
  }
  function choose(i) {
    apart(); sendBtn.disabled = false; who = i; turn++; busy = false; lastAi = ''; log.replaceChildren(); render();
    if (history[i].length) for (const h of history[i]) say(h.text, h.role === 'user'); else say(written(), false);
    window.beatPSF?.event('talk_open', IDS[i], typing() ? 'ai' : 'lines');
  }
  function askConsent(pending, then = send) {
    group.hidden = true; main.hidden = true; consent.hidden = false; const year = consent.querySelector('input'); year.value = '';
    consent.querySelector('button[type=button]').onclick = () => { if (together) gather(); else render(); };
    consent.onsubmit = e => {
      e.preventDefault(); const ok = oldEnough(Number(year.value));
      set(ACCESS, ok ? 'ok' : 'no'); if (together) { gather(); if (ok) then(pending); return; } render();
      if (ok) send(pending); else { say('自由なおはなしは13歳からだよ。でも、いつでも話しかけてね！', false); }
    };
    year.focus();
  }
  async function send(raw) {
    const text = String(raw || '').trim().slice(0, MAX); if (!text || busy || !typing()) return;
    const stopped = screen(text);
    if (stopped) { say(text, true); input.value = ''; say(stopped, false); return; }
    if (access() !== 'ok') { askConsent(text); return; }
    const mine = ++turn, i = who; busy = true; sendBtn.disabled = true; input.value = ''; say(text, true);
    const wait = say('…', false, ' wait'); let reply = '', status = 'error';
    try {
      const r = await call('/functions/v1/cosmii-talk', { color: RELAY[i], level: Math.min(10, window.cosmiiBond.level(i) * 2), lang: 'ja', game: 'dash', history: history[i].slice(-6), text }, await token());
      status = r?.status || 'error'; if (status === 'ok') reply = String(r.reply || '');
    } catch (e) { if (e.status === 401) set(SESSION, 'null'); }
    if (reply) { history[i].push({ role: 'user', text }, { role: 'assistant', text: reply }); history[i] = history[i].slice(-12); }
    if (mine !== turn) return;   // someone else is on screen by now
    busy = false; sendBtn.disabled = false; wait.remove();
    if (reply) { lastAi = reply; reportBtn.hidden = false; reportBtn.disabled = false; reportBtn.textContent = 'へんな返事を知らせる'; say(reply, false); hop(); }
    else say(status === 'daily' ? 'きょうは いっぱい話したね。また明日！' : status === 'budget' ? '自由なおはなしは 来月までお休み。また話そうね。' : 'うまく聞こえなかったみたい。もう一回 話しかけてね。', false);
    window.beatPSF?.event('talk_send', IDS[i], reply ? 'ok' : status.replace(/[^a-z]/g, '') || 'error');
  }
  function hop() { if (window.reducedEffects) return; stage.classList.remove('hop'); void stage.offsetWidth; stage.classList.add('hop'); }
  async function report() {
    if (!lastAi) return; reportBtn.disabled = true;
    try { await call('/rest/v1/rpc/talk_report', { p_color: together ? RELAY[0] : RELAY[who], p_reply: lastAi.slice(0, 200) }, await token()); reportBtn.textContent = '知らせました。ありがとう'; }
    catch { reportBtn.disabled = false; toast('送れませんでした。あとでもう一度ためしてね'); }
  }
  form.onsubmit = e => { e.preventDefault(); (together ? tell : send)(input.value); };
  for (const t of ['keydown', 'keyup']) root.addEventListener(t, e => { if (e.target.tagName === 'INPUT' && e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation(); });   // typing is not jumping

  gameUI.addSection('talk', root);
  function open(i = -1, from = opener) { if (state !== 'menu') return; if (i < 0) gather(); else choose(i < NAMES.length ? i : 0); gameUI.openPanel('talk', 'コスミーとおはなし', from); }
  // The way in: a big button in the middle of the home screen, with the five faces on it.
  const opener = btn('talk-open', document.querySelector('#menu .home-nav') || $('charcol'), '', () => open()); opener.id = 'talkbtn'; opener.setAttribute('aria-label', 'コスミーたちとおはなしする');
  const faces = make('span', 'talk-open-faces', opener); faces.setAttribute('aria-hidden', 'true'); for (let i = 0; i < NAMES.length; i++) { const im = make('img', '', faces); im.alt = ''; im.src = SKINS[i].src; }
  make('b', '', opener, 'おはなし');
  window.cosmiiTalk = { open, screen, oldEnough };
})();
