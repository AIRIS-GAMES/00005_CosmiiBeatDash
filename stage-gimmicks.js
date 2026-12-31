/* Stage gimmicks: per-world mechanics layered on the core runner.

   The player still only taps (jump) and taps in the air (orb). Every gimmick
   follows the beat and shows what it will do one beat ahead.

   - pad     (Rhythm Dash)      a jump pad before a wide row of spikes: just run onto
                                it (no tap) and it throws you over them, landing on
                                a beat; jumping over the pad lands in the spikes
   - jelly   (Rhythm Dash)      jellyfish swap low/high every beat: jump the low
                                ones, stay down under the high ones
   - cannon  (Cosmii Cannon)    ride a cannon; the barrel turns high/mid/low on
                                each beat; fire towards the safe tier (the
                                cannon's colour says which one)
   - ball    (ころがれ！Cosmii)  balls roll towards you one step per beat
   - stairs  (Cosmii Sudoku)    a staircase builds itself step by step on the beat;
                                hop up and down it, one step per beat (dots show
                                the step's height)
   - prize   (Cosmii Catch A)   shooting stars fall; a shadow shows where one
                                lands a beat later; then jump it like any obstacle
   - arm     (Cosmii Catch B)   a crane arm hangs over a row of spikes; tap at the
                                top of the jump (or keep holding) to be carried
   - ring    (Cosmii Rescue)     a rescue ring floats over a hole in the floor (the
                                sky below): jump on the beat to pass cleanly
                                through it (IN! +100); off-beat jumps hit the rim
                                and bounce down into the sky
   - cake    (Cosmii Rescue)     cakes fly in fast: low ones are jumped, high ones
                                (a dashed line at head height) are stayed under
   - match   (Cosmii 3Match)     three "?" blocks float over the road; a jump on the
                                beat lands on one and switches it to its colour. All
                                three make a MATCH and open the door ahead; a block
                                missed (too early or late: you pass through it) leaves
                                the door shut, and running into it is out
   - flip    (every stage)       gravity-flip zones from the core chart; a gimmick
                                section that covers one moves it to a free stretch.
                                flip: n asks for at least n zones (early stages,
                                whose core chart has none)
   - dash    (any world)        a glowing arrow floor: the course flies by 1.4-1.5x
                                faster for a few seconds; the beat, the taps and the
                                jumps do not change (runDX in index.html)
   - slow    (any world)        the opposite: a sticky blue floor, 0.65x for a few
                                seconds; the eye says wait, the song says tap
   - wind    (any world)        an updraft: a tap in it is one long floating jump that
                                lands on a later beat, over a wide bed of spikes
   - stop    (any world)        the road halts dead, the song plays on: three lamps count the
                                beats, the tap on the fourth launches a long, fast leap
                                over a bed of spikes (bend in index.html)
   - shock   (any world)        an electric floor charges up (blue, yellow, orange) and goes
                                live just after every second beat: be in the air then
   - heavy   (any world)        the opposite of wind: a purple floor where a jump is low and
                                short, so small bumps come in quick threes (half a beat apart,
                                or a beat on fast songs)
   - tilt    (a whole course)   the road leans every few beats: 0.75x up the hills, 1.4x down
                                them; a sign shows the next slope. Physics stay level: only
                                the picture is rotated around Cosmii's feet
   - groove  (a whole course)   every well-timed tap speeds the course up, level by level
                                (1x .. 1.6x); a miss or a hit drops it back to 1x and never
                                ends the run. The beat stays the same throughout
   - mogu    (Mogu Mogu Panic)  MOGU runs behind you; it lifts a star (a ring fills), throws
                                it a beat later, and a beat after that you jump it (red note)
   - dark    (Cosmii Arcade)    blackout: obstacles flash into view on the beat
   - route   (any world)         the road splits: a long-press jump lands on the
                                upper ledges (more coins), a tap stays below
   - lift    (any world)         platforms bob up and down with the rhythm over spikes
   - sabi    (every stage)       the loudest stretch of the song is the chorus
                                highlight: score and coins x2

   Charts stay deterministic: build() uses its own seeded rng, so a retry gets the
   same chart. Physics and judging live in index.html; this file adds obstacle
   rows to OBSTACLES and a few hooks (see the OBSTACLES comment there). */
(() => {
  'use strict';

  // ---------- Stage plan (1-based stage numbers) ----------
  // bgm: a track key from Asset/audio/tracks.js (prepared by
  // scripts/prepare-world-bgm.py, beat grids by scripts/generate-rhythm-beats.py).
  // Rhythm Dash stages keep their original songs; Arcade has no song yet.
  const WORLDS = {
    dash:   { name: 'Rhythm Dash',      bgm: null },
    cannon: { name: 'Cosmii Cannon',    bgm: 'Asset/world-bgm/cannon.mp3' },
    rescue: { name: 'Cosmii Rescue',    bgm: 'Asset/world-bgm/rescue.mp3' },
    roll:   { name: 'ころがれ！Cosmii',  bgm: 'Asset/world-bgm/roll.m4a' },
    sudoku: { name: 'Cosmii Sudoku',    bgm: 'Asset/world-bgm/sudoku.mp3' },
    catch:  { name: 'Cosmii Catch',     bgm: 'Asset/world-bgm/catch.mp3' },
    mogu:   { name: 'Mogu Mogu Panic',  bgm: 'Asset/world-bgm/mogu.mp3' },
    match:  { name: 'Cosmii 3Match',    bgm: 'Asset/world-bgm/match.mp3' },   // for the 3Match stages (not placed yet)
    arcade: { name: 'Cosmii Arcade',    bgm: null },
  };
  // title: the stage's name, one word.
  const PLAN = {
    // 1-5: the tutorial stages. One new thing each, slow, far apart, and a hit never
    // ends the run. lesson: { teach, first (s), gaps (s, repeated), seq (repeated) };
    // 'orb' = a spike with an orb at the top of the jump over it.
    1:  { world: 'dash',   title: 'はじめてのジャンプ', speed: 300, hint: 'タップでジャンプ！ ぶつかっても大丈夫', g: { lesson: { teach: 'tap', first: 3, gaps: [2.4], seq: ['spike'] } } },
    2:  { world: 'dash',   title: 'リズムにのって',     speed: 310, hint: '輪が ♪ に重なる瞬間にタップ', g: { lesson: { teach: 'beat', first: 3, gaps: [1.5, 1.5, 2.5], seq: ['spike', 'spike', 'block'] } } },
    3:  { world: 'dash',   title: 'ながおしジャンプ',   speed: 320, hint: '長押しで高くジャンプ', g: { lesson: { teach: 'hold', first: 3.2, gaps: [2.6], seq: ['tower'] } } },
    4:  { world: 'dash',   title: 'くうちゅうジャンプ', speed: 320, hint: 'ジャンプ中に光る輪でもう一回タップ', g: { lesson: { teach: 'orb', first: 3.2, gaps: [3], seq: ['orb'] } } },
    5:  { world: 'dash',   title: 'そつぎょうラン',     speed: 330, hint: 'タップ・長押し・空中ジャンプのおさらい', g: { lesson: { teach: 'all', first: 3, gaps: [2, 2, 2.2], seq: ['spike', 'block', 'tower', 'spike', 'orb', 'tower', 'spike', 'orb'] } } },
    // The first real stage: one gimmick (rings), short and slow, no other surprise.
    6:  { world: 'rescue', title: 'そらのレスキュー', bgm: 'Asset/world-bgm/rescue-normal.mp3', length: 24, seed: 5, diff: 4 / 19, speed: 380, g: { ring: 0.9 } },
    7:  { world: 'cannon', title: 'ドッカン大砲',     g: { cannon: [['blue', 'blue', 'gold'], ['blue', 'blue', 'gold']] } },
    8:  { world: 'cannon', title: '大砲リレー',       g: { cannon: [['blue', 'blue', 'blue', 'blue', 'gold']] }, hint: '大砲が次を向いたらタップ！ 大砲から大砲へ' },
    9:  { world: 'roll',   title: 'ころころコスミー', g: { ball: 0.9, mid: 1 }, hint: 'コスミーごとに転がり方がちがう！' },
    10: { world: 'roll',   title: 'おおだまバウンド', g: { ball: 0.4, bigBall: 1 }, hint: '大きいコスミーはしっかり跳ぼう' },
    11: { world: 'sudoku', title: 'ドットの階段',     g: { stairs: 3, mid: 1, midAt: [0.06] } },
    12: { world: 'sudoku', title: 'てっぺんへ',       g: { stairs: 3, stairsAt: [0.3, 0.55, 0.8], lift: 1, liftAt: [0.1] }, hint: '階段と上下する足場をリズムで' },
    13: { world: 'catch',  title: '月夜のキャッチ',   g: { prize: 0.9, mid: 2 } },
    14: { world: 'catch',  title: 'アームにつかまれ', g: { arm: 4, prize: 0.4 }, hint: 'アームをつかんでトゲを越えよう' },
    15: { world: 'mogu',   title: 'パクパク',         g: { mogu: true, moguStart: 1.0, route: 4, mid: 2 }, hint: 'MOGUの星が足もとに来たらジャンプ！' },
    16: { world: 'mogu',   title: 'もぐもぐパニック', g: { mogu: true, moguStart: 1.8, biteAll: true, cake: 0.7 }, hint: 'MOGUが星をどんどん投げてくる！' },
    17: { world: 'match',  title: 'ブロックマッチ',   g: { match: 6 } },
    18: { world: 'match',  title: 'トリプルマッチ',   g: { match: 8 } },
    19: { world: 'arcade', title: 'ブラックアウト',   g: { dark: 0.6, darkN: 5, mid: 3 } },
    20: { world: 'dash',   title: 'ごちゃまぜパーティー', g: { cannon: [['blue', 'blue', 'gold']], cannonAt: [0.47], pad: 2, padAt: [0.07, 0.88], stairs: 2, stairsAt: [0.15, 0.6], match: 2, matchAt: [0.25, 0.7], arm: 2, armAt: [0.34, 0.78], mid: 2, midAt: [0.41, 0.53], ring: 0.35, ball: 0.35, jelly: 0.35, prize: 0.35, dark: 0.25, darkN: 3 }, hint: '前半のしめくくり！ 全部のせ' },
    // ---------- 21-29: one more lap, one stage per world, each with a second idea; 30: the finale ----------
    // Dash floors come in slowly: 21 (two easy ones), 27 (with MOGU behind you), 30.
    // Slow floors: 22 (the first), 30. Shock floors: 26 (the first), 30. Updrafts: 23 (the first), 25, 29, 30. Full stops: 25, 30. Heavy floors: 29
    // (right after the updrafts; its song leaves 0.29s between the quick taps), 30.
    21: { world: 'dash',   title: 'ダッシュロード',   bgm: 'Asset/bgm3.mp3', length: 50, g: { dash: 2, dashAt: [0.25, 0.7], dashBoost: 0.4, dashLen: 4.5, pad: 1, padAt: [0.5] }, hint: 'ひかる床で、ビュン！とはやくなる' },
    22: { world: 'rescue', title: 'さかさまのそら',   sunset: true, bgm: 'Asset/bgm2.mp3', length: 50, g: { slow: 2, slowAt: [0.2, 0.75], ring: 0.3, cake: 0.95, cakeHigh: true, flip: 1 }, hint: 'とろ〜ん床でも、タップは曲のリズムで' },
    23: { world: 'cannon', title: '三連リレー',       bgm: 'Asset/bgm4.mp3', length: 80, g: { cannon: [['blue', 'blue', 'gold'], ['blue', 'blue', 'gold'], ['blue', 'blue', 'blue', 'gold']], cannonAt: [0.07, 0.4, 0.74], wind: 2, windAt: [0.24, 0.57] }, hint: '風の中でタップすると、ふわ〜っと長くとべる' },
    // A whole course of its own: the road leans, slow up the hills and fast down them.
    24: { world: 'roll',   title: 'ぐらぐらロード',   bgm: 'Asset/bgm2.mp3', length: 68, g: { tilt: true, ball: 0.35, jellySprinkle: false }, hint: 'のぼりはゆっくり、くだりはビューン！' },
    25: { world: 'sudoku', title: 'マスめのてっぺん', bgm: 'Asset/bgm2.mp3', length: 78, g: { stairs: 3, stairsAt: [0.08, 0.42, 0.74], stop: 2, stopAt: [0.26, 0.88], wind: 1, windAt: [0.58] }, hint: 'ピタッととまったら、3つ数えてタップ！' },
    26: { world: 'catch',  title: 'クレーンわたり',   length: 76, g: { arm: 4, armAt: [0.12, 0.36, 0.6, 0.84], shock: 2, shockAt: [0.23, 0.69], prize: 0.6, pad: 1, padAt: [0.93] }, hint: 'でんきの床は、ビリッと光る瞬間にジャンプ！' },
    27: { world: 'mogu',   title: 'もぐもぐチェイス', length: 84, g: { mogu: true, moguStart: 1.6, biteAll: true, route: 2, routeAt: [0.12, 0.6], dash: 2, dashAt: [0.36, 0.84], ball: 0.4 }, hint: 'MOGUから、ダッシュ床でにげろ！' },
    // A whole course of its own: the better you hit, the faster it goes. No game over.
    28: { world: 'match',  title: 'ノリノリロード',   length: 78, diff: 0.7, speed: 440, g: { groove: true, jellySprinkle: false }, hint: 'ぴったりタップで、どんどん はやくなる！' },
    29: { world: 'arcade', title: 'まっくらコースター', bgm: 'Asset/world-bgm/sudoku-long.mp3', length: 96, g: { dark: 0.45, darkN: 4, cannon: [['blue', 'blue', 'gold'], ['blue', 'blue', 'gold']], cannonAt: [0.2, 0.7], wind: 2, windAt: [0.06, 0.45], heavy: 2, heavyAt: [0.14, 0.53] }, hint: '風でふわっ、むらさきの床で ズシッ！' },
    30: { world: 'dash',   title: 'オーラス',         bgm: 'Asset/bgm3.mp3', g: { cannon: [['blue', 'blue', 'gold'], ['blue', 'blue', 'blue', 'gold']], cannonAt: [0.2, 0.72], pad: 3, padAt: [0.04, 0.38, 0.93], stairs: 2, stairsAt: [0.1, 0.55], match: 2, matchAt: [0.29, 0.81], arm: 2, armAt: [0.45, 0.65], route: 1, routeAt: [0.49], dash: 1, dashAt: [0.87], slow: 1, slowAt: [0.5], wind: 1, windAt: [0.62], stop: 1, stopAt: [0.34], heavy: 1, heavyAt: [0.9], shock: 1, shockAt: [0.95], ring: 0.35, ball: 0.35, jelly: 0.35, prize: 0.35, dark: 0.18, darkN: 3, flip: 1 }, hint: 'オーラス！ 全部のせ' },
  };

  const STOP_H = B * 2.7;   // the launch out of a full stop: how high it flies

  const HEAVY_T = 0.25, HEAVY_H = B * 1.15;   // a jump on a heavy floor: how long, how high

  const SHOCK_ON = 0.13, SHOCK_OFF = 0.3;   // the floor is live this long after a beat (s)

  const HINTS = {
    shock: 'でんきの床は、ビリッと光る瞬間にジャンプ！',
    heavy: 'むらさきの床は、トン！トン！トン！と 細かくジャンプ',
    tilt: 'のぼりはゆっくり、くだりはビューン！',
    stop: 'ピタッととまったら、3つ数えてタップ！',
    groove: 'ぴったりタップで、どんどん はやくなる！',
    wind: '風の中でタップすると、ふわ〜っと長くとべる',
    slow: 'とろ〜ん床でも、タップは曲のリズムで',
    dash: 'ひかる床で、ビュン！とはやくなる',
    pad: 'ジャンプ台は跳ばずに乗ろう',
    jelly: '沈んだクラゲは跳ぶ・浮いたらくぐる',
    ring: '浮き輪の真ん中をくぐろう',
    cannon: '大砲が次の大砲を向いた瞬間にタップ！',
    ball: 'コスミーが転がってきたら跳ぼう',
    stairs: '階段をリズムで登ろう',
    prize: '影の場所に 流れ星が落ちてくる',
    arm: 'ジャンプの頂点でアームをつかもう',
    mogu: 'MOGUの星が足もとに来たらジャンプ',
    match: '?ブロック3つで扉が開く',
    dark: '光った瞬間をよく見よう',
    route: '長押しジャンプで上の道へ',
    lift: '足場が下りたときに跳ぼう',
  };

  // Every stage gets the chorus highlight; PLAN adds the world and its gimmicks.
  for (let i = 0; i < NSTAGE; i++) STAGES[i].gimmick = { sabi: true };
  for (const [n, plan] of Object.entries(PLAN)) {
    const s = STAGES[+n - 1]; if (!s) continue;
    const w = WORLDS[plan.world];
    s.world = w.name; s.title = plan.title || '';
    const bgm = plan.bgm || w.bgm;
    if (bgm && window.AUDIO_TRACKS?.[bgm]) s.file = bgm;
    for (const k of ['length', 'speed', 'diff', 'seed']) if (plan[k] !== undefined) s[k] = plan[k];
    if (!plan.g) continue;
    s.gimmick = plan.g.lesson ? { ...plan.g } : { sabi: true, ...plan.g };
    s.hint = plan.hint || HINTS[Object.keys(plan.g).find(k => HINTS[k])];
  }

  // ---------- Shared helpers ----------
  const CANNON_COLORS = { blue: { c: '#3a8bff', safe: 1, name: '青' }, red: { c: '#ff4f6a', safe: 0, name: '赤' }, gold: { c: '#ffc23a', safe: 2, name: '金' }, mint: { c: '#3fd6c0', safe: 1, name: 'ミント' } };
  const TIER_TOP = [GROUND, GROUND - B * 2.2, GROUND - B * 4.3];   // ground, mid, high
  const MID_TOP = GROUND - B * 1.7;                                // the middle road: one jump up from the floor
  const topOf = ob => ob.top ?? TIER_TOP[ob.lvl];
  const ease = f => f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f);
  const xAt = time => player.x + B / 2 + runDX(time);
  function periodOf(bts) {
    const d = [];
    for (let i = 1; i < bts.length; i++) { const v = bts[i].t - bts[i - 1].t; if (v > 0.25 && v < 1) d.push(v); }
    d.sort((a, b) => a - b);
    return d[Math.floor(d.length / 2)] || 0.5;
  }
  const WIND_H = B * 3.4;   // how high an updraft carries a jump
  let run = { p: 0.5, dark: [], sections: [], g: {} };

  // ---------- Obstacle rows ----------
  // Jellyfish: bob between sunk (on the road) and floating (at jump height) on
  // the beat, and the hazard is where the jelly is. A sunk one (ob.low) is at
  // the bottom when the player reaches it: jump over it. A floating one is at
  // the top then, its tentacles hanging to jump height: stay down and run under.
  const JELLY_LOW = GROUND - B * 0.5, JELLY_HIGH = GROUND - B * 2.55;   // body centre
  // Like a real jellyfish, over two beats: it squeezes its bell and shoots up,
  // floats near the top, then opens wide and drifts slowly down. Low on its own
  // beat (jump it), high on the other (run under).
  // h: 0 = low .. 1 = high; mode: 'rise' | 'float' | 'sink' | 'rest'.
  function jellyPhase(ob, t) {
    const u = (t - ob.t) / ob.p + (ob.low ? 0 : 1), w = ((u % 2) + 2) % 2;
    const eo = f => 1 - (1 - f) * (1 - f), sm = f => f * f * (3 - 2 * f);
    if (w < 0.2) return { h: 0, mode: 'rest', k: w / 0.2 };
    if (w < 0.55) { const f = (w - 0.2) / 0.35; return { h: eo(f), mode: 'rise', k: f }; }
    if (w < 1.35) { const f = (w - 0.55) / 0.8; return { h: 1 - 0.04 * f, mode: 'float', k: f }; }
    const f = (w - 1.35) / 0.65; return { h: 0.96 * (1 - sm(f)), mode: 'sink', k: f };
  }
  const jellyY = (ob, t) => JELLY_LOW + (JELLY_HIGH - JELLY_LOW) * jellyPhase(ob, t).h;
  function drawJellyCap(g, radius) {
    const im = window.worldSkins?.art('dash', 'jelly.png');
    if (!im) return false;
    const iw = im.naturalWidth, ih = im.naturalHeight, r = radius;
    g.drawImage(im, iw * 0.13, ih * 0.13, iw * 0.74, ih * 0.72, -r, -r, 2 * r, r * 1.35);
    return true;
  }
  OBSTACLES.jelly = {
    free: false,
    parts(cx, gy, f, ob, d) {
      const y = jellyY(ob, ob.t - d), r = B * 0.45;
      // Body, and the tentacles under it (shorter while it sinks onto the road).
      const tent = Math.max(0, Math.min(B * 0.8, GROUND - (y + r) - 2));
      return { spikes: [], blocks: [], hazards: [{ x: cx - r * 0.8, y: y - r, w: r * 1.6, h: r * 1.6 + tent }], low: ob.low, y, tent };
    },
    draw(g, ob, parts) {
      const cx = parts.hazards[0].x + parts.hazards[0].w / 2, y = parts.y, r = B * 0.48;
      g.save();
      // Its lane: a faint guide of how far it bobs.
      g.globalAlpha = 0.3; g.strokeStyle = '#ff9df0'; g.setLineDash([3, 4]); g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(cx, JELLY_HIGH - r); g.lineTo(cx, GROUND - 2); g.stroke(); g.setLineDash([]);
      g.globalAlpha = 1;
      // Bell shape from the swim stroke: squeezed and tall going up, wide and
      // open drifting down; tentacles stream straight up-stroke, wave down-stroke.
      const ph = jellyPhase(ob, songPos);
      let sx = 1, sy = 1, wave = 0.5;
      if (ph.mode === 'rest') { const q = Math.sin(ph.k * Math.PI); sx = 1 + 0.12 * q; sy = 1 - 0.1 * q; }          // gathering
      else if (ph.mode === 'rise') { const q = 1 - ph.k; sx = 0.78 + 0.22 * ph.k; sy = 1.18 - 0.18 * ph.k; wave = 0.1 * q; }   // squeeze, shoot up
      else if (ph.mode === 'float') { const q = Math.sin(ph.k * Math.PI); sx = 1 + 0.06 * q; sy = 1 - 0.05 * q; wave = 0.6; }
      else { sx = 1.14; sy = 0.86; wave = 1; }                                                                   // open, drifting down
      const sw = Math.sin(songPos * 7 + ob.t * 3);
      g.strokeStyle = '#ffd0f6'; g.lineWidth = 2.5; g.lineCap = 'round';
      for (let i = -1.5; i <= 1.5; i += 1) {
        const x0 = cx + i * B * 0.17 * sx, len = r * 0.2 + parts.tent * (ph.mode === 'rise' ? 1.05 : 0.95), bend = (6 + 4 * Math.abs(i)) * wave;
        g.beginPath(); g.moveTo(x0, y + r * 0.2 * sy);
        g.bezierCurveTo(x0 + bend * sw, y + len * 0.35, x0 - bend * sw, y + len * 0.7, x0 + bend * 0.5 * sw + i * 3 * wave, y + len); g.stroke();
      }
      g.save(); g.translate(cx, y); g.scale(sx, sy);
      if (!drawJellyCap(g, r)) {
        g.fillStyle = '#ff9df0e0'; g.strokeStyle = '#ffd0f6'; g.lineWidth = 2;
        g.beginPath(); g.arc(0, 0, r, Math.PI, 0); g.quadraticCurveTo(r, r * 0.35, 0, r * 0.3); g.quadraticCurveTo(-r, r * 0.35, -r, 0); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#ffffffaa'; g.beginPath(); g.ellipse(-r * 0.35, -r * 0.45, r * 0.22, r * 0.12, -0.4, 0, 6.283); g.fill();
        g.fillStyle = '#5a2a4a'; g.beginPath(); g.arc(-r * 0.25, -r * 0.1, 2.2, 0, 6.283); g.arc(r * 0.25, -r * 0.1, 2.2, 0, 6.283); g.fill();
      }
      g.restore();
      g.restore();
    },
  };

  // Rolling ball: reaches the player exactly like a spike, but approaches in
  // beat-sized steps from further away. Steps never happen while it is near.
  const BALL_STEP = B * 0.9, BALL_MAX_STEPS = 4;
  const ballExtra = (ob, d) => {
    const u = (TAP_OFFSET - d) / ob.p, fl = Math.floor(u), st = fl + ease((u - fl) / 0.3);
    const u0 = TAP_OFFSET / ob.p, f0 = Math.floor(u0), s0 = f0 + ease((u0 - f0) / 0.3);
    return BALL_STEP * Math.max(-2, Math.min(BALL_MAX_STEPS, s0 - st));
  };
  // The rolling thing is a round Cosmii (the hood), turning as it rolls.
  // Big ones (stage 10) bounce forward on each step while still far away;
  // the last step before they reach you is a plain roll, on the ground.
  const BALL_COLORS = ['red', 'blue', 'pink', 'green', 'purple'];
  const ballLift = (ob, d) => {
    const u = (TAP_OFFSET - d) / ob.p, fl = Math.floor(u), q = (u - fl) / 0.3;
    const u0 = TAP_OFFSET / ob.p, f0 = Math.floor(u0), s0 = f0 + ease((u0 - f0) / 0.3);
    const left = s0 - fl;   // steps still to go after this one
    if (q <= 0 || q >= 1 || left <= 1.5 || left > BALL_MAX_STEPS + 1) return 0;
    return Math.sin(q * Math.PI);
  };
  // The heads drawn for ころがれ！Cosmii (Asset/world/roll/<colour>.png).
  const ROLL_ART = {};
  for (const c of BALL_COLORS) { const im = new Image(); im.src = `Asset/world/roll/${c}.png`; ROLL_ART[c] = im; }
  // Five rollers, five ways of coming at you. Every one reaches you exactly on
  // its beat, rolling on the ground (the last stretch is never in the air).
  //   red    コロ    rolls one step per beat
  //   pink   ピョン  hops forward on every beat
  //   blue   ビュン  smooth and fast
  //   green  ねぼすけ sleeps further back, wakes up and dashes in
  //   purple バウン  big bouncing arcs, then a roll
  const ROLLERS = {
    red:    { icon: '→', col: '#ff5a6e' },
    pink:   { icon: '♪', col: '#ff7fc6' },
    blue:   { icon: '≫', col: '#4aa8ff' },
    green:  { icon: 'z', col: '#7fcc4a' },
    purple: { icon: '↯', col: '#b07cff' },
  };
  const WAKE = 0.75, SLEEP_BACK = 0.55;
  function rollMotion(ob, d) {
    const dd = Math.max(0, d);
    switch (ob.c) {
      case 'pink':   return { x: ballExtra(ob, d), lift: ballLift(ob, d) * B * 0.9 };
      case 'blue':   return { x: dd * SPEED * 0.7, lift: 0 };
      case 'green':  return { x: SLEEP_BACK * SPEED * ease(Math.min(1, dd / WAKE)), lift: 0, asleep: d > WAKE };
      case 'purple': return { x: dd * SPEED * 0.3, lift: dd >= ob.p ? Math.abs(Math.sin(Math.PI * dd / ob.p)) * B * 1.4 : 0 };
      default:       return { x: ballExtra(ob, d), lift: 0 };
    }
  }
  function drawRollCosmii(g, ob, cx, d, lift, spin, extra) {
    const cy = GROUND - d / 2 - lift, R = ROLLERS[ob.c] || ROLLERS.red, ahead = ob.t - songPos;
    g.save();
    g.fillStyle = 'rgba(40,20,60,.22)'; g.beginPath(); g.ellipse(cx, GROUND - 2, d * 0.42 * Math.max(0.4, 1 - lift / (B * 3)), d * 0.1, 0, 0, 6.283); g.fill();
    // Its way of moving, drawn behind it.
    if (ob.c === 'blue' && ahead > 0.05) {
      g.strokeStyle = R.col + 'aa'; g.lineWidth = 3; g.lineCap = 'round';
      for (const [dy, len] of [[-0.25, 0.9], [0, 1.3], [0.25, 0.9]]) { g.beginPath(); g.moveTo(cx + d * 0.6, cy + dy * d); g.lineTo(cx + d * (0.6 + len), cy + dy * d); g.stroke(); }
    }
    if ((ob.c === 'pink' || ob.c === 'purple') && lift < 2 && ahead > 0.1) {
      g.fillStyle = '#ffffffaa'; for (const k of [-1, 1]) { g.beginPath(); g.arc(cx + k * d * 0.45, GROUND - 4, 4, 0, 6.283); g.fill(); }
    }
    g.translate(cx, cy);
    // "Don't touch": a thin red glow and a ring of small red spikes, turning with it.
    g.fillStyle = 'rgba(255,60,90,.16)'; g.beginPath(); g.arc(0, 0, d * 0.6, 0, 6.283); g.fill();
    g.save(); g.rotate(spin);
    g.fillStyle = '#ff4d6d'; g.strokeStyle = '#3a1838'; g.lineWidth = 1.8; g.lineJoin = 'round';
    const n = 12, r0 = d * 0.45, r1 = d * 0.58;
    g.beginPath();
    for (let k = 0; k < n; k++) {
      const a = k * 6.283 / n, h = 6.283 / n * 0.3;
      g.moveTo(Math.cos(a - h) * r0, Math.sin(a - h) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.lineTo(Math.cos(a + h) * r0, Math.sin(a + h) * r0);
    }
    g.fill(); g.stroke();
    // The face stays (almost) upright: only the spike ring turns; the head just rocks a little.
    g.rotate(-spin + Math.sin(spin) * 0.22);
    // Squash on landing for the hoppers.
    if ((ob.c === 'pink' || ob.c === 'purple') && lift < 3) g.scale(1.08, 0.92);
    const im = ROLL_ART[ob.c];   // the supplied heads (transparent, Asset/world/roll)
    if (im?.naturalWidth) g.drawImage(im, -d * 0.55, -d * 0.55, d * 1.1, d * 1.1);
    else if (window.worldSkins?.head) window.worldSkins.head(g, ob.c, 0, 0, d);
    g.restore();
    // Its badge above it (who it is / how it moves), red-rimmed: it hurts.
    if (ahead > 0.15 && ahead < 2.2) {
      const bob = Math.abs(Math.sin(((songPos % run.p) / run.p) * Math.PI)) * 4;
      g.translate(0, -d * 0.6 - 18 - bob); if (ob.mir) g.scale(1, -1);   // upright on the ceiling too
      if (extra?.asleep) {
        g.fillStyle = '#ffffff'; g.strokeStyle = '#3a1838'; g.lineWidth = 3; g.font = '900 13px "Exo 2", sans-serif'; g.textAlign = 'center';
        const zz = 'Zz' + ((Math.floor(songPos * 3) % 2) ? 'z' : ''); g.strokeText(zz, 6, 0); g.fillText(zz, 6, 0);
      } else {
        g.fillStyle = '#ffffff'; g.strokeStyle = '#ff3355'; g.lineWidth = 2.5;
        g.beginPath(); g.arc(0, 0, 11, 0, 6.283); g.fill(); g.stroke();
        g.fillStyle = ob.c === 'green' ? '#ff3355' : R.col; g.font = '900 14px "Exo 2", "M PLUS 1p", sans-serif'; g.textAlign = 'center';
        g.fillText(ob.c === 'green' ? '!' : R.icon, 0, 5);
      }
    }
    g.restore();
  }
  OBSTACLES.ball = {
    offset: (ob, d) => d * SPEED + rollMotion(ob, d).x,
    parts(cx, gy, f, ob, d) {
      const m = rollMotion(ob, d ?? 0);
      return { spikes: [], blocks: [], hazards: [{ x: cx - B * 0.3, y: GROUND - B * 0.85 - m.lift, w: B * 0.6, h: B * 0.85 }], cx, m };
    },
    // Spin from the distance rolled over the ground (none while asleep).
    draw(g, ob, parts) { drawRollCosmii(g, ob, parts.cx, B * 1.35, parts.m.lift, parts.m.x / (B * 0.6) + ob.t * 3, parts.m); },
  };
  OBSTACLES.bigball = {
    offset: (ob, d) => d * SPEED + ballExtra(ob, d),
    parts(cx, gy, f, ob, d) {
      return { spikes: [], blocks: [], hazards: [{ x: cx - B * 0.45, y: GROUND - B * 1.3, w: B * 0.9, h: B * 1.3 }], cx, d };
    },
    draw(g, ob, parts) { const e = ballExtra(ob, parts.d ?? 0); drawRollCosmii(g, ob, parts.cx, B * 1.6, ballLift(ob, parts.d ?? 0) * B * 1.6, e / (B * 0.8), null); },
  };

  // Cannon relay: the cannons waiting ahead, barrels aimed at the next one.
  const cannonAngle = (ob, x, y) => Math.atan2(ob.next.y - y, Math.max(B, xAt(ob.next.t) - x));
  // While you sit in a cannon the barrel swings up from low and lines up with
  // the next cannon exactly on the fire beat, then keeps rising past it
  // (Donkey Kong barrel style): fire when it points at the next one.
  const AIM_SWING = 1.15;
  const aimAngle = (ob, target) => target + AIM_SWING * (ob.fire - songPos) / Math.max(0.2, ob.fire - ob.t);
  OBSTACLES.cannon = {
    free: true,
    parts: () => ({ spikes: [], blocks: [] }),
    draw(g, ob) {
      if (usedCannons.has(ob.sec)) {   // boarded: it travels with the player (drawn in the overlay)
        if (ob.firedAt === undefined || rideState?.ob === ob) return;
        // Fired: it stays where it fired, kicked back by the shot.
        const k = Math.max(0, songPos - ob.firedAt), x = xAt(ob.firedAt), ang = ob.firedAng ?? 0;
        const kick = B * 0.45 * Math.exp(-k * 9);
        drawCannon(g, x - Math.cos(ang) * kick, ob.y, CANNON_COLORS[ob.color].c, ang);
        return;
      }
      const x = xAt(ob.t), gy = ob.y, col = CANNON_COLORS[ob.color].c;
      g.save();
      if (ob.idx === 0) {
        // "Get in here": a glow on the floor and an IN tag bouncing on the beat.
        const ph = (songPos % run.p) / run.p, bob = Math.abs(Math.sin(ph * Math.PI)) * 6;
        g.fillStyle = col + '44'; g.beginPath(); g.ellipse(x, gy - 2, B * 0.95, B * 0.28, 0, 0, 6.283); g.fill();
        const ty = gy - B * 2.15 - bob;
        g.fillStyle = '#ffffff'; g.strokeStyle = col; g.lineWidth = 3;
        g.beginPath(); g.roundRect(x - 24, ty - 15, 48, 24, 12); g.fill(); g.stroke();
        g.fillStyle = col; g.font = '900 15px "Exo 2", "M PLUS 1p", sans-serif'; g.textAlign = 'center'; g.fillText('IN', x, ty + 3);
        g.beginPath(); g.moveTo(x - 8, ty + 13); g.lineTo(x + 8, ty + 13); g.lineTo(x, ty + 22); g.closePath(); g.fill();
        g.textAlign = 'left';
      } else {
        // A floating cannon: a glowing ring behind it.
        g.strokeStyle = col + 'aa'; g.lineWidth = 4; g.beginPath(); g.arc(x, gy - B * 0.45, B * 0.95, 0, 6.283); g.stroke();
        g.fillStyle = col + '22'; g.fill();
      }
      g.restore();
      const tgt = cannonAngle(ob, x, gy - B * 0.45);
      drawCannon(g, x, gy, col, Math.min(aimAngle(ob, tgt), tgt + AIM_SWING));   // waits lowered; rises once you are in
    },
  };
  // The fire tap while in a cannon: a judged note with no shape of its own.
  OBSTACLES.shot = { free: false, parts: () => ({ spikes: [], blocks: [] }), draw() {} };
  // A spike on a cannon rail (jumped on the beat like any spike).
  OBSTACLES.railspike = {
    nearMiss: true,
    parts: (cx, gy, f, ob) => ({ spikes: [{ x: cx - B / 2, y: topOf(ob) - B, w: B, h: B, f: false }], blocks: [] }),
  };
  // A hole in the road: the road is cut away, so the world's own backdrop
  // (sky, space, the city...) shows through, with dark walls and a lit rim in
  // the world's colour. Gradients are made once per colour.
  const holeShade = new Map();
  function drawRoadHole(g, x0, x1, hue) {
    const w = x1 - x0; if (w <= 0) return;
    const h = DH - GROUND + 2, col = typeof hue === 'string' && hue[0] === '#' ? hue.slice(0, 7) : '#c08cff';
    let sh = holeShade.get(col);
    if (!sh) {
      const down = g.createLinearGradient(0, GROUND, 0, DH); down.addColorStop(0, 'rgba(20,8,40,.15)'); down.addColorStop(1, 'rgba(20,8,40,.7)');
      sh = { down }; holeShade.set(col, sh);
    }
    g.save();
    g.clearRect(x0, GROUND - 1, w, h);                       // the road is gone: the backdrop behind the canvas shows
    g.fillStyle = sh.down; g.fillRect(x0, GROUND - 1, w, h); // depth: darker further down
    // walls: the road's cut edges, shaded inwards
    for (const [x, dir] of [[x0, 1], [x1, -1]]) {
      const wall = g.createLinearGradient(x, 0, x + dir * 16, 0); wall.addColorStop(0, 'rgba(20,8,40,.65)'); wall.addColorStop(1, 'rgba(20,8,40,0)');
      g.fillStyle = wall; g.fillRect(dir > 0 ? x : x - 16, GROUND - 1, 16, h);
    }
    // the rim where the road breaks off, in the world's colour
    g.strokeStyle = col; g.lineWidth = 3; g.lineCap = 'round'; g.shadowColor = col; g.shadowBlur = 8;
    g.beginPath(); g.moveTo(x0, GROUND); g.lineTo(x0, DH); g.moveTo(x1, GROUND); g.lineTo(x1, DH); g.stroke();
    g.restore();
  }
  OBSTACLES.tier = {
    free: true,
    parts(cx, gy, f, ob) {
      const x0 = xAt(ob.t - ob.span), x1 = xAt(ob.t + ob.span);
      if (ob.lvl === 0) return ob.safe ? { spikes: [], blocks: [] } : { spikes: [], blocks: [], pits: [{ x: x0, w: xAt(ob.t + ob.span - 0.3) - x0 }] };
      // Only the safe tier is there; a shot to another height falls into the hole below.
      if (!ob.safe) return { spikes: [], blocks: [] };
      return { spikes: [], blocks: [{ x: x0, y: topOf(ob), w: x1 - x0, h: 12, f: false, oneWay: ob.top !== undefined }] };   // the middle road: jump up through it
    },
    draw(g, ob, parts, hue) {
      const x0 = xAt(ob.t - ob.span), x1 = xAt(ob.t + ob.span);
      const col = CANNON_COLORS[ob.color].c;
      if (ob.lvl === 0) {
        if (ob.safe) return;
        drawRoadHole(g, x0, xAt(ob.t + ob.span - 0.3), hue);
        return;
      }
      if (!ob.safe) return;
      const top = topOf(ob);
      if (ob.top !== undefined) {
        // The middle road: a thick glowing beam with light falling under it.
        const gr = g.createLinearGradient(0, top + 16, 0, top + 70);
        gr.addColorStop(0, col + '55'); gr.addColorStop(1, col + '00');
        g.fillStyle = gr; g.fillRect(x0 + 6, top + 16, x1 - x0 - 12, 54);
        g.fillStyle = col; g.beginPath(); g.roundRect(x0, top, x1 - x0, 16, 8); g.fill();
        g.fillStyle = '#ffffffaa'; g.fillRect(x0 + 8, top + 3, x1 - x0 - 16, 4);
        g.strokeStyle = '#1f4a52'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x0, top, x1 - x0, 16, 8); g.stroke();
        return;
      }
      g.fillStyle = ob.safe ? col : '#b9add8'; g.beginPath(); g.roundRect(x0, top, x1 - x0, 12, 6); g.fill();
      g.fillStyle = '#ffffff66'; g.fillRect(x0 + 6, top + 2, x1 - x0 - 12, 3);
      g.strokeStyle = '#4a2a3a'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x0, top, x1 - x0, 12, 6); g.stroke();

    },
  };

  // Jump pad: a plate on the road, safe to touch (cyan glow, arrows flowing up).
  // Running onto it throws the player over the spikes after it.
  OBSTACLES.pad = {
    free: true,
    parts: (cx) => ({ spikes: [], blocks: [], cx }),
    draw(g, ob, parts) {
      const cx = parts.cx, w = B * 1.5, used = ob.usedAt !== undefined, squash = used ? Math.max(0, 1 - (songPos - ob.usedAt) / 0.2) : 0;
      g.save();
      // Arrows flowing up: "this throws you up", no words.
      if (!used || songPos - ob.usedAt < 0.4) {
        g.save(); g.beginPath(); g.rect(cx - w / 2, GROUND - B * 3, w, B * 3); g.clip();
        for (let k = 0; k < 4; k++) {
          const f = ((songPos * 1.6 + k / 4) % 1), y = GROUND - 10 - f * B * 2.8;
          g.globalAlpha = 0.85 * Math.sin(f * Math.PI);
          g.strokeStyle = '#5fe8ff'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
          g.beginPath(); g.moveTo(cx - 11, y + 8); g.lineTo(cx, y - 2); g.lineTo(cx + 11, y + 8); g.stroke();
        }
        g.restore();
      }
      // The plate: a cyan glowing frame around a spring top.
      const top = GROUND - 9 + squash * 4;
      g.globalAlpha = 1;
      g.fillStyle = '#5fe8ff33'; g.beginPath(); g.roundRect(cx - w / 2 - 6, top - 6, w + 12, GROUND - top + 8, 10); g.fill();
      g.fillStyle = '#e9fbff'; g.beginPath(); g.roundRect(cx - w / 2, top, w, GROUND - top + 2, 6); g.fill();
      g.strokeStyle = '#5fe8ff'; g.lineWidth = 3; g.stroke();
      g.strokeStyle = '#2aa6c8'; g.lineWidth = 2;
      for (let x = cx - w / 2 + 8; x < cx + w / 2 - 4; x += 9) { g.beginPath(); g.moveTo(x, top + 3); g.lineTo(x + 4, GROUND - 1); g.stroke(); }
      g.restore();
    },
  };

  // Notes for jumps that have no obstacle of their own (stairs, arm).
  OBSTACLES.step = { free: false, parts: () => ({ spikes: [], blocks: [] }), draw() {} };

  // Stairs: long steps of 1-3 levels. Each rises out of the floor on its beat.
  const STEP_H = B * 0.8;
  OBSTACLES.stair = {
    free: true,
    parts(cx, gy, f, ob) {
      const x0 = xAt(ob.from), x1 = xAt(ob.to), h = ob.lvl * STEP_H;
      return { spikes: [], blocks: [{ x: x0, y: GROUND - h, w: x1 - x0, h, f: false }] };
    },
    draw(g, ob, parts) {
      const bl = parts.blocks[0], rise = ease((songPos - ob.appear) / 0.18);
      if (rise <= 0) return;
      const h = bl.h * rise, y = GROUND - h;
      g.fillStyle = ['#2ec8bb', '#2f4bb8', '#e04436'][ob.lvl - 1]; g.beginPath(); g.roundRect(bl.x, y, bl.w, h, 8); g.fill();
      g.fillStyle = '#ffffff33'; g.beginPath(); g.roundRect(bl.x + 4, y + 4, bl.w - 8, Math.min(10, h * 0.3), 4); g.fill();
      g.strokeStyle = '#4a2a3a'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(bl.x, y, bl.w, h, 8); g.stroke();
      g.fillStyle = '#ffffff';
      for (let k = 0; k < ob.lvl; k++) { g.beginPath(); g.arc(bl.x + bl.w / 2 + (k - (ob.lvl - 1) / 2) * 12, y + 11, 4, 0, 6.283); g.fill(); }
    },
  };

  // Catch A: a prize the crane drops. It lands one beat before the player
  // reaches it (so it is on the floor well ahead), with a shadow a beat earlier.
  // A shooting star with a cross little face (it is no pick-up): drawn once per size.
  const starBakes = new Map();
  function fallenStar(size) {
    const k = typeof SC === 'number' && SC > 0 ? SC : 1, key = size + ':' + k, hit = starBakes.get(key); if (hit) return hit;
    const c = document.createElement('canvas'); c.width = c.height = Math.ceil(size * k);
    const g = c.getContext('2d'); g.scale(c.width / 100, c.height / 100); g.translate(50, 53); g.lineJoin = 'round'; g.lineCap = 'round';
    const star = r => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.58 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); };
    star(37); g.lineWidth = 21; g.strokeStyle = '#4a2038'; g.stroke();                        // dark rim, round tips
    const gr = g.createLinearGradient(0, -44, 0, 40); gr.addColorStop(0, '#fff08a'); gr.addColorStop(0.55, '#ffc72e'); gr.addColorStop(1, '#ff8a2e');
    star(37); g.lineWidth = 11; g.strokeStyle = gr; g.stroke(); g.fillStyle = gr; g.fill();
    g.fillStyle = '#ffffffb0'; g.beginPath(); g.ellipse(-9, -27, 4, 9, 0.35, 0, 6.283); g.fill();
    g.fillStyle = '#4a2038'; for (const x of [-11, 11]) { g.beginPath(); g.ellipse(x, 1, 4.6, 6.4, 0, 0, 6.283); g.fill(); }
    g.fillStyle = '#ffffff'; for (const x of [-9.4, 12.6]) { g.beginPath(); g.arc(x, -1.2, 1.8, 0, 6.283); g.fill(); }
    g.strokeStyle = '#4a2038'; g.lineWidth = 4; g.beginPath(); g.moveTo(-18, -11); g.lineTo(-7, -7); g.moveTo(18, -11); g.lineTo(7, -7); g.stroke();
    g.lineWidth = 3.4; g.beginPath(); g.arc(0, 15, 5, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    g.fillStyle = '#ff6f6f90'; for (const x of [-20, 20]) { g.beginPath(); g.ellipse(x, 10, 5, 3.2, 0, 0, 6.283); g.fill(); }
    starBakes.set(key, c); return c;
  }
  const STAR = B * 1.3;
  OBSTACLES.prize = {
    parts(cx) {
      return { spikes: [], blocks: [], hazards: [{ x: cx - B * 0.3, y: GROUND - B * 0.8, w: B * 0.6, h: B * 0.8 }], cx };
    },
    draw(g, ob, parts) {
      // It falls from above the screen (gravity: slow, then fast) with a tail of light,
      // and lands with a squash and a puff one beat before you get there.
      const cx = parts.cx, land = ob.t - TAP_OFFSET - ob.p, drop = 0.45;
      const rest = GROUND - STAR * 0.46;
      if (songPos < land) {   // its shadow on the floor grows as it comes down
        const near = Math.max(0, Math.min(1, 1 - (land - songPos) / (ob.p * 1.5)));
        g.fillStyle = `rgba(255,200,70,${0.2 + 0.6 * near})`;
        g.beginPath(); g.ellipse(cx, GROUND + 2, B * 0.65 * (0.5 + 0.5 * near), 5, 0, 0, 6.283); g.fill();
      }
      if (songPos < land - drop) return;   // still above the screen
      const u = Math.min(1, (songPos - (land - drop)) / drop), y = -B + (rest + B) * u * u, calm = window.reducedEffects;
      const after = songPos - land, sq = after > 0 && after < 0.22 ? Math.sin(after / 0.22 * Math.PI) * 0.24 : 0;
      const tail = after < 0 ? 1 : Math.max(0, 1 - after / 0.18);
      if (tail > 0 && !calm) {   // the tail, up and to the right where it came from
        const len = B * (2.2 + 2.4 * u);
        g.save(); g.translate(cx, Math.min(y, rest)); g.rotate(0.3);
        for (const [w, c, l] of [[0.5, '255,138,46', 1], [0.32, '255,214,70', 0.85], [0.14, '255,255,255', 0.65]]) {
          const gr = g.createLinearGradient(0, 0, 0, -len * l); gr.addColorStop(0, `rgba(${c},${0.85 * tail})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr;
          g.beginPath(); g.moveTo(-B * w, 0); g.quadraticCurveTo(-B * w * 0.6, -len * l * 0.5, 0, -len * l); g.quadraticCurveTo(B * w * 0.6, -len * l * 0.5, B * w, 0); g.closePath(); g.fill();
        }
        g.restore();
      }
      if (after > 0 && after < 0.4) {   // landing puff and sparks
        const a = 1 - after / 0.4; g.fillStyle = `rgba(255,255,255,${0.6 * a})`;
        for (const sgn of [-1, 1]) { g.beginPath(); g.ellipse(cx + sgn * (B * 0.5 + after * 70), GROUND - 3, B * (0.18 + after * 0.5), B * 0.1, 0, 0, 6.283); g.fill(); }
        if (!calm) { g.fillStyle = `rgba(255,225,74,${a})`; for (let i = 0; i < 6; i++) { const an = Math.PI * (1.1 + i * 0.16), d = B * 0.6 + after * 130; g.beginPath(); g.arc(cx + Math.cos(an) * d, rest + Math.sin(an) * d, 3.4 * a, 0, 6.283); g.fill(); } }
      }
      g.save(); g.translate(cx, Math.min(y, rest) + STAR * 0.46); g.rotate(u < 1 && !calm ? (1 - u) * 1.8 : 0); g.scale(1 + sq, 1 - sq);   // pivot at its foot
      g.drawImage(fallenStar(STAR), -STAR / 2, -STAR * 0.96, STAR, STAR);
      g.restore();
    },
  };

  // Catch B: the arm, and the spikes it carries you over.
  OBSTACLES.arm = {
    free: true,
    parts: () => ({ spikes: [], blocks: [] }),
    draw(g, ob) {
      if (carry && carry.ob === ob) return;
      const x = xAt(ob.t), y = ob.y;
      g.strokeStyle = '#c7d2e8'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 18); g.lineTo(x, y - B * 0.7); g.stroke();
      drawArm(g, x, y, false);
      if (!ob.used) { g.strokeStyle = '#ffb14a'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, B * 0.6, 0, 6.283); g.stroke(); }
    },
  };
  OBSTACLES.spikebed = {
    free: true,
    parts(cx, gy, f, ob) {
      const x0 = xAt(ob.from), x1 = xAt(ob.to);
      return { spikes: [], blocks: [], hazards: [{ x: x0, y: GROUND - B * 0.6, w: x1 - x0, h: B * 0.6 }], x0, x1 };
    },
    draw(g, ob, parts, hue) {
      const first = Math.max(parts.x0, -B * 2), last = Math.min(parts.x1 - B, W + B);
      for (let x = parts.x0 + Math.max(0, Math.ceil((first - parts.x0) / B)) * B; x <= last; x += B) drawSpike({ x, y: GROUND - B, w: B, h: B, f: false }, hue);
    },
  };
  // A tap on a shock floor: only the mark in the road, the floor itself is the danger.
  OBSTACLES.zap = { parts: () => ({ spikes: [], blocks: [] }), draw() {} };
  // A small bump on a heavy floor, under the second half of the short jump: a late tap still has time.
  // A tap near its beat clears it (ob.hop, see onJump): the short jump leaves no other margin.
  OBSTACLES.bump = {
    offset: (ob, d) => (d - TAP_OFFSET + 0.165) * SPEED,
    parts: (cx, gy, f, ob) => ({ spikes: ob.hop ? [] : [{ x: cx - B * 0.32, y: GROUND - B * 0.6, w: B * 0.64, h: B * 0.6, f: false }], blocks: [], cx }),
    draw(g, ob, parts, hue) { drawSpike({ x: parts.cx - B * 0.32, y: GROUND - B * 0.62, w: B * 0.64, h: B * 0.64, f: false }, hue); },
  };
  // Route split: one-way ledges (jump up through them, land from above).
  const LEDGE_TOP = GROUND - B * 2.4;
  OBSTACLES.ledge = {
    free: true,
    parts(cx, gy, f, ob) {
      const x0 = xAt(ob.from), x1 = xAt(ob.to);
      return { spikes: [], blocks: [{ x: x0, y: LEDGE_TOP, w: x1 - x0, h: 10, f: false, oneWay: true }] };
    },
    draw(g, ob, parts) {
      const bl = parts.blocks[0];
      g.fillStyle = '#4ee6ffcc'; g.fillRect(bl.x, bl.y, bl.w, bl.h);
      g.strokeStyle = '#e9fbff'; g.lineWidth = 1.5; g.strokeRect(bl.x, bl.y, bl.w, bl.h);
      g.strokeStyle = '#4ee6ff55'; g.setLineDash([3, 5]);
      for (let x = bl.x + 12; x < bl.x + bl.w - 6; x += 24) { g.beginPath(); g.moveTo(x, bl.y + bl.h); g.lineTo(x, bl.y + bl.h + 14); g.stroke(); }
      g.setLineDash([]);
      if (ob.first) {
        g.fillStyle = '#e9fbff'; g.font = '700 11px "M PLUS 1p", sans-serif'; g.textAlign = 'left';
        g.fillText('↑ 長押しで上の道', bl.x, bl.y - 8);
      }
    },
  };
  // Lift: a platform bobbing on the beat, low at its jump-off beats.
  const LIFT_LOW = GROUND - B * 0.9, LIFT_AMP = B * 0.6;
  const liftTop = (ob, t) => LIFT_LOW - LIFT_AMP * (1 - Math.cos(2 * Math.PI * (t - ob.anchor) / ob.period)) / 2;
  OBSTACLES.lift = {
    free: true,
    parts(cx, gy, f, ob) {
      const x0 = xAt(ob.from), x1 = xAt(ob.to), y = liftTop(ob, songPos);
      return { spikes: [], blocks: [{ x: x0, y, w: x1 - x0, h: 12, f: false }] };
    },
    draw(g, ob, parts) {
      const bl = parts.blocks[0];
      g.strokeStyle = '#ffffff33'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(bl.x + bl.w / 2, bl.y + bl.h); g.lineTo(bl.x + bl.w / 2, GROUND); g.stroke();
      g.fillStyle = '#ffb14a'; g.fillRect(bl.x, bl.y, bl.w, bl.h);
      g.strokeStyle = '#fff3d6'; g.lineWidth = 1.5; g.strokeRect(bl.x, bl.y, bl.w, bl.h);
    },
  };

  // Rescue: a ring over a hole that shows the sky. The hole is as wide as a jump
  // tapped within GREAT allows (early taps land in it); the lower rim catches
  // late taps. The upper rim is out of reach of an ordinary (even held) jump.
  // Hole edges in seconds from the ring: a late GREAT take-off is still before it,
  // an early jump (airtime 0.55-0.67s) of about 0.15-0.2s lands inside it.
  const RING_HOLE = [0.11, 0.15], RING_RIM_W = B * 0.35;
  const RING_TOP = GROUND - B * 4.7, RING_LOW = GROUND - B * 1.28, RING_RIM = 10;
  const RING_CY = (RING_TOP + RING_LOW) / 2, RING_RY = (RING_LOW - RING_TOP) / 2 + RING_RIM / 2;
  const ringRims = cx => [
    { x: cx - RING_RIM_W / 2, y: RING_TOP - RING_RIM, w: RING_RIM_W, h: RING_RIM },
    { x: cx - RING_RIM_W / 2, y: RING_LOW, w: RING_RIM_W, h: RING_RIM },
  ];
  // The HOME ring from Cosmii Rescue: an oval float in pink, cream and green
  // with stars, outlined like the Cosmii stickers. Baked once per scale; the
  // lower arc is drawn again over the player so it looks like passing through.
  // Asset/worlds/rescue/home-ring.png, if present, replaces the drawing.
  const RING_T = 16, RING_ORY = RING_RY + RING_T / 2, RING_ORX = RING_ORY * 0.62;
  const ringImg = new Image(); ringImg.src = 'Asset/worlds/rescue/home-ring.png';
  const rescueCakeImg = new Image(); rescueCakeImg.src = 'Asset/worlds/rescue/cake.png';
  let ringBake = null;
  function bakeRing() {
    const sc = typeof SC === 'number' && SC > 0 ? SC : 1;
    if (ringBake && ringBake.sc === sc && ringBake.img === !!ringImg.naturalWidth) return ringBake;
    const w = RING_ORX * 2 + 8, h = RING_ORY * 2 + 8, cx = w / 2, cy = h / 2;
    const make = front => {
      const c = document.createElement('canvas'); c.width = Math.ceil(w * sc); c.height = Math.ceil(h * sc);
      const g = c.getContext('2d'); g.scale(sc, sc);
      if (front) { g.beginPath(); g.rect(0, cy + RING_ORY * 0.55, w, h); g.clip(); }
      if (ringImg.naturalWidth) {
        const iw = ringImg.naturalWidth, ih = ringImg.naturalHeight;
        g.drawImage(ringImg, iw * 0.09, ih * 0.04, iw * 0.84, ih * 0.92, 4, 4, w - 8, h - 8);
        return c;
      }
      const orx = RING_ORX, ory = RING_ORY, irx = orx - RING_T, iry = ory - RING_T;
      const seg = (a0, a1) => { g.beginPath(); g.ellipse(cx, cy, orx, ory, 0, a0, a1); g.ellipse(cx, cy, irx, iry, 0, a1, a0, true); g.closePath(); };
      const cols = ['#ff8fb8', '#fff4e6', '#ff8fb8', '#a8e07a', '#fff4e6', '#ff8fb8', '#a8e07a', '#fff4e6', '#ff8fb8', '#a8e07a'];
      const N = cols.length, st = Math.PI * 2 / N, base = -Math.PI / 2 - st / 2;
      for (let k = 0; k < N; k++) {
        seg(base + k * st, base + (k + 1) * st); g.fillStyle = cols[k]; g.fill();
        g.strokeStyle = 'rgba(90,48,64,.35)'; g.lineWidth = 1.2; g.stroke();
        if (k % 2 === 1 || cols[k] === '#a8e07a') {
          const a = base + (k + 0.5) * st, mx = cx + Math.cos(a) * (orx - RING_T / 2), my = cy + Math.sin(a) * (ory - RING_T / 2);
          g.fillStyle = k % 3 === 1 ? '#6fb8ff' : '#ffd94a'; g.beginPath();
          for (let i = 0; i < 10; i++) { const b = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.4 : 5.2; g.lineTo(mx + Math.cos(b) * r, my + Math.sin(b) * r); }
          g.closePath(); g.fill();
        }
      }
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.ellipse(cx, cy, orx - 5, ory - 5, 0, Math.PI * 1.08, Math.PI * 1.4); g.stroke(); g.lineCap = 'butt';
      g.strokeStyle = '#5a3040'; g.lineWidth = 2.5;
      g.beginPath(); g.ellipse(cx, cy, orx, ory, 0, 0, 7); g.stroke();
      g.beginPath(); g.ellipse(cx, cy, irx, iry, 0, 0, 7); g.stroke();
      return c;
    };
    ringBake = { sc, img: !!ringImg.naturalWidth, w, h, back: make(false), front: make(true) };
    return ringBake;
  }
  function drawHomeRing(g, cx, front, lit) {
    const r = bakeRing();
    g.drawImage(front ? r.front : r.back, cx - r.w / 2, RING_CY - r.h / 2, r.w, r.h);
    if (lit && !front) {
      g.strokeStyle = '#ffd94a'; g.lineWidth = 4;
      g.beginPath(); g.ellipse(cx, RING_CY, RING_ORX + 5, RING_ORY + 5, 0, 0, 7); g.stroke();
    }
  }
  OBSTACLES.ring = {
    parts(cx) {
      // The hole is not a core pit: ringStep makes the player fall into it.
      const a = RING_HOLE[0] * SPEED, b = RING_HOLE[1] * SPEED;
      return { spikes: [], blocks: [], hole: { x: cx - a, w: a + b }, cx };
    },
    draw(g, ob, parts) {
      const pit = parts.hole, x0 = pit.x - B * 0.15, x1 = pit.x + pit.w + B * 0.15;
      g.clearRect(x0, GROUND - 2, x1 - x0, DH - GROUND + 2);
      g.strokeStyle = '#e9fbff'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x0, GROUND); g.lineTo(x0, DH); g.moveTo(x1, GROUND); g.lineTo(x1, DH); g.stroke();
      drawHomeRing(g, parts.cx, false, ob.inAt !== undefined && songPos - ob.inAt < 0.5);
      // Jump guide: the PERFECT jump's path, from the floor mark through the
      // middle of the ring (with the jump marks setting; not in blackouts).
      const dt = ob.t - songPos;
      if (window.jumpMarks && ob.inAt === undefined && dt > -0.2 && dt < 1.4 && inDark() < 0.05) {
        const x0 = xAt(ob.t - TAP_OFFSET), span = JUMP_T * SPEED, near = Math.max(0, Math.min(1, (1.4 - dt) / 0.6));
        g.save(); g.globalAlpha = 0.75 * near; g.strokeStyle = '#ffd94a'; g.lineWidth = 2.5; g.setLineDash([5, 7]); g.lineCap = 'round';
        g.beginPath();
        for (let i = 0; i <= 24; i++) { const u = i / 24, x = x0 + u * span, y = GROUND - B / 2 - JUMP_H * 4 * u * (1 - u); i ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke(); g.setLineDash([]);
        const pulse = 4 + Math.abs(Math.sin(songPos * 6)) * 3;
        g.fillStyle = '#ffd94a'; g.beginPath();
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? pulse * 0.4 : pulse * 1.6; g.lineTo(parts.cx + Math.cos(a) * r, RING_CY + Math.sin(a) * r); }
        g.closePath(); g.fill(); g.restore();
      }
    },
    drawFront(g, ob) { drawHomeRing(g, xAt(ob.t), true, false); },
  };

  // Rescue: cakes thrown at the player, flying faster than the scroll. A low cake
  // is jumped like a spike; a high one (free note) passes over a player who stays down.
  const CAKE_K = 1.7;
  OBSTACLES.cake = {
    offset: (ob, d) => d * SPEED * CAKE_K,
    parts(cx, gy, f, ob) {
      const hz = ob.high ? { x: cx - B * 0.35, y: GROUND - B * 2.9, w: B * 0.7, h: B * 1.3 }
                         : { x: cx - B * 0.3, y: GROUND - B * 0.75, w: B * 0.6, h: B * 0.6 };
      return { spikes: [], blocks: [], hazards: [hz], cx, cy: hz.y + hz.h / 2 };
    },
    draw(g, ob, parts) {
      const cx = parts.cx, cy = parts.cy, d = ob.t - songPos;
      // Its flight line, a little ahead of it: shows the height it comes at.
      if (d > -0.2 && d < 1.6) {
        g.save(); g.globalAlpha = Math.min(1, (1.6 - d) / 0.5) * 0.7;
        g.strokeStyle = '#ffd0a0'; g.lineWidth = 2; g.setLineDash([6, 6]);
        g.beginPath(); g.moveTo(Math.min(cx, W + 20), cy); g.lineTo(player.x - B, cy); g.stroke(); g.restore();
      }
      // Off screen to the right: a marker at the edge where it will come in.
      if (cx > W + B * 0.5) {
        if (cx < W * 1.6) { g.fillStyle = '#ffb14a'; g.beginPath(); g.moveTo(W - 6, cy); g.lineTo(W - 20, cy - 9); g.lineTo(W - 20, cy + 9); g.closePath(); g.fill(); }
        return;
      }
      const s = ob.high ? 1.15 : 1;
      const world = window.worldSkins?.current(true);
      const useCakeArt = (world === 'rescue' || world === 'mogu') && rescueCakeImg.naturalWidth;
      const artScale = world === 'rescue' ? 1.5 : 1;
      const hazard = parts.hazards[0];
      const w = useCakeArt ? Math.max(B * 0.8 * s, hazard.h * 0.85) * artScale : B * 0.8 * s;
      const h = useCakeArt ? hazard.h * artScale : B * 0.55 * s;
      const x = cx - w / 2, y = useCakeArt ? hazard.y + hazard.h - h : cy - h / 2;
      g.strokeStyle = '#ffffff66'; g.lineWidth = 2;
      for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x + w + 6, y + 4 + k * h / 3); g.lineTo(x + w + 22 + k * 4, y + 4 + k * h / 3); g.stroke(); }
      if (useCakeArt) {
        g.drawImage(rescueCakeImg, x, y, w, h);
        return;
      }
      g.fillStyle = '#f7d9a8'; g.fillRect(x, y + h * 0.35, w, h * 0.65);
      g.fillStyle = '#ffffff'; g.fillRect(x, y + h * 0.15, w, h * 0.25);
      g.fillStyle = '#ff9db5'; g.fillRect(x, y + h * 0.6, w, h * 0.1);
      g.strokeStyle = '#5a3040'; g.lineWidth = 2; g.strokeRect(x, y + h * 0.15, w, h * 0.85);
      g.fillStyle = '#e8364a'; g.beginPath(); g.arc(cx, y + h * 0.08, h * 0.17, 0, 6.283); g.fill();
    },
  };

  // MOGU MOGU's green Cosmii seen from the side, facing right, in the cast art's
  // style (colours measured from cast-neon/green.png): lime body shading to deep
  // green, white gloss, cyan rim at the back and magenta at the front inside a
  // thick dark-purple outline, cream face with a brown edge, closed eyes, blush,
  // a yellow star and the sprout. The body is baked once per size and scale;
  // the feet, the reaching arm and the mouth move every frame.
  // MOGU: the green Cosmii seen from the side (face at the front, the usual
  // sleepy eyes). Its mouth opens inside the face ("あーん"); it never sticks out.
  const moguBakes = new Map();   // one bake per size: the chaser and the small one in the gauge
  // MOGU's picture (Asset/worlds/mogu/mogu.png, 576px): the body and each foot cut out once
  // per size, so the feet can run and the mouth can open over the face.
  function bakeMogu(R) {
    const im = window.worldSkins?.art('mogu', 'mogu.png'); if (!im) return null;
    const sc = typeof SC === 'number' && SC > 0 ? SC : 1, key = R + '|' + sc, hit = moguBakes.get(key); if (hit) return hit;
    const k = R * 2.95 / 576, cut = (x, y, w, h) => {
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * k * sc)); c.height = Math.max(1, Math.ceil(h * k * sc));
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h, 0, 0, c.width, c.height); return { c, x, y, w, h };
    };
    const bake = { k, body: cut(0, 0, 576, 487), feet: [cut(180, 440, 118, 136), cut(298, 440, 96, 136)] };
    if (moguBakes.size > 8) moguBakes.clear();
    moguBakes.set(key, bake); return bake;
  }
  // R: half the body's width; (cx, cy) its middle, the feet at cy + 1.02 R. o: how far the mouth is open (0..1.5).
  function drawMogu(g, cx, cy, R, o, run) {
    const b = bakeMogu(R); if (!b) { g.fillStyle = '#8fdc2e'; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.fill(); return; }
    g.save(); g.translate(cx, cy + R * 1.02); g.scale(b.k, b.k); g.translate(-280, -567);   // from here in the picture's own pixels
    b.feet.forEach((f, i) => { const a = songPos * 17 + i * Math.PI, lift = run ? Math.max(0, Math.sin(a)) * 26 : 0, dx = run ? Math.cos(a) * 20 : 0; g.drawImage(f.c, f.x + dx, f.y - lift, f.w, f.h); });
    g.drawImage(b.body.c, 0, 0, 576, 487);
    const q = Math.min(1, Math.max(0, (o - 0.2) / 1.2));
    if (q > 0.02) {   // あーん: the eyes and cheeks go up, the mouth fills the face
      const up = 52 * Math.min(1, q * 1.6);
      let gr = g.createLinearGradient(0, 240, 0, 430); gr.addColorStop(0, '#fdf0e6'); gr.addColorStop(0.55, '#fbe3d2'); gr.addColorStop(1, '#f3cfb4');
      g.fillStyle = gr; g.beginPath(); g.ellipse(312, 336, 127, 90, 0, 0, 6.283); g.fill();
      g.save(); g.clip(); g.fillStyle = 'rgba(255,150,165,.72)'; for (const x of [216, 418]) { g.beginPath(); g.ellipse(x, 382 - up, 30, 29, 0, 0, 6.283); g.fill(); } g.restore();
      g.strokeStyle = '#3a1512'; g.lineWidth = 17; g.lineCap = 'round'; const tilt = 7 * q;
      g.beginPath(); g.moveTo(219, 337 - up + tilt); g.lineTo(285, 337 - up - tilt); g.moveTo(371, 337 - up - tilt); g.lineTo(424, 337 - up + tilt); g.stroke(); g.lineCap = 'butt';
      const w = 16 + 84 * q, h = 9 + 57 * q, y = 364 + 6 * q;
      g.save(); g.beginPath(); g.ellipse(316, y, w, h, 0, 0, 6.283); gr = g.createLinearGradient(0, y - h, 0, y + h); gr.addColorStop(0, '#2c0508'); gr.addColorStop(0.55, '#7a1220'); gr.addColorStop(1, '#c2303f'); g.fillStyle = gr; g.fill();
      g.clip(); g.fillStyle = '#ff7f92'; g.beginPath(); g.ellipse(316, y + h * 0.92, w * 0.68, h * 0.5, 0, 0, 6.283); g.fill(); g.restore();
    }
    g.restore();
  }

  // 3Match: "?" blocks floating over the road (one-way: you pass through them
  // from below and the sides, and land on them from above). Landing switches a
  // block to its colour (red, green, purple, pink or blue).
  const TILE_TOP = GROUND - B * 1.4, TILE_SQ = B * 2.6,  // big and low: easy to land on
  TILE_FACES = ['red', 'green', 'purple', 'pink', 'blue'];
  const TILE_COL = { red: ['#ff8c8c', '#e8364a'], green: ['#b6ef6a', '#5fbf1f'], purple: ['#cfb2ff', '#8f62e8'],
                     pink: ['#ffc0dc', '#f06aa8'], blue: ['#a8d6ff', '#3a8bff'] };
  const tileBakes = new Map();
  function tileBlock(kind) {   // one baked block: 'plain' or a colour
    const face = kind === 'plain' ? null : window.worldSkins?.art('match', kind + '.png');
    const sc = typeof SC === 'number' && SC > 0 ? SC : 1, key = kind + '|' + sc + '|' + !!face;
    let c = tileBakes.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = Math.ceil(B * sc);
    const g = c.getContext('2d'); g.scale(sc, sc);
    const [hi, lo] = kind === 'plain' ? ['#f4efff', '#c9b8f0'] : TILE_COL[kind];
    const gr = g.createLinearGradient(0, 0, 0, B); gr.addColorStop(0, hi); gr.addColorStop(1, lo);
    g.beginPath(); g.roundRect(1.5, 1.5, B - 3, B - 3, 8); g.fillStyle = gr; g.fill();
    g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.roundRect(3, B - 9, B - 6, 6, 3); g.fill();          // bottom shade
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.roundRect(6, 5, B - 12, 6, 3); g.fill();      // top gloss
    g.beginPath(); g.arc(8, 15, 2.2, 0, 6.283); g.fill();
    g.strokeStyle = '#4a2a3a'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(1.5, 1.5, B - 3, B - 3, 8); g.stroke();
    if (kind === 'plain') {
      g.fillStyle = '#ffffff'; g.font = '800 18px "M PLUS 1p", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('?', B / 2, B / 2 + 2);
    } else if (face) {
      window.worldSkins.drawArt(g, 'match', kind + '.png', 4, 4, B - 8, B - 8);
    }
    tileBakes.set(key, c); return c;
  }
  // A square block. On an on-beat jump (PERFECT/GREAT) it slides under the
  // player to catch the landing (ob.shift); otherwise you pass through it.
  const tileX = ob => xAt(ob.t) + (ob.shift || 0);
  OBSTACLES.tile = {
    free: true,
    parts(cx, gy, f, ob) {
      const x = tileX(ob) - TILE_SQ / 2;
      return { spikes: [], blocks: [{ x, y: TILE_TOP, w: TILE_SQ, h: TILE_SQ * 0.5, f: false, oneWay: true }], x0: x, x1: x + TILE_SQ };
    },
    draw(g, ob) {
      const lit = ob.lit !== undefined, cx = tileX(ob);
      // The switch: a quick squash-and-stretch as the colour comes in.
      const sw = lit ? Math.min(1, (songPos - ob.lit) / 0.18) : 0, squash = lit && sw < 1 ? 1 - 0.25 * Math.sin(sw * Math.PI) : 1;
      const shake = ob.bad !== undefined && songPos - ob.bad < 0.3 ? Math.sin((songPos - ob.bad) * 60) * 3 : 0;
      const w = TILE_SQ * (2 - squash) * 0.5 + TILE_SQ * 0.5 * squash, h = TILE_SQ * squash;
      g.save(); if (ob.bad !== undefined) g.globalAlpha = 0.55;
      if (!lit && ob.bad === undefined) {   // "land here": a down arrow bouncing on the beat
        const hop = Math.abs(Math.sin(((songPos % run.p) / run.p) * Math.PI)) * 6, ay = TILE_TOP - 14 - hop;
        g.fillStyle = '#ff7fb0'; g.strokeStyle = '#4a2a3a'; g.lineWidth = 2; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(cx - 9, ay - 10); g.lineTo(cx + 9, ay - 10); g.lineTo(cx, ay); g.closePath(); g.fill(); g.stroke();
      }
      g.drawImage(tileBlock(lit ? ob.face : 'plain'), cx - w / 2 + shake, TILE_TOP + (TILE_SQ - h), w, h);
      if (lit) window.worldSkins?.face(g, ob.face, cx + shake, TILE_TOP + TILE_SQ - h / 2, Math.round(TILE_SQ * 0.78));
      g.restore();
    },
  };
  // The door after a row: three lamps fill as its blocks switch; all three open it.
  const DOOR_H = B * 5.2;
  OBSTACLES.door = {
    free: true,
    parts(cx, gy, f, ob) {
      if (ob.openAt !== undefined) return { spikes: [], blocks: [], cx };
      return { spikes: [], blocks: [], hazards: [{ x: cx - B * 0.45, y: GROUND - DOOR_H, w: B * 0.9, h: DOOR_H }], cx };
    },
    draw(g, ob, parts) {
      const cx = parts.cx, lift = ob.openAt === undefined ? 0 : Math.min(1, (songPos - ob.openAt) / 0.35) * DOOR_H * 0.92;
      const x = cx - B * 0.6, w = B * 1.2, top = GROUND - DOOR_H;
      // Frame posts stay; the panel slides up when it opens.
      g.fillStyle = '#ffffff'; g.strokeStyle = '#4a2a3a'; g.lineWidth = 2.5;
      for (const px of [x - 8, x + w]) { g.beginPath(); g.roundRect(px, top - 10, 8, DOOR_H + 10, 3); g.fill(); g.stroke(); }
      g.beginPath(); g.roundRect(x - 10, top - 18, w + 20, 14, 6); g.fillStyle = '#ffb3d1'; g.fill(); g.stroke();
      g.save(); g.beginPath(); g.rect(x - 2, top - 4, w + 4, DOOR_H + 4); g.clip();
      const py = top - lift;
      const gr = g.createLinearGradient(0, py, 0, py + DOOR_H); gr.addColorStop(0, '#e6dcff'); gr.addColorStop(1, '#c9b8f0');
      g.beginPath(); g.roundRect(x, py, w, DOOR_H, 8); g.fillStyle = gr; g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.roundRect(x + 6, py + 8, 6, DOOR_H - 16, 3); g.fill();
      // Three lamps: lit in the row's colour as each block is landed on.
      const tiles = level.filter(o => o.type === 'tile' && o.group === ob.group);
      tiles.forEach((t, i) => {
        const ly = py + DOOR_H * 0.3 + i * B * 0.95;
        g.beginPath(); g.arc(cx, ly, B * 0.3, 0, 6.283);
        g.fillStyle = t.lit !== undefined ? TILE_COL[t.face][1] : '#ffffff'; g.fill(); g.stroke();
        if (t.lit === undefined) { g.fillStyle = '#c9b8f0'; g.font = '800 13px "M PLUS 1p", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', cx, ly + 1); }
        else { g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(cx - 4, ly - 4, 3, 0, 6.283); g.fill(); }
      });
      g.restore();
    },
  };

  function drawArm(g, x, y, closed) {
    g.fillStyle = '#c78b53'; g.beginPath(); g.roundRect(x - B * 0.35, y - B * 0.75, B * 0.7, B * 0.4, 6); g.fill();
    g.strokeStyle = '#4a2a3a'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#ffd94a'; g.beginPath(); g.arc(x, y - B * 0.55, 3.5, 0, 6.283); g.fill();
    g.strokeStyle = '#fff4e6'; g.lineWidth = 4; g.lineCap = 'round';
    const o = closed ? 0.18 : 0.45;
    g.beginPath(); g.moveTo(x - B * 0.2, y - B * 0.35); g.lineTo(x - B * o, y + B * 0.05); g.lineTo(x - B * 0.15, y + B * 0.35);
    g.moveTo(x + B * 0.2, y - B * 0.35); g.lineTo(x + B * o, y + B * 0.05); g.lineTo(x + B * 0.15, y + B * 0.35); g.stroke();
    g.lineCap = 'butt';
  }

  function drawCannon(g, x, groundY, col, angle) {
    g.save(); g.translate(x, groundY - B * 0.45); g.rotate(angle);
    if (!window.worldSkins?.drawArt(g, 'cannon', 'barrel.png', -B * 0.35, -B * 0.43, B * 1.55, B * 0.86)) {
      g.fillStyle = col; g.fillRect(-B * 0.2, -B * 0.38, B * 1.15, B * 0.76);
      g.fillStyle = '#ffffff55'; g.fillRect(-B * 0.1, -B * 0.3, B * 0.9, B * 0.16);
      g.strokeStyle = '#4a2a3a'; g.lineWidth = 2.5; g.strokeRect(-B * 0.2, -B * 0.38, B * 1.15, B * 0.76);
      g.fillStyle = '#e7c46a'; g.fillRect(B * 0.85, -B * 0.45, B * 0.22, B * 0.9); g.strokeRect(B * 0.85, -B * 0.45, B * 0.22, B * 0.9);
    }
    g.restore();
    g.fillStyle = '#e7c46a'; g.beginPath(); g.arc(x, groundY - B * 0.25, B * 0.34, 0, 6.283); g.fill();
    g.strokeStyle = '#4a2a3a'; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = col; g.beginPath(); g.arc(x, groundY - B * 0.25, B * 0.21, 0, 6.283); g.fill();
    g.strokeStyle = '#4a2a3a'; g.lineWidth = 1.5; g.stroke();
  }

  // ---------- Chart building ----------
  // Tutorial stages: a hand-made course on the song's beats instead of the core
  // chart. Coins draw the jump to make: a plain arc, a high one, a double one.
  // Its tall block stands a little further on than a tower: a long press started
  // 0.1s late still clears it, a short tap does not.
  OBSTACLES.lessontower = { highCoin: true, parts: OBSTACLES.tower.parts, offset: (ob, d) => (d + 0.07) * SPEED };
  function buildLesson(built, ctx) {
    const L = ctx.gimmick.lesson, notes = [];
    for (const { t } of ctx.beats) {
      const n = notes.length, due = n ? notes[n - 1].tap + L.gaps[(n - 1) % L.gaps.length] - 0.12 : L.first;
      if (t >= due && t < ctx.duration - 2) notes.push({ tap: t, kind: L.seq[n % L.seq.length] });
    }
    built.obs = notes.map(({ tap, kind }) => ({ t: tap + TAP_OFFSET, type: kind === 'orb' ? 'spike' : kind === 'tower' ? 'lessontower' : kind, teach: kind === 'orb' ? 'orb' : kind === 'tower' ? 'hold' : 'tap' }));
    built.coins = []; built.orbs = []; built.zones = [];
    const at = (t, h) => built.coins.push({ t, y: GROUND - B / 2 - h });
    for (const o of built.obs) {
      if (o.teach === 'orb') {
        built.orbs.push({ t: o.t, y: GROUND - B / 2 - JUMP_H });
        at(o.t + 0.12, JUMP_H * 1.55); at(o.t + 0.24, JUMP_H * 1.75); at(o.t + 0.36, JUMP_H * 1.55);
      } else if (o.teach === 'hold') { at(o.t - 0.08, JUMP_H * 1.3); at(o.t + 0.06, JUMP_H * 1.4); at(o.t + 0.2, JUMP_H * 1.25); }
      else { at(o.t - 0.13, JUMP_H * 0.75); at(o.t, JUMP_H); at(o.t + 0.13, JUMP_H * 0.75); }
    }
    // One coin on the road between two jumps: something to run for.
    for (let i = 0; i + 1 < built.obs.length; i++) at((built.obs[i].t + built.obs[i + 1].t) / 2 + 0.1, 0);
    built.coins.sort((a, c) => a.t - c.t);
    Object.assign(built, { sections: [], dark: [], bites: [], sabi: null, p: periodOf(ctx.beats) });
  }
  function build(built, ctx) {
    if (ctx.gimmick?.lesson) return buildLesson(built, ctx);
    const gm = ctx.gimmick || {}, p = periodOf(ctx.beats), rng = mulberry32(ctx.seed * 7919 + 13);
    const taps = ctx.beats.map(b => b.t).filter(t => t > 2 && t < ctx.duration - 2);
    const inZone = t => built.zones.some(z => t >= z.start - 0.5 && t <= z.end + 0.5);
    const reserved = [];
    const isReserved = t => reserved.some(([a, b]) => t >= a && t <= b);
    const clear = (a, b) => {
      built.obs = built.obs.filter(o => o.t < a || o.t > b);
      built.coins = built.coins.filter(c => c.t < a || c.t > b);
      built.orbs = built.orbs.filter(o => o.t < a || o.t > b);
      dropZones(a, b);
      reserved.push([a, b]);
    };
    const dropZones = (a, b) => {
      for (const z of built.zones) {
        if (z.end < a - 0.5 || z.start > b + 0.5) continue;
        // Collectables in a removed flip zone were mirrored to the ceiling: put them back.
        for (const c of built.coins) if (c.t >= z.start && c.t < z.end) c.y = DH - c.y;
        for (const o of built.orbs) if (o.t >= z.start && o.t < z.end) o.y = DH - o.y;
      }
      built.zones = built.zones.filter(z => z.end < a - 0.5 || z.start > b + 0.5);
    };
    const beatAfter = t => taps.find(x => x >= t);
    // Where n sections go: the hand-picked spots for a few, evenly over the
    // song for more (long songs get the gimmick all the way through).
    const spots = (n, preset) => n <= preset.length ? preset.slice(0, n)
      : Array.from({ length: n }, (_, i) => 0.1 + 0.8 * (i + 0.5) / n);
    const wantZones = gm.groove || gm.tilt ? 0 : Math.max(built.zones.length, gm.flip || 0);
    built.sections = [];
    // Sections first (they clear their stretch), then conversions, then darkness.
    if (gm.cannon) {
      // Cannon relay (大砲バトン): get into the cannon on the road; on the next
      // beat tap to fire into the next cannon floating ahead, and so on; the
      // last (gold) one fires to the top rail, where spikes come on the beat.
      // A missed shot drops you out of the cannon into the hole below.
      const chains = gm.cannon.map(c => Array.isArray(c) ? c : [c]), n = chains.length;
      const m = p >= 0.45 ? 1 : 2, P = m * p;                 // one hop = board on a beat, fire on the next
      const FLOAT = [GROUND - B * 2.1, GROUND - B * 3.2];      // floating cannons alternate between two heights
      const RAIL = TIER_TOP[2];
      chains.forEach((chain, k) => {
        const e0 = beatAfter(ctx.duration * (gm.cannonAt ? gm.cannonAt[k] : n === 1 ? 0.3 : 0.2 + k * 0.45));
        if (e0 === undefined) return;
        const i0 = taps.indexOf(e0), N = chain.length, bt = j => taps[i0 + j * m];
        if (bt(2 * N + 6) === undefined) return;
        const land = bt(2 * N), ze = bt(2 * N + 5) + 0.35;
        const from = e0 - 0.9, to = ze + 1.8;
        if (to > ctx.duration - 1.5 || reserved.some(([a, b]) => from < b && to > a)) return;
        clear(from, to);
        const ys = chain.map((_, c) => c === 0 ? GROUND : FLOAT[(c - 1) % 2]);
        chain.forEach((color, c) => {
          const next = c < N - 1 ? { t: bt(2 * c + 2), y: ys[c + 1] } : { t: land, y: RAIL };
          built.obs.push({ t: bt(2 * c), type: 'cannon', color, sec: `c${k}_${c}`, chain: k, idx: c, y: ys[c], fire: bt(2 * c + 1), next, last: c === N - 1, free: true });
          built.obs.push({ t: bt(2 * c + 1) + TAP_OFFSET, type: 'shot', noMark: true });
          built.coins.push({ t: (bt(2 * c + 1) + next.t) / 2, y: Math.min(ys[c], next.y) - B * 1.6 });
        });
        const ps = e0 + TAP_OFFSET + 0.25;
        built.obs.push({ t: (ps + ze) / 2, span: (ze - ps) / 2, type: 'tier', lvl: 0, safe: false, color: 'gold', sec: 'c' + k, free: true });
        built.obs.push({ t: (land - 0.15 + ze) / 2, span: (ze - land + 0.15) / 2, type: 'tier', lvl: 2, safe: true, color: 'gold', sec: 'c' + k, free: true });
        const spikes = [bt(2 * N + 2), bt(2 * N + 4)];
        for (const t of spikes) built.obs.push({ t: t + TAP_OFFSET, type: 'railspike', lvl: 2, markY: RAIL });
        for (let t = land + 0.3; t < ze - 0.3; t += p) {
          const near = spikes.some(x => Math.abs(x + TAP_OFFSET - t) < 0.25);
          built.coins.push({ t, y: RAIL - (near ? B * 1.9 : B / 2) });
        }
        built.sections.push({ kind: 'cannon', sec: 'c' + k, from, to, color: chain[0] });
      });
    }
    // Airtime of a plain tap landing dh px higher (negative: lower).
    const air = dh => (V0 + Math.sqrt(Math.max(0, V0 * V0 - 2 * GRAV * dh))) / GRAV;
    if (gm.stairs) {
      // One step per beat only if a jump fits in a beat; otherwise every two beats.
      const m = p >= 0.6 ? 1 : 2, lv = [1, 2, 3, 2, 1], n = lv.length;
      const fracs = gm.stairsAt || spots(gm.stairs, [0.25, 0.5, 0.72]);
      for (const frac of fracs) {
        const b0 = beatAfter(ctx.duration * frac);
        if (b0 === undefined) continue;
        const i0 = taps.indexOf(b0), b = [];
        for (let k = 0; k <= n; k++) if (taps[i0 + k * m] !== undefined) b.push(taps[i0 + k * m]);
        if (b.length < n + 1) continue;
        const from = b[0] - 0.9, to = b[n] + JUMP_T + 0.9;
        if (to > ctx.duration - 1.5 || reserved.some(([a, c]) => from < c && to > a)) continue;
        clear(from, to);
        for (let k = 1; k <= n; k++) {
          const below = k === 1 ? 0 : lv[k - 2] * STEP_H, land = b[k - 1] + air(lv[k - 1] * STEP_H - below);
          const s0 = land - 0.12, s1 = b[k] + 0.22;
          built.obs.push({ t: (s0 + s1) / 2, span: (s1 - s0) / 2, type: 'stair', from: s0, to: s1, lvl: lv[k - 1], appear: b[k - 1] - p, free: true });
          built.coins.push({ t: (land + b[k]) / 2, y: GROUND - lv[k - 1] * STEP_H - B * 1.4 });
        }
        for (let k = 0; k <= n; k++) built.obs.push({ t: b[k] + TAP_OFFSET, type: 'step', k });
        built.sections.push({ kind: 'stairs', from, to });
      }
    }
    // A hop needs a jump (0.5s) per step: one step per beat only if that fits.
    const stepBeats = p >= JUMP_T + 0.1 ? 1 : 2;   // one hop per beat only with real time on the ground between hops
    const sectionBeats = (frac, n) => {
      const b0 = beatAfter(ctx.duration * frac);
      if (b0 === undefined) return null;
      const i0 = taps.indexOf(b0), b = [];
      for (let k = 0; k <= n; k++) if (taps[i0 + k * stepBeats] !== undefined) b.push(taps[i0 + k * stepBeats]);
      return b.length === n + 1 ? b : null;
    };
    const free = (from, to) => !(to > ctx.duration - 1.5 || reserved.some(([a, c]) => from < c && to > a));
    if (gm.route) {
      const n = 6;
      for (const frac of gm.routeAt || spots(gm.route, [0.3, 0.62]).map(f => gm.lift ? f + 0.12 : f)) {
        const b = sectionBeats(frac, n); if (!b) continue;
        const from = b[0] - 0.9, to = b[n] + TAP_OFFSET + 0.9;
        if (!free(from, to)) continue;
        clear(from, to);
        // Spikes on the floor on every beat (the notes for both roads); ledges between them.
        for (let k = 0; k <= n; k++) built.obs.push({ t: b[k] + TAP_OFFSET, type: 'spike' });
        for (let k = 1; k <= n; k++) {
          const s0 = b[k - 1] + TAP_OFFSET + 0.12, s1 = b[k] + TAP_OFFSET - 0.12;
          built.obs.push({ t: (s0 + s1) / 2, span: (s1 - s0) / 2, type: 'ledge', from: s0, to: s1, first: k === 1, free: true });
          built.coins.push({ t: s0 + (s1 - s0) * 0.3, y: LEDGE_TOP - B * 0.6 }, { t: s0 + (s1 - s0) * 0.7, y: LEDGE_TOP - B * 0.6 });
        }
        built.sections.push({ kind: 'route', from, to });
      }
    }
    if (gm.mid) {
      // The middle road (like a cannon rail, reached with one jump): jump up on
      // the beat, run along it jumping its spikes on the beat over a hole, then
      // drop back down to a stretch of plain road.
      const n = 8;
      gm.midAt = gm.midAt || spots(gm.mid, [0.35, 0.7]);
      gm.midAt.forEach((frac, k) => {
        // Every beat (not every other one on fast songs): spikes come every two beats anyway.
        const b0 = beatAfter(ctx.duration * frac); if (b0 === undefined) return;
        const b = taps.slice(taps.indexOf(b0), taps.indexOf(b0) + n + 1); if (b.length < n + 1) return;
        const up = b[0], zs = up + 0.12, ze = b[n] + 0.35;   // starts just after the take-off: an early jump still lands on it
        const from = up - 0.9, to = ze + 1.8;
        if (to > ctx.duration - 1.5 || !free(from, to)) return;
        clear(from, to);
        built.obs.push({ t: up + TAP_OFFSET, type: 'step', k: 0 });
        const ps = up + TAP_OFFSET + 0.25;
        built.obs.push({ t: (ps + ze) / 2, span: (ze - ps) / 2, type: 'tier', lvl: 0, safe: false, color: 'mint', sec: 'm' + k, free: true });
        built.obs.push({ t: (zs + ze) / 2, span: (ze - zs) / 2, type: 'tier', lvl: 1, top: MID_TOP, safe: true, color: 'mint', sec: 'm' + k, free: true });
        const spikes = [];
        for (let j = 2; j < n - 1; j += 2) { spikes.push(b[j]); built.obs.push({ t: b[j] + TAP_OFFSET, type: 'railspike', lvl: 1, top: MID_TOP, markY: MID_TOP }); }
        for (let t = zs + 0.3; t < ze - 0.3; t += p) {
          const near = spikes.some(x => Math.abs(x + TAP_OFFSET - t) < 0.25);
          built.coins.push({ t, y: MID_TOP - (near ? B * 1.9 : B / 2) });
        }
        built.sections.push({ kind: 'mid', from, to });
      });
    }
    if (gm.lift) {
      const n = 5;
      for (const frac of gm.liftAt || spots(gm.lift, [0.25, 0.6])) {
        const b = sectionBeats(frac, n); if (!b) continue;
        const from = b[0] - 0.9, to = b[n] + JUMP_T + 0.9;
        if (!free(from, to)) continue;
        clear(from, to);
        const period = stepBeats * p;
        for (let k = 1; k <= n; k++) {
          const land = b[k - 1] + air(k === 1 ? GROUND - LIFT_LOW : 0);
          const s0 = land - 0.14, s1 = b[k] + 0.22;
          built.obs.push({ t: (s0 + s1) / 2, span: (s1 - s0) / 2, type: 'lift', from: s0, to: s1, anchor: b[k], period, free: true });
          built.coins.push({ t: (land + b[k]) / 2, y: LIFT_LOW - LIFT_AMP - B * 0.9 });
        }
        for (let k = 0; k <= n; k++) built.obs.push({ t: b[k] + TAP_OFFSET, type: 'step', k });
        const s0 = b[0] + 0.2, s1 = b[n] + JUMP_T - 0.12;
        built.obs.push({ t: (s0 + s1) / 2, span: (s1 - s0) / 2, type: 'spikebed', from: s0, to: s1, free: true });
        built.sections.push({ kind: 'lift', from, to });
      }
    }
    if (gm.match) {
      // Rows of three square blocks, one hop per beat: up from the road onto the
      // first, then from block to block (you run off the end of a block just
      // before the next beat; COYOTE in index.html still lets that tap jump).
      // Fast songs hop every other beat. Then the door.
      const rows = gm.match, n = 3, every = p >= 0.55 ? 1 : 2;
      const rowBeats = frac => {
        const b0 = beatAfter(ctx.duration * frac); if (b0 === undefined) return null;
        const i0 = taps.indexOf(b0), b = [];
        for (let k = 0; k <= n + 1; k++) if (taps[i0 + k * every] !== undefined) b.push(taps[i0 + k * every]);
        return b.length === n + 2 ? b : null;
      };
      let row = 0;
      for (const frac of gm.matchAt || spots(rows, [0.25, 0.5, 0.75])) {
        const b = rowBeats(frac); if (!b) continue;
        const doorT = b[n] + TAP_OFFSET + p;
        const from = b[0] - 0.9, to = doorT + 0.9;
        if (!free(from, to)) continue;
        clear(from, to);
        const face = TILE_FACES[Math.floor(rng() * TILE_FACES.length)];
        for (let k = 0; k < n; k++) {
          const land = b[k] + air(k === 0 ? GROUND - TILE_TOP : 0);
          built.obs.push({ t: b[k] + TAP_OFFSET, type: 'step', k });
          built.obs.push({ t: land, span: TILE_SQ / 2 / 300, type: 'tile', face, group: row, free: true });
          built.coins.push({ t: land, y: TILE_TOP - B * 0.9 });
        }
        built.obs.push({ t: doorT, type: 'door', group: row, free: true });
        for (const dt of [0.1, 0.3, 0.5]) built.coins.push({ t: doorT + dt, y: GROUND - B / 2 });
        built.sections.push({ kind: 'match', from, to });
        row++;
      }
    }
    if (gm.pad) {
      // The pad sits on a beat; the throw lands a whole number of beats later
      // (at least ~1s, too far for a normal jump), the spikes fill the gap.
      const nb = Math.max(2, Math.ceil(1.0 / p));
      // With a flip zone on a short stage, pads go to the ends to leave it room.
      for (const frac of gm.padAt || spots(gm.pad, gm.flip ? [0.25, 0.8, 0.5] : [0.3, 0.68, 0.5])) {
        const b0 = beatAfter(ctx.duration * frac); if (b0 === undefined) continue;
        const i0 = taps.indexOf(b0), bl = taps[i0 + nb]; if (bl === undefined) continue;
        const L = b0 + TAP_OFFSET, A = bl - b0;
        const from = L - 1.0, to = L + A + 0.7;
        if (!free(from, to)) continue;
        clear(from, to);
        built.obs.push({ t: L, type: 'pad', air: A, free: true });
        const s0 = L + 0.15, s1 = L + A - 0.12;
        built.obs.push({ t: (s0 + s1) / 2, span: (s1 - s0) / 2, type: 'spikebed', from: s0, to: s1, free: true });
        for (let k = 1; k < 6; k++) { const u = k / 6; built.coins.push({ t: L + A * u, y: GROUND - B / 2 - PAD_H * 4 * u * (1 - u) }); }
        built.sections.push({ kind: 'pad', from, to });
      }
    }
    if (gm.arm) {
      const fracs = gm.armAt || spots(gm.arm, [0.35, 0.68]);
      for (const frac of fracs) {
        const b0 = beatAfter(ctx.duration * frac);
        if (b0 === undefined) continue;
        const i0 = taps.indexOf(b0), at = b0 + JUMP_T / 2;
        const rel = taps.find(t => t >= at + 0.8);
        if (rel === undefined) continue;
        const fall = Math.sqrt(2 * B * 1.6 / GRAV);
        const from = b0 - 0.9, to = rel + fall + 0.9;
        if (to > ctx.duration - 1.5 || reserved.some(([a, c]) => from < c && to > a)) continue;
        clear(from, to);
        built.obs.push({ t: b0 + TAP_OFFSET, type: 'step', k: 0 });
        built.obs.push({ t: at, type: 'arm', y: GROUND - B - JUMP_H + B * 0.1, release: rel, free: true, sec: 'a' + i0 });
        // Spikes from just after the arm to the release point: without the arm the
        // jump lands in them; after the release the fall lands past them.
        const s0 = at + 0.12, s1 = rel + 0.02;
        built.obs.push({ t: (s0 + s1) / 2, span: (s1 - s0) / 2, type: 'spikebed', from: s0, to: s1, free: true });
        for (let t = at + 0.3; t < rel; t += p) built.coins.push({ t, y: GROUND - JUMP_H - B * 0.2 });
        built.sections.push({ kind: 'arm', from, to });
      }
    }
    built.obs.sort((a, c) => a.t - c.t);
    // Updrafts: islands on the beat with spikes between them, too far apart for a plain
    // jump. In the wind every jump has the same long arc (hop.air), whatever the press.
    built.wind = [];
    if (gm.wind) {
      const n = gm.windHops || 3, nb = Math.max(2, Math.ceil(1.3 / p)), tries = Array.from({ length: 19 }, (_, k) => 0.05 + k * 0.05);
      for (const frac of (gm.windAt || spots(gm.wind, [0.3, 0.7]))) {
        for (const f of [frac, ...tries.slice().sort((a, b) => Math.abs(a - frac) - Math.abs(b - frac))]) {
          const b0 = beatAfter(ctx.duration * f); if (b0 === undefined || b0 < 4) continue;
          const i0 = taps.indexOf(b0), b = Array.from({ length: n + 1 }, (_, k) => taps[i0 + k * nb]);
          if (b.includes(undefined)) continue;
          const from = b0 - 1.0, to = b[n] + 0.6;
          if (!free(from, to)) continue;
          clear(from, to);
          const hops = [];
          for (let k = 0; k < n; k++) {
            const air = b[k + 1] - b[k] - 0.24, land = b[k] + air;   // down a little before the next tap
            hops.push({ t: b[k], air });
            built.obs.push({ t: b[k] + TAP_OFFSET, type: 'step', k, wind: true });
            const s0 = b[k] + 0.3, s1 = land - 0.26;
            built.obs.push({ t: (s0 + s1) / 2, span: (s1 - s0) / 2, type: 'spikebed', from: s0, to: s1, free: true });
            for (let c = 1; c < 7; c++) { const u = c / 7; built.coins.push({ t: b[k] + air * u, y: GROUND - B / 2 - WIND_H * 4 * u * (1 - u), risky: c === 3 && k === n - 1 }); }
          }
          built.wind.push({ start: b0 - 0.5, end: b[n] - 0.05, hops });
          built.sections.push({ kind: 'wind', from, to });
          break;
        }
      }
      built.obs.sort((a, c) => a.t - c.t);
    }
    // Shock floors: nothing on them, live on every second beat (every beat of a slow song).
    built.shock = [];
    if (gm.shock) {
      const m = p >= JUMP_T + 0.12 ? 1 : 2, n = 6, tries = Array.from({ length: 91 }, (_, k) => 0.05 + k * 0.01);
      for (const frac of (gm.shockAt || spots(gm.shock, [0.3, 0.7]))) {
        for (const f of [frac, ...tries.slice().sort((a, b) => Math.abs(a - frac) - Math.abs(b - frac))]) {
          const b0 = beatAfter(ctx.duration * f); if (b0 === undefined || b0 < 4) continue;
          const i0 = taps.indexOf(b0), hits = Array.from({ length: n }, (_, k) => taps[i0 + m + k * m]);
          if (hits.includes(undefined) || hits.some((t, k) => k && t - hits[k - 1] < JUMP_T + 0.1)) continue;
          const from = b0 - 0.9, end = hits[n - 1] + 0.5, to = end + 0.6;
          if (!free(from, to)) continue;
          clear(from, to);
          hits.forEach((t, k) => { built.obs.push({ t: t + TAP_OFFSET, type: 'zap' }); built.coins.push({ t: t + JUMP_T / 2, y: GROUND - B / 2 - JUMP_H, risky: k === n - 1 }); });
          built.shock.push({ start: b0, end, hits: hits.map(t => ({ t })) });
          built.sections.push({ kind: 'shock', from, to });
          break;
        }
      }
      built.obs.sort((a, c) => a.t - c.t);
      built.shock.sort((a, c) => a.start - c.start);
    }
    // Heavy floors: small bumps in groups of three quick taps, a rest between the groups.
    built.heavy = [];
    if (gm.heavy) {
      const half = p / 2 >= 0.27, G = half ? 2 : 4, groups = half ? 3 : 2, len = 1 + G * (groups - 1) + (half ? 1 : 2);
      const tries = Array.from({ length: 91 }, (_, k) => 0.05 + k * 0.01);
      for (const frac of (gm.heavyAt || spots(gm.heavy, [0.3, 0.7]))) {
        for (const f of [frac, ...tries.slice().sort((a, b) => Math.abs(a - frac) - Math.abs(b - frac))]) {
          const b0 = beatAfter(ctx.duration * f); if (b0 === undefined || b0 < 4) continue;
          const i0 = taps.indexOf(b0), at = q => { const k = Math.floor(q), a = taps[i0 + k], c = taps[i0 + k + 1]; return q === k ? a : (a + c) / 2; };
          const last = at(len); if (last === undefined || Math.abs(last - b0 - len * p) > 0.25 * p) continue;   // an even stretch of the beat
          const from = b0 - 0.9, end = last + 0.45, to = end + 0.6;
          if (!free(from, to)) continue;
          clear(from, to);
          for (let j = 0; j < groups; j++) for (let k = 0; k < 3; k++) {
            const t = at(1 + j * G + k * (half ? 0.5 : 1));
            built.obs.push({ t: t + TAP_OFFSET, type: 'bump' });
            built.coins.push({ t: t + 0.15, y: GROUND - B / 2 - HEAVY_H });
          }
          built.heavy.push({ start: b0, end });
          built.sections.push({ kind: 'heavy', from, to });
          break;
        }
      }
      built.obs.sort((a, c) => a.t - c.t);
      built.heavy.sort((a, c) => a.start - c.start);
    }
    // Full stops: halt on a beat, three beats of waiting, launch on the fourth.
    built.stop = [];
    if (gm.stop) {
      const nb = Math.ceil(1.05 / p), tries = Array.from({ length: 37 }, (_, k) => 0.05 + k * 0.025);
      for (const frac of (gm.stopAt || spots(gm.stop, [0.3, 0.7]))) {
        for (const f of [frac, ...tries.slice().sort((a, b) => Math.abs(a - frac) - Math.abs(b - frac))]) {
          const b0 = beatAfter(ctx.duration * f); if (b0 === undefined || b0 < 4) continue;
          const i0 = taps.indexOf(b0), ticks = [0, 1, 2].map(k => taps[i0 + k]), go = taps[i0 + 3], next = taps[i0 + 3 + nb];
          if (next === undefined || go - b0 < 2.4 * p || go - b0 > 3.6 * p || next - go > 1.9) continue;
          const from = b0 - 1.0, to = next + 0.5, land = next - 0.2;
          if (!free(from, to)) continue;
          clear(from, to);
          built.obs.push({ t: go + TAP_OFFSET, type: 'step', k: 0 });
          const s0 = go + 0.27, s1 = land - 0.26;
          built.obs.push({ t: (s0 + s1) / 2, span: (s1 - s0) / 2, type: 'spikebed', from: s0, to: s1, free: true });
          for (let c = 1; c < 7; c++) { const u = c / 7; built.coins.push({ t: go + (land - go) * u, y: GROUND - B / 2 - STOP_H * 4 * u * (1 - u) }); }
          built.stop.push({ start: b0, go, land, ticks });
          built.sections.push({ kind: 'stop', from, to });
          break;
        }
      }
      built.obs.sort((a, c) => a.t - c.t);
      built.stop.sort((a, c) => a.start - c.start);
    }
    // Hills: [time, slope] on the beat, -1 up, 1 down, 0 level; level at both ends.
    if (gm.tilt) {
      const every = Math.ceil(2.1 / p), PATTERN = [-1, 1, -1, 1, 0], first = Math.max(0, taps.findIndex(t => t >= 4));
      built.hills = [[-9, 0]];
      for (let i = first, k = 0; taps[i] !== undefined && taps[i] < ctx.duration - 5; i += every, k++) built.hills.push([taps[i], PATTERN[k % PATTERN.length]]);
      const end = taps.find(t => t >= ctx.duration - 4); built.hills = built.hills.filter(h => h[0] < end - 1.5); built.hills.push([end, 0]);
      built.roadX = [0];
      for (let t = 0; t < ctx.duration + 1; t += ROAD_DT) { const v = slopeAt(built.hills, t + ROAD_DT / 2); built.roadX.push(built.roadX[built.roadX.length - 1] + ROAD_DT * v * (v < 0 ? 0.25 : 0.4)); }
    }
    if (gm.groove || gm.tilt) dropZones(-9, ctx.duration + 9);   // no flips: one road, start to goal
    // Dash and slow floors take a stretch of plain obstacles as it is (kept plain: nothing else
    // is mixed in), with a clear run-up for the moment the speed changes.
    built.dash = [];
    const floors = [['dash', gm.dash, gm.dashAt, gm.dashLen || 5, gm.dashBoost || 0.5], ['slow', gm.slow, gm.slowAt, gm.slowLen || 4.5, -(gm.slowDown || 0.35)]];
    // Slowly passing things take longer to clear: a slow floor has one-jump obstacles only.
    const SHORT = { tower: 'block', steps: 'block', bridge: 'block', block2: 'block', spike3: 'spike', spike2: 'spike', hold: 'block' };
    const EASIER = { tower: 'block', steps: 'block2', bridge: 'block2', spike3: 'spike2', hold: 'block' };
    // (the groove course as well: a slightly early or late tap must not end a streak)
    if (gm.groove) for (const o of built.obs) if (EASIER[o.type]) o.type = EASIER[o.type];
    if (gm.tilt) for (const o of built.obs) { const s = slopeAt(built.hills, o.t); if (s < -0.2) o.type = SHORT[o.type] || o.type; else if (s < 0.2) o.type = EASIER[o.type] || o.type; }
    for (const [kind, n, at, len, boost] of floors) {
      if (!n) continue;
      const tries = Array.from({ length: 19 }, (_, k) => 0.05 + k * 0.05);
      for (const frac of (at || spots(n, [0.3, 0.7]))) {
        for (const f of [frac, ...tries.slice().sort((a, b) => Math.abs(a - frac) - Math.abs(b - frac))]) {
          const a = beatAfter(ctx.duration * f), b = a === undefined ? undefined : beatAfter(a + len);
          if (b === undefined || a < 4 || !free(a - 1.2, b + 1)) continue;
          if (built.obs.some(o => o.span && o.t + o.span > a - 1 && o.t - o.span < b + 1)) continue;
          dropZones(a - 1.2, b + 1);
          built.obs = built.obs.filter(o => o.t < a - 0.35 || o.t > a + 0.75);
          if (kind === 'slow') for (const o of built.obs) if (o.t > a - 0.4 && o.t < b + 0.4) o.type = SHORT[o.type] || o.type;
          built.coins = built.coins.filter(c => c.t < a - 0.35 || c.t > a + 0.6);
          built.orbs = built.orbs.filter(o => o.t < a - 1 || o.t > b + 0.5);
          for (let t = a + 0.12; t < a + 0.6; t += 0.12) built.coins.push({ t, y: GROUND - B / 2 });
          reserved.push([a - 1.2, b + 1]);
          built.dash.push({ start: a, end: b, boost });
          break;
        }
      }
    }
    built.dash.sort((a, b) => a.start - b.start);
    // Gravity flip is a plain gimmick on every stage that has it: a zone a
    // section had to remove comes back in another stretch of plain obstacles.
    const PLAIN = new Set(['spike', 'spike2', 'block', 'block2', 'hold', 'tower', 'steps', 'spike3', 'bridge']);
    const tries = [];
    // Shorter zones too, so a stage packed with sections still keeps its flips.
    for (const len of [0.14, 0.1, 6 / ctx.duration, 4.5 / ctx.duration, 3.4 / ctx.duration]) for (const f of [0.3, 0.5, 0.7, 0.2, 0.85, 0.4, 0.6, 0.75, 0.15, 0.55, 0.65, 0.8, 0.25, 0.45, 0.35, 0.1, 0.9, 0.05, 0.95, ...Array.from({ length: 18 }, (_, k) => 0.075 + k * 0.05)]) tries.push([f, len]);
    for (const [f, len] of tries) {
      if (built.zones.length >= wantZones) break;
      const gaps = [];
      for (let i = 0; i + 1 < built.obs.length; i++)
        if (built.obs[i + 1].t - built.obs[i].t >= 0.9) gaps.push((built.obs[i].t + built.obs[i + 1].t) / 2);
      const near = tgt => gaps.reduce((b, x) => Math.abs(x - tgt) < Math.abs(b - tgt) ? x : b, Infinity);
      const s0 = near(ctx.duration * f), e0 = near(s0 + ctx.duration * len);
      if (!isFinite(s0) || !isFinite(e0) || e0 - s0 <= 3 || e0 - s0 > ctx.duration * 0.25) continue;
      if (s0 < 4 || e0 > ctx.duration - 3) continue;
      if (reserved.some(([a, b]) => s0 - 1.5 < b && e0 + 1.5 > a)) continue;
      if (built.zones.some(z => s0 < z.end + 2 && e0 > z.start - 2)) continue;
      if (built.obs.some(o => o.t > s0 - 1 && o.t < e0 + 1 && !PLAIN.has(o.type))) continue;
      // Same rules as the core chart: a run-up before and after each portal.
      const pts = [s0, e0], keep = o => pts.every(pt => o.t - pt > 0.75 || pt - o.t > 0.45);
      const gone = built.obs.filter(o => !keep(o));
      built.obs = built.obs.filter(keep);
      built.coins = built.coins.filter(c => !gone.some(o => Math.abs(c.t - o.t) < 0.2));
      built.orbs = built.orbs.filter(o => pts.every(pt => Math.abs(o.t - pt) > 0.5));
      for (const c of built.coins) if (c.t >= s0 && c.t < e0) c.y = DH - c.y;
      for (const o of built.orbs) if (o.t >= s0 && o.t < e0) o.y = DH - o.y;
      built.zones.push({ start: s0, end: e0 });
      built.zones.sort((a, c) => a.start - c.start);
    }
    // Inside a flip zone (away from its portals) a gimmick is mirrored onto the
    // ceiling (ob.mir); next to a portal it is left out.
    const zoneState = t => {
      for (const z of built.zones) {
        if (t >= z.start + 0.75 && t <= z.end - 0.6) return 1;
        if (t >= z.start - 0.5 && t <= z.end + 0.5) return -1;
      }
      return 0;
    };
    const mirY = (o, y) => o.mir ? DH - y : y;
    // A rolling Cosmii's colour (= how it moves): never the player's own colour.
    const ROLL_POOL = BALL_COLORS.filter(c => c !== BALL_COLORS[typeof skinIdx === 'number' ? skinIdx : 0]);
    let rollTurn = 0;
    const pickRoller = () => ROLL_POOL[(rollTurn++ + Math.floor(rng() * 2)) % ROLL_POOL.length];
    // One-jump obstacles a world gimmick can stand in for.
    const SMALL = new Set(['spike', 'block', 'spike2', 'block2', 'hold']);
    const neighbourGap = (i) => {
      const o = built.obs[i], prev = built.obs[i - 1], next = built.obs[i + 1];
      return { before: prev ? o.t - prev.t : 9, after: next ? next.t - o.t : 9 };
    };
    if (gm.jelly && p >= 0.38) {
      let made = 0;
      for (let i = 0; i < built.obs.length; i++) {
        const o = built.obs[i];
        if (!SMALL.has(o.type) || zoneState(o.t) < 0 || isReserved(o.t)) continue;
        const gap = neighbourGap(i);
        if (gap.before < 0.75 || gap.after < 0.6 || rng() >= gm.jelly) continue;
        const low = made === 0 ? true : made === 1 ? false : rng() < 0.5;
        o.type = 'jelly'; o.low = low; o.p = p; o.free = !low; o.mir = zoneState(o.t) === 1; made++;
        if (!low) {
          built.coins = built.coins.filter(c => Math.abs(c.t - o.t) > 0.22);
          built.coins.push({ t: o.t, y: mirY(o, GROUND - B / 2) });
          built.orbs = built.orbs.filter(b => b.t < o.t - 1.0 || b.t > o.t + 0.3);
        }
      }
    }
    if (gm.ring) {
      let made = 0;
      for (let i = 0; i < built.obs.length; i++) {
        const o = built.obs[i];
        if (!SMALL.has(o.type) || inZone(o.t) || isReserved(o.t)) continue;
        const gap = neighbourGap(i);
        if (gap.before < 0.75 || gap.after < 0.65 || (made > 0 && rng() >= gm.ring)) continue;
        o.type = 'ring'; made++;
        built.orbs = built.orbs.filter(b => Math.abs(b.t - o.t) > 0.8);
        built.coins = built.coins.filter(c => Math.abs(c.t - o.t) > 0.22);
        built.coins.push({ t: o.t, y: RING_CY });
      }
    }
    if (gm.cake) {
      let made = 0;
      for (let i = 0; i < built.obs.length; i++) {
        const o = built.obs[i];
        if (!SMALL.has(o.type) || zoneState(o.t) < 0 || isReserved(o.t)) continue;
        const gap = neighbourGap(i);
        if (gap.before < 0.75 || gap.after < 0.6 || rng() >= gm.cake) continue;
        // High cakes (stage 6): the second one, then about one in three.
        const high = !!gm.cakeHigh && (made === 1 || (made > 1 && rng() < 0.35));
        o.type = 'cake'; o.high = high; o.free = high; o.mir = zoneState(o.t) === 1; made++;
        if (high) {
          built.coins = built.coins.filter(c => Math.abs(c.t - o.t) > 0.22);
          built.coins.push({ t: o.t, y: mirY(o, GROUND - B / 2) });
          built.orbs = built.orbs.filter(b => b.t < o.t - 1.0 || b.t > o.t + 0.3);
        }
      }
    }
    if (gm.ball) {
      for (let i = 0; i < built.obs.length; i++) {
        const o = built.obs[i];
        if (!(gm.bigBall ? o.type === 'spike' || o.type === 'block' || o.type === 'spike2' : SMALL.has(o.type)) || zoneState(o.t) < 0 || isReserved(o.t)) continue;
        const gap = neighbourGap(i);
        if (gap.before < 0.6 || gap.after < 0.6 || rng() >= gm.ball) continue;
        o.type = 'ball'; o.p = p; o.mir = zoneState(o.t) === 1; o.c = pickRoller();
      }
    }
    if (gm.bigBall) {
      // Big bouncing Cosmii in place of the tall and wide obstacles.
      const BIG = new Set(['tower', 'steps', 'block2', 'spike2', 'hold']);
      for (let i = 0; i < built.obs.length; i++) {
        const o = built.obs[i];
        if (!BIG.has(o.type) || zoneState(o.t) < 0 || isReserved(o.t)) continue;
        const gap = neighbourGap(i);
        if (gap.before < 0.6 || gap.after < 0.5 || rng() >= gm.bigBall) continue;
        o.type = 'bigball'; o.p = p; o.mir = zoneState(o.t) === 1; o.c = pickRoller();
      }
    }
    if (gm.prize) {
      for (let i = 0; i < built.obs.length; i++) {
        const o = built.obs[i];
        if (!SMALL.has(o.type) || zoneState(o.t) < 0 || isReserved(o.t)) continue;
        const gap = neighbourGap(i);
        if (gap.before < 0.6 || rng() >= gm.prize) continue;
        o.type = 'prize'; o.p = p; o.mir = zoneState(o.t) === 1;
      }
    }
    built.dark = [];
    if (gm.dark) {
      const nd = gm.darkN || 2, len = ctx.duration * gm.dark / nd;
      for (const f of nd === 2 ? [0.3, 0.65] : Array.from({ length: nd }, (_, i) => 0.08 + 0.86 * i / nd)) {
        // Never over a gimmick section (blocks, stairs, cannons...): start after it.
        let a = ctx.duration * f, b = a + len, guard = 0;
        for (let hit; (hit = reserved.find(([x, y]) => a < y + 0.5 && b > x - 0.5)) && guard < 8; guard++) { a = hit[1] + 0.8; b = a + len; }
        const c = reserved.find(([x]) => x > a && x < b);
        if (c) b = c[0] - 0.8;   // and stop before the next one
        b = Math.min(ctx.duration - 2, b);
        if (b > a + 2 && !built.dark.some(d => a < d.end && b > d.start)) built.dark.push({ start: a, end: b });
      }
    }
    // A few easy jellies on every stage (not the jelly stage itself): spread
    // over the song, each on an empty beat with room on both sides, low and
    // high in turn. Never in the dark, in a section or next to a flip portal.
    if (gm.jellySprinkle !== false && !gm.jelly && p >= 0.3) {
      const n = Math.max(2, Math.round(ctx.duration / 15)), jp = p < 0.38 ? 2 * p : p;
      const times = built.obs.map(o => o.t).sort((a, c) => a - c);
      // Same run-up as the core chart: after a flip portal the player is still falling for a while.
      const offPortal = t => built.zones.every(z => [z.start, z.end].every(pt => t - pt > 0.75 || pt - t > 0.45));
      const roomAt = t => offPortal(t) && !times.some(x => Math.abs(x - t) < 1.0);
      let low = true;
      for (let k = 0; k < n; k++) {
        const target = ctx.duration * (0.12 + 0.76 * (k + 0.5) / n);
        const b = taps.find(x => { const t = x + TAP_OFFSET; return x >= target && x < target + 5 && t < ctx.duration - 2 && roomAt(t) && zoneState(t) >= 0 && (zoneState(t) === 0) && !isReserved(t) && !built.dark.some(d => t > d.start - 1 && t < d.end + 1); });
        let o;
        if (b !== undefined) { o = { t: b + TAP_OFFSET, type: 'jelly' }; built.obs.push(o); times.push(o.t); }
        else {
          // No empty beat: turn a one-jump obstacle with room around it into the jelly.
          // (the closest one to the spot, anywhere, but not right next to another jelly)
          let i = -1, bestD = 1e9;
          built.obs.forEach((x, j) => {
            const dd = Math.abs(x.t - target);
            if (dd >= bestD || x.t < 2.5 || !SMALL.has(x.type) || zoneState(x.t) !== 0 || !offPortal(x.t) || isReserved(x.t)) return;
            if (built.dark.some(d => x.t > d.start - 1 && x.t < d.end + 1) || built.obs.some(y => y.type === 'jelly' && Math.abs(y.t - x.t) < 3)) return;
            const gp = neighbourGap(j); if (gp.before < 0.7 || gp.after < 0.55) return;
            i = j; bestD = dd;
          });
          if (i < 0) continue;
          o = built.obs[i]; o.type = 'jelly';
        }
        const t = o.t; Object.assign(o, { low, p: jp, free: !low, easy: true });
        built.coins = built.coins.filter(c => Math.abs(c.t - t) > 0.22);
        if (!low) {
          built.coins.push({ t, y: GROUND - B / 2 });
          // No orb just before a floating one: its second jump would carry you into it.
          built.orbs = built.orbs.filter(b => b.t < t - 1.0 || b.t > t + 0.3);
        }
        low = !low;
      }
      built.obs.sort((a, c) => a.t - c.t);
    }
    // MOGU bites: empty beats (no note close by), at least four beats apart,
    // where it may lunge at you from behind. Which of them it really uses is
    // decided in play by how close it is.
    built.bites = [];
    if (gm.mogu) {
      // (nothing at all close by: also no jelly to run under, no ledge, no lift)
      const notes = built.obs.flatMap(o => o.span ? [o.t - o.span - TAP_OFFSET, o.t + o.span - TAP_OFFSET] : [o.t - TAP_OFFSET]);
      let last = -9;
      for (const b of taps) {
        if (b < 5 || b > ctx.duration - 3 || b - last < 3 * p * 0.98 || isReserved(b + TAP_OFFSET) || zoneState(b) !== 0) continue;
        // room for the jump: nothing from 0.35s before the beat to 0.6s after it
        if (notes.some(x => x > b - 0.35 && x < b + 0.6) || built.obs.some(o => o.span && b + TAP_OFFSET > o.t - o.span - 0.3 && b + TAP_OFFSET < o.t + o.span + 0.7)) continue;
        built.bites.push(b); last = b;
      }
    }
    // Chorus highlight: the stretch of beats with the strongest average onset.
    built.sabi = null;
    if (gm.sabi) {
      const bts = ctx.beats, L = Math.max(8, Math.min(16, Math.round(bts.length * 0.12)));
      let best = -1, at = -1;
      for (let i = 0; i + L < bts.length; i++) {
        const a = bts[i].t, b = bts[i + L].t;
        if (a < ctx.duration * 0.15 || b > ctx.duration * 0.9) continue;
        let sum = 0; for (let k = i; k < i + L; k++) sum += bts[k].s || 0;
        if (sum > best) { best = sum; at = i; }
      }
      if (at >= 0) built.sabi = { start: bts[at].t, end: bts[at + L].t };
    }
    built.coins.sort((a, c) => a.t - c.t);
    built.p = p;
  }

  // ---------- Runtime state ----------
  let carry = null, bounce = null, matches = 0;
  let rideState = null, chase = 0, chaseShow = 0, usedCannons = new Set(), cannonFx = [];
  function setup(built, cfg) {
    run = { p: built.p || 0.5, dark: built.dark || [], sabi: built.sabi || null, sections: built.sections || [], wind: built.wind || [], stop: built.stop || [], hills: built.hills || null, heavy: built.heavy || [], shock: built.shock || [], g: cfg.gimmick || {}, bites: (built.bites || []).map(t => ({ t })) };
    reset(0);
  }
  function reset(offset) {
    grooveReset(); run.hill = undefined; word = null;
    for (const s of run.stop || []) if (s.start > offset - 0.5) { s.count = 0; s.launched = false; }
    rideState = null; carry = null; bounce = null; padFlight = null; chase = run.g?.moguStart || 0; lastJudge = { kind: '', at: -9 }; if (!offset) matches = 0; chaseShow = 0; sabiShown = false;
    for (const z of run.shock || []) { if (z.end > offset) z.shown = false; for (const h of z.hits) if (h.t > offset - 0.5) { h.on = h.done = false; } }
    for (const z of run.heavy || []) if (z.end > offset) { z.shown = false; z.gone = false; }
    for (const o of level) {
      if (o.type === 'bump' && o.t > offset - 0.5) delete o.hop;
      if (o.type === 'arm' && o.t > offset - 0.5) o.used = false;
      if (o.type === 'ring' && o.t > offset - 0.5) delete o.inAt;
      if (o.type === 'tile' && o.t > offset - 0.5) { delete o.lit; delete o.bad; delete o.shift; }
      if (o.type === 'door' && o.t > offset - 0.5) delete o.openAt;
      if (o.type === 'pad' && o.t > offset - 0.5) delete o.usedAt;
    }
    for (const b of run.bites || []) if (b.t > offset - 0.5) { delete b.on; delete b.done; } else b.done = true;
    biteCount = 0;
    // Cannons from the restart point on are back (a revive used to leave them "used": gone, no way in).
    cannonFx = [];
    if (!offset) usedCannons = new Set();
    else for (const o of level) if (o.type === 'cannon' && o.t > offset - 0.5) usedCannons.delete(o.sec);
    for (const o of level) if (o.type === 'cannon' && !usedCannons.has(o.sec)) { delete o.firedAt; delete o.firedAng; }
  }
  function safeOffset(offset) {
    for (const s of run.sections) if (offset - LEAD < s.to && offset > s.from - 0.6) return Math.max(0, s.from - 0.3);
    return offset;
  }
  const active = () => STAGES[stageIdx]?.gimmick && stageIdx < NSTAGE;


  // Throws (`bites`): two beats ahead MOGU lifts a star; on the beat it is at Cosmii's
  // feet: be in the air (jump on that beat).
  const biteEvery = () => run.g.biteAll ? 1 : 2;   // 16: every chance; 15: every other one
  let biteCount = 0;
  function biteStep() {
    for (const b of run.bites) {
      if (b.done) continue;
      if (b.on === undefined && songPos >= b.t - 2 * run.p) b.on = (biteCount++ % biteEvery()) === 0;
      if (b.on === undefined || songPos < b.t + 0.08) break;
      b.done = true;
      if (!b.on) continue;
      const onFloor = player.grounded && lastGdir === 1 && Math.abs(player.y + B - GROUND) < 3;
      // Touching down in the very step of the bite with the jump already tapped is not standing there.
      const jumping = performance.now() / 1000 - tapAt < JUMP_BUFFER / Math.min(1, gameRate);
      if (onFloor && !jumping && !feverProtected() && performance.now() / 1000 >= invulnUntil) {
        die({ kind: 'squash' });
        if (state === 'play') chase = Math.max(0, chase - 1);   // a shield saved the run
      } else {
        floats.push({ text: 'セーフ！', x: player.x + B / 2, y: player.y - 26, l: 0.7, c: '#9fe870' });
        score += 100;
      }
    }
  }
  // MOGU runs along behind and throws stars at Cosmii's feet, three beats a throw:
  // it lifts a star and a ring fills around it (せーの…), on the next beat it throws (えいっ！),
  // on the beat after that the star is at Cosmii's heels: jump. The star is the timing.
  const MOGU_R = B * 1.42, THROWN = B * 1.15;
  const throwNow = () => run.bites.find(q => q.on && songPos < q.t + 0.8 && songPos >= q.t - 2 * run.p);
  function moguPose() {
    const R = MOGU_R, beat = (((songPos % run.p) + run.p) % run.p) / run.p, run0 = Math.abs(Math.sin(beat * Math.PI));
    const home = R * (1.2 + 0.45 * Math.min(1, chaseShow / 2.2));
    const idle = { x: home + run0 * 5, up: run0 * 5, sy: 1, tip: 0, mouth: 0.15 + 0.3 * run0, bite: null, u: 0 };
    const b = throwNow(); if (!b) return idle;
    const u = (songPos - (b.t - 2 * run.p)) / run.p;
    if (u < 1) { const k = Math.min(1, u / 0.3), c = Math.max(0, (u - 0.6) / 0.4); return { ...idle, x: home - c * 9, up: idle.up * (1 - k), sy: 1 + 0.05 * k - 0.2 * c, tip: -0.13 * c, mouth: 0.1, bite: b, u }; }
    const f = Math.min(1, (u - 1) / 0.75), q = Math.min(1, f / 0.2), z = Math.exp(-f * 4) * (1 - f);   // the swing: out of the crouch, up on its toes, leaning after the star
    return { x: idle.x * f + (1 - f) * (home - 9 + 25 * q), up: 15 * Math.sin(Math.min(1, f * 1.8) * Math.PI) + idle.up * f, sy: 1 - 0.15 * (1 - q) + 0.16 * z * q, tip: -0.13 * (1 - q) + 0.42 * z * q, mouth: Math.max(idle.mouth * f, 1.25 * (1 - f) * Math.min(1, 0.4 + q)), bite: b, u };
  }
  // Where the star of throw b is: in its hands, in the air, then off along the road.
  function thrownStar(b, m) {
    const u = (songPos - (b.t - 2 * run.p)) / run.p, px = player.x + B / 2, y1 = GROUND - THROWN * 0.46, hx = MOGU_R * (1.2 + 0.45 * Math.min(1, chaseShow / 2.2)) - 9, hy = GROUND - MOGU_R * 3.05;
    if (u < 1) { const k = 1 - (1 - Math.min(1, u / 0.3)) ** 3; return { x: m.x, y: GROUND - MOGU_R * (1.7 + 1.35 * k) * (0.4 + 0.6 * m.sy), size: THROWN * (0.4 + 0.6 * k), rot: Math.sin(u * 9) * 0.12, held: true, fill: Math.min(1, u) }; }
    const air = run.p + 0.1, f = (songPos - (b.t - run.p)) / air;   // at Cosmii's middle 0.1s after the beat
    if (f < 1) return { x: hx + (px - hx) * f, y: hy + (y1 - hy) * f - Math.sin(f * Math.PI) * 26, size: THROWN, rot: f * 9, f, hx, hy, y1, px };
    const g2 = songPos - (b.t + 0.1); return { x: px + g2 * 620, y: y1 - Math.abs(Math.sin(g2 * 9)) * 16, size: THROWN, rot: 9 + g2 * 17, gone: true };
  }
  // The star MOGU throws (Asset/worlds/mogu/star.png), scaled once per size.
  function moguStar() {
    const im = window.worldSkins?.art('mogu', 'star.png'); if (!im) return fallenStar(THROWN);
    const sc = typeof SC === 'number' && SC > 0 ? SC : 1, key = 'star|' + sc, hit = moguBakes.get(key); if (hit) return hit;
    const c = document.createElement('canvas'); c.width = c.height = Math.ceil(THROWN * sc);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
    moguBakes.set(key, c); return c;
  }
  const starPath = (g, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.56 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); };
  function drawThrow(g, b, m) {
    const p = thrownStar(b, m), calm = window.reducedEffects, left = b.t - songPos, px = player.x + B / 2;
    if (left > -0.04 && left < run.p && state === 'play') {   // from the throw on: a star frame at Cosmii's feet that shrinks onto the beat
      const k = Math.max(0, left / run.p), y = GROUND - THROWN * 0.46;
      g.save(); g.translate(px, y); g.lineJoin = 'round';
      g.setLineDash([6, 5]); g.lineWidth = 3; g.strokeStyle = '#ffffff'; starPath(g, 20); g.stroke(); g.setLineDash([]);
      g.lineWidth = 9; g.strokeStyle = 'rgba(74,32,56,.55)'; starPath(g, 20 + k * 46); g.stroke();
      g.lineWidth = 5; g.strokeStyle = left < 0.07 ? '#ffffff' : '#ff3355'; starPath(g, 20 + k * 46); g.stroke(); g.restore();
    }
    if (p.f !== undefined) {   // its way through the air
      g.save(); g.fillStyle = '#ffffff'; for (let i = 1; i < 10; i++) { const q = i / 10; if (q < p.f + 0.05) continue; g.globalAlpha = 0.9; g.beginPath(); g.arc(p.hx + (p.px - p.hx) * q, p.hy + (p.y1 - p.hy) * q - Math.sin(q * Math.PI) * 26, 3.2, 0, 6.283); g.fill(); } g.restore();
      if (!calm) for (let i = 1; i < 5; i++) { const q = Math.max(0, p.f - i * 0.055); g.globalAlpha = 0.34 - i * 0.07; g.fillStyle = '#ffd94a'; g.beginPath(); g.arc(p.hx + (p.px - p.hx) * q, p.hy + (p.y1 - p.hy) * q - Math.sin(q * Math.PI) * 26, 15 - i * 2.4, 0, 6.283); g.fill(); }
      g.globalAlpha = 1;
    }
    if (p.x > W + 40) return;
    if (p.held) {   // the ring fills in one beat; full: it throws
      g.save(); g.translate(p.x, p.y); g.lineWidth = 11; g.strokeStyle = '#4a2038'; g.beginPath(); g.arc(0, 0, 29, 0, 6.283); g.stroke();
      g.lineWidth = 7; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, 29, 0, 6.283); g.stroke();
      g.strokeStyle = p.fill > 0.66 ? '#ff3355' : p.fill > 0.33 ? '#ff8a2e' : '#ffc72e'; g.beginPath(); g.arc(0, 0, 29, -Math.PI / 2, -Math.PI / 2 + p.fill * 6.283); g.stroke(); g.restore();
    }
    g.save(); g.translate(p.x, p.y); g.rotate(calm ? 0 : p.rot); g.drawImage(moguStar(), -p.size / 2, -p.size / 2, p.size, p.size); g.restore();
  }
  // Where to jump: the same kind of plate as every other note, in MOGU's red with a mouth on it.
  function drawBiteMark(g, b) {
    const x = xAt(b.t), left = b.t - songPos, y = GROUND + 17, near = Math.max(0, 1 - Math.abs(left) / 0.3); if (x > W + 30) return;
    g.save(); g.fillStyle = '#ff3355'; g.globalAlpha = 0.35 + 0.35 * near; g.fillRect(x - 2, GROUND - 26, 4, 26); g.globalAlpha = 1;
    g.translate(x, y); const z = 1 + 0.15 * near; g.scale(z, z);
    g.beginPath(); g.arc(0, 0, 15, 0, 6.283); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#ffffff'; g.font = '900 18px "M PLUS 1p", sans-serif'; g.textAlign = 'center'; g.fillText('♪', 0, 6.5);
    if (left > -0.05 && left < 0.7) { g.lineWidth = 4; g.strokeStyle = left < 0.06 ? '#ffffff' : '#ff3355'; g.beginPath(); g.arc(0, 0, 17 + Math.max(0, left) * 62, 0, 6.283); g.stroke(); }
    g.restore();
  }
  const nextBite = () => run.bites.find(b => !b.done && b.on);
  function moguStep(dt) {
    if (state !== 'play' || songPos < 2) return;
    biteStep();
    if (state !== 'play') return;
    // It keeps its distance (15: a little behind, 16: right behind you); the danger is the bite.
  }
  function onCoin() {}
  // Cannon ride and flight own the player; everything else uses normal physics.
  function ownsPlayer(dt, now) {
    if (!active()) return false;
    if (run.g.mogu) moguStep(dt);
    if (groove.on) grooveStep(dt);
    if (run.g.ring && ringStep(dt)) return true;
    if (run.g.match) matchStep();
    if (run.stop?.length && stopStep(now)) return true;
    if (run.shock?.length) { shockStep(); if (state !== 'play') return true; }
    if (run.heavy?.length) heavyStep(now);
    if ((run.g.pad || run.g.wind || run.g.stop || run.g.heavy) && padStep()) return true;
    if (run.g.arm && carryStep(now)) return true;
    if (!run.g.cannon) return false;
    const board = (ob) => {
      usedCannons.add(ob.sec);
      rideState = { sec: ob.sec, ob, phase: 'ride', since: now };
      player.y = ob.y - B; player.vy = 0; player.grounded = true; tapAt = -9;
      if (ob.idx > 0) floats.push({ text: 'バトン！', x: player.x + B / 2, y: player.y - 24, l: 0.8, c: CANNON_COLORS[ob.color].c });
    };
    if (!rideState) {
      if (lastGdir !== 1) return false;
      const ob = level.find(o => o.type === 'cannon' && o.idx === 0 && !usedCannons.has(o.sec) && songPos >= o.t && songPos < o.t + 0.3);
      if (!ob) return false;
      board(ob);
    }
    const r = rideState, ob = r.ob;
    if (r.phase === 'ride') {
      player.y = ob.y - B; player.vy = 0; player.grounded = true;
      const w = songPos - ob.fire, tapped = now - tapAt < 0.12 && tapAt > r.since;
      if (tapped && w < -0.24) tapAt = -9;   // far too early: ignored, tap again on the beat
      else if (tapped || (w > 0.24 && (feverProtected() || performance.now() / 1000 < invulnUntil))) {
        tapAt = -9;
        if (tapped) judge();   // the shot is a note: PERFECT / GREAT / GOOD like a jump
        r.phase = 'fly'; r.from = songPos; r.to = Math.max(songPos + 0.2, ob.next.t);
        r.y0 = ob.y - B; r.y1 = ob.next.y - B; r.h = B * 1.1 + Math.max(0, r.y0 - r.y1) * 0.3;
        // BOOM: muzzle flash, smoke, a kick on the screen; the cannon stays behind recoiling.
        const pcx = player.x + B / 2, cy = ob.y - B * 0.45;
        ob.firedAt = songPos; ob.firedAng = Math.atan2(ob.next.y - B * 0.45 - cy, Math.max(B, xAt(ob.next.t) - pcx));
        cannonFx.push({ kind: 'blast', t: songPos, y: cy, ang: ob.firedAng, at: songPos, col: CANNON_COLORS[ob.color].c });
        floats.push({ text: 'ドン！', x: pcx + 10, y: cy - B * 0.9, l: 0.7, c: '#ffffff' });
        rings.push({ r: B, a: 0.8 }); shake = 9;
        if (navigator.vibrate) { try { navigator.vibrate(18); } catch (e) {} }
      } else if (w > 0.24) {
        // Missed the beat: the cannon tips you out.
        r.phase = 'miss'; player.vy = -120; player.grounded = false;
        floats.push({ text: 'あっ…', x: player.x + B / 2, y: player.y - 16, l: 0.9, c: '#9a8fb8' });
      }
      return true;
    }
    if (r.phase === 'miss') {
      player.vy += GRAV * dt; player.y += player.vy * dt; player.grounded = false;
      if (player.y > DH + B) { rideState = null; die({ fall: true }); if (state === 'play') { player.y = GROUND - B; player.vy = 0; player.grounded = true; } }
      return true;
    }
    if (r.phase === 'fly') {
      const s = Math.min(1, (songPos - r.from) / (r.to - r.from));
      if (s >= 1) {
        if (ob.last) { player.y = r.y1; player.vy = 0; player.grounded = true; landAt = now; rideState = null; cannonFx.push({ kind: 'land', t: songPos, y: r.y1 + B, at: songPos }); shake = Math.max(shake, 5); return false; }
        const nx = level.find(o => o.type === 'cannon' && o.chain === ob.chain && o.idx === ob.idx + 1);
        if (nx) { board(nx); cannonFx.push({ kind: 'catch', at: songPos }); shake = Math.max(shake, 4); return true; }
        rideState = null; return false;
      }
      player.grounded = false;
      player.y = r.y0 + (r.y1 - r.y0) * s - 4 * r.h * s * (1 - s);
      return true;
    }
    return false;
  }
  // Rescue ring: a clean pass scores IN!; touching a rim bounces the player off
  // and down into the sky below (then the run ends).
  function ringStep(dt) {
    const pcx = player.x + B / 2;
    if (bounce) {
      // Falling into the sky through the hole (after a rim or a landing in it).
      player.vy += GRAV * dt; player.y += player.vy * dt; player.grounded = false;
      if (player.y > DH + B) {
        bounce = null;
        die({ fall: true });
        if (state === 'play') { player.y = GROUND - B; player.vy = 0; player.grounded = true; }   // a shield saved it
      }
      return true;
    }
    if (lastGdir !== 1) return false;
    // On the road over a hole: fall through it.
    if (player.grounded && Math.abs(player.y + B - GROUND) < 2 && !feverProtected() && performance.now() / 1000 >= invulnUntil) {
      for (const ob of level) {
      if (ob.t < attemptOffset - 0.05) continue;   // before a revive's restart point: already passed
        if (ob.type !== 'ring' || Math.abs(ob.t - songPos) > 0.5) continue;
        const h = OBSTACLES.ring.parts(xAt(ob.t)).hole;
        if (pcx > h.x && pcx < h.x + h.w) { bounce = { t: songPos }; player.vy = 0; player.grounded = false; return true; }
      }
    }
    const hx = player.x + B * 0.2, hy = player.y + B * 0.2, hw = B * 0.6, hh = B * 0.6;
    for (const ob of level) {
      if (ob.t < attemptOffset - 0.05) continue;   // before a revive's restart point: already passed
      if (ob.type !== 'ring' || Math.abs(ob.t - songPos) > 0.4) continue;
      const cx = xAt(ob.t);
      if (ob.inAt === undefined && cx < pcx && !player.grounded && songPos - ob.t < 0.15) {
        ob.inAt = songPos;
        const pts = Math.round(100 * gimmickMult());
        score += pts;
        floats.push({ text: `IN! +${pts}`, x: pcx, y: RING_TOP - 8, l: 1, c: '#ffd94a' });
        rings.push({ r: B * 0.8, a: 0.5 });
      }
      if (feverProtected() || performance.now() / 1000 < invulnUntil) continue;
      for (const z of ringRims(cx)) {
        if (hx < z.x + z.w && hx + hw > z.x && hy < z.y + z.h && hy + hh > z.y) {
          bounce = { t: songPos };
          player.vy = z.y < RING_CY ? 60 : -V0 * 0.3; player.grounded = false;
          floats.push({ text: 'ボヨン！', x: pcx, y: player.y - 16, l: 1, c: '#ff8f8f' });
          shake = 5;
          return true;
        }
      }
    }
    return false;
  }
  // 3Match: on an on-beat jump the block slides under the player to catch the
  // landing; landing on it switches its colour; the row's three open the door.
  let hopUp = false;   // this time in the air began with a jump (not a walk off an edge)
  // Running off a 3Match block, a late tap still jumps: the block ends before the beat.
  const coyote = () => run.g.match && run.sections.some(s => s.kind === 'match' && songPos > s.from && songPos < s.to) ? 0.24 : 0;
  function matchStep() {
    if (lastGdir !== 1) return;
    const pcx = player.x + B / 2, bottom = player.y + B;
    if (player.grounded) hopUp = false; else if (player.vy < 0) hopUp = true;
    // A block that went by without being stood on stays "?" (its lamp goes grey).
    // Not while a hop is still coming down on it: a slightly late jump lands too.
    if (!(hopUp && !player.grounded && bottom <= TILE_TOP + 4)) for (const o of level) if (o.type === 'tile' && o.lit === undefined && o.bad === undefined && tileX(o) + TILE_SQ / 2 < pcx - B * 0.6) o.bad = songPos;
    if (hopUp && !player.grounded && player.vy > 0 && bottom > TILE_TOP - 26 && bottom <= TILE_TOP + 4) {
      const ob = level.find(o => o.type === 'tile' && o.lit === undefined && o.bad === undefined && o.shift === undefined &&
        Math.abs(tileX(o) - pcx) < Math.max(TILE_SQ / 2, 0.3 * SPEED));
      // Slide to where the player will be when the fall reaches the block top.
      const tl = (-player.vy + Math.sqrt(player.vy * player.vy + 2 * GRAV * Math.max(0, TILE_TOP - bottom))) / GRAV;
      // Land near the block's left edge, so the run across it lasts until the next beat.
      const lead = TILE_SQ / 2 - (B / 2 - 4) - 2;
      if (ob) ob.shift = pcx + lead - xAt(ob.t) + tl * SPEED;   // any jump near a block is caught
    }
    // Standing on a block switches it, whatever the timing.
    if (!player.grounded || Math.abs(bottom - TILE_TOP) > 3) return;
    const ob = level.find(o => o.type === 'tile' && o.lit === undefined && Math.abs(tileX(o) - pcx) <= TILE_SQ / 2 + B * 0.4);
    if (!ob) return;
    ob.bad = undefined;
    ob.lit = songPos;
    floats.push({ text: '★', x: pcx, y: TILE_TOP - 20, l: 0.6, c: TILE_COL[ob.face][1] });
    const group = level.filter(o => o.type === 'tile' && o.group === ob.group);
    if (group.every(o => o.lit !== undefined)) {
      matches++;
      const pts = Math.round(300 * gimmickMult());
      score += pts;
      floats.push({ text: `MATCH! +${pts}`, x: pcx, y: TILE_TOP - 46, l: 1.2, c: TILE_COL[ob.face][1] });
      rings.push({ r: B, a: 0.6 });
      const door = level.find(o => o.type === 'door' && o.group === ob.group);
      if (door) door.openAt = songPos;
    }
  }
  // A big comic word for the moment a road changes: pops in, tilts, fades.
  let word = null;
  function shout(text, x, y, size, c) { word = { text, x, y, size, c, at: songPos }; }
  function drawShout(g) {
    if (!word) return;
    const a = songPos - word.at; if (a > 0.95 || a < -0.1) { word = null; return; }
    const z = window.reducedEffects ? 1 : 1 + 0.5 * Math.exp(-Math.max(0, a) * 16);
    g.save(); g.globalAlpha = Math.max(0, Math.min(1, (0.95 - a) / 0.25)); g.translate(word.x, word.y - a * 10); g.rotate(-0.06); g.scale(z, z);
    g.font = `italic 900 ${word.size}px "M PLUS 1p", sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = word.size * 0.22; g.strokeStyle = '#1b1440'; g.strokeText(word.text, 0, 0); g.fillStyle = word.c; g.fillText(word.text, 0, 0);
    g.restore();
  }
  // ---------- Shock floor ----------
  function shockStep() {
    const z = run.shock.find(q => songPos >= q.start && songPos < q.end); if (!z) return;
    if (!z.shown) { z.shown = true; shout('でんきの床！', W * 0.62, 112, 38, '#8ff6ff'); }
    for (const h of z.hits) {
      if (songPos < h.t + SHOCK_ON) break;
      if (h.done || songPos > h.t + SHOCK_OFF) continue;
      if (!h.on) { h.on = true; if (!window.reducedEffects) shake = Math.max(shake, 3.5); if (navigator.vibrate) { try { navigator.vibrate(18); } catch (e) {} } }
      if (player.grounded && lastGdir === 1 && player.y + B >= GROUND - 3) {
        h.done = true; shout('ビリビリッ！', W * 0.62, 130, 46, '#ff8a2e'); die({ kind: 'zap' });
        if (state !== 'play') return;
      } else if (songPos > h.t + SHOCK_OFF - 0.06) { h.done = true; score += 50; floats.push({ text: 'セーフ！', x: player.x - B * 1.5, y: player.y + 6, l: 0.7, c: '#9ff5d8' }); }
    }
  }
  const jag = (i, t) => { const v = Math.sin(i * 12.9898 + t * 37.7) * 43758.5; return v - Math.floor(v); };
  const BOLT = [[3, -17], [-9, 3], [-1, 3], [-4, 17], [9, -4], [1, -4]];
  function drawShock(g) {
    const calm = !!window.reducedEffects;
    for (const z of run.shock || []) {
      const x0 = xAt(z.start), x1 = xAt(z.end); if (x1 < -50 || x0 > W + 50) continue;
      const a = Math.max(-20, x0), b = Math.min(W + 20, x1), h = z.hits.find(q => songPos < q.t + SHOCK_OFF);
      const wait = h ? h.t + SHOCK_ON - songPos : 9, live = wait <= 0, ch = live ? 1 : Math.max(0, Math.min(1, 1 - wait / 0.72));
      const hot = ch < 0.05 ? '#4d62c8' : ch < 0.36 ? '#5fd8ff' : ch < 0.64 ? '#ffe14a' : '#ff8a2e', tick = calm ? 0 : Math.floor(songPos * 14);
      if (b > a) {
        g.save(); g.beginPath(); g.rect(a, 60, b - a, DH - 60); g.clip();
        g.fillStyle = '#1c2140'; g.fillRect(a, GROUND - 2, b - a, 48);
        g.fillStyle = '#2c3463'; for (let k = Math.max(0, Math.floor((a - x0) / 42)); x0 + k * 42 < b; k++) { g.beginPath(); g.roundRect(x0 + k * 42 + 3, GROUND + 13, 36, 26, 6); g.fill(); }
        // the charge climbs, then the whole floor goes off
        if (ch > 0.05) {
          const hh = live ? 54 : 12 + ch * 36, gr = g.createLinearGradient(0, GROUND - hh, 0, GROUND), rgb = live ? '255,225,74' : ch < 0.36 ? '95,216,255' : ch < 0.64 ? '255,225,74' : '255,138,46';
          gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(1, `rgba(${rgb},${live ? 0.9 : 0.65})`); g.fillStyle = gr; g.fillRect(a, GROUND - hh, b - a, hh);
        }
        g.lineCap = 'round'; g.lineJoin = 'round';
        if (ch > 0.05 && !live) {
          g.strokeStyle = hot; g.lineWidth = 2.5 + ch * 2; g.beginPath();
          for (let k = Math.max(0, Math.floor((a - x0) / 48) - 1); x0 + k * 48 < b + 10; k++) { const x = x0 + 24 + k * 48, s = (6 + ch * 26) * (0.55 + 0.45 * jag(k, tick)); g.moveTo(x - 4, GROUND - 5); g.lineTo(x + 4, GROUND - 5 - s * 0.4); g.lineTo(x - 3, GROUND - 5 - s * 0.55); g.lineTo(x + 4, GROUND - 5 - s); }
          g.stroke();
        }
        g.fillStyle = live ? '#ffffff' : hot; g.fillRect(a, GROUND - 6, b - a, live ? 13 : 8 + ch * 4);
        for (let k = Math.max(0, Math.floor((a - x0) / 84) - 1); x0 + k * 84 < b + 20; k++) { const s = 0.72 + ch * 0.28; g.save(); g.translate(x0 + 42 + k * 84, GROUND + 26); g.scale(s, s); g.beginPath(); for (const q of BOLT) g.lineTo(q[0], q[1]); g.closePath(); g.fillStyle = live ? '#ffffff' : ch > 0.05 ? hot : '#7c88cf'; g.fill(); g.restore(); }
        if (live) {
          const f = calm ? 0 : Math.floor(songPos * 16), path = () => { g.beginPath(); for (let k = Math.floor((a - x0) / 24) - 1; x0 + k * 24 < b + 26; k++) g.lineTo(x0 + k * 24, GROUND - 7 - (calm ? 14 : jag(k, f) * 36)); };
          for (const [c, w] of [['#ff8a2e', 11], ['#ffe14a', 7], ['#ffffff', 3.5]]) { g.strokeStyle = c; g.lineWidth = w; path(); g.stroke(); }
        }
        g.restore();
      }
      if (live && songPos < z.end) { const u = -wait / (SHOCK_OFF - SHOCK_ON); g.save(); g.translate(W * 0.62, GROUND - 96); g.rotate(-0.06); g.font = 'italic 900 46px "M PLUS 1p", sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 11; g.strokeStyle = '#1b1440'; g.scale(1.25 - 0.25 * u, 1.25 - 0.25 * u); g.strokeText('ビリッ！', 0, 0); g.fillStyle = '#ffe14a'; g.fillText('ビリッ！', 0, 0); g.restore(); }
      if (x0 > -40) {   // the warning sign
        const beat = calm ? 0 : Math.exp(-5 * (((songPos % run.p) + run.p) % run.p) / run.p);
        g.save(); g.fillStyle = '#ffffff'; g.fillRect(x0 - 2.5, GROUND - 56, 5, 54); g.translate(x0, GROUND - 82); g.scale(1 + beat * 0.08, 1 + beat * 0.08); drawVolt(g, 1); g.restore();
      }
    }
  }
  function drawVolt(g, k) {
    g.scale(k, k); g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -31); g.lineTo(34, 26); g.lineTo(-34, 26); g.closePath(); g.fillStyle = '#ffe14a'; g.fill(); g.strokeStyle = '#221a44'; g.lineWidth = 5; g.stroke();
    g.translate(0, 8); g.beginPath(); for (const q of BOLT) g.lineTo(q[0], q[1]); g.closePath(); g.fillStyle = '#221a44'; g.fill();
  }
  // ---------- Heavy floor ----------
  const heavyZone = () => (run.heavy || []).find(z => songPos >= z.start - 0.02 && songPos < z.end);
  // 0..1: how much Cosmii is pressed down now (the drawing only).
  function heavyNow() {
    if (!run.heavy?.length || !active()) return 0;
    for (const z of run.heavy) if (songPos > z.start && songPos < z.end + 0.12) return Math.min(1, (songPos - z.start) / 0.1, (z.end + 0.12 - songPos) / 0.12);
    return 0;
  }
  function heavyStep(now) {
    const z = heavyZone();
    if (z && !z.shown) { z.shown = true; shout('ズシッ！', W * 0.62, 118, 58, '#d9b3ff'); if (!window.reducedEffects) shake = Math.max(shake, 9); if (navigator.vibrate) { try { navigator.vibrate(35); } catch (e) {} } }
    for (const q of run.heavy) if (q.shown && !q.gone && songPos >= q.end) { q.gone = true; shout('かる〜い', W * 0.62, 118, 38, '#9ff5d8'); }
    // A finger still down from the last tap must not start another of these short jumps.
    if (z && player.grounded && isDown && now - tapAt >= JUMP_BUFFER / Math.min(1, gameRate)) isDown = false;
  }
  // The dark slab with arrows pressing down, and the sign where it starts.
  function drawHeavy(g) {
    for (const z of run.heavy || []) {
      const x0 = xAt(z.start), x1 = xAt(z.end); if (x1 < -50 || x0 > W + 50) continue;
      const a = Math.max(-20, x0), b = Math.min(W + 20, x1), beat = window.reducedEffects ? 0 : Math.exp(-5 * (((songPos % run.p) + run.p) % run.p) / run.p);
      if (b > a) {
        g.save(); const gr = g.createLinearGradient(0, GROUND - 170, 0, GROUND); gr.addColorStop(0, 'rgba(110,60,220,0)'); gr.addColorStop(1, 'rgba(110,60,220,.5)');
        g.fillStyle = gr; g.fillRect(a, GROUND - 170, b - a, 170);
        g.fillStyle = '#3b2475'; g.fillRect(a, GROUND, b - a, 46); g.fillStyle = '#b98cff'; g.fillRect(a, GROUND - 4, b - a, 7 + beat * 3); g.fillStyle = '#24124d'; g.fillRect(a, GROUND + 42, b - a, 5);
        g.beginPath(); g.rect(a, GROUND, b - a, 46); g.clip(); g.fillStyle = '#cdb6ff';
        for (let k = Math.max(0, Math.floor((a - x0) / 64)); x0 + k * 64 < b; k++) { const x = x0 + 30 + k * 64, y = GROUND + 15 + beat * 4; g.beginPath(); g.moveTo(x - 11, y); g.lineTo(x + 11, y); g.lineTo(x, y + 15); g.fill(); }
        g.restore();
      }
      if (x0 > -40) { g.save(); g.fillStyle = '#ffffff'; g.fillRect(x0 - 2.5, GROUND - 58, 5, 56); g.translate(x0, GROUND - 80); g.scale(1 + beat * 0.08, 1 + beat * 0.08); drawWeight(g, 32, 'おもい', 16); g.restore(); }
    }
  }
  function drawWeight(g, w, text, size) {   // a scale weight centred on 0,0; w = half its base
    const h = w * 0.68; g.lineJoin = 'round'; g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(2.5, w * 0.11); g.fillStyle = '#43346f';
    g.beginPath(); g.arc(0, -h - w * 0.1, w * 0.25, Math.PI, 0); g.stroke();
    g.beginPath(); g.moveTo(-w * 0.68, -h); g.lineTo(w * 0.68, -h); g.lineTo(w, h); g.lineTo(-w, h); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = text === '100t' ? '#ffe14a' : '#ffffff'; g.font = `900 ${size}px "Exo 2", "M PLUS 1p", sans-serif`; g.textAlign = 'center'; g.fillText(text, 0, size * 0.4);
  }
  // The weight on Cosmii's head, over everything it wears.
  function drawLoad(g) {
    const k = heavyNow(); if (!k || state === 'dead') return;
    g.save(); g.globalAlpha = k; g.translate(player.x + B / 2, player.y + B - B * 1.35 * 0.85 - 8 - (1 - k) * 60); drawWeight(g, 20, '100t', 12); g.restore();
  }
  // ---------- Hills ----------
  const LEAN = 6 * Math.PI / 180;
  // The slope at t: it swings over at each hill and rocks once before it settles.
  function slopeAt(hills, t) {
    let i = hills.length - 1; while (i > 0 && hills[i][0] > t) i--;
    const to = hills[i][1], was = i ? hills[i - 1][1] : 0, u = t - hills[i][0];
    return u > 1.4 || to === was ? to : to + (was - to) * Math.exp(-6.5 * u) * (Math.cos(9 * u) + 0.72 * Math.sin(9 * u));
  }
  function tiltBegin(g) {
    if (!active() || !run.hills) { window.worldSkins?.setLean(0); return false; }
    const next = run.hills.find(h => h[0] > songPos), wait = next ? next[0] - songPos : 9;
    let a = slopeAt(run.hills, songPos) * LEAN;
    if (window.reducedEffects) a *= 0.4;
    else if (wait < run.p && state === 'play') a += Math.sin(songPos * 46) * 0.006 * (1 - wait / run.p);   // rattles before it swings
    window.worldSkins?.setLean(a);
    const x = W * 0.3 + B / 2;
    g.save(); g.translate(x, GROUND - Math.sin(a) * (a > 0 ? 330 : 60)); g.rotate(a); g.translate(-x, -GROUND);
    return true;
  }
  // The road takes the colour of the slope, with arrows running along it.
  function drawTilt(g) {
    const s = slopeAt(run.hills, songPos), k = Math.min(1, Math.abs(s));
    if (k < 0.05) return;
    const off = (songX(songPos) * SPEED) % 120, n = s > 0 ? 3 : 1;
    g.save(); g.globalAlpha = k; g.fillStyle = s > 0 ? '#ff9a3f' : '#4ec9ff'; g.fillRect(-60, GROUND - 3, W + 120, 9);
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = k * 0.85;
    for (let x = -off - 60; x < W + 60; x += 120) for (let j = 0; j < n; j++) { g.beginPath(); g.moveTo(x + j * 15, GROUND + 14); g.lineTo(x + j * 15 + 9, GROUND + 24); g.lineTo(x + j * 15, GROUND + 34); g.stroke(); }
    g.restore();
  }
  // The seesaw sign: this slope, then two beats ahead the next one.
  function drawTiltSign(g) {
    let i = run.hills.length - 1; while (i > 0 && run.hills[i][0] > songPos) i--;
    const next = run.hills[i + 1], soon = next && next[0] - songPos < 2.2 * run.p, s = soon ? next[1] : run.hills[i][1];
    const beat = soon && !window.reducedEffects ? Math.exp(-5 * ((((next[0] - songPos) / run.p) * -1 % 1) + 1) % 1) : 0, c = s > 0 ? '#ff9a3f' : s < 0 ? '#4ec9ff' : '#8be07a';
    g.save(); g.translate(96, 92); g.scale(1 + beat * 0.08, 1 + beat * 0.08);
    g.fillStyle = '#10132ce8'; g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.roundRect(-78, -27, 156, 54, 14); g.fill(); g.stroke();
    g.save(); g.translate(-46, 3); g.rotate(s * 0.42); g.fillStyle = c; g.beginPath(); g.roundRect(-23, 1, 46, 8, 4); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, -8, 8, 0, 6.283); g.fill(); g.restore();
    g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.font = '800 12px "M PLUS 1p", sans-serif'; g.fillText(soon ? 'つぎ' : 'いま', -14, -7);
    g.fillStyle = c; g.font = '900 20px "M PLUS 1p", sans-serif'; g.fillText(s > 0 ? 'くだり' : s < 0 ? 'のぼり' : 'たいら', -14, 15);
    g.restore();
    if (state === 'play' && run.hill !== i) {
      if (run.hill !== undefined && i > run.hill && run.hills[i][1]) { const d = run.hills[i][1] > 0; shout(d ? 'ビューン！' : 'よいしょ…', W * 0.62, 112, d ? 54 : 36, d ? '#ffb35c' : '#9fe3ff'); }
      run.hill = i;
    }
  }
  // ---------- Full stop ----------
  const LAMPS = ['#ff4f6d', '#ffb02e', '#ffe14a'];
  const stopNow = () => (run.stop || []).find(s => songPos >= s.start && songPos < s.go + 0.3);
  // While the road stands still Cosmii waits: only a fresh tap near the launch beat jumps.
  function stopStep(now) {
    const s = stopNow(); if (!s) return false;
    const c = s.ticks.filter(t => songPos >= t).length;
    if (c > (s.count || 0)) {
      s.count = c; sfxCount();
      if (c === 1) { shout('ピタッ！', player.x + B / 2 + 26, player.y - 62, 50, '#8fe9ff'); if (!window.reducedEffects) shake = Math.max(shake, 5); if (navigator.vibrate) { try { navigator.vibrate(25); } catch (e) {} } }
    }
    if (s.launched || !player.grounded || lastGdir !== 1 || Math.abs(player.y + B - GROUND) > 12) return false;
    const fresh = now - tapAt < JUMP_BUFFER / Math.min(1, gameRate);
    if (songPos >= s.go - 0.24 && fresh) return false;
    if (fresh && songPos > s.start + 0.2) { tapAt = -9; floats.push({ text: 'まだ…', x: player.x + B / 2, y: player.y - 24, l: 0.6, c: '#c9d2ff' }); }
    if (songPos >= s.go + 0.2) return false;
    player.y = GROUND - B; player.vy = 0;
    return true;
  }
  // The stop line on the road, painted where Cosmii will halt.
  function drawStopLine(g) {
    for (const s of run.stop || []) {
      const x = xAt(s.start + 0.3) + B * 0.62; if (x < -60 || x > W + 60) continue;
      const wait = s.start - songPos, held = songPos >= s.start && songPos < s.go;
      g.save();
      if (held) { g.fillStyle = '#ff4f6d'; g.fillRect(0, GROUND - 3, W, 7); }
      g.save(); g.beginPath(); g.rect(x, GROUND - 3, 40, 52); g.clip();
      for (let j = 0; j < 8; j++) { g.fillStyle = j % 2 ? '#ffffff' : '#ff4f6d'; g.beginPath(); g.moveTo(x - 36 + j * 14, GROUND + 50); g.lineTo(x - 22 + j * 14, GROUND + 50); g.lineTo(x + 18 + j * 14, GROUND - 4); g.lineTo(x + 4 + j * 14, GROUND - 4); g.fill(); }
      g.restore();
      if (wait > 0) {   // the sign over it
        const k = window.reducedEffects ? 1 : 1 + 0.1 * Math.exp(-5 * (((songPos % run.p) + run.p) % run.p) / run.p);
        g.fillStyle = '#ffffff'; g.fillRect(x + 17, GROUND - 60, 6, 58); g.translate(x + 20, GROUND - 88); g.scale(k, k);
        g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g.lineTo(Math.cos(a) * 34, Math.sin(a) * 34); } g.closePath();
        g.fillStyle = '#ff4f6d'; g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke();
        g.fillStyle = '#ffffff'; g.font = '900 16px "M PLUS 1p", sans-serif'; g.textAlign = 'center'; g.fillText('とまる', 0, 6);
      }
      g.restore();
    }
  }
  // Everything but Cosmii goes dim; the lamps count, the ring closes on the launch.
  let stopBake = null;
  function drawStop(g) {
    const s = (run.stop || []).find(z => songPos >= z.start && songPos < z.go + 0.45); if (!s) return;
    const px = player.x + B / 2, py = GROUND - B * 0.6, q = songPos - s.start, left = s.go - songPos;
    if (left <= 0) {
      if (!s.launched || window.reducedEffects) return;
      const a = -left / 0.45; g.save(); g.globalAlpha = 1 - a; g.strokeStyle = '#ffffff'; g.lineWidth = 1 + 12 * (1 - a); g.beginPath(); g.arc(px, py, 26 + a * 270, 0, 6.283); g.stroke(); g.restore(); return;
    }
    if (!stopBake || stopBake.w !== W) { const c = document.createElement('canvas'); c.width = Math.ceil(W / 4); c.height = DH / 4; const k = c.getContext('2d'), gr = k.createRadialGradient(px / 4, py / 4, 14, px / 4, py / 4, 110); gr.addColorStop(0, '#10184a00'); gr.addColorStop(1, '#10184ac8'); k.fillStyle = gr; k.fillRect(0, 0, c.width, c.height); stopBake = { w: W, c }; }
    g.save(); g.globalAlpha = Math.min(1, q / 0.2, left / 0.08); g.drawImage(stopBake.c, 0, 0, W, DH); g.globalAlpha = 1;
    g.lineWidth = 3; g.strokeStyle = '#ffffffcc'; g.beginPath(); g.arc(px, py, 34, 0, 6.283); g.stroke();
    if (left < 2 * run.p) { g.lineWidth = 5; g.strokeStyle = '#ffe14a'; g.beginPath(); g.arc(px, py, 34 + left / run.p * 52, 0, 6.283); g.stroke(); }
    const drop = window.reducedEffects ? 0 : Math.max(0, 1 - q / 0.18) * 120, cx = W * 0.62, y = ($('play-guide')?.hidden === false ? 128 : 66) - drop, lit = s.ticks.filter(t => songPos >= t).length;
    g.fillStyle = '#1b1440'; g.fillRect(cx - 4, -20, 8, y + 20); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.roundRect(cx - 98, y, 196, 72, 26); g.fill(); g.stroke();
    LAMPS.forEach((c, i) => { const x = cx - 58 + i * 58; g.fillStyle = i < lit ? c : '#3d3472'; g.beginPath(); g.arc(x, y + 36, 22, 0, 6.283); g.fill(); if (i < lit) { g.fillStyle = '#ffffff88'; g.beginPath(); g.ellipse(x - 7, y + 27, 8, 5, -0.5, 0, 6.283); g.fill(); } });
    g.restore();
  }
  // Jump pad: reaching its centre on the road throws the player in a fixed arc
  // (PAD_H high) that lands exactly ob.air later, on a beat.
  const PAD_H = B * 3.2;
  // Updraft: the jump just made becomes a long float, down again just before the next tap.
  function onJump() {
    if (run.heavy?.length && lastGdir === 1 && heavyZone()) {
      const ob = level.find(o => o.type === 'bump' && !o.hop && Math.abs(o.t - TAP_OFFSET - songPos) < 0.14);
      if (ob) ob.hop = true;
      padFlight = { ob: { air: ob ? Math.max(0.16, ob.t - TAP_OFFSET + HEAVY_T - songPos) : HEAVY_T, h: HEAVY_H, heavy: true }, from: songPos }; holdJump = 0; tapAt = -9;
      return;
    }
    if (run.stop?.length && lastGdir === 1) for (const s of run.stop) if (!s.launched && Math.abs(songPos - s.go) < 0.3) {
      s.launched = true; padFlight = { ob: { air: s.land - songPos, h: STOP_H }, from: songPos }; holdJump = 0; tapAt = -9; sfxGo();
      shout(Math.abs(songPos - s.go) < 0.07 ? 'ドンッ！！' : 'ドンッ！', W * 0.62, 128, 66, '#ffe14a'); rings.push({ r: B, a: 0.9 });
      if (!window.reducedEffects) { shake = Math.max(shake, 10); for (let i = 0; i < 16; i++) particles.push({ x: player.x, y: GROUND - 4, vx: -80 - Math.random() * 260, vy: -Math.random() * 190, l: 0.8, s: 4 + Math.random() * 5, hue: 35 + Math.random() * 25 }); }
      if (navigator.vibrate) { try { navigator.vibrate(45); } catch (e) {} }
      return;
    }
    if (!run.wind?.length || lastGdir !== 1 || Math.abs(player.y + B - GROUND) > 12) return;
    for (const w of run.wind) for (const hop of w.hops) if (Math.abs(songPos - hop.t) < 0.3) {
      padFlight = { ob: { air: hop.air, h: WIND_H, wind: true }, from: songPos }; holdJump = 0; tapAt = -9;
      floats.push({ text: 'ふわ〜っ', x: player.x + B / 2, y: player.y - 18, l: 1.1, c: '#b8ffe0' });
      return;
    }
  }
  // Drawn behind the obstacles: pale air rising from vents in the road, curls and leaves in it.
  function drawWind(g) {
    if (!active()) return;
    for (const w of run.wind || []) {
      const x0 = xAt(w.start), x1 = xAt(w.end); if (x1 < -20 || x0 > W + 20) continue;
      const a = Math.max(-20, x0), b = Math.min(W + 20, x1), t = window.reducedEffects ? 0 : songPos;
      g.save();
      const gr = g.createLinearGradient(0, GROUND, 0, 40); gr.addColorStop(0, 'rgba(160,255,225,.42)'); gr.addColorStop(1, 'rgba(160,255,225,0)');
      g.fillStyle = gr;   // soft at both ends
      for (let k = 0; k < 5; k++) { g.globalAlpha = 0.2; const l = Math.max(a, x0 + k * 14), r = Math.min(b, x1 - k * 14); if (r > l) g.fillRect(l, 40, r - l, GROUND - 40); }
      g.globalAlpha = 1;
      g.beginPath(); g.rect(a, 30, b - a, GROUND - 26); g.clip();
      g.lineCap = 'round';
      for (let k = Math.floor((a - x0) / 46) - 1; x0 + k * 46 < b + 30; k++) {
        const f = (((t * 0.55 + k * 0.377) % 1) + 1) % 1, x = x0 + k * 46 + Math.sin(f * 7 + k) * 7, y = GROUND - 6 - f * 235, fade = Math.sin(f * Math.PI);
        g.globalAlpha = 0.75 * fade; g.strokeStyle = '#ffffff'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x, y + 34); g.bezierCurveTo(x + 9, y + 22, x - 9, y + 12, x, y); if (k % 3 === 0) g.arc(x + 6, y, 6, Math.PI, Math.PI * 2.4); g.stroke();
        if (k % 4 === 1) { g.globalAlpha = 0.9 * fade; g.fillStyle = '#6fe08a'; g.save(); g.translate(x + 16, y + 8); g.rotate(f * 9 + k); g.beginPath(); g.ellipse(0, 0, 7, 3.4, 0, 0, 6.283); g.fill(); g.restore(); }
      }
      g.restore();
      // the vents: where to stand and tap
      g.save(); g.fillStyle = '#2fd6a6'; g.strokeStyle = '#0d4a3c'; g.lineWidth = 2;
      for (const hop of w.hops) { const c = xAt(hop.t), hw = B * 1.05; if (c < -60 || c > W + 60) continue; g.beginPath(); g.roundRect(c - hw, GROUND - 4, hw * 2, 9, 4); g.fill(); g.stroke(); g.strokeStyle = '#d8fff0'; for (let q = -2; q <= 2; q++) { g.beginPath(); g.moveTo(c + q * 13, GROUND - 1); g.lineTo(c + q * 13 + 5, GROUND + 3); g.stroke(); } g.strokeStyle = '#0d4a3c'; }
      g.restore();
    }
  }
  let padFlight = null;
  function padStep() {
    if (padFlight) {
      const u = (songPos - padFlight.from) / padFlight.ob.air;
      if (u >= 1 && padFlight.ob.heavy && !window.reducedEffects) {   // it lands like a stone
        shake = Math.max(shake, 3.5);
        for (let i = 0; i < 6; i++) particles.push({ x: player.x + B / 2, y: GROUND - 3, vx: (i - 2.5) * 44, vy: -40 - Math.random() * 50, l: 0.5, s: 4 + Math.random() * 3, hue: 262 });
      }
      if (u >= 1 && padFlight.ob.heavy && performance.now() / 1000 - tapAt >= JUMP_BUFFER / Math.min(1, gameRate)) isDown = false;   // the last tap's finger, still down
      if (u >= 1) { padFlight = null; player.y = GROUND - B; player.vy = 0; player.grounded = true; landAt = performance.now() / 1000; return false; }
      player.grounded = false; player.vy = u < 0.5 ? -1 : 1;
      player.y = GROUND - B - (padFlight.ob.h || PAD_H) * 4 * u * (1 - u);
      return true;
    }
    if (!run.g.pad || !player.grounded || lastGdir !== 1 || Math.abs(player.y + B - GROUND) > 2) return false;
    const ob = level.find(o => o.type === 'pad' && o.usedAt === undefined && songPos >= o.t - 0.005 && songPos - o.t < 0.08);
    if (!ob) return false;
    ob.usedAt = songPos; padFlight = { ob, from: songPos };
    holdJump = 0; tapAt = -9;
    score += Math.round(100 * gimmickMult());
    floats.push({ text: 'ぴょーん！', x: player.x + B / 2, y: player.y - 18, l: 1, c: '#5fe8ff' });
    rings.push({ r: B * 0.8, a: 0.6 });
    return true;
  }
  function drawFront(g) {
    if (active() && run.heavy?.length) drawLoad(g);
    if (!active() || !run.g.ring) return;
    for (const ob of level) {
      if (ob.type !== 'ring') continue;
      const x = xAt(ob.t); if (x < -B * 2 || x > W + B * 2) continue;
      OBSTACLES.ring.drawFront(g, ob);
    }
  }
  // The dash floor: arrows racing along the road, brighter as it is about to start.
  // The slow floor: sticky blue, a wavy top, arrows that hold you back.
  function drawDash(g) {
    if (groove.on && active()) drawGroove(g);
    if (run.hills && active()) drawTilt(g);
    if (active()) { drawShock(g); drawHeavy(g); drawStopLine(g); }
    drawWind(g);
    for (const z of dashZones) {
      const x0 = xAt(z.start), x1 = xAt(z.end); if (x1 < -20 || x0 > W + 20) continue;
      const slow = z.boost < 0, col = slow ? { road: '#4a4fd6', edge: '#8ff0ff', arrow: '#cfeaff', line: '#1b1466' } : { road: '#ff7a2f', edge: '#ffd94a', arrow: '#fff6c0', line: '#5a1f08' };
      const a = Math.max(-20, x0), b = Math.min(W + 20, x1), on = songPos >= z.start && songPos < z.end, wait = z.start - songPos;
      const blink = wait > 0 && wait < 2 * run.p && !window.reducedEffects ? 0.75 + 0.25 * Math.cos(songPos / run.p * Math.PI * 2) : 1;
      g.save(); g.beginPath(); g.rect(a, GROUND - 5, b - a, 34); g.clip();
      g.globalAlpha = 0.95 * blink; g.fillStyle = col.road; g.fillRect(a, GROUND - 1, b - a, 26);
      g.fillStyle = col.edge;
      if (slow) { g.beginPath(); g.moveTo(a, GROUND + 6); for (let x = a; x <= b + 8; x += 8) g.lineTo(x, GROUND - 2 - 3 * Math.sin((x - x0) / 15 + (window.reducedEffects ? 0 : songPos * 2.5))); g.lineTo(b, GROUND + 6); g.closePath(); g.fill(); } else g.fillRect(a, GROUND - 5, b - a, 5);
      g.fillRect(a, GROUND + 25, b - a, 3);
      const step = 34, slide = window.reducedEffects ? 0 : (songPos * (slow ? -28 : 120)) % step;
      g.strokeStyle = col.arrow; g.lineWidth = 6; const tip = slow ? -9 : 9; g.lineCap = 'round'; g.lineJoin = 'round';
      const off = ((x0 % step) + step) % step;
      for (let x = a - step * 2 + ((off - a % step) % step) + slide; x < b + step; x += step) { g.beginPath(); g.moveTo(x, GROUND + 5); g.lineTo(x + tip, GROUND + 12); g.lineTo(x, GROUND + 19); g.stroke(); }
      g.restore();
      // the edge you run onto
      if (x0 > -20 && x0 < W + 20) { g.save(); const sign = slow ? 'SLOW ≪' : 'DASH ≫'; g.fillStyle = col.edge; g.globalAlpha = 0.35 * blink; g.fillRect(x0 - 3, GROUND - B * 2.6, 6, B * 2.6); g.globalAlpha = 1; g.font = 'italic 900 20px "Exo 2", sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = col.line; g.strokeText(sign, x0, GROUND - B * 2.8); g.fillText(sign, x0, GROUND - B * 2.8); g.restore(); }
      if (on && !z.shown && state === 'play') { z.shown = true; floats.push({ text: slow ? 'とろ〜ん…' : 'ビュン！', x: player.x + B / 2, y: player.y - 30, l: 1, c: slow ? '#8ff0ff' : '#ffd94a' }); rings.push({ r: B * 0.8, a: 0.7 }); if (navigator.vibrate) { try { navigator.vibrate(20); } catch (e) {} } }
      if (!on && wait > 0) z.shown = false;
    }
  }
  const hidesPlayer = () => !!(rideState && rideState.phase === 'ride');

  // Catch B: grab the arm like an orb (tap near it, or keep holding), hang
  // under it until the release beat, then fall past the spikes.
  function carryStep(now) {
    if (!carry) {
      // The jump itself is the catch: jumping on the beat carries you up to the
      // arm, which grabs you as you pass (no second tap or hold needed).
      if (player.grounded || lastGdir !== 1) return false;
      const pcx = player.x + B / 2, pcy = player.y + B / 2, reach = Math.max(40, 0.14 * SPEED);
      const ob = level.find(o => o.type === 'arm' && !o.used && Math.abs(xAt(o.t) - pcx) <= reach && Math.abs(pcy - o.y) <= B * 1.6);
      if (!ob) return false;
      ob.used = true; tapAt = -9; carry = { ob };
      combo++; maxCombo = Math.max(maxCombo, combo); score += 200;
      floats.push({ text: 'CATCH!', x: pcx, y: player.y - 16, l: 1, c: '#ffb14a' });
    }
    const ob = carry.ob;
    if (songPos >= ob.release) { carry = null; player.vy = 0; player.grounded = false; return false; }
    player.y = ob.y + B * 0.3; player.vy = 0; player.grounded = false;
    return true;
  }

  let lastJudge = { kind: '', at: -9 };
  function onJudge(kind) {
    if (!active()) return;
    lastJudge = { kind, at: songPos };
    if (run.g.groove) grooveJudge(kind);
  }
  // A gimmick may add a result line and a bonus at the clear (none at the moment).
  function onClear() {
    if (!run.g.groove) return null;
    return { bonus: groove.top * 600, text: groove.top >= GROOVE_MAX ? '最高スピード MAX！' : `最高スピード Lv${groove.top}` };
  }

  // ---------- Groove course ----------
  const GROOVE_MAX = 5, GROOVE_STEP = 0.12, GROOVE_NEED = 4;   // levels, speed per level, PERFECTs per level
  const GROOVE_COL = ['#6f8cff', '#4ed6ff', '#5fffb0', '#ffe14a', '#ff9a3f', '#ff5fc8'];
  function grooveReset() { Object.assign(groove, { on: !!run.g.groove, v: 1, extra: 0, points: 0, level: 0, top: 0, upAt: -9, downAt: -9 }); }
  function grooveJudge(kind) {
    if (kind === 'miss') { grooveDrop(); return; }
    groove.points = Math.min(GROOVE_MAX * GROOVE_NEED, groove.points + ({ perfect: 1, great: 0.6, good: 0.2 }[kind] || 0));
    const level = Math.floor(groove.points / GROOVE_NEED + 1e-6);
    if (level <= groove.level) return;
    groove.level = level; groove.top = Math.max(groove.top, level); groove.upAt = songPos;
    floats.push({ text: level >= GROOVE_MAX ? 'MAX SPEED!!' : 'ビュン' + '！'.repeat(level), x: player.x + B / 2, y: player.y - 34, l: 1.1, c: GROOVE_COL[level] });
    rings.push({ r: B * 0.8, a: 0.8 }); if (level >= GROOVE_MAX) shake = Math.max(shake, 6);
    score += 100 * level;
    if (navigator.vibrate) { try { navigator.vibrate(12 + level * 4); } catch (e) {} }
  }
  function grooveDrop() {
    if (groove.level > 0) { groove.downAt = songPos; floats.push({ text: 'プシュ〜…', x: player.x + B / 2, y: player.y - 30, l: 1, c: '#c9d2ff' }); }
    groove.level = 0; groove.points = 0;
  }
  // The speed follows the level softly: nothing on screen may jump.
  function grooveStep(dt) {
    const to = 1 + groove.level * GROOVE_STEP, d = to - groove.v;
    groove.v += Math.sign(d) * Math.min(Math.abs(d), dt * (d > 0 ? 0.3 : 0.6));
    groove.extra += (groove.v - 1) * dt;
  }
  // The road lights up with the level; at MAX it turns rainbow. Behind it a row of
  // equaliser bars beats along.
  function drawGroove(g) {
    const lv = groove.level, k = Math.max(0, 1 - (songPos - groove.upAt) / 0.5), t = window.reducedEffects ? 0 : songPos;
    const beat = window.reducedEffects ? 0.5 : Math.exp(-4 * (((songPos % run.p) + run.p) % run.p) / run.p);
    g.save();
    if (lv > 0) for (let i = 0; i * 26 < W + 26; i++) {
      const h = (10 + lv * 9) * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.7 + t * 3))) * (0.6 + 0.6 * beat);
      g.globalAlpha = 0.2 + lv * 0.05; g.fillStyle = lv >= GROOVE_MAX ? `hsl(${(i * 24 + t * 160) % 360},95%,65%)` : GROOVE_COL[lv]; g.fillRect(i * 26, GROUND - h, 19, h);
    }
    g.globalAlpha = 0.85;
    if (lv >= GROOVE_MAX) { const gr = g.createLinearGradient(0, 0, W, 0); for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, `hsl(${(i * 60 + t * 200) % 360},95%,62%)`); g.fillStyle = gr; } else g.fillStyle = GROOVE_COL[lv];
    g.fillRect(0, GROUND - 4, W, 8 + lv * 3 + k * 10);
    g.globalAlpha = 0.9; g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round';
    const step = 90, off = -((songX(songPos) * SPEED) % step);
    for (let x = off; x < W + step; x += step) for (let n = 0; n < Math.max(1, Math.ceil(lv / 2)); n++) { g.beginPath(); g.moveTo(x + n * 11, GROUND + 14); g.lineTo(x + n * 11 + 7, GROUND + 20); g.lineTo(x + n * 11, GROUND + 26); g.stroke(); }
    g.restore();
  }
  function drawGrooveGauge(g) {
    const lv = groove.level, part = groove.points / GROOVE_NEED - lv, x = 18, y = 66, w = 30, max = lv >= GROOVE_MAX, t = window.reducedEffects ? 0 : songPos;
    g.save(); g.fillStyle = '#10132ce8'; g.strokeStyle = GROOVE_COL[lv]; g.lineWidth = 2; roundRect(x, y, GROOVE_MAX * (w + 4) + 16, 44, 12); g.fill(); g.stroke();
    g.fillStyle = GROOVE_COL[lv]; g.font = 'italic 900 15px "Exo 2", "M PLUS 1p", sans-serif'; g.textAlign = 'left'; g.fillText(max ? 'MAX SPEED!!' : `SPEED Lv${lv}`, x + 10, y + 18);
    for (let i = 0; i < GROOVE_MAX; i++) {
      const bx = x + 10 + i * (w + 4), f = i < lv ? 1 : i === lv ? part : 0;
      g.fillStyle = '#ffffff22'; roundRect(bx, y + 25, w, 10, 5); g.fill();
      if (f > 0.02) { g.fillStyle = max ? `hsl(${(i * 50 + t * 200) % 360},95%,65%)` : GROOVE_COL[i + 1]; roundRect(bx, y + 25, Math.max(6, w * f), 10, 5); g.fill(); }
    }
    g.restore();
  }

  const inSabi = () => !!(run.sabi && songPos >= run.sabi.start && songPos < run.sabi.end);
  const mult = () => (active() && state === 'play' && !practice && inSabi()) ? 2 : 1;
  let sabiShown = false;

  // ---------- Drawing ----------
  let darkBake = null;
  function darkLight() {
    const sc = typeof SC === 'number' && SC > 0 ? SC : 1;
    if (darkBake && darkBake.sc === sc) return darkBake.c;
    const c = document.createElement('canvas'), r = 150; c.width = c.height = Math.ceil(r * 2 * sc);
    const g = c.getContext('2d'); g.scale(sc, sc);
    const grd = g.createRadialGradient(r, r, 40, r, r, r);
    grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(2,3,10,0.9)');
    g.fillStyle = grd; g.fillRect(0, 0, r * 2, r * 2);
    darkBake = { sc, c }; return c;
  }
  function inDark() {
    let a = 0;
    for (const z of run.dark) {
      if (songPos < z.start - 0.4 || songPos > z.end + 0.4) continue;
      a = Math.max(a, Math.min(1, (songPos - (z.start - 0.4)) / 0.4, ((z.end + 0.4) - songPos) / 0.4));
    }
    return a;
  }
  function drawOverlay(g) {
    if (!active() || !['play', 'dead', 'ready', 'paused'].includes(state)) return;
    const pcx = player.x + B / 2, pcy = player.y + B / 2;
    // Chorus highlight: warm light sweeping across, and the x2 label.
    if (run.sabi && state === 'play') {
      const z = run.sabi, k = Math.min(1, (songPos - z.start) / 0.3, (z.end - songPos) / 0.3);
      if (k > 0) {
        if (!sabiShown) { sabiShown = true; floats.push({ text: 'SCORE ×2', x: W / 2, y: 150, l: 1.4, c: '#ffd94a' }); }
        if (!window.reducedEffects) {
          g.save(); g.globalAlpha = 0.12 * k; g.fillStyle = '#ffd94a';
          for (let i = 0; i < 4; i++) {
            const x = ((i * 260 + songPos * 140) % (W + 260)) - 130;
            g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 70, 0); g.lineTo(x + 20, GROUND); g.lineTo(x - 50, GROUND); g.closePath(); g.fill();
          }
          g.restore();
        }
        g.globalAlpha = k; g.fillStyle = '#10132ce8'; g.strokeStyle = '#ffd94a'; g.lineWidth = 1.5;
        roundRect(W - 172, 62, 108, 28, 6); g.fill(); g.stroke();
        g.fillStyle = '#ffd94a'; g.font = 'italic 800 15px "Exo 2", "M PLUS 1p", sans-serif'; g.textAlign = 'center';
        g.fillText('×2', W - 118, 81); g.textAlign = 'left'; g.globalAlpha = 1;
      } else if (songPos < z.start) sabiShown = false;
    }
    // Darkness with a small light around the player; obstacles flash on the beat.
    if (groove.on) drawGrooveGauge(g);
    if (run.hills) drawTiltSign(g);
    drawStop(g);
    drawShout(g);
    const dark = inDark();
    if (dark > 0) {
      // Easy on the eyes: the outlines never go fully dark, swell softly on the
      // beat (eased, ~0.6 s) and peak well below white instead of strobing.
      const lastBeat = beats[beatIdx - 1]?.t ?? -9, u = Math.max(0, Math.min(1, (songPos - lastBeat) / 0.6));
      const flash = u < 0.12 ? Math.sin(u / 0.12 * Math.PI / 2) : (1 - (u - 0.12) / 0.88) ** 2;
      // The light around the player is baked once; the rest is a plain fill.
      const v = darkLight(), r = 150;
      g.save(); g.globalAlpha = dark;
      g.drawImage(v, pcx - r, pcy - r, r * 2, r * 2);
      g.fillStyle = 'rgba(2,3,10,0.9)';
      g.fillRect(-20, -20, W + 40, pcy - r + 20);
      g.fillRect(-20, pcy + r, W + 40, DH - pcy - r + 20);
      g.fillRect(-20, pcy - r, pcx - r + 20, r * 2);
      g.fillRect(pcx + r, pcy - r, W - pcx - r + 20, r * 2);
      g.restore();
      g.save(); g.lineWidth = 2.5; g.lineJoin = 'round'; g.strokeStyle = `rgba(255,214,170,${(0.32 + 0.43 * flash) * dark})`;
      for (const ob of level) {
        const dx = runDX(ob.t); if (dx < -W * 0.4 || dx > W) continue;
        const parts = obstacleRects(ob);
        for (const s of parts.spikes) { g.beginPath(); g.moveTo(s.x, s.y + s.h); g.lineTo(s.x + s.w / 2, s.y); g.lineTo(s.x + s.w, s.y + s.h); g.closePath(); g.stroke(); }
        for (const bl of parts.blocks) g.strokeRect(bl.x, bl.y, bl.w, bl.h);
        for (const z of parts.hazards || []) g.strokeRect(z.x, z.y, z.w, z.h);
      }
      g.restore();
      g.globalAlpha = dark; g.fillStyle = '#ffd94a';
      g.globalAlpha = dark * (0.35 + 0.45 * flash); g.beginPath(); g.arc(W / 2, 64, 6, 0, 6.283); g.fill(); g.globalAlpha = 1;
    }
    // 3Match: from ~3s before a row, a banner and the hop path (road -> block
    // -> block -> block), so the row never comes as a surprise.
    if (run.g.match && state !== 'menu') {
      const first = level.find(o => o.type === 'tile' && o.lit === undefined && o.bad === undefined && o.t - songPos < 3.4 && o.t > songPos - 0.2);
      if (first) {
        const row = level.filter(o => o.type === 'tile' && o.group === first.group);
        const steps = level.filter(o => o.type === 'step' && o.t > row[0].t - 2 && o.t < row[row.length - 1].t + 0.1).slice(0, row.length);
        g.save(); g.setLineDash([6, 7]); g.lineWidth = 3; g.strokeStyle = '#ff7fb0'; g.lineCap = 'round';
        row.forEach((tl, k) => {
          if (tl.lit !== undefined || !steps[k]) return;
          const x0 = xAt(steps[k].t - TAP_OFFSET), y0 = k === 0 ? GROUND - 4 : TILE_TOP - 4, x1 = tileX(tl), y1 = TILE_TOP - 4;
          g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - JUMP_H * 1.4, x1, y1); g.stroke();
        });
        g.restore();
        const lead = row[0].t - songPos;
        if (lead > 0) {
          const pulse = 1 + 0.06 * Math.abs(Math.sin(((songPos % run.p) / run.p) * Math.PI));
          g.save(); g.translate(W / 2, 140); g.scale(pulse, pulse);
          g.fillStyle = '#ffffffee'; g.strokeStyle = '#ff7fb0'; g.lineWidth = 3;
          g.beginPath(); g.roundRect(-118, -19, 236, 38, 19); g.fill(); g.stroke();
          g.fillStyle = '#d4407f'; g.font = '900 17px "M PLUS 1p", sans-serif'; g.textAlign = 'center';
          g.fillText('▼ ブロックに3つ乗ろう！', 0, 6); g.restore();
        }
      }
    }
    // 3Match: while a row is on screen, the door's three lamps at the top.
    if (run.g.match && state !== 'menu') {
      const door = level.find(o => o.type === 'door' && o.t > songPos - 0.3 && o.t - songPos < 4.5);
      if (door) {
        const tiles = level.filter(o => o.type === 'tile' && o.group === door.group), x0 = W / 2 - 52, y = 104;
        g.save(); g.fillStyle = '#ffffffe0'; g.strokeStyle = '#4a2a3a'; g.lineWidth = 2;
        g.beginPath(); g.roundRect(x0 - 10, y - 16, 124, 32, 16); g.fill(); g.stroke();
        tiles.forEach((t, i) => {
          g.beginPath(); g.arc(x0 + 8 + i * 30, y, 10, 0, 6.283);
          g.fillStyle = t.lit !== undefined ? TILE_COL[t.face][1] : t.bad !== undefined ? '#c9c2d8' : '#f1ebff'; g.fill(); g.stroke();
        });
        // a little door icon: open once the three are lit
        g.fillStyle = door.openAt !== undefined ? '#c6ef8f' : '#e6dcff';
        g.beginPath(); g.roundRect(x0 + 92, y - 11, 14, 22, 3); g.fill(); g.stroke();
        g.restore();
      }
    }
    // Catch B: the arm holding the player.
    if (carry) {
      g.strokeStyle = '#c7d2e8'; g.lineWidth = 2; g.beginPath(); g.moveTo(pcx, 18); g.lineTo(pcx, carry.ob.y - B * 0.7); g.stroke();
      drawArm(g, pcx, carry.ob.y, true);
    }
    // Cannon ride: the cannon with the player, aimed at the next one; the arc
    // to it; and a ring closing in on the cannon: tap when it lands.
    if (rideState && rideState.phase === 'ride') {
      const ob = rideState.ob, col = CANNON_COLORS[ob.color].c, by = ob.y, cy = by - B * 0.45;
      const tx = xAt(ob.next.t), ty = ob.next.y - B * 0.45;
      const target = Math.atan2(ty - cy, Math.max(B, tx - pcx)), ang = aimAngle(ob, target);
      const left = ob.fire - songPos, lined = Math.abs(left) < 0.09;
      // The aim line out of the barrel: dim while it swings, bright when it lines up.
      g.save();
      const L = Math.hypot(tx - pcx, ty - cy) * 0.92;
      g.strokeStyle = lined ? '#ffffff' : '#ffd94a'; g.globalAlpha = lined ? 1 : 0.55; g.lineWidth = lined ? 3.5 : 2.5; g.setLineDash([6, 7]);
      g.lineDashOffset = -songPos * 60;
      g.beginPath(); g.moveTo(pcx + Math.cos(ang) * B * 1.1, cy + Math.sin(ang) * B * 1.1); g.lineTo(pcx + Math.cos(ang) * L, cy + Math.sin(ang) * L); g.stroke();
      g.restore();
      drawCannon(g, pcx, by, col, ang);
      // A reticle on the next cannon (or the rail), closing in on the beat.
      if (left > -0.12 && left < run.p * 1.6) {
        const k = Math.max(0, left) / (run.p * 1.6), rr = B * (0.85 + 1.4 * k), rot = songPos * 3;
        g.save(); g.translate(tx, ty); g.globalAlpha = Math.min(1, (1 - k) * 2.5);
        g.strokeStyle = lined ? '#ffffff' : '#ff5a7a'; g.lineWidth = lined ? 4 : 3;
        g.beginPath(); g.arc(0, 0, rr, 0, 6.283); g.stroke();
        g.rotate(rot); g.lineWidth = 3;
        for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(rr - 7, 0); g.lineTo(rr + 7, 0); g.stroke(); }
        g.restore();
      }
    }
    // In flight: a sparkle trail behind the shot.
    if (rideState && rideState.phase === 'fly') {
      const r = rideState, col = CANNON_COLORS[r.ob.color].c;
      g.save();
      for (let i = 1; i <= 7; i++) {
        const s0 = Math.min(1, (songPos - r.from) / (r.to - r.from)) - i * 0.035;
        if (s0 <= 0) break;
        const y = r.y0 + (r.y1 - r.y0) * s0 - 4 * r.h * s0 * (1 - s0) + B / 2, x = xAt(r.from + s0 * (r.to - r.from));   // where the shot was then, scrolled since
        g.globalAlpha = 0.75 * (1 - i / 8); g.fillStyle = i % 2 ? '#fff6b0' : col;
        g.beginPath(); g.arc(x, y, B * 0.3 * (1 - i / 9), 0, 6.283); g.fill();
      }
      g.restore();
    }
    // Blast, catch and landing effects.
    if (cannonFx.length) {
      cannonFx = cannonFx.filter(f => songPos - f.at < 0.8 && songPos >= f.at - 0.05);
      for (const f of cannonFx) {
        const k = songPos - f.at;
        g.save();
        if (f.kind === 'blast') {
          const x = xAt(f.t), mx = x + Math.cos(f.ang) * B * 1.15, my = f.y + Math.sin(f.ang) * B * 1.15;
          if (k < 0.16) {   // muzzle flash
            const R = B * (0.6 + k * 7);
            g.globalAlpha = 1 - k / 0.16; g.fillStyle = '#fff3a8';
            g.beginPath();
            for (let i = 0; i < 16; i++) { const a = f.ang + i * Math.PI / 8, rad = i % 2 ? R * 0.45 : R; g.lineTo(mx + Math.cos(a) * rad, my + Math.sin(a) * rad); }
            g.closePath(); g.fill();
            g.fillStyle = '#ffffff'; g.beginPath(); g.arc(mx, my, R * 0.35, 0, 6.283); g.fill();
          }
          for (let i = 0; i < 5; i++) {   // smoke puffs drifting back
            const a = f.ang + Math.PI + (i - 2) * 0.5, d = B * (0.3 + k * 2.2);
            g.globalAlpha = Math.max(0, 0.6 * (1 - k / 0.8)); g.fillStyle = '#e8e2f4';
            g.beginPath(); g.arc(mx + Math.cos(a) * d * 0.4 - k * 30, my + Math.sin(a) * d * 0.4 - k * 20, B * (0.22 + k * 0.6), 0, 6.283); g.fill();
          }
        } else if (f.kind === 'catch' && rideState?.phase === 'ride') {   // the next cannon bounces as you drop in
          const cy = rideState.ob.y - B * 0.45;
          g.globalAlpha = Math.max(0, 1 - k / 0.35); g.strokeStyle = '#ffffff'; g.lineWidth = 3;
          g.beginPath(); g.arc(pcx, cy, B * (0.7 + k * 3), 0, 6.283); g.stroke();
        } else if (f.kind === 'land') {   // dust where the last shot lands on the rail
          const x = xAt(f.t);
          g.globalAlpha = Math.max(0, 0.8 * (1 - k / 0.6)); g.fillStyle = '#fff6d0';
          for (const sgn of [-1, 1]) { g.beginPath(); g.ellipse(x + sgn * (B * 0.4 + k * 90), f.y - 4, B * (0.25 + k * 0.4), B * 0.14, 0, 0, 6.283); g.fill(); }
        }
        g.restore();
      }
    }
    // Mogu Mogu: the mouth behind the player.
    if (run.g.mogu) {
      chaseShow += (chase - chaseShow) * 0.1;
      const m = moguPose(), R = MOGU_R;
      g.save();
      if (lastGdir === -1) { g.translate(0, DH); g.scale(1, -1); }   // on the ceiling with the player in a flip zone
      if (m.bite && state === 'play') drawBiteMark(g, m.bite);
      g.fillStyle = 'rgba(20,30,50,.22)'; g.beginPath(); g.ellipse(m.x, GROUND + 3, R * (0.95 - m.up / 160), 7, 0, 0, 6.283); g.fill();
      // drawn from its feet: it crouches, stretches and tips over them
      g.save(); g.translate(m.x, GROUND - m.up); g.rotate(m.tip); g.scale(2 - m.sy, m.sy); g.translate(0, -R * 1.02);
      drawMogu(g, 0, 0, R, m.mouth, m.up < 12);
      g.restore();
      if (m.bite) drawThrow(g, m.bite, m);
      if (m.bite && m.u < 1.7 && state === 'play') {
        const go = m.u >= 1, k = 1 + 0.4 * Math.exp(-(m.u % 1) * 7), x = m.x + R * (go ? 1.7 : 1.35), y = GROUND - R * (go ? 3.3 : 2.95);
        g.save(); g.translate(x, y); g.rotate(-0.07); g.scale(k, k); g.font = `italic 900 ${go ? 28 : 22}px "M PLUS 1p", sans-serif`; g.textAlign = go ? 'center' : 'left'; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#ffffff'; g.fillStyle = go ? '#ff3355' : '#ff8a2e';
        const t = go ? 'えいっ！' : 'せーの…'; g.strokeText(t, 0, 0); g.fillText(t, 0, 0); g.restore();
      }
      g.restore();
      // The rule, at the start only.
      if ((state === 'play' || state === 'ready') && songPos < 6) {
        g.textAlign = 'center'; g.font = '800 14px "M PLUS 1p", sans-serif'; g.lineWidth = 3; g.strokeStyle = '#2a1650'; g.fillStyle = '#ffffff';
        const my = lastGdir === -1 ? GROUND - 90 : 104;
        g.strokeText('MOGUの星が来たら、赤い ♪ でジャンプ！', W / 2, my); g.fillText('MOGUの星が来たら、赤い ♪ でジャンプ！', W / 2, my); g.textAlign = 'left';
      }
    }
  }

  window.stageGimmicks = {
    build, setup, reset, safeOffset, ownsPlayer, hidesPlayer, onJudge, onCoin, onClear, drawOverlay, drawFront, mult,
    darkness: () => inDark(),
    // Small picture of a gimmick for the stage select (s = size in px).
    icon(g, key, x, y, sz) {
      const k = sz / B; g.save(); g.translate(x, y); g.scale(k, k); g.lineJoin = 'round';
      const OUTL = '#4a2a3a';
      if (key === 'pad') { g.fillStyle = '#e9fbff'; g.strokeStyle = '#5fe8ff'; g.lineWidth = 3; g.beginPath(); g.roundRect(-B * 0.6, B * 0.3, B * 1.2, B * 0.25, 5); g.fill(); g.stroke(); g.lineCap = 'round'; for (const y of [-B * 0.45, -B * 0.05]) { g.beginPath(); g.moveTo(-B * 0.3, y + B * 0.2); g.lineTo(0, y); g.lineTo(B * 0.3, y + B * 0.2); g.stroke(); } }
      else if (key === 'ring') { g.lineWidth = 9; for (let i = 0; i < 8; i++) { g.strokeStyle = ['#ff8fb8', '#fff4e6', '#a8e07a'][i % 3]; g.beginPath(); g.ellipse(0, 0, B * 0.42, B * 0.62, 0, i * Math.PI / 4, (i + 1) * Math.PI / 4 + 0.02); g.stroke(); } g.lineWidth = 2; g.strokeStyle = OUTL; g.beginPath(); g.ellipse(0, 0, B * 0.55, B * 0.75, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(0, 0, B * 0.29, B * 0.49, 0, 0, 7); g.stroke(); }
      else if (key === 'cannon') drawCannon(g, 0, B * 0.45, '#8a6fd0', -0.6);
      else if (key === 'ball') {
        if (!window.worldSkins?.drawArt(g, 'roll', 'pink.png', -B * 0.55, -B * 0.5, B * 1.1, B * 1.1)) {
          window.worldSkins?.head(g, 'pink', 0, B * 0.05, B * 1.1);
        }
      }
      else if (key === 'stairs') { [['#2ec8bb', 1], ['#2f4bb8', 2], ['#e04436', 3]].forEach(([c, l], i) => { g.fillStyle = c; g.beginPath(); g.roundRect(-B * 0.6 + i * B * 0.4, B * 0.5 - l * B * 0.3, B * 0.38, l * B * 0.3, 4); g.fill(); g.strokeStyle = OUTL; g.lineWidth = 2; g.stroke(); }); }
      else if (key === 'prize') {
        g.drawImage(fallenStar(B * 1.3), -B * 0.65, -B * 0.65, B * 1.3, B * 1.3);
      }
      else if (key === 'arm') drawArm(g, 0, B * 0.1, true);
      else if (key === 'mogu') drawMogu(g, 0, B * 0.1, B * 0.5, 1.2, false);
      else if (key === 'match') { g.drawImage(tileBlock('plain'), -B * 0.5, -B * 0.5, B, B); }
      else if (key === 'dark') { g.fillStyle = '#1e0b40'; g.beginPath(); g.roundRect(-B * 0.55, -B * 0.55, B * 1.1, B * 1.1, 8); g.fill(); g.strokeStyle = '#ffe2c4'; g.lineWidth = 2; g.beginPath(); g.moveTo(-B * 0.3, B * 0.3); g.lineTo(0, -B * 0.3); g.lineTo(B * 0.3, B * 0.3); g.closePath(); g.stroke(); }
      else if (key === 'jelly') {
        g.strokeStyle = '#ffd0f6'; g.lineWidth = 2;
        for (let i = -1; i <= 1; i++) {
          g.beginPath(); g.moveTo(i * B * 0.2, 0);
          g.quadraticCurveTo(i * B * 0.2 + 4, B * 0.25, i * B * 0.2, B * 0.45); g.stroke();
        }
        if (!drawJellyCap(g, B * 0.45)) {
          g.fillStyle = '#ff9df0'; g.beginPath(); g.arc(0, 0, B * 0.45, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
        }
      }
      else if (key === 'groove') { ['#4ed6ff', '#5fffb0', '#ffe14a', '#ff9a3f', '#ff5fc8'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.roundRect(-19 + i * 8, 16 - 7 * (i + 1), 6, 7 * (i + 1), 2); g.fill(); }); }
      else if (key === 'shock') { g.save(); g.translate(0, 3); drawVolt(g, 0.62); g.restore(); }
      else if (key === 'heavy') { g.save(); g.translate(0, 4); drawWeight(g, 19, '100t', 11); g.restore(); }
      else if (key === 'stop') { ['#ff4f6d', '#ffb02e', '#ffe14a'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(-14 + i * 14, 0, 6.5, 0, 6.283); g.fill(); }); }
      else if (key === 'tilt') { g.save(); g.rotate(0.35); g.fillStyle = '#ff9a3f'; g.beginPath(); g.roundRect(-20, 4, 40, 7, 3); g.fill(); g.fillStyle = '#ff4f6d'; g.beginPath(); g.arc(0, -5, 8, 0, 6.283); g.fill(); g.restore(); }
      else if (key === 'wind') { g.lineCap = 'round'; g.lineWidth = 6; for (const [x, h, c] of [[-13, 12, '#6fe0c0'], [0, 20, '#2fd6a6'], [13, 12, '#6fe0c0']]) { g.strokeStyle = c; g.beginPath(); g.moveTo(x, 18); g.bezierCurveTo(x + 8, 8, x - 8, 0, x, -h + 4); g.stroke(); g.beginPath(); g.moveTo(x - 6, -h + 8); g.lineTo(x, -h); g.lineTo(x + 6, -h + 8); g.stroke(); } }
      else if (key === 'slow') { g.lineCap = 'round'; for (const [x, c] of [[-12, '#8ff0ff'], [0, '#6f8cff'], [12, '#4a4fd6']]) { g.strokeStyle = c; g.lineWidth = 8; g.beginPath(); g.moveTo(x + 6, -12); g.lineTo(x - 6, 0); g.lineTo(x + 6, 12); g.stroke(); } }
      else if (key === 'dash') { g.lineCap = 'round'; for (const [x, c] of [[-12, '#ffd94a'], [0, '#ff9a3f'], [12, '#ff5f2f']]) { g.strokeStyle = c; g.lineWidth = 8; g.beginPath(); g.moveTo(x - 6, -12); g.lineTo(x + 6, 0); g.lineTo(x - 6, 12); g.stroke(); } }
      else if (key === 'cake') { g.fillStyle = '#f7d9a8'; g.fillRect(-B * 0.4, -B * 0.05, B * 0.8, B * 0.35); g.fillStyle = '#fff'; g.fillRect(-B * 0.4, -B * 0.2, B * 0.8, B * 0.16); g.strokeStyle = OUTL; g.lineWidth = 2; g.strokeRect(-B * 0.4, -B * 0.2, B * 0.8, B * 0.5); g.fillStyle = '#e8364a'; g.beginPath(); g.arc(0, -B * 0.28, B * 0.1, 0, 7); g.fill(); }
      g.restore();
    },
    // Bake what a run may need later (3Match: every block colour, lit or not).
    prewarm() { if (run.g?.match) for (const k of ['plain', ...TILE_FACES]) tileBlock(k); if (run.dark?.length) darkLight(); if (run.g?.mogu) { bakeMogu(MOGU_R); moguStar(); } },
    inspect: () => ({ sabi: run.sabi, inSabi: inSabi(), chase, carrying: !!carry, riding: rideState?.phase || null, bouncing: !!bounce, matches, aim: rideState?.aim ?? null, dark: inDark(), p: run.p, sections: run.sections.slice(), biteTimes: (run.bites || []).map(b => b.t), bitesOn: (run.bites || []).filter(b => b.on).length }),
    drawDash, coyote, moguPose: () => moguPose(), thrown: () => { const b = throwNow(); return b ? { ...thrownStar(b, moguPose()), b } : null; }, bite: () => run.g?.mogu ? run.bites.find(b => b.on && songPos > b.t - 2.1 * run.p && songPos < b.t + 0.5) : null, shocks: () => run.shock || [], heavyNow, heavies: () => run.heavy || [], tiltBegin, stops: () => run.stop || [], hills: () => run.hills, slope: t => run.hills ? slopeAt(run.hills, t) : 0, grooveDrop, onJump, wind: () => run.wind || [],
    WORLDS, PLAN,
  };
})();
