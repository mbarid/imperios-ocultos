// Impérios Ocultos — tela em pixel art (canvas lógico 320x320, ampliado por CSS)
(function () {
  'use strict';
  const E = window.Engine;
  const AI = window.AI;
  const N = E.SIZE;
  const CELL = window.Art.CELL;
  const $ = (id) => document.getElementById(id);

  const cv = $('board');
  const ctx = cv.getContext('2d');

  const { px, drawToken, drawTile } = window.Art;
  const HOME = E.homeRows(0);
  const isHome = (i) => HOME.includes((i / N) | 0);

  // Altura da casa: 32 (quadrada) ou mais alta no celular em pé, para o tabuleiro ocupar a tela.
  let CH = CELL;
  let bigNum = false;
  const cx = (i) => (i % N) * CELL;
  const cy = (i) => ((i / N) | 0) * CH;

  function frame(i, color) {
    const x = cx(i);
    const y = cy(i);
    px(ctx, x, y, CELL, 1, color); px(ctx, x, y + CH - 1, CELL, 1, color);
    px(ctx, x, y, 1, CH, color); px(ctx, x + CELL - 1, y, 1, CH, color);
  }
  function corners(i, color) {
    const x = cx(i);
    const y = cy(i);
    [[0, 0], [CELL - 5, 0], [0, CH - 2], [CELL - 5, CH - 2]].forEach(([a, b]) => px(ctx, x + a, y + b, 5, 2, color));
    [[0, 0], [CELL - 2, 0], [0, CH - 5], [CELL - 2, CH - 5]].forEach(([a, b]) => px(ctx, x + a, y + b, 2, 5, color));
  }

  // No celular em pé o tabuleiro estica na vertical para aproveitar a altura livre.
  function fitBoard() {
    const area = document.querySelector('.boardarea').getBoundingClientRect();
    const portrait = innerHeight > innerWidth && innerWidth < 820;
    let h = CELL;
    if (portrait && area.width > 0) h = Math.round(Math.max(CELL, Math.min(CELL * 1.5, CELL * (area.height - 12) / (area.width - 12))) / 2) * 2;
    if (h === CH && portrait === bigNum) return;
    CH = h;
    bigNum = portrait;
    window.Art.setCellH(CH, bigNum);
    cv.height = CH * N;
    $('boardwrap').style.setProperty('--ratio', String(CH / CELL));
    const g = $('ghost'); g.height = CH;
    if (S) draw();
  }

  // ---------- estado ----------
  let S;
  let mode = 'random';   // como o exército azul começa: 'random' ou 'manual'
  let sel = null;
  let targets = [];
  let busy = false;
  let tick = 0;
  let soundOn = true;
  let animOn = true;
  let logLines = [];
  let skipDuel = null;
  let moving = null;     // peça deslizando: { from, p, x, y, hop }
  let drag = null;       // arrasto na montagem
  let pick = null;       // tipo escolhido na bandeja (toque/clique)
  let suppressClick = false;
  let ply = 0;           // lances jogados (para ocultar de novo após uma rodada)
  let online = null;     // partida online: { view, seq }
  let queue = Promise.resolve();
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const foeName = () => esc((online && online.view && online.view.foe && online.view.foe.name) || 'Rival');
  const locked = () => !!(online && online.view && online.view.me.ready);
  const REHIDE_TXT = { off: 'ficam visíveis', now: 'ocultam após o duelo', round: 'ocultam após 1 rodada' };

  function draw() {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) drawTile(ctx, r, c, tick);
    if (S.phase === 'setup' && (drag || pick !== null)) {
      for (let i = 0; i < N * N; i++) if (isHome(i) && !S.board[i]) px(ctx, cx(i) + 2, cy(i) + 2, CELL - 4, CH - 4, 'rgba(255,227,107,.22)');
    }
    if (S.last && S.phase !== 'setup') { frame(S.last.from, 'rgba(255,255,255,.45)'); frame(S.last.to, 'rgba(255,255,255,.8)'); }
    for (let i = 0; i < N * N; i++) {
      const p = S.board[i];
      if (!p) continue;
      if (moving && i === moving.from) continue;
      if (drag && drag.active && drag.from === i) {
        px(ctx, cx(i) + 2, cy(i) + 2, CELL - 4, CH - 4, 'rgba(0,0,0,.25)');
        continue;
      }
      const hidden = p.o === 1 && !p.revealed && S.phase !== 'over';
      drawToken(ctx, cx(i), cy(i), p.t, p.o, hidden, p.revealed && S.phase === 'play', CH);
    }
    if (drag && drag.active && drag.over !== null) { frame(drag.over, '#ffe36b'); corners(drag.over, '#ffe36b'); }
    if (sel !== null) { frame(sel, '#ffe36b'); corners(sel, '#ffe36b'); }
    targets.forEach((i) => {
      if (S.board[i]) corners(i, '#ffffff');
      else {
        const x = cx(i) + CELL / 2 - 3;
        const y = cy(i) + CH / 2 - 3;
        px(ctx, x, y, 6, 6, 'rgba(0,0,0,.35)');
        px(ctx, x + 1, y + 1, 4, 4, '#ffe36b');
      }
    });
    if (moving) {
      const m = moving;
      px(ctx, m.x + 4, m.y + CH - 6, 24, 4, 'rgba(0,0,0,' + (0.35 - m.hop * 0.03) + ')');
      const hidden = m.p.o === 1 && !m.p.revealed;
      drawToken(ctx, m.x, m.y - m.hop, m.p.t, m.p.o, hidden, false, CH);
    }
  }

  // ---------- som ----------
  let actx = null;
  function beep(freq, dur, type, delay, freqEnd) {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator();
      const gn = actx.createGain();
      const t0 = actx.currentTime + (delay || 0);
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t0);
      if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
      gn.gain.setValueAtTime(0.05, t0);
      gn.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(gn); gn.connect(actx.destination);
      o.start(t0); o.stop(t0 + dur);
    } catch (e) { /* sem áudio */ }
  }
  function noise(dur, vol) {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const n = Math.floor(actx.sampleRate * dur);
      const buf = actx.createBuffer(1, n, actx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = actx.createBufferSource();
      const gn = actx.createGain();
      s.buffer = buf; gn.gain.value = vol || 0.08;
      s.connect(gn); gn.connect(actx.destination); s.start();
    } catch (e) { /* sem áudio */ }
  }
  const sfx = {
    move: () => { beep(140, 0.05, 'triangle'); noise(0.05, 0.04); },
    place: () => beep(440, 0.05),
    pick: () => beep(660, 0.04),
    win: () => { beep(523, 0.08); beep(784, 0.12, 'square', 0.08); },
    lose: () => { beep(220, 0.1, 'sawtooth'); beep(147, 0.18, 'sawtooth', 0.1); },
    tie: () => beep(196, 0.2, 'triangle'),
    victory: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.16, 'square', i * 0.14)),
    defeat: () => [392, 330, 262, 196].forEach((f, i) => beep(f, 0.2, 'sawtooth', i * 0.16)),
  };

  // ---------- painel ----------
  function setStatus(html, side) { $('status').innerHTML = html; $('status').dataset.side = side || ''; }
  function log(text) {
    logLines.unshift(text);
    logLines = logLines.slice(0, 12);
    $('log').innerHTML = logLines.map((l) => '<div>' + l + '</div>').join('');
  }

  // Exércitos: uma coluna por patente, com quantas peças restam de cada lado.
  function miniSprite(t) {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 19;
    window.Art.sprite(c.getContext('2d'), t, 0, 0, 0);
    return c;
  }
  function buildLegend() {
    const g = $('army');
    g.innerHTML = '<span></span>';
    E.TYPES.forEach((x) => {
      const h = document.createElement('span');
      h.className = 'rk';
      h.title = x.name + ' — ' + x.desc;
      if (E.isMovable(x.t)) h.textContent = x.t; else h.appendChild(miniSprite(x.t));
      g.appendChild(h);
    });
    [0, 1].forEach((o) => {
      const l = document.createElement('span');
      l.className = 'side-dot s' + o;
      l.title = o ? 'Rival' : 'Você';
      g.appendChild(l);
      E.TYPES.forEach((x) => {
        const s = document.createElement('span');
        s.className = 'ct c' + o;
        s.id = 'ct' + o + '_' + x.t;
        g.appendChild(s);
      });
    });
  }
  function updateLegend() {
    E.TYPES.forEach((x) => {
      [0, 1].forEach((o) => {
        const left = x.count - S.captured[o].filter((t) => t === x.t).length;
        const el = $('ct' + o + '_' + x.t);
        el.textContent = left;
        el.classList.toggle('zero', left === 0);
        el.title = (o ? 'Rival' : 'Você') + ' — ' + x.name + ': ' + left + ' de ' + x.count;
      });
    });
  }

  // ---------- montagem do exército ----------
  function pool() {
    const left = Object.assign({}, E.COUNTS);
    S.board.forEach((p) => { if (p && p.o === 0) left[p.t]--; });
    return left;
  }
  function missing() { const l = pool(); return Object.values(l).reduce((a, b) => a + b, 0); }
  function placePiece(i, t) { S.board[i] = { o: 0, t: t, revealed: false, moved: false, id: S.nextId++ }; }

  function buildTray() {
    const tray = $('tray');
    tray.innerHTML = '';
    E.TYPES.forEach((x) => {
      const b = document.createElement('button');
      b.className = 'tok';
      b.dataset.t = x.t;
      b.title = x.name + ' — ' + x.desc;
      const c = document.createElement('canvas');
      c.width = CELL; c.height = CELL;
      drawToken(c.getContext('2d'), 0, 0, x.t, 0, false, false);
      b.appendChild(c);
      b.appendChild(document.createElement('b'));
      b.addEventListener('pointerdown', (e) => startDrag(e, { t: x.t, from: null }));
      b.addEventListener('click', () => {
        if (suppressClick) { suppressClick = false; return; }
        if (locked()) return;
        pick = pick === x.t ? null : x.t; sel = null; sfx.pick(); updateSetup();
      });
      tray.appendChild(b);
    });
  }

  function fillRest() {
    const left = pool();
    const bag = [];
    Object.keys(left).forEach((k) => { for (let n = 0; n < left[k]; n++) bag.push(+k); });
    const free = [];
    for (let i = 0; i < N * N; i++) if (isHome(i) && !S.board[i]) free.push(i);
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
    bag.forEach((t, k) => placePiece(free[k], t));
  }

  function updateSetup() {
    const left = pool();
    const miss = missing();
    document.querySelectorAll('.tok').forEach((b) => {
      const n = left[b.dataset.t];
      b.querySelector('b').textContent = n;
      b.disabled = n === 0;
      b.classList.toggle('pick', pick === +b.dataset.t && n > 0);
    });
    if (pick !== null && left[pick] === 0) pick = null;
    const ol = online && online.view;
    const foeHere = !!(ol && ol.foe && !ol.foe.left);
    $('btnStart').textContent = ol ? 'Pronto!' : 'Começar';
    $('btnStart').disabled = miss > 0 || !!(ol && (ol.me.ready || !foeHere));
    $('btnShuffle').textContent = miss > 0 && miss < 40 ? 'Completar' : 'Aleatório';
    $('btnShuffle').disabled = locked();
    $('btnClear').disabled = miss === 40 || locked();
    $('trayBox').hidden = miss === 0;
    $('armyBox').hidden = miss > 0;
    if (ol && ol.me.ready) {
      setStatus('<b>Pronto!</b>Aguardando ' + foeName() + ' terminar a montagem...', 'foe');
      $('sideHint').textContent = 'Seu exército foi enviado. A batalha começa quando os dois estiverem prontos; quem começa é sorteado.';
    } else if (ol && miss === 0) {
      setStatus('<b>Preparação.</b>Organize as peças e clique em Pronto. ' + foeName() + (ol.foe && ol.foe.ready ? ' já está pronto!' : ' está montando o exército.'), 'setup');
      $('sideHint').textContent = 'Dica: arraste uma peça para cima de outra para trocar as duas. Clique em duas peças também funciona.';
    } else if (miss > 0) {
      setStatus('<b>Montagem · faltam ' + miss + '</b>Arraste as peças da bandeja para as 4 fileiras de baixo.', 'setup');
      $('sideHint').textContent = 'Dica: toque numa peça da bandeja e depois numa casa vazia. Arraste uma peça do campo para fora para devolvê-la.';
    } else {
      setStatus('<b>Preparação.</b>Arraste suas peças para trocá-las de lugar. Proteja o ' + E.NAMES[E.FLAG] + '!', 'setup');
      $('sideHint').textContent = 'Dica: arraste uma peça para cima de outra para trocar as duas. Clique em duas peças também funciona.';
    }
    draw();
  }

  // Arrasto com ponteiro (mouse e toque).
  function cellAt(x, y) {
    const rect = cv.getBoundingClientRect();
    if (x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) return null;
    const c = Math.floor(((x - rect.left) / rect.width) * N);
    const r = Math.floor(((y - rect.top) / rect.height) * N);
    return E.inside(r, c) ? r * N + c : null;
  }
  function startDrag(e, info) {
    if (S.phase !== 'setup' || busy || locked()) return;
    if (e.button !== undefined && e.button !== 0) return;
    drag = { t: info.t, from: info.from, x0: e.clientX, y0: e.clientY, active: false, over: null };
  }
  function showGhost(x, y) {
    const g = $('ghost');
    const rect = cv.getBoundingClientRect();
    const size = rect.width / N, tall = rect.height / N;
    g.style.width = size + 'px'; g.style.height = tall + 'px';
    g.style.left = (x - size / 2) + 'px'; g.style.top = (y - tall * 0.7) + 'px';
    g.style.display = 'block';
  }
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
      drag.active = true; sel = null; pick = null;
      const g = $('ghost').getContext('2d');
      g.clearRect(0, 0, CELL, CH);
      drawToken(g, 0, 0, drag.t, 0, false, false, CH);
      sfx.pick();
    }
    showGhost(e.clientX, e.clientY);
    const c = cellAt(e.clientX, e.clientY);
    drag.over = c !== null && isHome(c) ? c : null;
    draw();
  });
  window.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    $('ghost').style.display = 'none';
    if (!d.active) { draw(); return; }
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
    const c = cellAt(e.clientX, e.clientY);
    if (c !== null && isHome(c)) {
      if (d.from === null) placePiece(c, d.t);              // da bandeja (substitui o que estiver lá)
      else if (c !== d.from) E.swapCells(S, d.from, c);     // troca de lugar no campo
      sfx.place();
    } else if (d.from !== null && c === null) {
      S.board[d.from] = null;                               // largou fora do campo: volta para a bandeja
      sfx.pick();
    }
    updateSetup();
  });
  window.addEventListener('pointercancel', () => { drag = null; $('ghost').style.display = 'none'; draw(); });
  cv.addEventListener('pointerdown', (e) => {
    if (S.phase !== 'setup') return;
    const i = cellAt(e.clientX, e.clientY);
    if (i !== null && S.board[i] && S.board[i].o === 0) startDrag(e, { t: S.board[i].t, from: i });
  });

  function refresh() {
    draw();
    updateLegend();
    const setup = S.phase === 'setup';
    $('btnStart').hidden = !setup;
    $('btnShuffle').hidden = !setup;
    $('btnClear').hidden = !setup;
    $('btnNew').hidden = setup;
    if (setup) { updateSetup(); return; }
    $('trayBox').hidden = true;
    $('armyBox').hidden = false;
    $('sideHint').textContent = online ? 'Sala ' + online.view.room + ' · você joga contra ' + (online.view.foe ? online.view.foe.name : 'o rival') + '. Peças reveladas ' + REHIDE_TXT[online.view.rehide] + '.' + (online.view.timer ? ' Tempo por jogada: ' + online.view.timer + 's.' : '') : '';
    $('btnNew').textContent = online ? 'Sair da sala' : 'Novo jogo';
    if (online) {
      const f = online.view.foe;
      if (f && f.left) setStatus('<b>' + foeName() + ' saiu da sala.</b>' + (S.phase === 'over' ? 'Volte ao menu para jogar de novo.' : 'Continue contra o bot ou encerre.'), 'over');
      else if (S.phase === 'play' && !busy) {
        const off = f && !f.online ? ' (o rival está desconectado)' : '';
        if (S.turn === 0) setStatus('<b>Sua vez.</b>Escolha uma peça azul e depois o destino.' + off, 'you');
        else setStatus('<b>Vez de ' + foeName() + '.</b>Aguardando o lance do rival...' + off, 'foe');
      }
      return;
    }
    if (S.phase === 'play' && !busy) setStatus('<b>Sua vez.</b>Escolha uma peça azul e depois o destino.', 'you');
  }

  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

  // ---------- movimento com deslize e tremidinha ----------
  function animateMove(from, to) {
    const p = S.board[from];
    const fx = cx(from), fy = cy(from);
    const tx = cx(to), ty = cy(to);
    const cells = Math.abs(fx - tx) / CELL + Math.abs(fy - ty) / CH;
    const dur = Math.min(170 + 70 * cells, 460);
    return new Promise((res) => {
      const t0 = performance.now();
      function step(now) {
        const k = Math.min(1, (now - t0) / dur);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        moving = { from, p, x: Math.round(fx + (tx - fx) * e), y: Math.round(fy + (ty - fy) * e), hop: Math.round(Math.sin(k * Math.PI) * 6) };
        draw();
        if (k < 1) requestAnimationFrame(step);
        else { moving = null; res(); }
      }
      requestAnimationFrame(step);
    });
  }
  function thud(strong) {
    const w = $('boardwrap');
    w.classList.remove('thud', 'thud2');
    void w.offsetWidth;
    w.classList.add(strong ? 'thud2' : 'thud');
  }
  // Opção "Peças reveladas": volta a ocultar as peças depois do duelo ou depois de uma rodada.
  function rehide() {
    ply++;
    const mode = $('rehide').value;
    S.board.forEach((p) => {
      if (!p || !p.revealed) { if (p) delete p.seenAt; return; }
      if (p.seenAt === undefined) p.seenAt = ply;
      if (mode === 'now' || (mode === 'round' && ply - p.seenAt >= 2)) { p.revealed = false; delete p.seenAt; }
    });
  }

  async function playMove(from, to) {
    await animateMove(from, to);
    const ev = E.applyMove(S, from, to);
    thud(!!ev.defender);
    await showEvent(ev);
    if (S.phase === 'play' && !online) { rehide(); draw(); }
  }

  function showDuel(ev) {
    const text = DuelAnim.describe(ev);
    log(text);
    const hud = { tags: [$('tagA'), $('tagB')], vs: $('vsTag'), cap: $('duelText') };
    $('duel').classList.add('on');
    const close = () => { skipDuel = null; $('duel').classList.remove('on'); };

    if (!animOn) { // quadro parado com o resultado
      DuelAnim.play($('duelScene'), ev, { hud, text, instant: true });
      const good = (ev.result === 'win' || ev.result === 'flag') === (ev.attacker.o === 0);
      if (ev.result === 'tie') sfx.tie(); else if (good) sfx.win(); else sfx.lose();
      return new Promise((res) => {
        const done = () => { clearTimeout(timer); close(); res(); };
        const timer = setTimeout(done, 1700);
        skipDuel = done;
      });
    }
    const run = DuelAnim.play($('duelScene'), ev, { hud, text, sfx: { beep, noise } });
    skipDuel = run.skip;
    return run.done.then(close);
  }

  async function showEvent(ev) {
    draw();
    updateLegend();
    if (ev.defender) await showDuel(ev);
    else sfx.move();
    if (S.phase === 'over') endGame(ev);
  }

  function endGame(ev) {
    closeAsk();
    draw();
    const won = S.winner === 0;
    $('endTitle').textContent = S.winner === null ? 'EMPATE' : won ? 'VITÓRIA!' : 'DERROTA';
    $('endTitle').style.color = S.winner === null ? 'var(--text)' : won ? 'var(--gold)' : '#e86a6a';
    const crest = $('endCrest');
    crest.width = CELL; crest.height = CELL;
    drawToken(crest.getContext('2d'), 0, 0, 0, S.winner === null ? 0 : S.winner, true, false);
    let why;
    const flag = E.NAMES[E.FLAG];
    if (ev && ev.result === 'flag') why = won ? 'Você capturou o ' + flag + ' rival.' : 'O rival capturou o seu ' + flag + '.';
    else why = S.winner === null ? 'Ninguém consegue mais se mover.' : won ? 'O rival ficou sem jogadas.' : 'Você ficou sem jogadas.';
    $('endText').textContent = why;
    $('btnAgain').hidden = false;
    $('btnAgain').disabled = false;
    $('btnAgain').textContent = online ? 'Revanche' : 'Jogar de novo';
    setStatus('<b>Fim de jogo.</b>' + why, 'over');
    log(why);
    $('end').classList.add('on');
    if (won) sfx.victory(); else sfx.defeat();
  }

  async function onlineMove(from, to) {
    busy = true;
    sel = null; targets = [];
    draw();
    setStatus('<b>Seu lance.</b>Enviando...', 'you');
    try { await window.Net.move(from, to); }
    catch (e) { busy = false; setStatus('<b>Lance não aceito.</b>' + esc(e.message), 'you'); }
  }

  async function humanMove(from, to) {
    if (online) return onlineMove(from, to);
    busy = true;
    sel = null; targets = [];
    setStatus('<b>Seu lance.</b>Avançando...', 'you');
    await playMove(from, to);
    await botTurn();
  }
  async function botTurn() {
    busy = true;
    if (S.phase === 'play' && S.turn === 1) {
      setStatus('<b>Vez do rival.</b>O império vermelho está pensando...', 'foe');
      await sleep(500);
      const m = AI.chooseMove(S, 1, $('level').value);
      if (m) await playMove(m.from, m.to);
    }
    busy = false;
    if (S.phase === 'play') refresh(); else { draw(); updateLegend(); $('btnNew').hidden = false; }
  }

  function onClick(e) {
    if (busy || suppressClick) return;
    const i = cellAt(e.clientX, e.clientY);
    if (i === null) return;
    const p = S.board[i];

    if (S.phase === 'setup') {
      if (locked()) return;
      if (pick !== null && isHome(i)) { placePiece(i, pick); sfx.place(); updateSetup(); return; }
      if (sel !== null && isHome(i) && sel !== i) { E.swapCells(S, sel, i); sel = null; sfx.place(); updateSetup(); return; }
      sel = p && p.o === 0 && sel !== i ? i : null;
      draw();
      return;
    }
    if (S.phase !== 'play' || S.turn !== 0) return;

    if (sel !== null && targets.includes(i)) { humanMove(sel, i); return; }
    if (p && p.o === 0) {
      const mv = E.pieceMoves(S, i);
      if (mv.length) { sel = i; targets = mv; }
      else {
        sel = null; targets = [];
        setStatus('<b>Sua vez.</b>' + (E.isMovable(p.t) ? 'Essa peça está sem saída agora.' : E.NAMES[p.t] + ' não se move.'), 'you');
      }
    } else { sel = null; targets = []; }
    draw();
  }

  function newGame(m) {
    if (m) mode = m;
    if (skipDuel) skipDuel();
    S = E.newGame();
    E.randomSetup(S, 1, true);
    if (mode === 'random') E.randomSetup(S, 0, true);
    sel = null; targets = []; busy = false; logLines = []; pick = null; moving = null; ply = 0;
    $('log').innerHTML = '';
    $('end').classList.remove('on');
    $('duel').classList.remove('on');
    closeAsk();
    refresh();
  }

  // ---------- tela de abertura ----------
  function showTitle() {
    try { $('popSettings').hidePopover(); } catch (e) { /* já fechado */ }
    if (online) { window.Net.leave(); exitOnline(); }
    $('titleScreen').hidden = false;
  }

  // ---------- partida online ----------
  function rehideLock(on) {
    const b = $('rehide').parentNode.querySelector('.dd-btn');
    if (b) { b.disabled = on; b.title = on ? 'Definido por quem criou a sala' : ''; }
  }
  function leaveOnlineState() {
    online = null;
    busy = false;
    rehideLock(false);
    hideGone();
    $('clock').hidden = true;
  }
  function exitOnline() {
    leaveOnlineState();
    $('end').classList.remove('on');
    newGame('random');
  }
  function fromView(v) {
    return { board: v.board.map((p) => (p ? Object.assign({}, p) : null)), turn: v.turn, phase: v.phase, winner: v.winner,
             captured: v.captured, hist: v.hist, last: v.last, nextId: 5000 };
  }
  function enterOnline(v) {
    if (skipDuel) skipDuel();
    online = { view: null, seq: null };
    v._at = performance.now();
    $('titleScreen').hidden = true;
    $('rehide').value = v.rehide;
    $('rehide').dispatchEvent(new Event('change'));
    rehideLock(true);
    queue = queue.then(() => applyView(v)).catch((e) => console.error(e));
  }
  function onView(v) {
    if (!online) return;
    v._at = performance.now();
    queue = queue.then(() => applyView(v)).catch((e) => console.error(e));
  }
  function onLost(msg) {
    if (!online) return;
    exitOnline();
    $('titleScreen').hidden = false;
    $('titleMsg').textContent = msg;
  }

  async function applyView(v) {
    if (!online) return;
    const prev = online.view;
    if (prev && v.version <= prev.version) return;
    online.view = v;
    const newMatch = v.phase === 'setup' && (!prev || prev.phase !== 'setup');

    if (v.phase === 'setup') {
      if (newMatch) {
        if (skipDuel) skipDuel();
        S = E.newGame();
        if (!v.me.ready) E.randomSetup(S, 0, true);
        sel = null; targets = []; pick = null; busy = false; logLines = [];
        $('log').innerHTML = '';
        $('end').classList.remove('on');
        log('Sala ' + v.room + ': você contra ' + foeName() + '. Regra: peças reveladas ' + REHIDE_TXT[v.rehide] + '.');
      }
      for (let i = 0; i < N * N; i++) {
        const row = (i / N) | 0;
        if (row < 4) S.board[i] = v.board[i];
        else if (v.me.ready) S.board[i] = v.board[i];
      }
      refresh();
      checkFoeGone(prev, v);
      return;
    }

    const ev = v.ev;
    if (ev && ev.seq !== online.seq && prev && prev.phase !== 'setup') {
      online.seq = ev.seq;
      if (S.board[ev.from]) await animateMove(ev.from, ev.to);
      if (!online) return;
      S = fromView(v);
      thud(!!ev.defender);
      await showEvent(ev);
      if (!online) return;
    } else {
      if (ev) online.seq = ev.seq;
      const started = prev && prev.phase === 'setup' && v.phase === 'play';
      S = fromView(v);
      if (started) {
        log('A batalha começou! ' + (v.first === 0 ? 'Você começa.' : foeName() + ' começa.'));
        sfx.win();
      }
      if (v.phase === 'over' && !$('end').classList.contains('on') && !(v.foe && v.foe.left)) endGame(ev);
    }
    if (prev && v.timeouts !== prev.timeouts && v.timeoutBy !== null) {
      log(v.timeoutBy === 0 ? 'Seu tempo acabou: a vez passou para ' + foeName() + '.' : 'O tempo de ' + foeName() + ' acabou: sua vez.');
      sfx.tie();
    }
    busy = false;
    sel = null; targets = [];
    refresh();
    if (v.phase === 'over') updateRematch(v);
    checkFoeGone(prev, v);
  }

  // ---------- rival saiu ou fechou a aba: continuar com bot ou encerrar ----------
  let goneTimer = null;
  let goneShown = false;
  function showGone(left) {
    if (!online) return;
    goneShown = true;
    const name = foeName();
    $('goneTitle').textContent = left ? 'O RIVAL SAIU' : 'RIVAL DESCONECTADO';
    $('goneText').innerHTML = left
      ? name + ' saiu da partida.<br>Quer continuar contra o bot ou encerrar?'
      : name + ' fechou o jogo ou perdeu a conexão.<br>Quer continuar contra o bot ou encerrar?<br>Se ' + name + ' voltar antes, a partida segue normalmente.';
    const crest = $('goneCrest');
    crest.width = CELL; crest.height = CELL;
    drawToken(crest.getContext('2d'), 0, 0, 0, 1, true, false);
    $('btnBot').disabled = false;
    $('btnQuit').disabled = false;
    if (skipDuel) skipDuel();
    $('gone').classList.add('on');
  }
  function hideGone() {
    clearTimeout(goneTimer); goneTimer = null;
    goneShown = false;
    $('gone').classList.remove('on');
  }
  function checkFoeGone(prev, v) {
    const f = v.foe;
    if (!f) return;
    if (v.phase === 'over') { if (goneShown) hideGone(); checkFoeLeft(prev, v); return; }
    if (f.left) {
      if (!goneShown) { log(foeName() + ' saiu da sala.'); showGone(true); }
      else $('goneTitle').textContent = 'O RIVAL SAIU';
      return;
    }
    if (!f.online) {
      // pequena espera: quem só recarregou a página volta em segundos
      if (!goneShown && !goneTimer) {
        goneTimer = setTimeout(() => {
          goneTimer = null;
          const cur = online && online.view;
          if (cur && cur.foe && !cur.foe.online && cur.phase !== 'over') { log(foeName() + ' se desconectou.'); showGone(!!cur.foe.left); }
        }, 4000);
      }
      return;
    }
    clearTimeout(goneTimer); goneTimer = null;
    if (goneShown) { hideGone(); log(foeName() + ' voltou para a partida.'); }
  }

  async function continueWithBot() {
    if (!online) return;
    const v = online.view;
    $('btnBot').disabled = true;
    $('btnQuit').disabled = true;
    const name = foeName();
    if (v.phase === 'setup') {
      // ainda na montagem: guarda o seu exército e o bot monta o dele
      window.Net.leave();
      leaveOnlineState();
      for (let i = 0; i < N * N; i++) if (!isHome(i)) S.board[i] = null;
      S.nextId = 10000;
      E.randomSetup(S, 1, true);
      sel = null; targets = []; pick = null; ply = 0;
      log(name + ' saiu. O bot assume o império vermelho.');
      refresh();
      return;
    }
    let game;
    try { game = await window.Net.takeover(); }
    catch (e) {
      if (!online) return;
      $('goneText').textContent = e.message;
      $('btnQuit').disabled = false;
      if (e.status === 409) setTimeout(() => { if (online && online.view.foe && online.view.foe.online) hideGone(); }, 1500);
      else $('btnBot').disabled = false;
      return;
    }
    leaveOnlineState();
    S = Object.assign(game, { nextId: 10000 });
    sel = null; targets = []; pick = null; ply = 0; moving = null;
    log(name + ' saiu. O bot assume o império vermelho.');
    sfx.win();
    refresh();
    if (S.turn === 1) botTurn();
  }

  // ---------- relógio da jogada (salas com tempo) ----------
  let lastBeep = 0;
  function clockTick() {
    const el = $('clock');
    const v = online && online.view;
    if (!v || !v.timer || v.phase !== 'play' || v.clock == null || (v.foe && v.foe.left)) { el.hidden = true; return; }
    el.hidden = false;
    const left = Math.max(0, v.clock - (performance.now() - (v._at || performance.now())) / 1000);
    const secs = Math.ceil(left);
    const mine = v.turn === 0;
    el.classList.toggle('foe', !mine);
    el.classList.toggle('mine', mine);
    el.classList.toggle('paused', !!v.paused);
    el.classList.toggle('low', !v.paused && secs <= 10);
    $('clockBar').style.width = (v.paused ? 100 : (left / v.timer) * 100) + '%';
    $('clockText').textContent = v.paused ? 'Relógio pausado' : (mine ? 'Seu tempo: ' : 'Tempo do rival: ') + secs + 's';
    if (mine && !v.paused && !busy && secs <= 5 && secs > 0 && secs !== lastBeep) { lastBeep = secs; beep(880, 0.04); }
    if (secs > 5) lastBeep = 0;
  }
  setInterval(clockTick, 250);

  function updateRematch(v) {
    if (!v.foe || v.foe.left) return;
    const base = $('endText').textContent.split(' · ')[0];
    if (v.me.rematch) {
      $('endText').textContent = base + ' · Aguardando ' + v.foe.name + ' aceitar a revanche...';
      $('btnAgain').disabled = true;
    } else if (v.foe.rematch) {
      $('endText').textContent = base + ' · ' + v.foe.name + ' quer revanche!';
    }
  }

  function checkFoeLeft(prev, v) {
    const left = v.foe && v.foe.left;
    const was = prev && prev.foe && prev.foe.left;
    if (!left || was) return;
    log(foeName() + ' saiu da sala.');
    $('endTitle').textContent = 'O RIVAL SAIU';
    $('endTitle').style.color = 'var(--text)';
    $('endText').textContent = v.foe.name + ' deixou a partida. Volte ao menu para jogar de novo.';
    $('btnAgain').hidden = true;
    const crest = $('endCrest');
    crest.width = CELL; crest.height = CELL;
    drawToken(crest.getContext('2d'), 0, 0, 0, 1, true, false);
    $('end').classList.add('on');
  }
  function startFromTitle(m) {
    $('titleScreen').hidden = true;
    $('titleMsg').textContent = '';
    newGame(m);
  }

  cv.addEventListener('click', onClick);
  $('duel').addEventListener('click', () => { if (skipDuel) skipDuel(); });
  $('btnStart').addEventListener('click', async () => {
    if (missing() > 0) return;
    if (online) {
      sel = null; pick = null;
      const layout = [];
      for (let i = 0; i < N * N; i++) if (S.board[i] && S.board[i].o === 0) layout.push([i, S.board[i].t]);
      $('btnStart').disabled = true;
      try { await window.Net.ready(layout); sfx.win(); }
      catch (e) { setStatus('<b>Não deu para enviar.</b>' + esc(e.message), 'setup'); $('btnStart').disabled = false; }
      return;
    }
    sel = null; pick = null;
    E.startBattle(S);
    log('A batalha começou.');
    sfx.win();
    refresh();
  });
  $('btnShuffle').addEventListener('click', () => {
    if (locked()) return;
    sel = null; pick = null;
    const miss = missing();
    if (miss > 0 && miss < 40) fillRest(); else E.randomSetup(S, 0, true);
    sfx.move(); thud(false); updateSetup();
  });
  $('btnClear').addEventListener('click', () => {
    if (locked()) return;
    sel = null; pick = null;
    for (let i = 0; i < N * N; i++) if (S.board[i] && S.board[i].o === 0) S.board[i] = null;
    sfx.pick(); updateSetup();
  });
  // Confirmação antes de abandonar uma partida em andamento.
  let askYes = null;
  function inMatch() {
    if (!S) return false;
    if (online) return S.phase !== 'over' && !(online.view && online.view.foe && online.view.foe.left);
    return S.phase === 'play';
  }
  function confirmLeave(action, yes) {
    if (!inMatch()) { yes(); return; }
    try { $('popSettings').hidePopover(); } catch (e) { /* já fechado */ }
    const leaving = online || action === 'menu';
    $('askTitle').textContent = online ? 'SAIR DA SALA?' : leaving ? 'VOLTAR AO MENU?' : 'NOVA PARTIDA?';
    $('askText').innerHTML = online
      ? 'A partida contra ' + foeName() + ' será encerrada.'
      : 'A partida atual será perdida.';
    $('askYes').textContent = online ? 'Sim, sair' : leaving ? 'Sim, voltar' : 'Sim, recomeçar';
    askYes = yes;
    $('ask').classList.add('on');
    $('askNo').focus();
  }
  function closeAsk() { askYes = null; $('ask').classList.remove('on'); }
  $('askNo').addEventListener('click', closeAsk);
  $('askYes').addEventListener('click', () => { const f = askYes; closeAsk(); if (f) f(); });
  $('ask').addEventListener('click', (e) => { if (e.target === $('ask')) closeAsk(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('ask').classList.contains('on')) closeAsk(); });

  $('btnNew').addEventListener('click', () => confirmLeave('new', () => (online ? showTitle() : newGame())));
  $('btnAgain').addEventListener('click', async () => {
    if (!online) { newGame(); return; }
    $('btnAgain').disabled = true;
    try { await window.Net.rematch(); } catch (e) { $('endText').textContent = e.message; $('btnAgain').disabled = false; }
  });
  $('btnEndMenu').addEventListener('click', showTitle);
  $('btnBot').addEventListener('click', continueWithBot);
  $('btnQuit').addEventListener('click', () => { hideGone(); showTitle(); });
  // Troca de visual (arte nova): refaz bandeja, legenda e tabuleiro.
  window.addEventListener('io-art', () => {
    buildLegend(); buildTray(); updateLegend();
    if (S.phase === 'setup') updateSetup(); else draw();
  });
  $('btnMenu').addEventListener('click', () => confirmLeave('menu', showTitle));
  $('btnHome').addEventListener('click', () => { if (!online) confirmLeave('menu', showTitle); });
  $('btnQuick').addEventListener('click', () => startFromTitle('random'));
  window.Game = { enterOnline, onView, onLost };
  $('btnBuild').addEventListener('click', () => startFromTitle('manual'));
  $('btnSound').addEventListener('click', () => {
    soundOn = !soundOn;
    $('btnSound').setAttribute('aria-pressed', String(soundOn));
  });
  $('btnAnim').addEventListener('click', () => {
    animOn = !animOn;
    $('btnAnim').setAttribute('aria-pressed', String(animOn));
  });

  buildLegend();
  buildTray();
  fitBoard();
  window.addEventListener('resize', fitBoard);
  if (window.ResizeObserver) new ResizeObserver(fitBoard).observe(document.querySelector('.boardarea'));
  newGame('random');
  setInterval(() => { tick++; if (!moving) draw(); }, 350);

  window.__game = { get state() { return S; } };
})();
