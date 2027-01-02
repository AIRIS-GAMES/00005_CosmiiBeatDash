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
  const called = window.cosmiiName, room = window.cosmiiRoom;
  const ACCESS = 'cosmii_talk_access_v3', RUN = 'cosmii_talk_run_v1', SESSION = 'cosmii_talk_session_v1', MAX = 60, MIN_AGE = 13;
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
  const forgetBtn = btn('', foot, 'おもいでを わすれてもらう', () => {   // two taps
    if (!forgetBtn.dataset.sure) { forgetBtn.dataset.sure = '1'; forgetBtn.textContent = 'ほんとに わすれる？'; setTimeout(() => { delete forgetBtn.dataset.sure; if (!forgetBtn.disabled) forgetBtn.textContent = 'おもいでを わすれてもらう'; }, 4000); return; }
    window.cosmiiMemory.forget(); called.clear(); room.clear(); forgetBtn.disabled = true; forgetBtn.textContent = 'わすれました'; setTimeout(() => { forgetBtn.disabled = false; forgetBtn.textContent = 'おもいでを わすれてもらう'; }, 3000);
  });
  const consent = make('form', 'talk-consent', root);
  consent.innerHTML = `<b>AIで自由におはなし</b><p>入力した文と直前の会話、コスミーの種類ときずなレベル、ステージを遊んだ記録、やくそく、ボタンで答えた好きなものを、返事を作るために <b>Anthropic（アメリカ）のAI「Claude」</b>へ送ります。このゲームは会話を保存しませんが、Anthropicが不正利用の確認などのため一定の期間保管することがあります。名前・住所・電話番号は入力しないでください。18歳未満の人は、保護者の許可をもらってください。</p><a href="${POLICY}" target="_blank" rel="noopener noreferrer">プライバシーポリシー</a><label>生まれた年（西暦） <input type="number" inputmode="numeric" min="1900" max="2100" required></label><div class="talk-row"><button type="button">やめる</button><button type="submit" class="main">同意して話す</button></div>`;

  // ---------- all five at once ----------
  // Written scenes for the buttons (and for everyone who does not use the AI): who, line. ask: [question buttons, the answers' scene].
  const SCENES = {
    'なにしてるの？': { say: [[0, 'かけっこの作戦会議！'], [3, '…ぼく、寝てたけど…'], [1, 'あら、お茶の時間よ？'], [2, 'わたしは鏡みてた♡'], [4, 'あぐあぐ！（ばらばら！）'], [0, 'きみは どれに入る？']], ask: ['かけっこ', 'お茶', 'おひるね'] },
    'すきなおやつは？': { say: [[3, '…ぜんぶ。むにゃ'], [0, 'はじけるやつ！ パチパチ！'], [2, 'かわいいやつがいい♡'], [1, 'クッキー、やいてあるわよ'], [4, 'あぐ！（ちょうだい！）'], [3, '…きみの分も、たべていい？']], ask: ['いいよ', 'だめ', 'はんぶんこ'] },
    'いっしょに遊ぼう！': { say: [[0, 'まってました！！'], [4, 'あぐあぐ！（やったー！）'], [1, '準備運動、してからね'], [3, '…すわってできる遊びなら…'], [2, 'わたしが勝つのがいいな♡'], [0, 'なにして遊ぶ？']], ask: ['かくれんぼ', 'うたう', 'ダンス'] },
    'きょう つかれた〜': { say: [[1, 'おつかれさま。すわって？'], [3, '…いっしょに ねよ…'], [0, 'ぼくが変な顔する！ 見て！'], [2, 'ふふっ、赤の顔へん♡'], [4, 'あぐ…（よしよし）'], [1, 'あったかいお茶、のむ？']], ask: ['のむ', 'もうねる'] },
    'おすすめの曲は？': { say: [[0, '速いの！ ぜったい速いの！'], [3, '…ねむれる曲…'], [2, 'わたしの出番が多い曲♡'], [1, 'みんな、ばらばらね。ふふ'], [4, 'るるる〜♪（これ！）'], [1, 'あなたは どっちが好き？']], ask: ['はやい曲', 'ゆっくり'] },
  };
  // ---------- 話のモード: what コス組 talks about. Chosen at the top of the chat, remembered. ----------
  // scenes: the buttons. ai: one line for the AI. mix: how often the game comes up by itself. order: how often a しじ is a promise.
  Object.assign(SCENES, {
    'つぎ、どう進む？': { say: [[0, 'どんどん 前へ！！'], [1, 'できた面を HARDで もう一回も いいわよ'], [3, '…やすみながら…'], [4, 'あぐ！（つぎ！）'], [2, 'どっちに する？♡']], ask: ['前へ すすむ', 'HARDに いどむ'] },
    'コツ、おしえて！': { say: [[1, '跳ぶのは、ぶつかる ちょっと前よ'], [0, '曲の「ドン」に あわせろ！'], [3, '…高い所は、長押し…'], [4, 'あぐあぐ！（ながーく！）'], [2, 'どこが むずかしい？']], ask: ['長押し', 'タイミング'] },
    'すきな しかけは？': { say: [[0, 'ダッシュ床！！ びゅーん！'], [3, '…ふわふわの風。らく…'], [2, 'ノリノリロード♡ おどれるもん'], [4, 'あぐあぐ！（ピタッ！）'], [1, 'あなたは どれが好き？']], ask: ['ダッシュ床', 'ノリノリロード', 'ふわふわ風'] },
    'HARDって むずい？': { say: [[0, '速いだけだ！！ いける！'], [1, 'NORMALで 道を おぼえてからね'], [3, '…ぼくは、見る係…'], [4, 'あぐぅ…（はやい…）'], [2, 'いっしょに やってみる？♡']], ask: ['やってみる', 'まだ こわい'] },
    'ごはん なに食べた？': { say: [[3, '…おにぎり。4こ…'], [2, 'えっ、おおくない？'], [3, '…ふつう…'], [0, 'ぼくは カレー！！ 2はい！'], [1, 'あなたは、ちゃんと食べた？']], ask: ['たべた！', 'これから'] },
    'ひまーーー！': { say: [[0, 'ぼくも ひまーーー！！'], [4, 'あぐーーー！（ひまー！）'], [2, 'じゃあ わたしを ほめて？♡'], [3, '…ひまって、さいこう…'], [1, 'しりとりでも する？']], ask: ['しりとり！', 'ぼーっとする'] },
    'やる気が でない': { say: [[3, '…わかる。すごく わかる…'], [1, 'そんな日も あるわ。だいじょうぶ'], [0, '1分だけ やってみる？ だめなら やめよ！'], [4, 'あぐ…（となりに いる）'], [2, 'いまは、どっちの気分？']], ask: ['ちょっと やる', 'きょうは 休む'] },
    '友だちと けんか': { say: [[1, 'それは、つらかったわね'], [4, 'あぐ…（ぎゅっ）'], [2, 'いやだったこと、いって いいよ'], [0, 'ぼくも 黄緑と けんかするぞ。くつで！'], [1, 'いまは、どんな気もち？']], ask: ['かなしい', 'まだ おこってる', 'なかなおりしたい'] },
    'きんちょうする': { say: [[0, 'ぼくも 本番まえは ドキドキだ！'], [1, 'それだけ 大事に思ってるのね'], [3, '…ふぅーって、ながく はく…'], [4, 'あぐ！（ふぅー！）'], [2, 'なにが まってるの？']], ask: ['発表や試合', 'テスト', 'はじめての場所'] },
    'ねむれない…': { say: [[3, '…ぼくに まかせて…'], [1, '画面を暗くして、目をとじてみて'], [4, 'るるる…♪（ねんね…）'], [2, 'ねむれなくても、横になるだけで いいの'], [3, '…いっしょに、よこになる…？']], ask: ['うん、おやすみ', 'もうちょっと 話す'] },
    'なんか もやもや': { say: [[1, 'うまく言えなくても いいのよ'], [3, '…もやもやの日、ぼくも ある…'], [0, '話したくなったら いつでも聞く！'], [4, 'あぐ…（そばに いる）'], [2, '話す？ それとも、気分かえる？']], ask: ['ちょっと 話す', '気分を かえる'] },
    '推しの話！': { say: [[2, 'えっ、わたし以外に 推しが？！'], [0, 'だれだれ？！ おしえろー！！'], [1, '好きなものの話って、いいわね'], [4, 'あぐあぐ！（だれー？）'], [2, 'その推しの、どこが すき？♡']], ask: ['見た目！', '声！', 'ぜんぶ！'] },
    'ペットの話！': { say: [[4, 'あぐあぐ！（もふもふ？）'], [0, 'かけっこ できるやつか？！'], [3, '…いっしょに ねたい…'], [1, '名前は つけてあるの？'], [2, 'どんな子が すき？']], ask: ['いぬ', 'ねこ', 'ちっちゃい子'] },
    '学校・仕事の話': { say: [[1, 'まいにち、えらいわね'], [0, '休み時間が 本番だよな！！'], [3, '…いちばん うしろの席が いい…'], [4, 'あぐ！（がんばってる！）'], [2, 'きょうは どうだった？']], ask: ['たのしかった', 'つかれた', 'ふつう'] },
    'しょうらいの夢': { say: [[0, 'ぼくは 世界一の あそび人！！'], [2, '世界一かわいい わたし♡ もう なってる'], [3, '…世界一 ながい おひるね…'], [1, 'みんなが 元気なら、それが夢よ'], [4, 'あぐ？（きみは？）'], [1, 'どんな夢が すき？']], ask: ['おおきい夢', 'ちいさい夢', 'まだ わからない'] },
  });
  const CARE = [
    [[1, '話してくれて ありがとう'], [4, 'あぐ…（よしよし）'], [3, '…いそがなくて いい…']],
    [[1, 'そう思うの、へんじゃないわ'], [0, 'ぼくは きみの みかただ！'], [2, 'つらい時は、まわりの人にも 話してみてね']],
    [[3, '…うん、うん…'], [2, 'ちゃんと 聞いてるよ'], [1, 'きょうは、自分に やさしくね']],
  ];
  const THEMES = {
    game: { icon: '🎮', name: 'ゲーム', hi: [[0, 'ゲームの話だ！！ まってた！'], [1, 'やくそくも、わすれずにね']], scenes: ['つぎ、どう進む？', 'コツ、おしえて！', 'すきな しかけは？', 'HARDって むずい？'], order: .8, mix: 0,
      ai: '話題はこのリズムゲームが中心。ステージ、ジャンプのコツ、やくそくの話をする。' },
    chat: { icon: '☕', name: '雑談', hi: [[2, 'おしゃべり しよ♡'], [3, '…おやつ、ある…？']], scenes: ['なにしてるの？', 'すきなおやつは？', 'いっしょに遊ぼう！', 'きょう つかれた〜', 'おすすめの曲は？', 'ごはん なに食べた？', 'ひまーーー！'], order: .25, mix: .3,
      ai: 'ふつうの雑談が中心。食べもの、遊び、その日のことなどを気楽に話す。' },
    care: { icon: '🫶', name: '相談', hi: [[1, 'ゆっくりで いいのよ。聞いてるわ'], [4, 'あぐ…（そばに いる）']], scenes: ['やる気が でない', '友だちと けんか', 'きんちょうする', 'ねむれない…', 'なんか もやもや'], order: 0, mix: .15,
      ai: '相談を聞く時間。まず気持ちを受けとめる。ふざけすぎず、決めつけず、せかさない。助言は1体だけが小さく言う。深い悩みなら、信頼できる人に話すこともすすめる。' },
    free: { icon: '✨', name: 'その他', hi: [[0, 'なんの話が したい？！'], [2, 'すきなこと、きかせて♡']], scenes: ['推しの話！', 'ペットの話！', '学校・仕事の話', 'しょうらいの夢'], order: .25, mix: .15,
      ai: '相手が話したい話題に合わせる。相手が出した話題について、興味をもって聞き、広げる。' },
  };
  let theme = THEMES[get('cosmii_talk_theme')] ? get('cosmii_talk_theme') : 'chat';
  const themeBar = make('nav', 'cg-themes'); themeBar.setAttribute('aria-label', '話のモード'); $('panel-close').before(themeBar);
  for (const k of Object.keys(THEMES)) { const b = btn('', themeBar, `${THEMES[k].icon} ${THEMES[k].name}`, () => setTheme(k)); b.dataset.theme = k; }
  const drawTheme = () => { for (const b of themeBar.children) b.setAttribute('aria-pressed', String(b.dataset.theme === theme)); };
  function setTheme(k) {
    if (busy || k === theme || !root.classList.contains('chat') || !together) return; const T = THEMES[k]; theme = k; set('cosmii_talk_theme', k); drawTheme(); said2 = 0; closeBook(true); nameForm.hidden = true; form.hidden = note.hidden = !freeGroup(); consent.hidden = true;
    input.placeholder = k === 'free' ? '話したいことを 書いてね（60文字まで）' : 'みんなに話す（60文字まで）'; title(`${T.icon} ${T.name}モード`); noHail = true; perform(T.hi); window.beatPSF?.event('talk_theme', k, 'chosen');
  }
  /** now and then one of them turns to the game by itself */
  function gameLine() { const n = stageName(nextStage()); return [[0, `そういえば、${n} いけそう？！`], [1, 'あとで 1曲、気分てんかんに どう？'], [2, 'また 走るとこ 見せてね♡'], [3, '…ゲームは、ねころんで見る…'], [4, 'あぐあぐ！（はしる？）']][Math.floor(Math.random() * 5)]; }
  const mixed = () => Math.random() < THEMES[theme].mix;
  /** for the AI: the mode, as the last exchange before the player's words */
  const themeNote = () => [{ role: 'user', text: `（話のモード: ${THEMES[theme].name}。${THEMES[theme].ai}${theme === 'game' ? '' : mixed() ? 'この返事では、1体だけが少しゲームの話をまぜる。' : 'この返事では、ゲームの話はしない。'}）` }, { role: 'assistant', text: 'red|わかった！\nblue|わかったわ\npink|はーい♡\ngreen|…うん\npurpule|あぐあぐ！（はい！）' }];
  const ANSWERS = [
    [[0, 'おっ、いいね！！'], [4, 'あぐあぐ！（いいね！）'], [2, 'わたしも そう思ってた♡'], [3, '…ほんとかなぁ…むにゃ'], [1, 'じゃあ、それにしましょ']],
    [[1, 'すてきな えらび方ね'], [0, 'ぼくも それにする！'], [3, '…ぼくは、おやつ…'], [2, 'それ、おやつじゃないよ？'], [4, 'あぐーっ！（わらった！）']],
    [[2, 'センスいいじゃない♡'], [3, '…ふぁ。さんせい…'], [0, '決まり！ しゅっぱつ！'], [1, 'まって、あか。くつ、ぎゃく'], [4, 'あぐあぐ！（ぎゃく！）']],
  ];
  // ---------- the last run: what just happened in the game comes up in the talk ----------
  let run = null, cheer = null; try { run = JSON.parse(get(RUN) || 'null'); } catch {}
  const fresh = () => run && !run.told && Number.isInteger(run.i) && STAGES[run.i] && Date.now() - run.at < 12 * 3600e3;
  const stageName = i => i >= NSTAGE ? 'デイリー' : 'ステージ' + (i + 1);
  function onRun(r) { run = { ...r, at: Date.now(), told: false }; set(RUN, JSON.stringify(run)); tease(); }
  const runText = r => `（さっき遊んだ結果）${stageName(r.i)}${r.hard ? 'のHARD' : ''}を${r.clear ? `クリアしたよ。ランク${r.rank}${r.best ? '、自己ベスト更新' : ''}` : `${r.pct}%のところで失敗したよ`}`;
  function runScene(r) {
    if (r.clear && r.rank === 'S') return { say: [[0, 'Sランク！？ すっげー！'], [1, 'ちゃんと見てたわよ。きれいだった'], [4, 'あぐーっ！（きらきら！）'], [3, '…ぼく、手に汗かいた。ふぁ'], [2, 'どうやったの？ おしえて♡']], ask: ['練習した！', 'たまたま'] };
    if (r.clear) return { say: [[1, 'クリア おめでとう'], [0, 'やったー！ 見てたぞ！'], [3, r.best ? '…ベスト更新。すごい…' : '…ゴールのとこ、かっこよかった'], [4, 'あぐあぐ！（ぱちぱち！）'], [2, 'いちばん むずかしかったの、どこ？']], ask: ['はじめのほう', 'おわりのほう'] };
    if (r.pct >= 75) return { say: [[0, 'あと ちょっとだったー！'], [2, `${r.pct}%だよ？ ほぼゴール♡`], [1, 'おしかったわね。お水、のんで？'], [4, 'あぐあぐ！（もういっかい！）'], [3, '…つぎ、いけるよ。やる？']], ask: ['やる！', 'ちょっと休む'] };
    return { say: [[1, 'あそこ、手ごわいわよね'], [0, 'ぼくも そこで ころんだ！'], [3, '…ころんでも、起きればいい…'], [4, 'あぐ…（よしよし）'], [2, 'どこが いやだった？']], ask: ['速いところ', 'ジャンプ'] };
  }
  const CHEER = ['いっしょに 走ろう！', '深呼吸してね。いけるわ', 'わたしが 見ててあげる♡', '…ゴールで、まってる…', 'あぐあぐ！（いけー！）'];
  /** every exchange: the daily mission, the bond, and a cheer before the next run */
  function talked(list) {
    said2++;
    mission('talk3', 1); missionSave(); window.cosmiiBond.talked(list);
    const i = list[Math.floor(Math.random() * list.length)]; cheer = { img: SKINS[i].src, text: called.hail(i, CHEER[i]), i: null }; tease();
  }
  function takeCheer(stage) { if (!cheer || (cheer.i !== null && cheer.i !== stage)) { cheer = null; return null; } cheer.i = stage; return cheer; }
  /** the stage the talk leads back to: the one just missed, or the next one */
  function nextStage() {
    if (run && !run.clear && run.i < NSTAGE) return run.i;
    for (let i = 0; i < NSTAGE; i++) if (unlocked(i) && best(i) < 100) return i;
    return run && run.i < NSTAGE ? run.i : 0;
  }
  function play() { const i = nextStage(); gameUI.closePanel(); window.fromStageSelect = true; selectStage(i); }
  const friends = window.cosmiiPromise, memory = window.cosmiiMemory;
  // ---------- なまえ (cosmii-friends.js). The name is put in only when a line is shown: what goes to the AI never holds it. ----------
  const nameForm = make('form', 'talk-name-form', main), nameInput = make('input', '', nameForm), nameOk = make('button', '', nameForm, 'これで よんで！'); nameForm.hidden = true;
  form.before(nameForm); Object.assign(nameInput, { type: 'text', maxLength: 16, autocomplete: 'off', enterKeyHint: 'done', placeholder: `よびな（${called.MAX}文字まで）` }); nameInput.setAttribute('aria-label', 'よんでほしい名前'); nameOk.type = 'submit';
  const naming = on => { nameForm.hidden = !on; form.hidden = on || !freeGroup(); };
  function askName() {
    if (!together || !root.classList.contains('chat')) gather(true);
    naming(true); nameInput.value = called.get(); title('✏️ なんて よばれたい？', 'ニックネームでね。本名や学校は書かないで。この端末の中だけに のこるよ');
    perform(called.get() ? [[2, 'よびなを かえるの？♡'], [1, 'どんなのに するのかしら']] : [[2, 'ねえ、なんて よんだら いい？'], [0, 'なまえで よびたい！！'], [4, 'あぐ？（なまえ？）']], [['あとで', () => { naming(false); title('いつでも おしえてね'); groupChips(); }]]);
  }
  nameForm.onsubmit = e => {
    e.preventDefault(); const c = called.set(nameInput.value); if (!c.name) { title(c.why); nameInput.focus(); return; } nameInput.blur(); named(c.name);
  };
  function named(n) {
    naming(false); title(`✏️ ${n}`, 'これから こう よぶね'); noHail = true;
    perform([[0, `${n}！！ いい なまえ！`], [1, `${n}、ね。おぼえたわ`], [2, `${n}♡ にあってる♡`], [3, `…${n}…。うん、すき…`], [4, `あぐあぐ！（${n}！）`]]); talked([0, 1, 2, 3, 4]);
  }
  /** said about the name while typing: answered here, not by the AI. Returns the five lines, or true when it was set. */
  function aboutName(text) {
    const t = text.normalize('NFC').trim(), m = t.match(/^(?:(?:わたし|私|ぼく|僕|おれ|俺)(?:の(?:名前|なまえ))?(?:は|、))?(.{1,8}?)(?:って|と)(?:よんで|呼んで)/);
    if (m && called.check(m[1]).name) return { set: m[1] };
    if (/(わたし|私|ぼく|僕|おれ|俺)の(名前|なまえ|よびな|呼び名)/.test(t) || /(名前|なまえ)(で|を)?(よんで|呼んで|おぼえて|覚えて)/.test(t)) return { ask: true };
    return null;
  }
  const sayName = n => [[0, `${n}！ だろ？！`], [1, `${n}よ。ちゃんと おぼえてるわ`], [2, `${n}♡ わすれないよ♡`], [3, `…${n}…。ねてても いえる…`], [4, `あぐあぐ！（${n}！）`]];
  let noHail = false;
  const known = said => { const f = memory.facts(); return f ? [{ role: 'user', text: f, hidden: true }, { role: 'assistant', text: said }] : []; };
  // ---------- やくそく: a wish for the game (cosmii-friends.js) ----------
  const OK = ['よし！ きまり！！', 'ゆびきり、ね', 'ぜったいだよ♡', '…うれしい。まってる…', 'あぐあぐ！（やくそく！）'];
  // Every line goes to both looks: the group chat (cosmii-room.js) and the stage with the five (あつまる).
  const title = (head, small) => { said.textContent = head; if (small) make('small', '', said, small); said.classList.remove('tip'); room.sys(head, small); };
  const mySay = (text, keep = true) => { said.textContent = text; said.classList.remove('tip'); room.me(text, keep); };
  let passing = false;   // true: the next lines are not stored (an AI reply, or the answer to typed text)
  function askWish(who, not) {
    const o = friends.offer(nextStage(), who ?? undefined, not), others = [0, 1, 2, 3, 4].filter(i => i !== o.who), a = others[Math.floor(Math.random() * 4)];
    title(`🤝 ${NAMES[o.who]}の おねがい：${o.text}`, o.soft ? 'まもると きずなが ぐんと アップ' : `まもると +${friends.COINS}コイン・スタンプ・きずな`);
    perform([[o.who, o.line], [a, ['おっ、やくそく？！', 'あら、すてきね', 'わたしも 見てるね♡', '…がんばれ…', 'あぐ！（やくそく？）'][a]]], [['やくそく！', () => { if (friends.accept(o)) made(o); else groupChips(); }, 'yes'], ['べつのがいい', () => askWish(o.who, o.kind)], ['またこんど', () => { mySay('いいよ。またこんどね'); groupChips(); }]]);
  }
  function made(o) { const n = friends.free().length; title(`🤝 やくそく：${o.text}`, n ? `あと${n}体と やくそくできるよ` : '5体みんなと やくそく中！'); perform([[o.who, OK[o.who]]]); talked([o.who]); }
  const stampText = n => '●'.repeat(n) + '○'.repeat(friends.STAMPS - n);
  function thank(t) {
    const n = t.all.length; title(`🤝 やくそく${n > 1 ? n + 'つ' : ''} たっせい！${t.coins ? ` +${t.coins}コイン` : ' きずなアップ'}`, t.ticket ? '🎟 スタンプが3つ！ ガチャチケット +1' : `スタンプ ${stampText(friends.stamps())}　3つで ガチャチケット`);
    const rest = [[0, 'すっげー！！ ほんとに やった！'], [1, 'えらいわ。おいわい しましょ'], [2, 'さすが、わたしの なかま♡'], [3, '…ごほうび、おいしい？'], [4, 'あぐあぐ！（わーい！）']].filter(l => !t.lines.some(x => x[0] === l[0]));
    const news = friends.book().find(b => b.unread), c = []; if (t.ticket) c.push(['🎟 ガチャを まわす', () => { gameUI.closePanel(); window.cosmiiCapsule.openMachine(); }, 'yes']); if (news) c.push([`💌 ${NAMES[news.who]}から 話があるって`, () => tellStory(news.who), 'yes']);
    perform([...t.lines, ...rest], c.length ? c : null);
  }
  // ---------- やくそく帳 ----------
  const bookBox = make('section', 'tg-book'); bookBox.hidden = true;
  function openBook() {
    quiet(); rest = null; treat = null; bookBox.replaceChildren(); const head = make('header', '', bookBox); make('b', '', head, 'やくそく帳'); make('small', '', head, `スタンプ ${stampText(friends.stamps())}　3つで ガチャチケット`); btn('', head, 'もどる', closeBook);
    const row = make('div', 'tg-cards', bookBox);
    for (const k of friends.book()) {
      const c = make('article', '', row); c.dataset.who = IDS[k.who]; const im = make('img', '', c); im.src = SKINS[k.who].src; im.alt = '';
      make('b', '', c, k.title); make('small', '', c, `まもった ${k.kept}回・♥${window.cosmiiBond.level(k.who)}`);
      const st = make('div', 'tg-stories', c); friends.STEPS.forEach((n, j) => { const open = j < k.stories, b = btn(open ? 'open' : '', st, open ? '💌' : '🔒', () => tellStory(k.who, j)); b.disabled = !open; b.setAttribute('aria-label', open ? `${NAMES[k.who]}の話 ${j + 1}` : `あと${n - k.kept}回で ひらく`); });
      make('small', 'next', c, k.next ? `あと${k.next}回で つぎの話` : 'ぜんぶ きいたよ♡');
      if (k.now) { make('p', '', c, `${friends.describe(k.now)}${k.now.n > 1 ? ` ${k.now.v}/${k.now.n}` : ''}`); btn('drop', c, 'やめておく', () => { friends.drop(k.who); openBook(); }); }
      else btn('ask', c, '🤝 おねがいを きく', () => { closeBook(true); askWish(k.who); });
    }
    group.hidden = true; main.hidden = true; room.el.hidden = true; bookBox.hidden = false;
  }
  function closeBook(silent) { bookBox.hidden = true; group.hidden = false; main.hidden = false; room.el.hidden = false; if (silent !== true) groupChips(); }
  function tellStory(who, n) { const l = friends.story(who, n); if (!l) return; closeBook(true); title(`💌 ${NAMES[who]}コスミーの はなし`); noHail = true; perform(l.map(t => [who, t]), [['ありがとう', () => { mySay('ありがとう'); perform([[who, ['へへっ！ こっちこそ！', 'こちらこそ、ありがとう', 'どういたしまして♡', '…うん。…むにゃ', 'あぐあぐ！（えへへ！）'][who]]]); talked([who]); }]], 1900); }
  // ---------- さわる: a tap pokes, holding strokes, and there are snacks ----------
  const POKE = [
    [['わっ！ なんだなんだ？', 'つんつん？ やるなー！', 'おっ、あそぶ？！'], ['あはは！ くすぐったい！', 'やめ…もっとやれ！！'], ['目が まわる〜〜！', 'もう まいった！ こうさん！']],
    [['あら、なあに？', 'ふふ、呼んだ？', 'どうしたの？'], ['もう、いたずらっこね', 'くすぐったいわ、ふふっ'], ['こらっ。…でも、かわいい', '髪が みだれちゃうでしょ？']],
    [['なあに？♡', 'かわいくて さわっちゃう？', 'きゃっ♡'], ['ほっぺは だめ〜！', 'もう！ 高いんだからね？♡'], ['いや！ …うそ。もっと♡', 'わたしのこと 好きすぎ♡']],
    [['…ん？', '…ふぁ。なに…？', '…おきてる。たぶん'], ['…ぷに、ってした…', '…おやつかと おもった…'], ['…ぼく、おもち じゃないよ…', '…もう すきにして…むにゃ']],
    [['あぐ？（なあに？）', 'あぐっ！（きゃっ！）', 'あぐあぐ！（もっと！）'], ['あぐぐぐ！（くすぐったい！）', 'きゃっきゃ！（たのしい！）'], ['あぐーーっ！（つかまえた！）', 'あぐ…（めが まわる…）']],
  ];
  const PAT = [['へへ…あったかい', 'これ、力が わいてくる！'], ['…ありがとう。おちつくわ', 'たまには いいわね、こういうの'], ['もっと♡ やめないで♡', 'えへへ、とろけちゃう♡'], ['…すぅ…すぅ…', '…そこ、そこ…しあわせ…'], ['あぐ〜…（すき〜…）', 'るる…（ねむい…）']];
  const TREATS = [['🍬', 'キャンディ', 10, 0], ['🍪', 'クッキー', 10, 1], ['🍰', 'ケーキ', 20, 2], ['🍙', 'おにぎり', 10, 3], ['🍮', 'プリン', 20, 4]];
  const YUM = [['はじけたー！！ 最高！！', 'うまい！ はんぶんこする？'], ['まあ、わたしの大好物よ', 'おいしいわ。ごちそうさま'], ['ケーキ！！ だいすき♡♡', 'おいしい♡ もうひとくち♡'], ['…！！ おにぎり…！！', '…もぐもぐ。…おかわり…'], ['あぐーっ！！（プリン！！）', 'あぐあぐ！（おいしい！）']];
  let treat = null, pokes = [0, 0, 0, 0, 0], pokeAt = 0;
  /** one of them reacts; whatever was being said stops */
  function react(i, text, hands) {
    quiet(); rest = null; seat.forEach((s, k) => { s.d.classList.remove('wait', 'last', 'hop'); if (k !== i) s.p.hidden = true; });
    const s = seat[i]; text = Math.random() < .25 ? called.hail(i, text) : text; s.p.textContent = text.replace(/(.)（/, '$1\n（'); s.p.classList.toggle('long', [...text].length > 16); s.p.hidden = false; void s.d.offsetWidth; s.d.classList.add('last'); if (!hands) s.d.classList.add('hop');
    if (!chips.children.length || chips.dataset.two !== String(i)) groupChips(null, i);
  }
  function float(i, ch, n = 1) { if (window.reducedEffects) n = 1; for (let k = 0; k < n; k++) { const e = make('span', 'tg-float', seat[i].d, ch); e.style.left = 30 + Math.random() * 40 + '%'; e.style.animationDelay = k * 90 + 'ms'; setTimeout(() => e.remove(), 1100 + k * 90); } }
  const one = a => a[Math.floor(Math.random() * a.length)];
  function poke(i) {
    if (busy) return; if (treat) { feed(i); return; }
    const now = performance.now(); if (now - pokeAt > 4000) pokes = [0, 0, 0, 0, 0]; pokeAt = now; const n = ++pokes[i];
    react(i, one(POKE[i][n >= 9 ? 2 : n >= 4 ? 1 : 0])); seat[i].d.classList.toggle('dizzy', n >= 9); if (n === 9) float(i, '💫', 3); if (navigator.vibrate) try { navigator.vibrate(12); } catch {}
    friends.event('poke' + i, 1);
  }
  let patted = [0, 0, 0, 0, 0];
  function pat(i, beat) {
    if (busy) return; if (beat === 1) { react(i, one(PAT[i]), true); seat[i].d.classList.add('pat'); window.cosmiiWardrobe?.setPortrait(seat[i].im, i, 'hands', `Asset/world/cast-neon/${IDS[i]}-hands.png`); }
    float(i, '♥'); patted[i]++; memory.patted(i); if (patted[i] % 10 === 5) window.cosmiiBond.talked([i]); friends.event('pat' + i, 1);
  }
  function patEnd(i) { seat[i].d.classList.remove('pat'); dress(i); }
  const dress = i => { const im = seat[i].im; if (window.cosmiiWardrobe) window.cosmiiWardrobe.setPortrait(im, i, 'front', skinImageUrl(i)); else im.src = SKINS[i].src; };
  function snacks() {
    if (busy) return; quiet(); rest = null; treat = null; title('🍪 どのおやつにする？', `もっているコイン ${totalCoins().toLocaleString()}`); chips.replaceChildren();
    TREATS.forEach(t => { const b = btn('answer', chips, `${t[0]} ${t[1]} ${t[2]}`, () => { treat = t; title(`${t[0]} だれに あげる？`, 'コスミーを タップしてね'); seat.forEach(s => { s.p.hidden = true; s.d.classList.add('pick'); }); chips.replaceChildren(); btn('', chips, 'やめる', () => { stopTreat(); title('また こんどね'); groupChips(); }); }); b.disabled = totalCoins() < t[2]; });
    btn('', chips, 'もどる', () => { title('いつでも あげてね'); groupChips(); });
  }
  function stopTreat() { treat = null; seat.forEach(s => s.d.classList.remove('pick')); }
  function feed(i) {
    const t = treat; stopTreat(); if (totalCoins() < t[2]) { title('コインが たりないみたい'); groupChips(); return; }
    addCoins(-t[2]); gaCoins('Sink', t[2], 'Snack', IDS[i]); const fav = t[3] === i, g = window.cosmiiBond.gain(i, fav ? 6 : 3, 'snack');
    title(`${t[0]} ${NAMES[i]}に ${t[1]}を あげたよ`, fav ? '♥ だいこうぶつ だった！' : g.up ? `きずな レベル${g.after}！` : null); groupChips(null, i); float(i, t[0]); setTimeout(() => float(i, '♥', fav ? 6 : 2), 350);
    react(i, YUM[i][fav ? 0 : 1]); friends.event('treat', 1); friends.event('treat' + i, 1); refreshMenu();
  }
  const HELLO = [[0, 'きた！ みんな、きたよー！'], [1, 'いらっしゃい。待ってたわ'], [2, '今日のわたし、どう？♡'], [3, '…ふぁ。…おはよ…'], [4, 'あぐあぐ！（やっほ！）']];
  root.append(room.el); const group = make('section', 'talk-group', root); group.hidden = true;
  const said = make('p', 'tg-me', group), seats = make('div', 'tg-seats', group);
  const seat = NAMES.map((n, i) => { const d = make('div', 'tg-seat', seats); d.dataset.who = IDS[i]; const p = make('p', '', d); p.hidden = true; const b = btn('', d, '', null); b.setAttribute('aria-label', n + 'コスミーを つつく（長押しで なでる）'); const im = make('img', '', b); im.alt = ''; im.draggable = false; im.src = SKINS[i].src;
    const mark = btn('tg-mark', d, '', () => { if (busy) return; stopTreat(); if (friends.of(i)) remind(i); else askWish(i); });
    // A short press pokes; holding (or rubbing) strokes until the finger lifts.
    let timer = 0, beat = 0, down = false, x = 0, y = 0, moved = 0; const start = () => { if (timer || beat) return; beat = 0; const go = () => { pat(i, ++beat); timer = setTimeout(go, 330); }; go(); };
    const end = ok => { if (!down) return; down = false; clearTimeout(timer); timer = 0; if (beat) { beat = 0; patEnd(i); } else if (ok) poke(i); };
    b.addEventListener('pointerdown', e => { if (e.button) return; down = true; beat = moved = 0; x = e.clientX; y = e.clientY; try { b.setPointerCapture(e.pointerId); } catch {} if (!treat && !busy) timer = setTimeout(() => { timer = 0; start(); }, 380); });
    b.addEventListener('pointermove', e => { if (!down || treat || busy) return; moved += Math.hypot(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; if (moved > 60 && !beat) { clearTimeout(timer); timer = 0; start(); } });
    b.addEventListener('pointerup', () => end(true)); b.addEventListener('pointercancel', () => end(false)); b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('click', e => { if (e.detail === 0) poke(i); });   // keyboard
    return { d, p, im, mark, n: 0 }; });
  const marks = () => seat.forEach((s, i) => { const p = friends.of(i), t = p ? (p.n > 1 ? `${p.v}/${p.n}` : '🤝') : '！'; if (s.mark.textContent !== t) s.mark.textContent = t; s.mark.classList.toggle('on', !!p); s.mark.setAttribute('aria-label', NAMES[i] + (p ? 'との やくそくを 見る' : 'の おねがいを きく')); });
  friends.onChange(marks);
  seats.setAttribute('role', 'log'); seats.setAttribute('aria-live', 'polite');
  const everyone = btn('talk-all', side, '', () => gather()); for (let i = 0; i < NAMES.length; i++) { const im = make('img', '', everyone); im.alt = ''; im.src = SKINS[i].src; } make('span', '', everyone, 'みんなで話す');
  let together = false, asks = 0, groupHistory = [], timers = [];
  const quiet = () => { timers.forEach(clearTimeout); timers = []; };
  const freeGroup = () => GROUP_AI && typing();
  // One after another, like friends talking over each other; a tap on the seats shows the rest at once.
  let rest = null;
  function perform(lines, choices, pace = 950) {
    stopTreat(); marks(); const hail = !noHail && lines.length && Math.random() < .4; noHail = false; if (hail) lines = [[lines[0][0], called.hail(...lines[0])], ...lines.slice(1)];
    const keep = !passing; passing = false; quiet(); seat.forEach(s => { s.p.hidden = true; s.d.classList.remove('hop', 'wait', 'last'); });
    const show = ([i, text]) => { bubble(i, text); room.cos(i, text, keep); };
    const end = () => { rest = null; room.stopTyping(); groupChips(choices); if (!choices?.length) maybeOrder(); };
    let k = 0; rest = () => { quiet(); while (k < lines.length) show(lines[k++]); end(); };
    const step = () => { if (k >= lines.length) { end(); return; } show(lines[k++]); if (k < lines.length) { const w = lines[k][0]; timers.push(setTimeout(() => room.typing(w), 260)); } timers.push(setTimeout(step, pace)); };
    chips.replaceChildren(); step();
  }
  function bubble(i, text) { const s = seat[i]; seat.forEach(o => o.d.classList.remove('last')); s.p.textContent = text.replace(/(.)（/, '$1\n（'); s.p.classList.toggle('long', [...text].length > 16); s.p.hidden = false; s.d.classList.remove('hop'); void s.d.offsetWidth; s.d.classList.add('hop', 'last'); }
  // ---------- しじ: an order from one of them, now and then or when asked for ----------
  let said2 = 0, greeted = 0;
  const waiting = () => together && !busy && !rest && nameForm.hidden && bookBox.hidden && root.isConnected && $('ui-panel')?.hidden === false && state === 'menu';
  function maybeOrder() { if (!room.auto || !root.classList.contains('chat') || said2 < 2 || theme === 'care') return; timers.push(setTimeout(() => { if (waiting()) { said2 = 0; giveOrder(); } }, 1500)); }
  /** half of them are wishes for the game, half are played right here */
  function giveOrder(o) {
    if (busy) return; if (!root.classList.contains('chat')) gather(true);
    if (!o && friends.canAsk() && Math.random() < THEMES[theme].order) { askWish(); return; }
    o ||= room.order(); said.textContent = '📣 しじ'; said.classList.remove('tip'); perform([[o.w, o.ask]], [['やる！', () => { mySay('やる！'); playOrder(o); }, 'yes'], ['あとで', () => { mySay('あとで'); perform([[o.w, ['えーーっ！ つぎは やれよ！！', 'いいわよ。またね', 'もう♡ つぎは ぜったいね', '…うん。ぼくも あとで…', 'あぐ…（またね…）'][o.w]]]); }]]);
  }
  function playOrder(o) {
    quiet(); rest = null; chips.replaceChildren(); btn('', chips, 'やめる', () => { card.querySelectorAll('button').forEach(b => { b.disabled = true; }); card.remove(); room.sys('しじを やめました'); groupChips(); });
    o.run({ done: l => { talked([o.w]); window.cosmiiBond.gain(o.w, 2, 'order'); window.beatPSF?.event('order', o.id, 'done'); perform(l); },
      again: (l, x) => perform(l, [['もう1回！', () => { mySay('もう1回！'); playOrder(x); }, 'yes'], ['おしまい', () => { mySay('おしまい'); groupChips(); }]]) });
    const card = room.el.lastElementChild; room.down();
  }
  function stickers() {
    if (busy) return; quiet(); rest = null; chips.replaceChildren();
    room.STICKERS.forEach((x, id) => { const b = btn('cg-send', chips, '', () => { room.me('', true, id); said.textContent = x[1]; const w = x[0], others = [0, 1, 2, 3, 4].filter(i => i !== w), a = others[Math.floor(Math.random() * 4)]; perform([[w, ['ぼくの スタンプだ！！', 'あら、わたしね', 'わたしを えらぶなんて♡', '…ぼくだ…', 'あぐ！（ぼく！）'][w]], [a, ['ぼくのも つかって！！', 'かわいいわね', 'わたしのほうが かわいいもん♡', '…いいスタンプ…', 'あぐあぐ！（かわいい！）'][a]]]); talked([0, 1, 2, 3, 4]); }); b.append(room.sticker(id)); b.setAttribute('aria-label', 'スタンプ ' + x[1]); });
    btn('', chips, 'もどる', () => groupChips());
  }
  /** two places with a door each on the home screen. chat: コス組, the group chat. touch: ふれあい, the five to poke, stroke and feed. */
  function look(chat) { root.classList.toggle('chat', chat); root.classList.toggle('touch', !chat); room.on = chat; $('ui-panel').classList.toggle('touch-place', !chat); $('ui-panel').classList.toggle('chat-place', chat); drawTheme(); if (chat) room.show(); }
  room.onTap(i => { if (together && !busy && !rest && nameForm.hidden) groupChips(null, i); });
  seats.addEventListener('click', e => { if (rest && !e.target.closest('button')) rest(); });
  room.el.addEventListener('click', e => { if (rest && !e.target.closest('button')) rest(); });
  function groupChips(choices, two) {
    chips.replaceChildren(); chips.dataset.two = two ?? '';
    for (const c of choices || []) Array.isArray(c) ? btn('answer' + (c[2] ? ' ' + c[2] : ''), chips, c[0], c[1]) : btn('answer', chips, c, () => { memory.heard(c); tell(c, true); });
    const chat = root.classList.contains('chat');
    if (two != null) { btn('two', chips, `💬 ${NAMES[two]}と2人で話す`, () => choose(two)); }
    const wishes = (choices || []).some(Array.isArray), news = friends.book().find(b => b.unread);
    if (news && !wishes) btn('answer yes', chips, `💌 ${NAMES[news.who]}の話`, () => tellStory(news.who));
    const promise = () => { if (friends.canAsk() && !wishes) btn('promise', chips, '🤝 やくそく', () => askWish()); }, scenes = () => { for (const t of THEMES[theme].scenes) btn('', chips, t, () => tell(t, true)); };
    const go = () => { const again = run && !run.clear && run.i < NSTAGE; btn('go', chips, `▶ ${stageName(nextStage())}${again ? 'に もう一回' : 'であそぶ'}`, play); };
    if (!chat) { promise(); go(); btn('tool', chips, '🍪 おやつ', snacks); btn('tool', chips, '📖 やくそく帳', openBook); return; }
    if (theme === 'game') { go(); promise(); } else scenes();
    if (theme !== 'care') btn('order', chips, '📣 しじ', () => giveOrder());
    if (theme === 'game') scenes();
    btn('tool', chips, '😊 スタンプ', stickers); btn(called.get() ? 'tool' : 'promise', chips, called.get() ? '✏️ よびな' : '✏️ なまえ', askName);
    if (theme !== 'game' && theme !== 'care') { promise(); go(); } else if (theme === 'care') go();
  }
  function remind(i) {
    const p = friends.of(i); if (!p) return; title(`🤝 やくそく：${friends.describe(p)}`, p.n > 1 ? `いま ${p.v}/${p.n}` : null);
    perform([[i, ['わすれてないよな？！', 'いそがなくて いいのよ', 'まってるからね♡', '…いつでも いいよ…', 'あぐ？（まだ？）'][i]]], [['がんばる！', () => { mySay('がんばる！'); perform([[i, OK[i]]]); }], ['やめておく', () => { friends.drop(i); mySay('やめておく'); perform([[i, ['おっけー！ またな！', 'いいのよ。また こんどね', 'しょうがないなぁ♡', '…うん。おひるね しよ…', 'あぐ！（またね！）'][i]]]); }]]);
  }
  const TOUCH_HI = [[[0, 'きた！ あそぼう！'], [4, 'あぐあぐ！（なでて！）']], [[2, 'なでて いいよ？♡'], [3, '…ぼくは、おやつが いい…']], [[1, 'いらっしゃい。ゆっくりしてね'], [0, 'つんつん しても いいぞ！']], [[3, '…ふぁ。ここ、あったかい…'], [2, 'となり、あいてるよ♡']]];
  function gather(asking, touch = false) {
    together = true; turn++; busy = false; sendBtn.disabled = false; lastAi = ''; groupHistory = []; root.classList.add('all'); side.hidden = true; log.hidden = true; group.hidden = false; consent.hidden = true; main.hidden = false;
    form.hidden = note.hidden = !freeGroup(); nameForm.hidden = true; reportBtn.hidden = true; input.placeholder = theme === 'free' ? '話したいことを 書いてね（60文字まで）' : 'みんなに話す（60文字まで）'; said.textContent = 'つついたり、なでたり できるよ。「！」は おねがいの しるし'; room.stopTyping(); room.el.hidden = false; look(!touch); bookBox.hidden = true; for (let i = 0; i < NAMES.length; i++) dress(i); stopTreat(); said.classList.add('tip');
    forgetBtn.hidden = touch;
    $('panel-title').textContent = touch ? 'ふれあい' : 'コス組（6）';
    if (touch) {
      form.hidden = note.hidden = true; const t = friends.takeThanks(); tease(); if (t) thank(t); else perform(TOUCH_HI[Math.floor(Math.random() * TOUCH_HI.length)]);
      window.beatPSF?.event('talk_open', 'touch', 'lines'); return;
    }
    if (asking === true) return; const news = room.readAll(); tease(); const thanks = friends.takeThanks(), mem = memory.recall();
    if (thanks) { if (run) { run.told = true; set(RUN, JSON.stringify(run)); } tease(); groupHistory = known('red|やったー！\nblue|やくそく、守ってくれたのね\npink|だいすき♡\ngreen|…うれしい\npurpule|あぐあぐ！（ありがと！）'); thank(thanks); }
    else if (fresh()) {   // they saw the last run; the AI gets it as the start of the talk
      const s = runScene(run); title((run.clear ? '★ ' : '') + stageName(run.i) + (run.hard ? ' HARD' : '') + (run.clear ? ` クリア！ ランク${run.rank}` : ` ${run.pct}%`));
      groupHistory = [{ role: 'user', text: runText(run) + memory.facts() }, { role: 'assistant', text: s.say.map(l => RELAY[l[0]] + '|' + l[1]).join('\n') }];
      run.told = true; set(RUN, JSON.stringify(run)); tease(); perform(s.say, s.ask);
    } else if (news) { said.textContent = 'コス組'; groupHistory = known(HELLO.map(l => RELAY[l[0]] + '|' + l[1]).join('\n')); perform([[[0, 'おっ、きた！！ よんだ？！'], [1, 'ふふ、ぜんぶ 読んだ？'], [2, 'きみも なにか いって♡']][Math.floor(Math.random() * 3)]], ['よんだよ！', 'なかよしだね']); }
    else if (!mem && called.wantsName()) { groupHistory = known(HELLO.map(l => RELAY[l[0]] + '|' + l[1]).join('\n')); called.askedName(); askName(); }
    else {
      const lines = mem?.say || HELLO; groupHistory = known(lines.slice(0, 5).map(l => RELAY[l[0]] + '|' + l[1]).join('\n'));
      const again = !mem && root.classList.contains('chat') && Date.now() - greeted < 600e3; greeted = Date.now(); if (again) { groupChips(); window.beatPSF?.event('talk_open', 'all', 'again'); return; }   // back within ten minutes: no second hello
      if (mem) title('💭 おもいで'); const n = called.get(); if (!mem && n) { noHail = true; perform([[0, called.hail(0, 'おかえりー！！')], [2, `まってたよ♡`], [4, 'あぐあぐ！（おかえり！）'], [3, '…ふぁ。おかえり…'], [1, 'きょうは なにする？']]); } else perform(lines, mem?.ask);
    }
    window.beatPSF?.event('talk_open', 'all', freeGroup() ? 'ai' : 'lines');
  }
  root.append(bookBox);
  function apart() { together = false; room.el.hidden = true; root.classList.remove('chat', 'touch'); room.on = false; $('ui-panel').classList.remove('touch-place', 'chat-place'); nameForm.hidden = true; form.hidden = !typing(); forgetBtn.hidden = true; bookBox.hidden = true; stopTreat(); quiet(); rest = null; root.classList.remove('all'); side.hidden = false; log.hidden = false; group.hidden = true; input.placeholder = '60文字まで'; }
  // "Are you an AI?" is never left to the AI: the answer is always yes, and it is written here.
  const HONEST = [[1, 'そうよ。返事はAIが作っているの'], [0, 'ぼくたちのことばを AIが考えてるんだ！'], [4, 'あぐあぐ！（ほんとだよ！）'], [3, '…まちがえることも あるよ。むにゃ'], [2, 'でも おはなしは だいすき♡']];
  const asksAI = t => { t = t.normalize('NFKC'); return /(^|[^a-z])ai([^a-z]|$)|gpt|claude|bot(?![a-z])/i.test(t) || /エーアイ|人工知能|クロード|ロボット|ボット|プログラム|にんげん|人間|中の人|(人|ひと)が(話|はな|返事|へんじ|打|書)/.test(t); };
  const deniesAI = lines => lines.some(l => { const t = l[1].normalize('NFKC'); return /ai|人工知能|ロボット/i.test(t) && /じゃな|ではな|ちが|違/.test(t); });
  function honest(text) {
    mySay(text, false); passing = true; noHail = true; perform(HONEST);
    groupHistory.push({ role: 'user', text }, { role: 'assistant', text: HONEST.map(l => RELAY[l[0]] + '|' + l[1]).join('\n') }); groupHistory = groupHistory.slice(-6);
  }
  async function tell(raw, button) {
    const text = String(raw || '').trim().slice(0, MAX); if (!text || busy) return;
    const scene = () => { mySay(text, !!button); passing = !button; if (SCENES[text]) perform(SCENES[text].say, SCENES[text].ask); else { const A = theme === 'care' ? CARE : ANSWERS, l = A[Math.floor(Math.random() * A.length)]; perform(mixed() ? [...l, gameLine()] : l); } talked([0, 1, 2, 3, 4]); };
    const stopped = screen(text); if (stopped) { input.value = ''; quiet(); rest = null; seat.forEach(s => { s.p.hidden = true; }); said.textContent = stopped; said.classList.add('tip'); room.sys(stopped, null, false); return; }
    const nm = button ? null : aboutName(text);
    if (nm) { input.value = ''; if (nm.set) { called.set(nm.set); named(called.get()); } else if (called.get()) { mySay(text, false); passing = true; noHail = true; perform(sayName(called.get())); } else askName(); return; }
    if (!freeGroup() || (button && access() !== 'ok')) { scene(); return; }   // the buttons work without the AI (and its consent)
    if (asksAI(text)) { input.value = ''; honest(text); return; }
    if (access() !== 'ok') { askConsent(text, t => tell(t)); return; }
    const mine = ++turn; busy = true; sendBtn.disabled = true; input.value = ''; quiet(); rest = null; chips.replaceChildren();
    mySay(text, !!button); room.typing(Math.floor(Math.random() * 5)); seat.forEach(s => { s.p.hidden = true; s.d.classList.remove('last', 'hop'); s.d.classList.add('wait'); });
    let r = null; const ask = ++asks % 3 !== 0;   // two times in three, one of them asks something back
    try { r = await call('/functions/v1/cosmii-group', { ask, history: [...groupHistory.slice(-4).map(h => ({ role: h.role, text: h.text })), ...themeNote()], text }, await token()); } catch (e) { if (e.status === 401) set(SESSION, 'null'); }
    if (mine !== turn || !together) return;
    busy = false; sendBtn.disabled = false; seat.forEach(s => s.d.classList.remove('wait'));
    const lines = (r?.status === 'ok' ? r.lines || [] : []).map(l => [RELAY.indexOf(l.who), String(l.text)]).filter(l => l[0] >= 0);
    if (r?.support) { said.textContent = r.support; said.classList.add('tip'); room.stopTyping(); room.sys(r.support, null, false); groupChips(); }
    else if (lines.length && deniesAI(lines)) honest(text);
    else if (lines.length) {
      lastAi = lines.map(l => NAMES[l[0]] + '「' + l[1] + '」').join(''); reportBtn.hidden = false; reportBtn.disabled = false; reportBtn.textContent = 'へんな返事を知らせる';
      groupHistory.push({ role: 'user', text }, { role: 'assistant', text: lines.map(l => RELAY[l[0]] + '|' + l[1]).join('\n') }); groupHistory = groupHistory.slice(-6);
      noHail = passing = true; perform(lines, (r.choices || []).slice(0, 3).map(String)); talked(lines.map(l => l[0]));
    } else { said.textContent = r?.status === 'daily' ? 'きょうは いっぱい話したね。また明日！（下のボタンでは話せるよ）' : r?.status === 'budget' ? '自由なおはなしは 来月までお休み。下のボタンでは話せるよ' : 'うまく聞こえなかったみたい。もう一回 話してみて'; said.classList.add('tip'); room.stopTyping(); room.sys(said.textContent, null, false); groupChips(); }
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
    if (!history[i].length && run && Date.now() - run.at < 12 * 3600e3 && STAGES[run.i]) {   // alone, too, they know how it went
      const line = runScene(run).say.find(l => l[0] === i)[1]; history[i].push({ role: 'user', text: runText(run) + memory.facts(), hidden: true }, { role: 'assistant', text: line });
    }
    if (!history[i].length) history[i] = known(HELLO.find(l => l[0] === i)[1]).map(h => ({ ...h, hidden: true }));
    if (history[i].some(h => !h.hidden)) for (const h of history[i].filter(h => !h.hidden)) say(h.text, h.role === 'user'); else say(written(), false);
    window.beatPSF?.event('talk_open', IDS[i], typing() ? 'ai' : 'lines');
  }
  function askConsent(pending, then = send) {
    group.hidden = true; main.hidden = true; room.el.hidden = true; consent.hidden = false; const year = consent.querySelector('input'); year.value = '';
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
    const nm = aboutName(text);
    if (nm) { input.value = ''; say(text, true); if (nm.set) called.set(nm.set); const n = called.get(); say(n ? sayName(n)[who][1] : ['なまえ、おしえて！「○○ってよんで」って いってね', '「○○ってよんで」と おしえてくれる？', '「○○ってよんで」って いって♡', '…「○○ってよんで」で、おぼえる…', 'あぐ？（○○ってよんで、っていって！）'][who], false); return; }
    if (access() !== 'ok') { askConsent(text); return; }
    const mine = ++turn, i = who; busy = true; sendBtn.disabled = true; input.value = ''; say(text, true);
    const wait = say('…', false, ' wait'); let reply = '', status = 'error';
    try {
      const r = await call('/functions/v1/cosmii-talk', { color: RELAY[i], level: Math.min(10, window.cosmiiBond.level(i) * 2), lang: 'ja', game: 'dash', history: history[i].slice(-6).map(h => ({ role: h.role, text: h.text })), text }, await token());
      status = r?.status || 'error'; if (status === 'ok') reply = String(r.reply || '');
    } catch (e) { if (e.status === 401) set(SESSION, 'null'); }
    if (reply) { history[i].push({ role: 'user', text }, { role: 'assistant', text: reply }); history[i] = history[i].slice(-12); }
    if (mine !== turn) return;   // someone else is on screen by now
    busy = false; sendBtn.disabled = false; wait.remove();
    if (reply) { lastAi = reply; reportBtn.hidden = false; reportBtn.disabled = false; reportBtn.textContent = 'へんな返事を知らせる'; say(reply, false); hop(); talked([i]); }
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
  /** i: 0-4 alone, -1 the group chat; touch: ふれあい */
  function open(i = -1, from = opener, touch = false) { if (state !== 'menu') return; if (i < 0) gather(false, touch); else choose(i < NAMES.length ? i : 0); gameUI.openPanel('talk', i >= 0 ? 'コスミーとおはなし' : touch ? 'ふれあい' : 'コス組（6）', from); }
  // The way in: a big button in the middle of the home screen, with the five faces on it.
  const opener = btn('talk-open', document.querySelector('#menu .home-nav') || $('charcol'), '', () => open()); opener.id = 'talkbtn'; opener.setAttribute('aria-label', 'コス組のトーク（コスミーたちとおはなしする）');
  const faces = make('span', 'talk-open-faces', opener); faces.setAttribute('aria-hidden', 'true'); for (let i = 0; i < NAMES.length; i++) { const im = make('img', '', faces); im.alt = ''; im.src = SKINS[i].src; }
  make('b', '', opener, 'コス組'); const dot = make('em', 'talk-unread', opener);
  const touchBtn = btn('touch-open', opener.parentElement, '', () => open(-1, touchBtn, true)); touchBtn.id = 'touchbtn'; touchBtn.setAttribute('aria-label', 'ふれあい（なでる・つつく・おやつ）');
  { const im = make('img', '', touchBtn); im.alt = ''; im.src = 'Asset/world/cast-neon/pink-hands.png'; make('b', '', touchBtn, 'ふれあい'); make('small', '', touchBtn, 'なでる・おやつ'); }
  const goal = make('small', 'talk-goal', opener), balloon = make('span', 'talk-balloon', opener); balloon.setAttribute('aria-hidden', 'true');
  // The balloon on the button: about the last run when there is one they have not talked about yet.
  const TEASE = ['ねえねえ、きいて！', 'きょう なにしてた？', 'おやつ、なにがすき？', 'いっしょに はなそ♡', 'あぐあぐ！']; let teaseAt = 0;
  function tease() {
    const un = room.unread() + (fresh() ? 5 : 0) + (friends.waiting() ? 1 : 0); dot.textContent = un; dot.hidden = !un;
    const m = missionProg.talk3 || { v: 0, c: false }; goal.textContent = m.c ? 'クリア！' : `トーク ${Math.min(3, m.v)}/3`; goal.classList.toggle('done', !!m.c);
    const all = friends.list(), pr = all.length, glad = friends.waiting();
    if (pr && teaseAt % 2 === 0) { goal.textContent = pr > 1 ? `🤝 やくそく ${pr}つ` : all[0].n > 1 ? `🤝 やくそく ${all[0].v}/${all[0].n}` : '🤝 やくそく中'; goal.classList.remove('done'); }
    balloon.textContent = glad ? 'やくそく、ありがとう！' : pr && teaseAt % 2 ? 'やくそく、まってるね！' : fresh() ? (run.clear ? `さっきの${stageName(run.i)}、見たよ！` : 'おしかったね！ はなそ？') : !called.get() && teaseAt % 3 === 0 ? 'なまえ、おしえて？' : called.get() && teaseAt % 3 === 0 ? `${called.get()}、はなそ♡` : TEASE[teaseAt % TEASE.length]; balloon.classList.toggle('hot', !!fresh() || glad);
  }
  friends.onChange(tease); called.onChange(tease);
  // 設定 → よびな
  { const b = btn('setting-switch', document.querySelector('.settings-toggles'), '', () => { gameUI.closePanel(); open(-1, $('more-open')); askName(); }); b.id = 'name-setting';
    const draw = () => { b.innerHTML = '<span class="setting-icon" aria-hidden="true" style="font-size:24px">✏️</span><span class="setting-copy"><b>よびな</b><small></small></span>'; b.querySelector('small').textContent = called.get() || 'まだ きめていないよ'; }; called.onChange(draw); draw(); }
  room.arrive(); gameUI.onRefresh(tease); tease(); addEventListener('visibilitychange', () => { if (!document.hidden && $('ui-panel')?.hidden !== false) { room.arrive(); tease(); } }); setInterval(() => { if (state === 'menu' && !document.hidden) { teaseAt++; tease(); } }, 4000);
  /** from the result card */
  function fromResult() { window.fromStageSelect = false; backToMenu(); open(-1, opener); }
  function resultChip() {
    const row = $('clear-unlocks'); if (!row || practice || row.querySelector('.talk-chip')) return;
    const b = btn('result-unlock talk-chip', row, '', fromResult), im = make('img', '', make('i', '', b)); im.src = SKINS[[0, 1, 2, 3, 4][Math.floor(Math.random() * 5)]].src; im.alt = ''; b.append(friends.waiting() ? 'やくそく、まもったよ！' : 'コス組に 話す'); b.setAttribute('aria-label', 'この結果をコスミーたちに話す');
  }
  window.cosmiiTalk = { open, screen, oldEnough, onRun, takeCheer, refresh: () => tease(), order: id => giveOrder(room.ORDERS.find(o => o.id === id)), resultChip, nextStage, _run: () => run };
})();
