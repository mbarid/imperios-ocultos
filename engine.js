// Impérios Ocultos — motor de regras (sem dependência de tela; serve para offline e online)
(function (g) {
  'use strict';

  const SIZE = 10;
  const FLAG = 0;
  const BOMB = 11;

  // t = identificador do tipo. 1..10 é a patente; 0 = Estandarte; 11 = Paiol.
  const TYPES = [
    { t: 10, name: 'Imperador', count: 1, desc: 'A peça mais forte. Só cai para o Emissário (quando atacado) ou para um Paiol.' },
    { t: 9, name: 'Governador', count: 1, desc: 'Segundo em comando.' },
    { t: 8, name: 'Almirante', count: 2, desc: 'Oficial de alta patente.' },
    { t: 7, name: 'Cavaleiro', count: 3, desc: 'Tropa de elite.' },
    { t: 6, name: 'Corsário', count: 4, desc: 'Oficial intermediário.' },
    { t: 5, name: 'Lanceiro', count: 4, desc: 'Infantaria experiente.' },
    { t: 4, name: 'Mosqueteiro', count: 4, desc: 'Infantaria de linha.' },
    { t: 3, name: 'Sapador', count: 5, desc: 'Única peça que desarma um Paiol.' },
    { t: 2, name: 'Batedor', count: 8, desc: 'Anda quantas casas livres quiser em linha reta.' },
    { t: 1, name: 'Emissário', count: 1, desc: 'Derrota o Imperador se atacar primeiro. Perde para todo o resto.' },
    { t: BOMB, name: 'Paiol', count: 6, desc: 'Não se move. Explode quem o atacar e sai do jogo junto; só o Sapador o desarma.' },
    { t: FLAG, name: 'Estandarte', count: 1, desc: 'Não se move. Quem capturar o do rival vence.' },
  ];
  const COUNTS = {};
  const NAMES = {};
  TYPES.forEach((x) => { COUNTS[x.t] = x.count; NAMES[x.t] = x.name; });

  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  function isWater(r, c) {
    return (r === 4 || r === 5) && (c === 2 || c === 3 || c === 6 || c === 7);
  }
  function inside(r, c) { return r >= 0 && r < SIZE && c >= 0 && c < SIZE; }
  function homeRows(owner) { return owner === 0 ? [6, 7, 8, 9] : [0, 1, 2, 3]; }
  function isMovable(t) { return t !== FLAG && t !== BOMB; }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
  }

  function newGame() {
    return {
      board: new Array(SIZE * SIZE).fill(null),
      turn: 0,
      phase: 'setup', // setup | play | over
      winner: null,
      captured: [[], []], // tipos perdidos por cada lado
      hist: [[], []],
      last: null,
      nextId: 1,
    };
  }

  // Distribui as 40 peças de um lado. smart = Estandarte no fundo, protegido por Paióis.
  function randomSetup(s, owner, smart) {
    const rows = homeRows(owner);
    const back = owner === 0 ? 9 : 0;
    const fwd = owner === 0 ? -1 : 1;
    const cells = [];
    rows.forEach((r) => { for (let c = 0; c < SIZE; c++) cells.push(r * SIZE + c); });
    cells.forEach((i) => { s.board[i] = null; });

    const bag = [];
    TYPES.forEach((x) => { for (let k = 0; k < x.count; k++) bag.push(x.t); });
    const put = (i, t) => {
      s.board[i] = { o: owner, t: t, revealed: false, moved: false, id: s.nextId++ };
      bag.splice(bag.indexOf(t), 1);
      cells.splice(cells.indexOf(i), 1);
    };

    if (smart) {
      const fc = Math.floor(Math.random() * SIZE);
      put(back * SIZE + fc, FLAG);
      const guard = [[back + fwd, fc], [back, fc - 1], [back, fc + 1]];
      guard.forEach(([r, c]) => {
        if (inside(r, c) && Math.random() < 0.85) put(r * SIZE + c, BOMB);
      });
    }
    shuffle(bag);
    shuffle(cells);
    const rest = bag.slice();
    const free = cells.slice();
    rest.forEach((t, k) => put(free[k], t));
  }

  function swapCells(s, a, b) {
    const x = s.board[a]; s.board[a] = s.board[b]; s.board[b] = x;
  }

  function startBattle(s) { s.phase = 'play'; s.turn = 0; }

  function pieceMoves(s, idx) {
    const p = s.board[idx];
    if (!p || !isMovable(p.t)) return [];
    const r = (idx / SIZE) | 0;
    const c = idx % SIZE;
    const out = [];
    for (const [dr, dc] of DIRS) {
      let nr = r + dr;
      let nc = c + dc;
      while (inside(nr, nc) && !isWater(nr, nc)) {
        const to = nr * SIZE + nc;
        const q = s.board[to];
        if (q) { if (q.o !== p.o) out.push(to); break; }
        out.push(to);
        if (p.t !== 2) break;
        nr += dr; nc += dc;
      }
    }
    // Regra do vai-e-vem: a mesma peça não pode ir e voltar entre duas casas mais de 3 vezes seguidas.
    const h = s.hist[p.o];
    if (h.length === 3 && h.every((m) => m.id === p.id)) {
      const [h0, h1, h2] = h;
      if (h2.to === idx && h1.from === idx && h1.to === h2.from && h0.from === h2.from && h0.to === idx) {
        return out.filter((to) => to !== h2.from);
      }
    }
    return out;
  }

  function allMoves(s, owner) {
    const out = [];
    for (let i = 0; i < s.board.length; i++) {
      const p = s.board[i];
      if (p && p.o === owner) pieceMoves(s, i).forEach((to) => out.push({ from: i, to: to }));
    }
    return out;
  }

  function hasMoves(s, owner) {
    for (let i = 0; i < s.board.length; i++) {
      const p = s.board[i];
      if (p && p.o === owner && pieceMoves(s, i).length) return true;
    }
    return false;
  }

  // Resultado de um ataque do ponto de vista do atacante.
  function duel(a, d) {
    if (d === FLAG) return 'flag';
    if (d === BOMB) return a === 3 ? 'win' : 'lose';
    if (a === 1 && d === 10) return 'win';
    if (a === d) return 'tie';
    return a > d ? 'win' : 'lose';
  }

  function applyMove(s, from, to) {
    const a = s.board[from];
    const d = s.board[to];
    const ev = {
      from: from, to: to, owner: a.o,
      // known = já estava revelada antes deste lance (a animação revela as ocultas)
      attacker: { o: a.o, t: a.t, known: a.revealed },
      defender: d ? { o: d.o, t: d.t, known: d.revealed } : null,
      result: 'move',
    };
    const h = s.hist[a.o];
    h.push({ id: a.id, from: from, to: to });
    if (h.length > 3) h.shift();
    a.moved = true;
    const delta = Math.abs(from - to);
    if (delta !== 1 && delta !== SIZE) a.revealed = true; // só o Batedor anda mais de uma casa

    s.board[from] = null;
    if (!d) {
      s.board[to] = a;
    } else {
      a.revealed = true;
      d.revealed = true;
      const res = duel(a.t, d.t);
      ev.result = res;
      if (res === 'win' || res === 'flag') {
        s.board[to] = a;
        s.captured[d.o].push(d.t);
      } else if (res === 'lose') {
        s.captured[a.o].push(a.t);
        if (d.t === BOMB) { s.board[to] = null; s.captured[d.o].push(d.t); } // o Paiol explode e sai do jogo
      } else {
        s.board[to] = null;
        s.captured[a.o].push(a.t);
        s.captured[d.o].push(d.t);
      }
      if (res === 'flag') { s.phase = 'over'; s.winner = a.o; }
    }
    s.last = { from: from, to: to };
    if (s.phase !== 'over') {
      s.turn = 1 - s.turn;
      if (!hasMoves(s, s.turn)) {
        s.phase = 'over';
        s.winner = hasMoves(s, 1 - s.turn) ? 1 - s.turn : null;
        ev.noMoves = true;
      }
    }
    return ev;
  }

  g.Engine = {
    SIZE, FLAG, BOMB, TYPES, COUNTS, NAMES, DIRS,
    isWater, inside, homeRows, isMovable,
    newGame, randomSetup, swapCells, startBattle,
    pieceMoves, allMoves, hasMoves, duel, applyMove,
  };
})(typeof window !== 'undefined' ? window : globalThis);
