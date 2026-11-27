// Impérios Ocultos — animação de duelo em pixel art (cena lógica 128x72, ampliada por CSS)
// Uso: DuelAnim.play(canvas, ev, { hud, text, sfx }) → { done: Promise, skip() }
(function () {
  'use strict';
  const E = window.Engine;
  const A = window.Art;
  const W = 128, H = 72, FPS = 15, FOOT = 58;
  const HOME = [16, 96]; // azul à esquerda, vermelho à direita

  // ---------- utilidades ----------
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const k01 = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const easeIn = (k) => k * k;
  const easeOut = (k) => 1 - (1 - k) * (1 - k);
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const painter = (c) => (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };

  function makeSprite(t, o) {
    const k = document.createElement('canvas'); k.width = 16; k.height = 19;
    const g = k.getContext('2d');
    if (o === 1) { g.translate(16, 0); g.scale(-1, 1); } // o vermelho olha para a esquerda
    A.sprite(g, t, o, 0, 0);
    return k;
  }
  function recolor(src, fn) {
    const k = document.createElement('canvas'); k.width = src.width; k.height = src.height;
    const g = k.getContext('2d'); g.drawImage(src, 0, 0);
    const d = g.getImageData(0, 0, k.width, k.height);
    for (let i = 0; i < d.data.length; i += 4) {
      if (!d.data[i + 3]) continue;
      const out = fn(d.data[i], d.data[i + 1], d.data[i + 2]);
      d.data[i] = out[0]; d.data[i + 1] = out[1]; d.data[i + 2] = out[2];
    }
    g.putImageData(d, 0, 0);
    return k;
  }
  const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;

  const spriteCache = {};
  function sprites(t, o) {
    const key = t + '_' + o + (A.zombie ? 'z' : '');
    if (spriteCache[key]) return spriteCache[key];
    const base = makeSprite(t, o);
    const dark = hex(A.PAL[o].dark);
    return (spriteCache[key] = {
      base,
      white: recolor(base, () => [255, 255, 255]),
      shadow: recolor(base, () => dark),
      grey: A.zombie
        ? recolor(base, (r, g, b) => { const v = Math.round(lum(r, g, b) * 0.6); return [v - 4, v + 14, v - 8]; })
        : recolor(base, (r, g, b) => { const v = Math.round(lum(r, g, b) * 0.62); return [v, v, v + 12]; }),
      burnt: recolor(base, (r, g, b) => { const v = Math.round(lum(r, g, b) * 0.35); return [v + 26, v + 12, v + 6]; }),
    });
  }

  // ---------- cenário ----------
  let BG = null, BGZ = null;
  function background() {
    if (A.zombie) return BGZ || (BGZ = zombieBackground());
    if (BG) return BG;
    BG = document.createElement('canvas'); BG.width = W; BG.height = H;
    const P = painter(BG.getContext('2d'));
    const sky = ['#231d3a', '#2c2447', '#3a2d56', '#4d3762', '#68426b', '#8a4f6c', '#b3606a', '#d97a62', '#eb9a5f'];
    sky.forEach((col, i) => P(0, i * 5, W, 5, col));
    const R = rng(7);
    for (let i = 0; i < 22; i++) P((R() * W) | 0, (R() * 18) | 0, 1, 1, R() < 0.3 ? '#f1ead6' : '#8d80ad');
    for (let y = -7; y <= 7; y++) { const w = Math.round(Math.sqrt(49 - y * y)); P(64 - w, 40 + y, w * 2, 1, y > -2 ? '#f6c744' : '#ffd96b'); }
    for (let x = 0; x < W; x++) {
      const h1 = 38 + Math.round(Math.sin(x * 0.07) * 3 + Math.sin(x * 0.19 + 1) * 1.5);
      P(x, h1, 1, H - h1, '#3c4a5c');
      const h2 = 44 + Math.round(Math.sin(x * 0.05 + 2) * 2.5 + Math.sin(x * 0.23) * 1);
      P(x, h2, 1, H - h2, '#3e6b45');
      P(x, h2, 1, 1, '#4f8550');
    }
    P(0, 50, W, H - 50, '#64a04a');
    for (let y = 50; y < H; y += 4) for (let x = 0; x < W; x += 4) if (((x + y) / 4) % 2) P(x, y, 4, 4, '#6aa84f');
    P(0, 50, W, 1, '#86bf63');
    P(0, 66, W, 6, '#57954e');
    for (let i = 0; i < 40; i++) {
      const x = (R() * (W - 3)) | 0, y = 52 + ((R() * 18) | 0);
      P(x, y, 1, 2, '#4a8340'); P(x + 2, y, 1, 2, '#4a8340'); P(x + 1, y + 1, 1, 1, '#8cc46a');
    }
    for (let i = 0; i < 6; i++) {
      const x = 4 + ((R() * 120) | 0), y = 54 + ((R() * 14) | 0), pet = R() < 0.5 ? '#f7f2e4' : '#f6c744';
      P(x, y - 1, 1, 3, pet); P(x - 1, y, 3, 1, pet); P(x, y, 1, 1, '#d6453d');
    }
    return BG;
  }

  // Cemitério ao luar vermelho: árvores secas, lápides e névoa verde.
  function zombieBackground() {
    const k = document.createElement('canvas'); k.width = W; k.height = H;
    const P = painter(k.getContext('2d'));
    const sky = ['#120d18', '#170f1d', '#1d1222', '#241526', '#2e1828', '#3a1b29', '#4a1f2a', '#5a2429', '#6b2a27'];
    sky.forEach((col, i) => P(0, i * 5, W, 5, col));
    const R = rng(13);
    for (let i = 0; i < 16; i++) P((R() * W) | 0, (R() * 18) | 0, 1, 1, R() < 0.3 ? '#d8c8c8' : '#6d5a6a');
    disc(P, 96, 14, 7, '#c23b3b'); disc(P, 96, 14, 5, '#e0574a'); P(93, 11, 2, 2, '#a52f2f'); P(98, 15, 3, 2, '#a52f2f');
    for (let x = 0; x < W; x++) {
      const h1 = 38 + Math.round(Math.sin(x * 0.07) * 3 + Math.sin(x * 0.19 + 1) * 1.5);
      P(x, h1, 1, H - h1, '#2a2433');
      const h2 = 44 + Math.round(Math.sin(x * 0.05 + 2) * 2.5 + Math.sin(x * 0.23) * 1);
      P(x, h2, 1, H - h2, '#2f3a26');
      P(x, h2, 1, 1, '#3d4a30');
    }
    // árvores secas
    [[30, 44], [104, 43]].forEach(([tx, ty]) => {
      P(tx, ty - 14, 2, 14, '#1a1418');
      P(tx - 4, ty - 11, 4, 1, '#1a1418'); P(tx - 5, ty - 13, 1, 2, '#1a1418');
      P(tx + 2, ty - 9, 4, 1, '#1a1418'); P(tx + 6, ty - 12, 1, 3, '#1a1418'); P(tx + 1, ty - 17, 1, 3, '#1a1418');
    });
    P(0, 50, W, H - 50, '#4f5a37');
    for (let y = 50; y < H; y += 4) for (let x = 0; x < W; x += 4) if (((x + y) / 4) % 2) P(x, y, 4, 4, '#55613b');
    P(0, 50, W, 1, '#6b7a48');
    P(0, 66, W, 6, '#434d2f');
    // lápides ao fundo
    [[44, 47], [58, 48], [76, 47], [86, 48]].forEach(([gx, gy]) => {
      P(gx + 1, gy - 6, 3, 1, '#6d737a'); P(gx, gy - 5, 5, 6, '#6d737a'); P(gx + 4, gy - 5, 1, 6, '#4b5056'); P(gx + 2, gy - 4, 1, 3, '#3d4247');
    });
    for (let i = 0; i < 40; i++) {
      const x = (R() * (W - 3)) | 0, y = 52 + ((R() * 18) | 0);
      P(x, y, 1, 2, '#3a4329'); P(x + 2, y, 1, 2, '#3a4329'); P(x + 1, y + 1, 1, 1, '#7a7d4e');
    }
    for (let i = 0; i < 5; i++) { // ossos
      const x = 6 + ((R() * 116) | 0), y = 54 + ((R() * 14) | 0);
      P(x, y, 4, 1, '#e6dfc8'); P(x - 1, y - 1, 1, 1, '#e6dfc8'); P(x + 4, y + 1, 1, 1, '#e6dfc8');
    }
    return k;
  }
  function fog(P, t) {
    for (let i = 0; i < 6; i++) {
      const x = ((i * 27 + Math.floor(t * (3 + i % 3))) % (W + 30)) - 15;
      P(x, 47 + (i % 3) * 2, 18, 2, 'rgba(168,255,90,.10)');
      P(x + 3, 46 + (i % 3) * 2, 11, 1, 'rgba(168,255,90,.07)');
    }
  }

  function banner(P, x, o, t) {
    const p = A.PAL[o];
    P(x, 30, 1, 24, '#1a1423');
    P(x - 1, 29, 3, 1, '#f6c744');
    const wave = Math.floor(t * 4) % 2;
    for (let r = 0; r < 5; r++) {
      const off = (r === 1 || r === 3) ? wave : 0;
      for (let i = 0; i < 8; i++) {
        if (A.zombie && ((r === 4 && (i === 2 || i > 5)) || (r === 3 && i === 7) || (r === 2 && i === 4))) continue; // bandeira rasgada
        const xx = o === 0 ? x + 1 + i : x - 1 - i;
        P(xx, 31 + r + (i > 3 ? off : 0), 1, 1, r === 0 ? p.light : r === 4 ? p.shade : p.main);
      }
    }
  }
  function clouds(P, t) {
    const z = A.zombie;
    [[10, 8, 14], [70, 12, 10], [110, 5, 12]].forEach(([x0, y, w], i) => {
      const x = ((x0 + Math.floor(t * (2 + i))) % (W + 30)) - 15;
      P(x, y, w, 2, z ? '#2e1c26' : '#5b4a78'); P(x + 2, y - 1, w - 5, 1, z ? '#3a2430' : '#6c5888');
    });
    if (z) fog(P, t);
  }
  function disc(P, cx, cy, r, col) {
    for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); P(cx - w, cy + y, w * 2 + 1, 1, col); }
  }

  const CROSS = ['.kkk.', '.kbk.', 'kkbkk', 'kbbbk', 'kkbkk', '.kbk.', '.kbk.'];
  const QMARK = ['.yyy.', 'y...y', '...y.', '..y..', '.....', '..y..'];
  const TOMB = ['..ggg..', '.ggggh.', 'gggkghh', 'ggkkkgh', 'gggkggh', 'gggkggh', 'ggggggh'];
  const INK = { k: '#1a1423', b: '#9a6a36', y: '#f6c744', g: '#8d939a', h: '#5f656c' };
  function pattern(P, rows, x, y) {
    rows.forEach((row, r) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') P(x + i, y + r, 1, 1, INK[row[i]]); });
  }

  // ---------- montagem da cena a partir do evento do motor ----------
  function build(ev) {
    const res = ev.result;
    const boom = ev.defender.t === E.BOMB && res === 'lose';
    const mk = (p, isAtt) => ({
      o: p.o, t: p.t, dir: p.o === 0 ? 1 : -1, home: HOME[p.o], isAtt,
      movable: E.isMovable(p.t), spr: sprites(p.t, p.o),
      hidden: p.o === 1 && !p.known, lose: false, win: false,
    });
    const att = mk(ev.attacker, true);
    const def = mk(ev.defender, false);
    if (res === 'win' || res === 'flag') { att.win = true; def.lose = true; }
    else if (res === 'lose' && !boom) { att.lose = true; def.win = true; }
    else { att.lose = true; def.lose = true; }

    const hidden = att.hidden || def.hidden;
    const off = hidden ? 0 : -0.45;
    const T = { reveal: hidden ? 0.55 : -1, vs: 0.8 + off, run: 1.0 + off, hit: 1.55 + off };
    T.recoil = T.hit + 0.2;
    T.blink = T.hit + 0.25;
    T.fall = T.hit + 0.75;
    T.fallEnd = T.fall + 0.25;
    T.diss = T.fallEnd + 0.3;
    T.hop = T.fall + 0.65;
    T.hopEnd = T.hop + 0.6;
    T.caption = T.fall + 0.4;
    T.cross = T.diss + 0.35;
    T.end = T.diss + 1.35;

    const contact = def.home - 16 * att.dir;
    const launch = boom ? 0.35 : 0.2;
    att.xAt = (t) => {
      if (t < T.run) return att.home;
      if (t < T.hit) return att.home + (contact - att.home) * easeIn(k01(t, T.run, T.hit));
      const back = boom ? 16 : att.lose ? 8 : 6;
      return contact - att.dir * back * easeOut(k01(t, T.hit, T.hit + launch));
    };
    att.yAt = (t) => (boom && t >= T.hit ? -Math.round(Math.sin(k01(t, T.hit, T.hit + launch) * Math.PI) * 9) : 0);
    def.xAt = (t) => {
      if (!def.movable || t < T.hit) return def.home;
      return def.home + att.dir * (def.lose ? 6 : 2) * easeOut(k01(t, T.hit, T.recoil));
    };
    def.yAt = () => 0;

    const R = rng(ev.attacker.t * 31 + ev.defender.t * 7 + 3);
    [att, def].forEach((a) => {
      if (!a.lose) return;
      a.pivX = Math.round(a.xAt(T.end)) + 8;
      a.angle = a.movable ? -a.dir * Math.PI / 2 : 0;
      const cos = Math.round(Math.cos(a.angle)), sin = Math.round(Math.sin(a.angle));
      const pivY = FOOT - 8 * Math.abs(sin);
      const src = boom ? a.spr.burnt : a.spr.grey;
      const d = src.getContext('2d').getImageData(0, 0, 16, 19).data;
      a.motes = [];
      for (let sy = 0; sy < 19; sy++) for (let sx = 0; sx < 16; sx++) {
        const i = (sy * 16 + sx) * 4;
        if (!d[i + 3]) continue;
        const lx = sx - 7.5, ly = sy - 18.5;
        a.motes.push({
          x: Math.floor(a.pivX + lx * cos - ly * sin), y: Math.floor(pivY + lx * sin + ly * cos),
          col: 'rgb(' + d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ')',
          delay: R() * 0.45 + (18 - sy) * 0.008, vx: (R() - 0.5) * 12, vy: -(10 + R() * 20), life: 0.45 + R() * 0.3,
        });
      }
      a.crossX = Math.round(a.pivX + (a.movable ? -a.dir * 9.5 : 0) - 2.5);
    });

    const sparkCols = A.zombie
      ? (res === 'flag' ? ['#ffffff', '#a8ff5a', '#e894a4', '#c8ff8a'] : ['#a8ff5a', '#8a1f1f', '#c23b3b', '#c8ff8a'])
      : res === 'flag' ? ['#ffffff', '#f6c744', '#ffe36b', '#ffd96b'] : ['#ffffff', '#f6c744', '#ffe36b', '#f59a88'];
    const sparks = [];
    for (let i = 0; i < (res === 'flag' ? 32 : 22); i++) {
      const ang = R() * Math.PI * 2, sp = 25 + R() * 55;
      sparks.push({ vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 20, life: 0.25 + R() * 0.4, col: sparkCols[(R() * 4) | 0], w: R() < 0.3 ? 2 : 1 });
    }
    const smoke = [];
    for (let i = 0; i < 7; i++) smoke.push({ dx: (R() - 0.5) * 16, d: 0.15 + R() * 0.3, r: 2 + ((R() * 3) | 0), vy: 10 + R() * 10 });

    const winner = att.win ? att : def.win ? def : null;
    const cues = [];
    if (hidden) cues.push([T.reveal, (s) => { s.beep(660, 0.05); s.beep(990, 0.09, 'square', 0.05); }]);
    cues.push([T.vs, A.zombie ? (s) => { s.beep(150, 0.45, 'sawtooth', 0, 70); s.beep(110, 0.5, 'triangle', 0.05, 55); } : (s) => s.beep(392, 0.12)]);
    [0.1, 0.25, 0.37, 0.47].forEach((d, i) => cues.push([T.run + d, (s) => s.beep(110 + i * 8, 0.03, 'triangle')]));
    cues.push([T.hit, boom
      ? (s) => { s.noise(0.7, 0.18); s.beep(110, 0.6, 'sawtooth', 0, 35); }
      : (s) => { s.noise(0.14, 0.1); s.beep(1400, 0.07); s.beep(700, 0.16, 'sawtooth', 0.03, 300); }]);
    cues.push([T.fall, (s) => { s.beep(180, 0.1, 'square', 0, 80); }]);
    cues.push([T.fallEnd, (s) => s.noise(0.08, 0.05)]);
    cues.push([T.diss, (s) => s.beep(700, 0.5, 'triangle', 0, 180)]);
    cues.push([T.hop, (s) => {
      if (!winner) s.beep(196, 0.25, 'triangle');
      else if (winner.o === 0) [523, 659, 784].forEach((f, i) => s.beep(f, 0.1, 'square', i * 0.08));
      else [392, 330, 262].forEach((f, i) => s.beep(f, 0.14, 'sawtooth', i * 0.12));
    }]);
    cues.sort((a, b) => a[0] - b[0]);

    return { ev, res, boom, att, def, actors: [att, def], winner, T, contact, sparks, smoke, cues,
             hit: { x: att.dir > 0 ? def.home : def.home + 16, y: FOOT - 11 } };
  }

  // ---------- desenho de um quadro ----------
  function drawActor(c, P, sc, a, t, f) {
    const T = sc.T;
    const x = Math.round(a.xAt(t));
    if (a.lose && t >= T.fall) {
      if (a.movable && t < T.fallEnd) {
        const ang = a.angle * easeIn(k01(t, T.fall, T.fallEnd));
        c.save();
        c.translate(a.pivX, FOOT - 8 * Math.abs(Math.sin(ang)));
        c.rotate(ang);
        c.drawImage(sc.boom ? a.spr.burnt : a.spr.grey, -8, -19);
        c.restore();
        return;
      }
      const age0 = t - T.diss;
      a.motes.forEach((m) => {
        const age = age0 - m.delay;
        if (age < 0) { P(m.x, m.y, 1, 1, m.col); return; }
        if (age > m.life) return;
        P(m.x + m.vx * age, m.y + m.vy * age, 1, 1, age > m.life * 0.55 ? '#cfc8dd' : m.col);
      });
      if (a.movable && t >= T.fallEnd && t < T.fallEnd + 0.15) {
        P(a.pivX - 2, FOOT - 2, 3, 2, '#e6dcc0'); P(a.pivX - a.dir * 19 - 1, FOOT - 2, 3, 2, '#e6dcc0');
      }
      return;
    }
    const y = a.yAt(t);
    if (y > -3) P(x + 2, FOOT - 1, 12, 2, 'rgba(0,0,0,.28)');
    let s = a.spr.base;
    const veiled = a.hidden && t < T.reveal;
    if (veiled) s = a.spr.shadow;
    else if (a.hidden && t < T.reveal + 0.13) s = a.spr.white;
    else if (t >= T.hit && t < T.hit + 0.07) s = a.spr.white;
    else if (sc.boom && t >= T.hit) s = f % 3 === 0 ? a.spr.white : a.spr.burnt;
    else if (a.lose && t >= T.blink) s = f % 2 ? a.spr.white : a.spr.base;
    let dy = 0;
    if (a.movable) {
      if (t < T.run) dy = Math.floor(t / 0.4 + a.o) % 2 ? -1 : 0;
      else if (a.isAtt && t < T.hit) dy = f % 2 ? -1 : 0;
      else if (a.win && t >= T.hop && t < T.hopEnd) dy = -Math.round(Math.abs(Math.sin(k01(t, T.hop, T.hopEnd) * Math.PI * 2)) * 5);
    }
    c.drawImage(s, x, FOOT - 19 + dy + y);
    if (veiled) pattern(P, QMARK, x + 5, FOOT - 27 + (Math.floor(t * 3) % 2));
  }

  function render(c, sc, t) {
    const T = sc.T;
    const P = painter(c);
    const f = Math.floor(t * FPS);
    c.imageSmoothingEnabled = false;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(background(), 0, 0);
    clouds(P, t);

    let sx = 0, sy = 0;
    const shakeFor = sc.boom ? 0.45 : 0.3;
    if (t >= T.hit && t < T.hit + shakeFor) {
      const S = sc.boom ? [[3, 0], [-3, 2], [2, -2], [-2, 1], [2, 0], [-1, 1], [1, 0]] : [[2, 0], [-2, 1], [1, -1], [-1, 1], [1, 0]];
      [sx, sy] = S[(f - Math.floor(T.hit * FPS)) % S.length];
    }
    c.setTransform(1, 0, 0, 1, sx, sy);

    banner(P, 5, 0, t);
    banner(P, 122, 1, t);

    // poeira da corrida
    const att = sc.att;
    for (let i = 0; i < 5; i++) {
      const ti = T.run + 0.12 + i * 0.09;
      if (t < ti || t > ti + 0.3) continue;
      const age = t - ti, s = age < 0.1 ? 1 : age < 0.2 ? 2 : 3;
      const x = att.xAt(ti) + (att.dir > 0 ? 2 : 14);
      P(x - att.dir * (s + Math.floor(age * 10)), FOOT - s - 1, s * 2, s, age < 0.2 ? '#e6dcc0' : '#b9ae94');
    }

    // quem perdeu fica atrás; o vencedor por cima
    const order = sc.actors.slice().sort((a, b) => (b.lose ? 1 : 0) - (a.lose ? 1 : 0));
    order.forEach((a) => drawActor(c, P, sc, a, t, f));

    // cruz (ou lápide) no lugar de quem caiu
    sc.actors.forEach((a) => {
      if (!a.lose || !a.movable || t < T.cross) return;
      c.globalAlpha = t < T.cross + 0.1 ? 0.5 : 1;
      P(a.crossX - 2, FOOT - 1, 9, 2, '#5a3a1c');
      pattern(P, A.zombie ? TOMB : CROSS, a.crossX - (A.zombie ? 1 : 0), FOOT - 8);
      c.globalAlpha = 1;
    });

    const age = t - T.hit;
    if (sc.boom) {
      const bx = sc.def.home + 8, by = FOOT - 9;
      smoke(P, sc, bx, by, age);
      if (age >= 0 && age < 0.4) {
        const fi = Math.floor(age * FPS);
        const r = [4, 8, 11, 13, 14, 14][fi] || 14;
        const z = A.zombie;
        if (age < 0.27) {
          disc(P, bx, by, r, z ? '#3f9a2a' : '#e86a3a');
          disc(P, bx, by, Math.max(1, r - 3), z ? '#a8ff5a' : '#f6c744');
          if (r > 6) disc(P, bx, by, r - 7, '#ffffff');
        } else {
          disc(P, bx, by, r, z ? '#4f6b3a' : '#6b6275');
          disc(P, bx, by, r - 3, z ? '#6f8f4f' : '#8d8598');
        }
      }
      for (let i = 0; i < 14; i++) {
        const s = sc.sparks[i];
        if (age < 0 || age > s.life * 1.3) continue;
        P(bx + s.vx * age * 1.3, by + s.vy * age * 1.3 + 90 * age * age, s.w, 1, A.zombie ? (i % 2 ? '#a8ff5a' : '#3f9a2a') : i % 2 ? '#f6c744' : '#e86a3a');
      }
    } else {
      if (age >= 0 && age < 0.14) {
        const big = age < 0.07 ? 7 : 4, hx = sc.hit.x, hy = sc.hit.y;
        P(hx - big, hy, big * 2 + 1, 1, '#ffffff'); P(hx, hy - big, 1, big * 2 + 1, '#ffffff');
        P(hx - 2, hy - 2, 5, 5, A.zombie ? '#a8ff5a' : '#ffe36b'); P(hx - 1, hy - 1, 3, 3, '#ffffff');
      }
      sc.sparks.forEach((s) => {
        if (age < 0 || age > s.life) return;
        P(sc.hit.x + s.vx * age, sc.hit.y + s.vy * age + 90 * age * age, s.w, 1, s.col);
      });
    }

    // brilhos do vencedor
    const w = sc.winner;
    if (w && w.movable && t >= T.hop) {
      const wx = Math.round(w.xAt(t));
      [[wx - 3, FOOT - 24, 0], [wx + 16, FOOT - 20, 0.15], [wx + 7, FOOT - 29, 0.3]].forEach(([x, y, d]) => {
        if (t - T.hop < d) return;
        const ph = Math.floor((t - T.hop - d) * 6) % 3;
        const z = A.zombie;
        if (ph === 0) P(x, y, 1, 1, z ? '#c8ff8a' : '#ffe36b');
        else if (ph === 1) { P(x - 1, y, 3, 1, z ? '#a8ff5a' : '#f6c744'); P(x, y - 1, 1, 3, z ? '#a8ff5a' : '#f6c744'); P(x, y, 1, 1, '#ffffff'); }
      });
    }

    c.setTransform(1, 0, 0, 1, 0, 0);
    if (age >= 0 && age < 0.14) { c.fillStyle = age < 0.07 ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.3)'; c.fillRect(0, 0, W, H); }
    if (T.reveal > 0 && t >= T.reveal && t < T.reveal + 0.07) { c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, 0, W, H); }
  }

  function smoke(P, sc, bx, by, age) {
    sc.smoke.forEach((s, i) => {
      const a = age - s.d;
      if (a < 0 || a > 0.9) return;
      // nuvens sobem e encolhem
      const r = Math.max(1, s.r - Math.floor(a * 3));
      disc(P, Math.round(bx + s.dx + a * (i % 2 ? 4 : -4)), Math.round(by - 4 - s.vy * a), r, A.zombie ? (a < 0.45 ? '#4f6b3a' : '#7f9a5a') : a < 0.45 ? '#6b6275' : '#8d8598');
    });
  }

  // ---------- textos ----------
  const label = (t) => E.NAMES[t] + (E.isMovable(t) ? ' (' + t + ')' : '');
  function describe(ev) {
    const a = ev.attacker, d = ev.defender;
    const As = (a.o === 0 ? 'Seu ' : '') + label(a.t) + (a.o === 1 ? ' rival' : '');
    const Ds = (d.o === 0 ? 'seu ' : '') + label(d.t) + (d.o === 1 ? ' rival' : '');
    if (ev.result === 'flag') return As + ' capturou o ' + E.NAMES[E.FLAG] + '!';
    if (ev.result === 'tie') return As + ' e ' + Ds + ' caíram juntos.';
    if (ev.result === 'win') return d.t === E.BOMB ? As + (A.zombie ? ' lacrou ' : ' desarmou ') + Ds + '.' : As + (A.zombie ? ' devorou ' : ' derrotou ') + Ds + '.';
    const bomb = E.NAMES[E.BOMB];
    if (d.t === E.BOMB) return As + ' e ' + (d.o === 1 ? 'o ' + bomb + ' rival' : 'seu ' + bomb) + (A.zombie ? ' derreteram juntos.' : ' explodiram juntos.');
    return As + (A.zombie ? ' foi devorado por ' : ' perdeu para ') + Ds + '.';
  }

  function hud(h, sc, t, text) {
    if (!h) return;
    const T = sc.T;
    const step = (k) => Math.round((1 - k) * 4) * 40;
    sc.actors.forEach((a) => {
      const el = h.tags[a.o];
      el.textContent = a.hidden && t < T.reveal ? '???' : (E.NAMES[a.t].toUpperCase() + (a.movable ? ' ' + a.t : ''));
      const k = k01(t, a.o * 0.1, 0.35 + a.o * 0.1);
      el.style.transform = 'translateX(' + (a.o === 0 ? -step(k) : step(k)) + '%)';
      el.style.filter = a.lose && t >= T.fall ? 'grayscale(1) brightness(.6)' : '';
    });
    h.vs.style.visibility = t >= T.vs ? 'visible' : 'hidden';
    h.vs.style.transform = 'translateX(-50%) scale(' + (t < T.vs + 0.1 ? 1.6 : 1) + ')';
    h.cap.textContent = t >= T.caption ? text : '';
  }

  // ---------- reprodução ----------
  function play(canvas, ev, opts) {
    opts = opts || {};
    const sc = build(ev);
    const c = canvas.getContext('2d');
    const text = opts.text || describe(ev);
    const draw = (t) => { render(c, sc, t); hud(opts.hud, sc, t, text); };

    if (opts.instant) { // quadro único: perdedor caído, antes de se desfazer
      draw(sc.T.diss - 0.01);
      return { done: Promise.resolve(), skip() {} };
    }

    let raf = 0, hold = 0, fired = 0, finished = false, resolve;
    const done = new Promise((r) => { resolve = r; });
    const start = performance.now();
    function finish() {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf); clearTimeout(hold);
      draw(sc.T.end);
      resolve();
    }
    function loop(now) {
      const real = (now - start) / 1000;
      const t = Math.min(Math.floor(real * FPS) / FPS, sc.T.end);
      while (fired < sc.cues.length && sc.cues[fired][0] <= real) { if (opts.sfx) sc.cues[fired][1](opts.sfx); fired++; }
      draw(t);
      if (real < sc.T.end) raf = requestAnimationFrame(loop);
      else hold = setTimeout(finish, opts.hold == null ? 700 : opts.hold);
    }
    draw(0);
    raf = requestAnimationFrame(loop);
    return { done, skip: finish, duration: sc.T.end };
  }

  // Desenha um instante específico (útil para testes).
  function frame(canvas, ev, t, h) {
    const sc = build(ev);
    render(canvas.getContext('2d'), sc, Math.min(t, sc.T.end));
    hud(h, sc, t, describe(ev));
    return sc.T;
  }

  window.DuelAnim = { play, frame, describe };
})();
