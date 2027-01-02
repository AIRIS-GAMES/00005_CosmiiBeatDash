/* Stage select: the stages as cards on a horizontally scrolling map, grouped by
   world. Each card shows a small scene of its world with the stage's gimmick,
   the stage number, the gimmick's name and the best result; the next stage to
   play glows and is scrolled into view. Unlocking and starting a stage are the
   game's own (unlocked, best, bestRank, selectStage). */
(() => {
  'use strict';
  const ACCENT = { dash: '#5fe8ff', rescue: '#ff8fc0', cannon: '#ffd76a', roll: '#ff7fb4', sudoku: '#f0a040',
    catch: '#ffe08a', mogu: '#8fd84f', match: '#c79bff', arcade: '#ff4fd8' };
  const LABEL = { dash: 'ダッシュ床', slow: 'スロー床', wind: 'ふわふわ風', groove: 'ノリノリロード', tilt: 'ぐらぐらロード', stop: 'ピタッ！ストップ', heavy: 'ズシッ床', shock: 'ビリビリ床', pad: 'ジャンプ台', jelly: 'クラゲ', ring: '浮き輪くぐり', cake: '飛んでくるケーキ', cannon: '大砲', ball: 'トゲトゲ隕石',
    stairs: '組み上がる階段', prize: '落ちてくる流れ星', arm: 'アーム', mogu: '星なげMOGU', match: '乗ってそろえる', dark: '停電' };
  const ICON_ORDER = ['groove', 'tilt', 'heavy', 'shock', 'stop', 'dash', 'slow', 'wind', 'pad', 'ring', 'cannon', 'ball', 'stairs', 'arm', 'prize', 'mogu', 'match', 'dark', 'jelly', 'cake'];
  const worldOf = i => window.stageGimmicks?.PLAN?.[i + 1]?.world || 'dash';
  const gimmicks = i => Object.keys(STAGES[i].gimmick || {}).filter(k => LABEL[k]);
  const TW = 160, TH = 96;
  // Rhythm Dash cards show a crop of the stage's own neon background.
  const neon = new Map();
  function neonImage(file, onload) {
    let im = neon.get(file);
    if (!im) { im = new Image(); im.src = 'Asset/world/' + file; neon.set(file, im); }
    if (!im.complete) im.addEventListener('load', onload, { once: true });
    return im;
  }

  function thumbCanvas(i, locked) {
    const c = document.createElement('canvas'), dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = TW * dpr; c.height = TH * dpr; c.className = 'wm-thumb';
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    const paint = () => {
      g.clearRect(0, 0, TW, TH);
      const theme = worldOf(i) === 'dash' && window.cosmiiWorld?.themeFor?.(i);
      const im = theme && neonImage(theme.file, paint);
      if (im && im.naturalWidth) {
        // Crop around the floor line so the floor sits where the game draws it.
        const sh = im.naturalHeight * 0.42, sw = sh * TW / TH, sy = im.naturalHeight * theme.floor - sh * 0.78, sx = (im.naturalWidth - sw) / 2;
        g.save(); g.filter = `hue-rotate(${theme.hue}deg)`; g.drawImage(im, sx, sy, sw, sh, 0, 0, TW, TH); g.restore();
      } else {
        const t = window.worldSkins?.thumb(worldOf(i), TW, TH, STAGES[i].hue, i + 1);
        if (t) g.drawImage(t, 0, 0, TW, TH);
      }
      decorate();
    };
    const decorate = () => {
    const key = ICON_ORDER.find(k => gimmicks(i).includes(k));
    if (key && window.stageGimmicks?.icon) {
      g.save(); g.fillStyle = 'rgba(255,255,255,.88)'; g.strokeStyle = '#4a2a3a'; g.lineWidth = 2;
      g.beginPath(); g.arc(30, 32, 22, 0, 6.283); g.fill(); g.stroke(); g.restore();
      window.stageGimmicks.icon(g, key, 30, 32, 30);
    }
    if (locked) {
      g.fillStyle = 'rgba(16,13,52,.66)'; g.fillRect(0, 0, TW, TH);
      g.font = '28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🔒', TW / 2, TH / 2);
    }
    };
    window.worldSkins?.onArtLoad(worldOf(i), paint);
    paint();
    return c;
  }

  // 30 cards are a long way to swipe: one button per ten stages.
  function jumpBar(grid, cards) {
    let bar = document.getElementById('stagejump');
    if (!bar) { bar = document.createElement('div'); bar.id = 'stagejump'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'ステージへ移動'); grid.before(bar); }
    bar.innerHTML = '';
    // NORMAL / HARD: big, in the middle of the top bar.
    if (!document.querySelector('#stageSelect > .speed-modes')) { const speed = window.gameUI?.speedBar('on-map', () => window.stageSelectView.render(grid)); if (speed) $('stageSelect').append(speed); }
    const tens = [];
    for (let a = 0; a < cards.length; a += 10) {
      const end = Math.min(a + 10, cards.length), b = document.createElement('button');
      b.type = 'button'; b.textContent = `${a + 1}–${end}`;
      if (cards[a].classList.contains('lock')) b.classList.add('lock');
      b.onclick = () => grid.scrollTo({ ...(tall() ? { top: Math.max(0, place(cards[a]).y - 34) } : { left: Math.max(0, place(cards[a]).x - 24) }), behavior: window.reducedEffects ? 'auto' : 'smooth' });
      bar.append(b); tens.push(b);
    }
    // (rect sizes are on-screen ones: the map may be scaled up, or turned on an upright phone)
    const mark = () => { const t = tall(), at = (t ? grid.scrollTop + grid.clientHeight / 2 : grid.scrollLeft + grid.clientWidth / 2); let k = 0; tens.forEach((_, n) => { if (place(cards[n * 10])[t ? 'y' : 'x'] <= at) k = n; }); tens.forEach((b, n) => b.classList.toggle('on', n === k)); };
    grid.onscroll = mark; requestAnimationFrame(mark);
  }

  // iPad and PC: rows of five, scrolled down; phones: one long row.
  const place = card => { const grid = $('grid'); let x = 0, y = 0, e = card; while (e && e !== grid) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } if (e !== grid) { x -= grid.offsetLeft; y -= grid.offsetTop; } return { x, y }; };
  const tall = () => document.documentElement.classList.contains('tall');
  let drawn = null;
  addEventListener('resize', () => { if ($('stageSelect').style.display === 'flex' && drawn !== tall()) window.stageSelectView.render($('grid')); });
  function render(grid) {
    const keep = grid.childElementCount && $('stageSelect').style.display === 'flex' ? [grid.scrollLeft, grid.scrollTop] : null; drawn = tall();   // a speed change stays where you are
    grid.innerHTML = ''; grid.className = 'world-map';
    let coins = document.getElementById('stagecoins');
    if (!coins) { coins = document.createElement('div'); coins.id = 'stagecoins'; document.getElementById('stageprogress')?.after(coins); }
    coins.innerHTML = `<img src="Asset/cosmo-coin.png" alt=""> <span>${totalCoins().toLocaleString()}</span>`; coins.setAttribute('aria-label', '所持コイン ' + totalCoins());
    const next = Array.from({ length: NSTAGE }, (_, i) => i).find(i => unlocked(i) && best(i) < 100);
    let group = null, groupWorld = null, nextCard = null;
    const cards = [];
    for (let i = 0; i < NSTAGE; i++) {
      const w = worldOf(i), open = unlocked(i), done = best(i) >= 100, mode = speedMode, score = hiScore(i, mode);
      if (w !== groupWorld || i === NSTAGE - 1 || i % (tall() ? 5 : 10) === 0) {
        groupWorld = w;
        group = document.createElement('section'); group.className = 'wm-group'; group.style.setProperty('--wc', ACCENT[w] || '#5fe8ff');
        const h = document.createElement('h3');
        h.textContent = i === NSTAGE - 1 ? 'オーラス' : lessonOf(i) ? 'はじめてのリズム（チュートリアル）' : (STAGES[i].world || 'Rhythm Dash');
        const cards = document.createElement('div'); cards.className = 'wm-cards';
        group.append(h, cards); grid.append(group);
      }
      const b = document.createElement('button');
      b.className = 'wm-card' + (open ? '' : ' lock') + (done ? ' done' : '') + (i === next ? ' next' : '');
      b.setAttribute('aria-label', `ステージ${i + 1}${open ? '' : '（未解放）'}`);
      b.append(thumbCanvas(i, !open));
      const info = document.createElement('div'); info.className = 'wm-info';
      const g = gimmicks(i).map(k => LABEL[k]);
      info.innerHTML = `<span class="wm-no">${i + 1}</span><span class="wm-g">${STAGES[i].title || g.join('・')}</span>` +
        `<span class="wm-best">${open ? (done && score ? 'BEST ' + score.toLocaleString() : mode !== 'normal' && done ? mode.toUpperCase() + ' まだ' : best(i) ? best(i) + '%' : 'NEW') : '未解放'}</span>`;
      b.append(info);
      // Rank medal (same colours as the result card); an empty dashed one until the stage is cleared.
      if (open) { const rank = done ? bestRank(i, mode) : ''; const medal = document.createElement('span'); medal.className = 'wm-medal' + (rank ? ' rank-' + rank : ' empty'); medal.textContent = rank || '?'; medal.setAttribute('aria-hidden', 'true'); b.append(medal); if (rank) b.setAttribute('aria-label', `ステージ${i + 1}（ランク${rank}）`); }
      if (i === next) { const tag = document.createElement('span'); tag.className = 'wm-next'; tag.textContent = 'NEXT'; b.append(tag); nextCard = b; }
      if (done) {   // cleared: its song can be heard here
        const ear = document.createElement('span');
        ear.className = 'wm-listen'; ear.setAttribute('role', 'button'); ear.tabIndex = 0;
        ear.setAttribute('aria-label', `ステージ${i + 1}の曲を聴く`); ear.textContent = '♪';
        const toggle = e => { e.stopPropagation(); e.preventDefault(); listen(i, ear); };
        ear.addEventListener('click', toggle);
        ear.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') toggle(e); });
        b.append(ear);
      }
      b.onclick = open ? () => { stopListening(); window.fromStageSelect = true; selectStage(i); } : () => toast('前のステージを60%進めると解放');
      group.querySelector('.wm-cards').append(b); cards.push(b);
    }
    jumpBar(grid, cards);
    // Bring the next stage into view when the screen opens.
    for (const s of grid.children) s.style.setProperty('--n', s.querySelectorAll('.wm-card').length);
    if (keep !== null) [grid.scrollLeft, grid.scrollTop] = keep;
    else if (nextCard) requestAnimationFrame(() => { const r = nextCard.offsetLeft - grid.clientWidth / 2 + nextCard.clientWidth / 2; if (tall()) grid.scrollTop = next < 10 ? 0 : Math.max(0, place(nextCard).y - grid.clientHeight / 2 + nextCard.clientHeight / 2); else grid.scrollLeft = Math.max(0, r); });
  }
  // ---------- Listening (♪) ----------
  let playing = null;   // { i, el }
  function stopListening() {
    if (!playing) return;
    const p = playing; playing = null;
    p.el.classList.remove('on'); p.el.textContent = '♪';
    if (typeof stopPreview === 'function') stopPreview();
  }
  async function listen(i, el) {
    const same = playing && playing.i === i;
    stopListening();
    if (same) return;
    const cfg = STAGES[i], track = AUDIO_TRACKS[cfg.file];
    if (!track || typeof previewTrack !== 'function') return;
    if (typeof ensureAudio === 'function' && !(await ensureAudio())) return;
    // From about a third in (a lively part), after the 0.9 s lead-in.
    const start = 0.9 + Math.max(0, Math.round(track.duration * 0.3));
    playing = { i, el };
    el.classList.add('on'); el.textContent = '❚❚';
    previewTrack(track, start, () => { if (playing && playing.el === el) { playing = null; el.classList.remove('on'); el.textContent = '♪'; } });
    toast(`♪ ${cfg.title || 'ステージ' + (i + 1)}`);
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && $('stageSelect').style.display === 'flex' && $('ui-panel')?.hidden !== false) closeStageSelect(); });
  window.stageSelectView = { render, stopListening };
})();
