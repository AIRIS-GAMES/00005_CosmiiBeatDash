// First launch and first sightings, inside real play.
//  - First launch: no home screen and no story - once loaded, straight to the
//    stage 1 start screen. The daily bonus waits for the first return home.
//  - Stages 1-5 are the tutorial stages (stage-gimmicks.js, `lesson`): a coach card
//    teaches one move per stage and counts the good ones. A hit there is "おしい！"
//    and the run goes on, always, so these stages cannot be failed. The card is
//    left out once the stage has been cleared; the forgiving hits stay.
//  - The first tall block anywhere (HOLD!) and the first orb (AIR TAP!) get the
//    same card once, just before they arrive. The tall block is forgiven once.
// From the second launch the game opens on the home screen as usual.
(function () {
  'use strict';
  const FIRST = 'rdash_first_run', SEEN = { tap: 'rdash_guide_tap', hold: 'rdash_guide_hold', orb: 'rdash_guide_orb', dash: 'rdash_guide_dash', slow: 'rdash_guide_slow', wind: 'rdash_guide_wind', groove: 'rdash_guide_groove', stop: 'rdash_guide_stop', tilt: 'rdash_guide_tilt', heavy: 'rdash_guide_heavy', shock: 'rdash_guide_shock', bite: 'rdash_guide_bite' };
  const HIGH = new Set(['tower', 'steps']);   // blocks taller than a plain jump clears comfortably
  // One lesson per tutorial stage. need: good moves until "NICE!".
  const LESSONS = {
    tap:  { word: 'TAP!',    line: '♪ に輪が重なったら、タップ', miss: 'おしい！ 輪が ♪ に重なる瞬間に', hand: 'tap',  need: 4, nice: 'このまま、ゴールまで走ろう！', seen: 'tap' },
    beat: { word: 'RHYTHM!', line: '曲にのって、タン・タン・タン♪', miss: 'おしい！ 音をよくきいて、タップ', hand: 'tap',  need: 6, nice: 'リズムにのれてる！', seen: 'tap' },
    hold: { word: 'HOLD!',   line: '押したままで、高くジャンプ',   miss: 'もっと長く、押したままで！',     hand: 'hold', need: 3, nice: '長押しで、高くとべた！', seen: 'hold' },
    orb:  { word: 'TAP ×2!', line: 'ジャンプして、光る輪でもう一回タップ', miss: '光る輪に重なったら、もう一回！', hand: 'tap', need: 3, nice: '空中でもう一回とべた！', seen: 'orb' },
  };
  const HOLD_APEX = JUMP_H * 1.5;   // an ordinary 0.06-0.1s tap reaches 1.24-1.4, a full press 1.64
  const get = k => { try { return localStorage.getItem(k); } catch { return '1'; } };
  const set = (k, v = '1') => { try { localStorage.setItem(k, v); } catch {} };
  const story = () => { try { return JSON.parse(localStorage.getItem('cosmii_dash_story_v1') || '{}'); } catch { return {}; } };

  // ---------- first launch ----------
  // A brand-new player: nothing played, no story or practice seen, no earlier first run.
  const isFirstRun = () => !DEMO && !get(FIRST) && best(0) === 0 && !story().opening && !get('cosmii_tutorial_v2') && !get('cosmii_tutorial_v1');
  let bonusLater = false;
  function startFirstRun() {
    set(FIRST); bonusLater = true;
    window.beatPSF?.event('first_run', 'stage_1');
    selectStage(0);
  }

  // ---------- the coach card ----------
  const card = document.createElement('section'); card.id = 'play-guide'; card.hidden = true; card.setAttribute('aria-live', 'polite');
  card.innerHTML = '<div class="pg-card"><span class="pg-hand" aria-hidden="true"></span><div class="pg-copy"><strong></strong><p></p><span class="pg-dots" aria-hidden="true"></span></div></div>';
  $('playui').append(card);
  const word = card.querySelector('strong'), line = card.querySelector('p'), dotsEl = card.querySelector('.pg-dots');
  function show(kind, w, text, hand, dots) {
    if (muted) { hide(); return; }
    card.hidden = false; card.dataset.hand = hand; card.classList.toggle('success', kind === 'nice');
    if (word.textContent !== w) word.textContent = w;
    if (line.textContent !== text) line.textContent = text;
    const html = dots ? Array.from({ length: dots[1] }, (_, i) => `<i class="${i < dots[0] ? 'on' : ''}"></i>`).join('') : '';
    if (dotsEl.innerHTML !== html) dotsEl.innerHTML = html;
  }
  const hide = () => { card.hidden = true; };

  // ---------- チュートリアル ON / OFF (stages 1-5, top right) ----------
  // Until it is pressed: on, but off in a stage that has been cleared. OFF hides the
  // explanations only; those stages still cannot be failed.
  const LESSON_KEY = 'rdash_lesson_guide';
  let muted = false;
  const lessonOn = () => { const v = get2(LESSON_KEY); return v === null ? best(stageIdx) < 100 : v === '1'; };
  function get2(k) { try { return localStorage.getItem(k); } catch { return null; } }
  const toggle = document.createElement('button'); toggle.id = 'lesson-toggle'; toggle.type = 'button'; toggle.hidden = true;
  toggle.innerHTML = '<span>チュートリアル</span><b></b>'; $('playui').append(toggle);
  toggle.onclick = () => { const on = !lessonOn(); try { localStorage.setItem(LESSON_KEY, on ? '1' : '0'); } catch {} toggle.blur(); if (!on) release(); paintToggle(); window.beatPSF?.event('lesson_guide', on ? 'on' : 'off'); };
  function paintToggle() {
    const here = ['ready', 'play', 'paused'].includes(state) && !!lessonOf(stageIdx) && !window.cosmiiTutorial?.active; if (toggle.hidden === here) toggle.hidden = !here;
    if (!here) return;
    const on = lessonOn(); if (toggle.getAttribute('aria-pressed') !== String(on)) { toggle.setAttribute('aria-pressed', String(on)); toggle.lastElementChild.textContent = on ? 'ON' : 'OFF'; }
  }

  // ---------- forgiving hits while guiding ----------
  let protect = false, missedAt = -9;
  const hitObs = new Set();
  const realDie = die;
  die = function (opts) {
    // The groove course: a hit costs the speed, never the run.
    if (groove.on && state === 'play') {
      const t = performance.now() / 1000; if (t < invulnUntil) return;
      invulnUntil = t + 0.9; combo = 0; perfectRun = 0; shake = Math.max(shake, 4); window.stageGimmicks.grooveDrop(); return;
    }
    if ((protect || (lessonOf(stageIdx) && !window.cosmiiTutorial?.active)) && state === 'play') {
      if (opts?.ob) hitObs.add(opts.ob);
      const nowS = performance.now() / 1000;
      if (nowS < invulnUntil) return;
      invulnUntil = nowS + 0.9; combo = 0; perfectRun = 0; missedAt = nowS;
      floats.push({ text: 'おしい！', x: player.x + B / 2, y: player.y - 20, l: 1, c: '#ffb3c8' });
      return;
    }
    return realDie.apply(this, arguments);
  };

  // ---------- what to guide right now ----------
  let dashing = false, nice = null, holdTarget = null, orbTarget = null, attempt = null;
  // ---------- the tutorial stages ----------
  // ---------- stopping right in front of it (stages 1-5) ----------
  // The first few obstacles stop the run and the song at the very moment to tap, until
  // the player does; so does the next one after a miss. Not with チュートリアル OFF.
  const STOPS = [3, 2, 3, 2];   // stages 1-4; stage 5 reviews: the first long press and the first air jump
  let hold = null, stopped = new Set(), again = false;
  const stopText = { tap: 'タップ！', hold: '長く おして！', orb: 'もう一回 タップ！' };
  const veil = document.createElement('div'); veil.id = 'lesson-stop'; veil.hidden = true; veil.setAttribute('aria-live', 'assertive');
  veil.innerHTML = '<b></b><i aria-hidden="true"></i>'; $('playui').append(veil);
  function wantsStop(ob) {
    if (again || stopped.has(ob)) return true;
    if (stageIdx < 4) return level.indexOf(ob) < STOPS[stageIdx];
    return ob.teach !== 'tap' && level.find(o => o.teach === ob.teach) === ob;
  }
  // The place to stop between two song positions of this frame, or null. Called by the frame loop.
  function stopAt(from, to) {
    if (hold || state !== 'play' || isDown || !lessonOf(stageIdx) || !lessonOn() || window.cosmiiTutorial?.active || attempt !== attempts) return null;
    for (const ob of level) {
      const tap = ob.t - TAP_OFFSET; if (tap > to) break;
      if (tap > from && player.grounded && performance.now() / 1000 - tapAt > JUMP_BUFFER && wantsStop(ob)) return begin(ob, ob.teach === 'hold' ? 'hold' : 'tap', tap);
      if (ob.teach === 'orb' && ob.t > from && ob.t <= to && stopped.has(ob) && !player.grounded && orbsLive.some(o => !o.used && Math.abs(o.t - ob.t) < 0.05)) return begin(ob, 'orb', ob.t);
    }
    return null;
  }
  function begin(ob, kind, at) {
    stopped.add(ob); again = false; hold = { ob, kind, attempt: attempts };
    if (typeof musicEl !== 'undefined') musicEl?.pause();
    const px = (player.x + B / 2) / W * 100, py = (player.y + B / 2) / DH * 100;
    veil.style.setProperty('--x', px.toFixed(1) + '%'); veil.style.setProperty('--y', py.toFixed(1) + '%');
    veil.dataset.kind = kind; veil.firstChild.textContent = stopText[kind]; veil.hidden = false;
    return at;
  }
  const holding = () => !!hold && state === 'play' && hold.attempt === attempts;
  function release() {   // inside the tap itself: iOS only lets a gesture start sound
    if (!holding()) return;
    hold = null; veil.hidden = true;
    const el = typeof musicEl !== 'undefined' ? musicEl : null; if (!el) return;
    try { if (Math.abs(el.currentTime - 0.9 - songPos) > 0.08) el.currentTime = songPos + 0.9; } catch {}
    resetMusicClock(); try { Promise.resolve(el.play()).catch(() => window.gameSafety?.pause()); } catch { window.gameSafety?.pause(); }
  }
  addEventListener('pointerdown', e => { if (!e.target.closest?.('button') && !e.target.closest?.('.overlay')) release(); }, true);
  addEventListener('keydown', e => { if (!e.repeat && (e.code === 'Space' || e.code === 'ArrowUp')) release(); }, true);
  let good = 0, graded = 0, lastGood = -9, peak = new Map(), finished = false;
  function lessonReset() { good = 0; graded = 0; lastGood = -9; missedAt = -9; finished = false; peak = new Map(); hitObs.clear(); hold = null; veil.hidden = true; stopped = new Set(); again = false; }
  const didIt = ob => {
    if (hitObs.has(ob)) return false;
    if (ob.teach === 'orb') return orbsLive.some(o => o.used && Math.abs(o.t - ob.t) < 0.05);
    if (ob.teach === 'hold') return (peak.get(ob) || 0) >= HOLD_APEX;
    return judgedNotes.has(level.indexOf(ob)) && (peak.get(ob) || 0) > B * 0.6;
  };
  function lessonFrame(lesson, nowS) {
    const height = GROUND - B - player.y;
    for (const ob of level) if (Math.abs(ob.t - songPos) < 0.4 && height > (peak.get(ob) || 0)) peak.set(ob, height);
    while (graded < level.length && songPos > level[graded].t + 0.4) {
      if (didIt(level[graded])) { good++; lastGood = nowS; again = false; } else { missedAt = nowS; again = true; }
      graded++;
    }
    const next = level[graded], all = lesson.teach === 'all';
    const key = all ? next && { orb: 'orb', hold: 'hold' }[next.teach] : lesson.teach, L = LESSONS[key];
    if (all) {
      if (songPos < 2.2) show('all', 'LAST LESSON!', 'タップ・長押し・空中ジャンプのおさらい', 'tap');
      else if (L && next.t - songPos < 1.7) show(key, L.word, key === 'hold' ? '高いブロックは、押したままで' : L.line, L.hand);
      else hide();
      return;
    }
    if (!L) { hide(); return; }
    if (!finished && good >= L.need) { finished = true; set(SEEN[L.seen]); window.beatPSF?.event('guide_done', key); nice = { until: nowS + 1.8, text: L.nice, hand: L.hand }; return; }
    if (finished) { hide(); return; }
    show(key, L.word, nowS - missedAt < 1.4 ? L.miss : nowS - lastGood < 1 ? 'いいね！ その調子♪' : L.line, L.hand, [good, L.need]);
  }

  function frame() {
    requestAnimationFrame(frame);
    if (hold) {
      if (muted || (state !== 'play' && state !== 'paused') || hold.attempt !== attempts) { const go = muted && holding(); if (go) release(); hold = null; veil.hidden = true; }
      else { veil.hidden = state !== 'play'; if (state === 'play' && typeof musicEl !== 'undefined' && musicEl && !musicEl.paused) musicEl.pause(); }
    }
    paintToggle(); muted = !!lessonOf(stageIdx) && !lessonOn();
    if (bonusLater && bootDone && state === 'menu' && getComputedStyle($('menu')).display !== 'none') { bonusLater = false; checkLoginBonus(); }
    const live = (state === 'play' || state === 'paused') && !window.cosmiiTutorial?.active && stageIdx < NSTAGE;
    if (!live) { protect = false; nice = null; holdTarget = orbTarget = null; attempt = null; hide(); return; }
    if (state === 'paused') return;
    const nowS = performance.now() / 1000, recent = nowS - missedAt < 1.2;
    // a fresh attempt restarts the stage-1 walk-through until it has been finished once
    if (attempt !== attempts) { attempt = attempts; nice = null; dashing = false; lessonReset(); }
    if (nice) { if (nowS < nice.until) { show('nice', 'NICE!', nice.text, nice.hand); protect = false; return; } nice = null; }

    // 1. stages 1-5: the lesson of the stage, every note of it
    const lesson = lessonOf(stageIdx);
    if (lesson) { protect = false; lessonFrame(lesson, nowS); return; }
    // The first dash floor and the first slow one: what it does, and hits in it are forgiven this once.
    for (const kind of dashZones.length ? ['dash', 'slow'] : []) {
      if (get(SEEN[kind])) continue;
      const slow = kind === 'slow', z = dashZones.find(d => (d.boost < 0) === slow && songPos > d.start - 2.4 && songPos < d.end + 0.3);
      if (z) {
        dashing = kind; protect = songPos > z.start - 0.2;
        show(kind, slow ? 'SLOW!' : 'DASH!', recent ? (slow ? 'おしい！ 目より、曲をきいてタップ' : 'おしい！ あわてず、いつものリズムで') : songPos < z.start ? (slow ? 'とろ〜ん床で、ゆっくりになるよ！' : 'ひかる床で、はやくなるよ！') : 'タップのリズムは、そのままでOK', 'tap');
        return;
      }
      if (dashing === kind) { dashing = false; protect = false; set(SEEN[kind]); window.beatPSF?.event('guide_done', kind); nice = { until: nowS + 1.4, text: slow ? 'リズムにのれてる！' : 'ダッシュ、せいこう！', hand: 'tap' }; return; }
    }
    if (groove.on && !get(SEEN.groove)) {
      if (songPos < 9) { show('groove', 'GROOVE!', songPos < 4 ? 'ぴったりタップで、どんどん はやくなる！' : 'ミスすると もとの速さに。アウトにはならないよ', 'tap'); return; }
      set(SEEN.groove); window.beatPSF?.event('guide_done', 'groove');
    }
    if (bend.roadX && !get(SEEN.tilt)) {
      if (songPos < 9) { show('tilt', 'HILLS!', songPos < 4 ? '道が、ぐらっとかたむくよ！' : '速さがかわっても、タップは曲のリズムで', 'tap'); return; }
      set(SEEN.tilt); window.beatPSF?.event('guide_done', 'tilt');
    }
    // The first full stop: explained, and a hit is forgiven.
    if (bend.stops.length && !get(SEEN.stop)) {
      const s = bend.stops.find(d => songPos > d.start - 1.4 && songPos < d.land + 0.2);
      if (s) {
        dashing = 'stop'; protect = songPos > s.start;
        show('stop', 'STOP!', recent ? 'おしい！ 3つめのランプの、つぎでタップ' : songPos < s.start ? '道がピタッととまるよ！' : 'ランプが3つ。4つめの拍でタップ！', 'tap');
        return;
      }
      if (dashing === 'stop') { dashing = false; protect = false; set(SEEN.stop); window.beatPSF?.event('guide_done', 'stop'); nice = { until: nowS + 1.4, text: 'ドンッと とべた！', hand: 'tap' }; return; }
    }
    // MOGU's first star, the same way.
    if (!get(SEEN.bite)) {
      const z = window.stageGimmicks?.bite();
      if (z) {
        dashing = 'bite'; protect = true;
        show('bite', 'MOGU!', recent ? 'おしい！ 星が足もとに来たらタップ' : '輪がたまると投げてくる！ 足もとでジャンプ', 'tap');
        return;
      }
      if (dashing === 'bite') { dashing = false; protect = false; set(SEEN.bite); window.beatPSF?.event('guide_done', 'bite'); nice = { until: nowS + 1.4, text: '星を、よけられた！', hand: 'tap' }; return; }
    }
    // The first shock floor, the same way.
    const shocks = get(SEEN.shock) ? [] : window.stageGimmicks?.shocks() || [];
    if (shocks.length) {
      const z = shocks.find(d => songPos > d.start - 1.3 && songPos < d.end);
      if (z) {
        dashing = 'shock'; protect = songPos > z.start;
        show('shock', 'SHOCK!', recent ? 'おしい！ ♪ が足もとに来たらタップ' : songPos < z.start ? 'でんきの床だよ！' : 'オレンジになったらジャンプ！', 'tap');
        return;
      }
      if (dashing === 'shock') { dashing = false; protect = false; set(SEEN.shock); window.beatPSF?.event('guide_done', 'shock'); nice = { until: nowS + 1.4, text: 'でんきを、よけられた！', hand: 'tap' }; return; }
    }
    // The first heavy floor, the same way.
    const heavies = get(SEEN.heavy) ? [] : window.stageGimmicks?.heavies() || [];
    if (heavies.length) {
      const z = heavies.find(d => songPos > d.start - 1.3 && songPos < d.end);
      if (z) {
        dashing = 'heavy'; protect = songPos > z.start;
        show('heavy', 'HEAVY!', recent ? 'おしい！ 3回ずつ、トン！トン！トン！' : songPos < z.start ? 'むらさきの床で、体がおもくなるよ！' : 'ジャンプが小さくなる。トン！トン！トン！', 'tap');
        return;
      }
      if (dashing === 'heavy') { dashing = false; protect = false; set(SEEN.heavy); window.beatPSF?.event('guide_done', 'heavy'); nice = { until: nowS + 1.4, text: 'トントン、うまい！', hand: 'tap' }; return; }
    }
    // The first updraft, the same way.
    if (!get(SEEN.wind)) {
      const w = window.stageGimmicks?.wind().find(d => songPos > d.start - 1.4 && songPos < d.end + 0.2);
      if (w) {
        dashing = 'wind'; protect = songPos > w.start;
        show('wind', 'FLOAT!', recent ? 'おしい！ 緑の床の ♪ でタップ' : songPos < w.start ? '風がふいてるよ！' : '風の中でタップすると、ふわ〜っと とべる', 'tap');
        return;
      }
      if (dashing === 'wind') { dashing = false; protect = false; set(SEEN.wind); window.beatPSF?.event('guide_done', 'wind'); nice = { until: nowS + 1.4, text: 'ふわ〜っと とべた！', hand: 'tap' }; return; }
    }
    // 2. the first tall block
    if (!get(SEEN.hold)) {
      if (!holdTarget) holdTarget = level.find(o => HIGH.has(o.type) && o.t - songPos > 0.2 && o.t - songPos < 2.2) || null;
      if (holdTarget) {
        if (songPos < holdTarget.t + 0.45) {
          protect = holdTarget.t - songPos < 0.9;   // forgiven this once
          show('hold', 'HOLD!', recent ? 'もう少し長く押してみよう' : '高いブロックは、押したままで高くジャンプ', 'hold');
          return;
        }
        set(SEEN.hold); window.beatPSF?.event('guide_done', 'hold'); holdTarget = null; protect = false;
        nice = { until: nowS + 1.2, text: '長押しで、高くとべる！', hand: 'hold' }; return;
      }
    }
    protect = false;
    // 3. the first orb (a bonus: nothing to forgive)
    if (!get(SEEN.orb)) {
      if (!orbTarget) orbTarget = orbsLive.find(o => !o.used && o.t - songPos > 0.2 && o.t - songPos < 1.8) || null;
      if (orbTarget) {
        if (songPos < orbTarget.t + 0.4 && !orbTarget.used) { show('orb', 'AIR TAP!', 'ジャンプ中、光る輪でもう一回タップ', 'tap'); return; }
        set(SEEN.orb); window.beatPSF?.event('guide_done', orbTarget.used ? 'orb' : 'orb_missed');
        nice = orbTarget.used ? { until: nowS + 1.2, text: '空中でもう一回とべた！', hand: 'tap' } : null; orbTarget = null; return;
      }
    }
    hide();
  }
  requestAnimationFrame(frame);

  window.cosmiiGuide = { isFirstRun, startFirstRun, stopAt, holding };
})();
