// Impérios Ocultos — decoração: temas de cor, fundo em padrão, faíscas, cenário da abertura, brasões e ícones
(function () {
  'use strict';
  const A = window.Art;

  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // ---------- temas ----------
  const THEMES = {
    noite: {
      name: 'Noite Real',
      css: { bg: '#0d0b16', panel: '#221f33', panel2: '#2c2842', panel3: '#1a1729', line: '#0b0a12',
             wood: '#6b4a2a', 'wood-hi': '#8a6238', 'wood-lo': '#4a3219', gold: '#f6c744', 'gold-lo': '#7a4a12',
             text: '#f1ead6', muted: '#a59fb8', btn: '#3a3558', 'btn-hi': '#504a78', 'btn-lo': '#25213a' },
      pat: ['#16122a', '#262040', '#3d3460', '#8a6a26'], spark: '#f6e27a',
      sky: ['#100d1c', '#141024', '#19142c', '#1f1834', '#271d3e', '#302347', '#3b2a50', '#4a3158', '#5a385e'],
      hills: ['#261f3d', '#1b1731'], ground: '#0f0d1c', castle: '#100e1f', moon: '#e9dfc4',
    },
    floresta: {
      name: 'Floresta',
      css: { bg: '#0b140f', panel: '#1c2a20', panel2: '#26382b', panel3: '#142018', line: '#070c09',
             wood: '#5a4026', 'wood-hi': '#7a5a36', 'wood-lo': '#3c2a17', gold: '#e9c35a', 'gold-lo': '#6b4f14',
             text: '#eef0dc', muted: '#9fb59f', btn: '#2f4a35', 'btn-hi': '#43664b', 'btn-lo': '#1f3324' },
      pat: ['#0f1d14', '#1c3424', '#2c4c35', '#7a6a2a'], spark: '#b8f07a',
      sky: ['#08130e', '#0b1912', '#0f2016', '#13281b', '#183020', '#1e3a26', '#25452c', '#2e5233', '#3a603b'],
      hills: ['#173022', '#10241a'], ground: '#0a1610', castle: '#08120c', moon: '#e8f0c8',
    },
    deserto: {
      name: 'Deserto',
      css: { bg: '#1a120c', panel: '#3a2a1e', panel2: '#4a3626', panel3: '#2b1f16', line: '#0f0905',
             wood: '#8a5a2e', 'wood-hi': '#b07a40', 'wood-lo': '#5e3c1e', gold: '#ffd36b', 'gold-lo': '#8a5a12',
             text: '#fbefd9', muted: '#c9ab8a', btn: '#5c4130', 'btn-hi': '#7a5a44', 'btn-lo': '#3e2b1f' },
      pat: ['#24180f', '#38271a', '#4f3824', '#a07a2a'], spark: '#ffcf7a',
      sky: ['#1c1020', '#2a1426', '#3d1c2a', '#55262c', '#70322d', '#8c422e', '#a8552f', '#c46b33', '#dc8a3c'],
      hills: ['#5a2e22', '#3e2018'], ground: '#2a160f', castle: '#1f0f0a', moon: '#ffe6a8',
    },
    gelo: {
      name: 'Gelo',
      css: { bg: '#0a1018', panel: '#1d2a3a', panel2: '#27384c', panel3: '#152030', line: '#05080d',
             wood: '#5d6f86', 'wood-hi': '#8297b0', 'wood-lo': '#3e4c5e', gold: '#bfe6ff', 'gold-lo': '#3d6a8a',
             text: '#eef6ff', muted: '#9db3c9', btn: '#2e4560', 'btn-hi': '#47668a', 'btn-lo': '#1e2f42' },
      pat: ['#0f1826', '#1c2d42', '#2c4562', '#6f9cc4'], spark: '#d9f4ff',
      sky: ['#070d18', '#0a1220', '#0e182a', '#122034', '#17293f', '#1d334b', '#253f58', '#2f4d66', '#3b5d76'],
      hills: ['#1c2c40', '#142234'], ground: '#0c1624', castle: '#09111c', moon: '#eaf6ff',
    },
    brasa: {
      name: 'Brasa',
      css: { bg: '#120a0a', panel: '#2a1616', panel2: '#3a1e1c', panel3: '#1f1010', line: '#080404',
             wood: '#4a2a20', 'wood-hi': '#6b3c2c', 'wood-lo': '#301a14', gold: '#ff9a3c', 'gold-lo': '#7a2e0e',
             text: '#f7e6dc', muted: '#c49a8f', btn: '#4a2422', 'btn-hi': '#6e3632', 'btn-lo': '#311716' },
      pat: ['#1b0d0d', '#2e1514', '#46201b', '#a8461c'], spark: '#ff7a3c',
      sky: ['#0d0505', '#140707', '#1c0a09', '#260d0b', '#32110d', '#40160f', '#521c11', '#662313', '#7c2c15'],
      hills: ['#2a0f0c', '#1c0a08'], ground: '#120606', castle: '#0d0404', moon: '#ffb27a',
    },
  };
  // Tema escondido: só aparece quando a lua é clicada na abertura.
  const ZOMBIE_THEME = {
    name: 'Mortos-vivos',
    css: { bg: '#0b0f0a', panel: '#1f261c', panel2: '#2a3426', panel3: '#161c14', line: '#060805',
           wood: '#4a3a2a', 'wood-hi': '#665040', 'wood-lo': '#2f241a', gold: '#a8ff5a', 'gold-lo': '#3d6b1f',
           text: '#e6eed8', muted: '#97a68a', btn: '#33402c', 'btn-hi': '#4a5c3f', 'btn-lo': '#20291c' },
    pat: ['#0e140d', '#1b2418', '#2a3a24', '#6b2a27'], spark: '#a8ff5a',
    sky: ['#0a0a0d', '#0f0c12', '#140e16', '#1b111a', '#23131c', '#2d161e', '#3a1a20', '#4a1f22', '#5a2424'],
    hills: ['#1f1c22', '#151a12'], ground: '#0c100a', castle: '#0b0b0e', moon: '#d8383a',
  };
  let theme = THEMES.noite;
  let themeId = 'noite';
  let zombie = false;
  try { zombie = localStorage.getItem('io-zumbi') === '1'; } catch (e) { /* sem armazenamento */ }
  A.setZombie(zombie);

  // Ladrilho 16x16 com losangos heráldicos, ampliado 4x como fundo da página.
  function patternURL(pat) {
    const k = document.createElement('canvas'); k.width = 16; k.height = 16;
    const g = k.getContext('2d');
    const P = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    g.fillStyle = pat[0]; g.fillRect(0, 0, 16, 16);
    for (let i = 0; i < 16; i++) { P(i, i, pat[1]); P(15 - i, i, pat[1]); }
    // pequena cruz no centro de cada losango (centros nas bordas do ladrilho; as coordenadas dão a volta)
    const W = (x, y, col) => P((x + 16) % 16, (y + 16) % 16, col);
    [[8, 0], [0, 8]].forEach(([cx, cy]) => {
      [[0, -2], [0, 2], [-2, 0], [2, 0]].forEach(([dx, dy]) => W(cx + dx, cy + dy, pat[2]));
      [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dy]) => W(cx + dx, cy + dy, pat[2]));
      W(cx, cy, pat[3]);
    });
    return k.toDataURL();
  }

  function applyTheme(id) {
    if (!THEMES[id]) id = 'noite';
    themeId = id;
    theme = zombie ? ZOMBIE_THEME : THEMES[id];
    const root = document.documentElement;
    Object.entries(theme.css).forEach(([k, v]) => root.style.setProperty('--' + k, v));
    root.style.backgroundImage = 'url(' + patternURL(theme.pat) + ')';
    root.style.setProperty('--cur', cursorCSS(CURSORS.arrow));
    root.style.setProperty('--cur-hand', cursorCSS(CURSORS.hand));
    document.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-pressed', String(!zombie && b.dataset.theme === id)));
    paintScene();
    paintIcons();
    paintCrests();
    try { localStorage.setItem('io-theme', id); } catch (e) { /* sem armazenamento */ }
  }

  // Botões de tema (em todo lugar que tiver .swatches)
  document.querySelectorAll('.swatches').forEach((box) => {
    Object.entries(THEMES).forEach(([id, t]) => {
      const b = document.createElement('button');
      b.className = 'swatch';
      b.dataset.theme = id;
      b.title = t.name;
      b.setAttribute('aria-label', 'Tema ' + t.name);
      b.innerHTML = '<i style="background:' + t.css.panel + '"></i><i style="background:' + t.css.wood + '"></i><i style="background:' + t.css.gold + '"></i>';
      b.addEventListener('click', () => { if (zombie) setZombie(false); applyTheme(id); });
      box.appendChild(b);
    });
  });

  // ---------- faíscas flutuando sobre o fundo ----------
  const fx = document.getElementById('fx');
  if (fx) {
    const W = 240, H = 135;
    fx.width = W; fx.height = H;
    const c = fx.getContext('2d');
    const R = rng(5);
    const motes = [];
    for (let i = 0; i < 26; i++) motes.push({ x: R() * W, y: R() * H, v: 2 + R() * 4, ph: R() * 6, s: R() < 0.2 ? 2 : 1 });
    let last = performance.now();
    setInterval(() => {
      const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now;
      c.clearRect(0, 0, W, H);
      motes.forEach((m) => {
        m.y -= m.v * dt; m.ph += dt;
        if (m.y < -2) { m.y = H + 2; m.x = R() * W; }
        const x = Math.round(m.x + Math.sin(m.ph) * 3);
        c.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(m.ph * 1.3));
        c.fillStyle = theme.spark;
        c.fillRect(x, Math.round(m.y), m.s, m.s);
      });
      c.globalAlpha = 1;
    }, 120);
  }

  // ---------- cenário da tela de abertura ----------
  const sky = document.getElementById('titleSky');
  const SW = 240, SH = 135;
  let skyBase = null;
  const MOON = { x: 190, y: 24 };
  // A lua fica na parte visível do céu (a imagem é cortada conforme a tela) e longe do logo e dos menus.
  const MOON_GAP = 12; // raio da lua (7) + folga
  function placeMoon() {
    const r = sky.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const k = Math.max(r.width / SW, r.height / SH);
    const ox = (r.width - SW * k) / 2, oy = (r.height - SH * k) / 2;
    const boxes = [];
    document.querySelectorAll('#titleScreen .crests, #ribbon, #mainMenu, #lobby, #titleMsg, #titleScreen .themes, #titleScreen .ver-title').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) return;
      boxes.push([(b.left - r.left - ox) / k, (b.top - r.top - oy) / k, (b.right - r.left - ox) / k, (b.bottom - r.top - oy) / k]);
    });
    const left = Math.max(0, -ox / k), right = Math.min(SW, (r.width - ox) / k);
    const top = Math.max(0, -oy / k);
    const clear = (x, y) => boxes.every(([x0, y0, x1, y1]) => {
      const dx = Math.max(x0 - x, 0, x - x1), dy = Math.max(y0 - y, 0, y - y1);
      return dx * dx + dy * dy > MOON_GAP * MOON_GAP;
    });
    // lugar preferido: canto de cima à direita; procura o ponto livre mais próximo dele
    const px = right - Math.max(16, (right - left) * 0.2), py = top + 18;
    let best = null, bestD = Infinity;
    for (let y = top + 11; y <= Math.min(top + 72, 80); y += 2) {
      for (let x = left + 12; x <= right - 12; x += 2) {
        if (!clear(x, y)) continue;
        const d = (x - px) * (x - px) + (y - py) * (y - py) * 2;
        if (d < bestD) { bestD = d; best = [x, y]; }
      }
    }
    if (!best) best = [right - 14, top + 11];
    MOON.x = Math.round(best[0]); MOON.y = Math.round(best[1]);
  }
  function paintScene() {
    if (!sky) return;
    placeMoon();
    skyBase = document.createElement('canvas'); skyBase.width = SW; skyBase.height = SH;
    const g = skyBase.getContext('2d');
    const B = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    theme.sky.forEach((col, i) => B(0, i * 10, SW, i === 8 ? SH : 10, col));
    const mx = MOON.x, my = MOON.y;
    if (zombie) for (let y = -10; y <= 10; y++) { const w = Math.round(Math.sqrt(100 - y * y)); B(mx - w, my + y, w * 2, 1, 'rgba(216,56,58,.12)'); }
    for (let y = -7; y <= 7; y++) { const w = Math.round(Math.sqrt(49 - y * y)); B(mx - w, my + y, w * 2, 1, theme.moon); }
    B(mx + 2, my - 4, 2, 2, 'rgba(0,0,0,.12)'); B(mx - 4, my + 2, 3, 2, 'rgba(0,0,0,.12)');
    for (let x = 0; x < SW; x++) {
      const h1 = 88 + Math.round(Math.sin(x * 0.045) * 7 + Math.sin(x * 0.13 + 2) * 3);
      B(x, h1, 1, SH - h1, theme.hills[0]);
      const h2 = 104 + Math.round(Math.sin(x * 0.03 + 1) * 4 + Math.sin(x * 0.11) * 2);
      B(x, h2, 1, SH - h2, theme.hills[1]);
    }
    function castle(x0, banner) {
      const col = theme.castle;
      B(x0, 86, 34, 30, col);
      B(x0 - 6, 76, 10, 40, col); B(x0 + 30, 76, 10, 40, col);
      B(x0 + 12, 70, 10, 46, col);
      [[x0 - 6, 74, 10], [x0 + 30, 74, 10], [x0 + 12, 68, 10], [x0, 84, 34]].forEach(([x, y, w]) => {
        for (let i = 0; i < w; i += 3) B(x + i, y, 2, 2, col);
      });
      B(x0 + 16, 58, 1, 10, col);
      B(x0 + 17, 58, 6, 4, banner);
      [[x0 - 3, 84], [x0 + 33, 84], [x0 + 15, 78], [x0 + 6, 96], [x0 + 24, 96]].forEach(([x, y]) => B(x, y, 2, 3, zombie ? '#a8ff5a88' : '#f6c74499'));
      B(x0 + 14, 104, 6, 12, 'rgba(0,0,0,.5)');
    }
    castle(20, '#2f5fd0');
    castle(SW - 54, '#c23b3b');
    B(0, 116, SW, SH - 116, theme.ground);
    if (zombie) graveyard(B);
    drawSky();
  }
  function graveyard(B) {
    const R = rng(21);
    for (let i = 0; i < 14; i++) { // lápides
      const x = 70 + ((R() * 100) | 0), y = 112 + ((R() * 14) | 0), tall = R() < 0.5;
      const h = tall ? 8 : 6;
      B(x + 1, y - h - 1, 4, 1, '#3a3d44'); B(x, y - h, 6, h, '#3a3d44'); B(x + 5, y - h, 1, h, '#26282d');
      if (tall) { B(x + 2, y - h + 1, 2, 4, '#26282d'); B(x + 1, y - h + 2, 4, 1, '#26282d'); }
    }
    [[54, 122], [186, 124], [120, 128]].forEach(([x, y]) => { // mãos saindo da terra
      B(x - 2, y + 4, 8, 1, '#2a2018');
      B(x + 1, y, 3, 4, '#5d8645'); B(x, y - 3, 1, 3, '#5d8645'); B(x + 1, y - 4, 1, 4, '#5d8645'); B(x + 2, y - 4, 1, 4, '#5d8645'); B(x + 3, y - 3, 1, 3, '#5d8645'); B(x + 4, y - 1, 1, 2, '#5d8645');
    });
    for (let i = 0; i < 30; i++) B((R() * SW) | 0, 110 + ((R() * 6) | 0), 6 + ((R() * 10) | 0), 1, 'rgba(168,255,90,.08)');
  }
  const R2 = rng(11);
  const stars = [];
  for (let i = 0; i < 70; i++) stars.push({ x: (R2() * SW) | 0, y: (R2() * 70) | 0, ph: (R2() * 8) | 0, big: R2() < 0.12 });
  let skyTick = 0;
  function drawSky() {
    if (!sky || !skyBase) return;
    const c = sky.getContext('2d');
    c.drawImage(skyBase, 0, 0);
    stars.forEach((s) => {
      if (Math.hypot(s.x - MOON.x, s.y - MOON.y) < 10) return;
      const on = (skyTick + s.ph) % 8;
      c.fillStyle = zombie ? (on === 0 ? '#d8c8c8' : on < 4 ? '#6d5a6a' : '#2e2430') : on === 0 ? '#ffffff' : on < 4 ? '#b9aed6' : '#6c6290';
      c.fillRect(s.x, s.y, 1, 1);
      if (s.big && on === 0) { c.fillStyle = '#e6def7'; c.fillRect(s.x - 1, s.y, 3, 1); c.fillRect(s.x, s.y - 1, 1, 3); }
    });
  }
  if (sky) {
    sky.width = SW; sky.height = SH;
    setInterval(() => { skyTick++; drawSky(); }, 400);
    // Reposiciona a lua quando a tela muda (giro do celular, fonte carregada, menu trocado pela sala).
    const title = document.getElementById('titleScreen');
    const recheck = () => {
      if (title && title.hidden) return;
      const before = MOON.x + ',' + MOON.y;
      placeMoon();
      if (MOON.x + ',' + MOON.y !== before) paintScene();
    };
    window.addEventListener('resize', recheck);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(recheck);
    setInterval(recheck, 800);
  }

  // ---------- brasões ----------
  function paintCrests() {
    document.querySelectorAll('canvas[data-crest]').forEach((cv) => {
      cv.width = 32; cv.height = 32;
      A.drawToken(cv.getContext('2d'), 0, 0, 0, +cv.dataset.crest, true, false);
    });
  }

  // ---------- a lua da abertura ----------
  function setZombie(on) {
    zombie = on;
    A.setZombie(on);
    try { localStorage.setItem('io-zumbi', on ? '1' : '0'); } catch (e) { /* sem armazenamento */ }
    const rib = document.getElementById('ribbon');
    if (rib) rib.textContent = on ? 'A noite dos mortos-vivos' : 'Estratégia de peças secretas';
    applyTheme(themeId);
    window.dispatchEvent(new Event('io-art'));
  }
  function onMoon(e) {
    if (!sky) return false;
    const r = sky.getBoundingClientRect();
    const k = Math.max(r.width / SW, r.height / SH);
    const x = (e.clientX - r.left - (r.width - SW * k) / 2) / k;
    const y = (e.clientY - r.top - (r.height - SH * k) / 2) / k;
    return Math.hypot(x - MOON.x, y - MOON.y) <= 10;
  }
  const titleEl = document.getElementById('titleScreen');
  if (titleEl && sky) {
    const free = (e) => e.target === titleEl || e.target === sky;
    titleEl.addEventListener('pointermove', (e) => { titleEl.style.cursor = free(e) && onMoon(e) ? 'var(--cur-hand), pointer' : ''; });
    titleEl.addEventListener('click', (e) => {
      if (!free(e) || !onMoon(e)) return;
      const on = !zombie;
      titleEl.classList.remove('quake'); void titleEl.offsetWidth; titleEl.classList.add('quake');
      groan(on);
      setZombie(on);
    });
  }
  let gctx = null;
  function groan(on) {
    try {
      gctx = gctx || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = gctx.currentTime;
      [[on ? 140 : 300, on ? 55 : 600, 'sawtooth'], [on ? 95 : 450, on ? 40 : 900, 'triangle']].forEach(([f0, f1, type], i) => {
        const o = gctx.createOscillator(), g = gctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f0, t0 + i * 0.08);
        o.frequency.exponentialRampToValueAtTime(f1, t0 + 0.9);
        g.gain.setValueAtTime(0.06, t0 + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 1);
        o.connect(g); g.connect(gctx.destination); o.start(t0 + i * 0.08); o.stop(t0 + 1);
      });
    } catch (e) { /* sem áudio */ }
  }

  // ---------- ícones dos botões ----------
  const ICONS = {
    gear: ['....#....', '.#.###.#.', '..#####..', '.##...##.', '###...###', '.##...##.', '..#####..', '.#.###.#.', '....#....'],
    help: ['..#####..', '.##...##.', '.##...##.', '.....##..', '....##...', '....##...', '.........', '....##...', '....##...'],
  };
  ICONS.down = ['#######', '.#####.', '..###..', '...#...'];
  function paintIcons() {
    document.querySelectorAll('canvas[data-icon]').forEach((cv) => {
      const rows = ICONS[cv.dataset.icon];
      cv.width = rows[0].length; cv.height = rows.length;
      const g = cv.getContext('2d');
      g.clearRect(0, 0, cv.width, cv.height);
      g.fillStyle = theme.css.gold;
      rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') g.fillRect(x, y, 1, 1); });
    });
  }

  // ---------- cursor em pixel art (seta e manopla), nas cores do tema ----------
  const CURSORS = {
    arrow: { hot: [0, 0], rows: [
      'X..........', 'XX.........', 'XoX........', 'XooX.......', 'XoooX......', 'XooooX.....', 'XoooooX....', 'XooooooX...',
      'XoooooooX..', 'XooooooooX.', 'XoooooXXXXX', 'XooXooX....', 'XoX.XooX...', 'XX..XooX...', 'X....XooX..', '.....XXX...'] },
    hand: { hot: [9, 1], rows: [
      '....XX.......', '...XooX......', '...XooX......', '...XooX......', '...XooXXX....', '...XooXooXX..', '.XXXooXooXoXX',
      'XooXooooooXoX', 'XoooooooooooX', '.XooooooooooX', '..XoooooooooX', '..XooooooooX.', '...XoooooooX.', '...XooooooX..', '....XXXXXX...'] },
  };
  function cursorCSS(c) {
    const k = document.createElement('canvas');
    k.width = c.rows[0].length * 2; k.height = c.rows.length * 2;
    const g = k.getContext('2d');
    c.rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.') continue;
        g.fillStyle = row[x] === 'X' ? '#0b0a12' : theme.css.gold;
        g.fillRect(x * 2, y * 2, 2, 2);
      }
    });
    return 'url(' + k.toDataURL() + ') ' + c.hot[0] * 2 + ' ' + c.hot[1] * 2;
  }

  // ---------- menus suspensos no estilo do jogo ----------
  // O <select> original continua no lugar (escondido) e guarda o valor; o ui.js lê dele normalmente.
  function enhanceSelect(sel) {
    const wrap = document.createElement('div');
    wrap.className = 'dd';
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dd-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    const lab = sel.id && document.querySelector('label[for="' + sel.id + '"]');
    if (lab) { btn.setAttribute('aria-label', lab.textContent); lab.htmlFor = ''; lab.addEventListener('click', () => btn.focus()); }
    const txt = document.createElement('span');
    const arrow = document.createElement('canvas');
    arrow.dataset.icon = 'down';
    btn.append(txt, arrow);
    const list = document.createElement('div');
    list.className = 'dd-list';
    list.setAttribute('role', 'listbox');
    [...sel.options].forEach((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'option');
      b.dataset.value = o.value;
      b.textContent = o.textContent;
      b.addEventListener('click', () => {
        sel.value = o.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        close(); btn.focus();
      });
      list.appendChild(b);
    });
    wrap.append(btn, list);

    function sync() {
      txt.textContent = sel.options[sel.selectedIndex].textContent;
      list.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.value === sel.value)));
    }
    function open() {
      list.classList.add('open');
      const r = btn.getBoundingClientRect();
      list.style.minWidth = r.width + 'px';
      const h = list.offsetHeight, w = list.offsetWidth;
      list.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
      list.style.top = (r.bottom + 8 + h < innerHeight ? r.bottom + 8 : r.top - 8 - h) + 'px';
      btn.setAttribute('aria-expanded', 'true');
      (list.querySelector('[aria-selected="true"]') || list.firstElementChild).focus();
    }
    function close() { list.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }

    btn.addEventListener('click', () => (list.classList.contains('open') ? close() : open()));
    btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); } });
    list.addEventListener('keydown', (e) => {
      const items = [...list.children];
      const i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(); btn.focus(); }
    });
    document.addEventListener('pointerdown', (e) => { if (!wrap.contains(e.target)) close(); });
    window.addEventListener('resize', close);
    sel.addEventListener('change', sync);
    sync();
  }
  document.querySelectorAll('select').forEach(enhanceSelect);

  let saved = 'noite';
  try { saved = localStorage.getItem('io-theme') || 'noite'; } catch (e) { /* sem armazenamento */ }
  if (zombie) { const rib = document.getElementById('ribbon'); if (rib) rib.textContent = 'A noite dos mortos-vivos'; }
  applyTheme(saved);
})();
