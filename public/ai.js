// Impérios Ocultos — NPC. Só usa o que um jogador veria: peças reveladas, baixas e quem já se moveu.
(function (g) {
  'use strict';
  const E = g.Engine;
  const N = E.SIZE;

  const VAL = { 0: 600, 11: 25, 1: 60, 2: 8, 3: 30, 4: 15, 5: 25, 6: 45, 7: 70, 8: 120, 9: 200, 10: 350 };
  const LEVELS = {
    easy: { noise: 25, random: 0.35, safety: 0, info: 4 },
    medium: { noise: 9, random: 0, safety: 0.6, info: 8 },
    hard: { noise: 1.5, random: 0, safety: 1, info: 9 },
  };

  function chooseMove(s, me, level) {
    const L = LEVELS[level] || LEVELS.medium;
    const foe = 1 - me;
    const moves = E.allMoves(s, me);
    if (!moves.length) return null;
    if (Math.random() < L.random) return moves[Math.floor(Math.random() * moves.length)];

    // Visão mascarada: o tipo das peças inimigas não reveladas fica oculto.
    const pool = Object.assign({}, E.COUNTS);
    s.captured[foe].forEach((t) => { pool[t]--; });
    const V = s.board.map((p) => {
      if (!p) return null;
      const known = p.o === me || p.revealed;
      if (p.o === foe && p.revealed) pool[p.t]--;
      return { o: p.o, t: known ? p.t : null, moved: p.moved, revealed: p.revealed, id: p.id };
    });

    const foeTenAlive = !s.captured[foe].includes(10);
    const myTenAlive = !s.captured[me].includes(10);
    const val = (t, owner) => {
      if (t === 1) return (owner === me ? foeTenAlive : myTenAlive) ? VAL[1] : 5;
      return VAL[t];
    };
    const foeBack = foe === 0 ? N - 1 : 0;

    // Distribuição de probabilidade do tipo de uma peça inimiga.
    const distCache = {};
    function distOf(i) {
      if (distCache[i]) return distCache[i];
      const p = V[i];
      let out;
      if (p.t !== null) {
        out = [[p.t, 1]];
      } else {
        const arr = [];
        let tot = 0;
        Object.keys(pool).forEach((k) => {
          const t = +k;
          let w = Math.max(0, pool[t]);
          if (p.moved && !E.isMovable(t)) w = 0;
          if (t === E.FLAG && ((i / N) | 0) === foeBack) w *= 3;
          if (w > 0) { arr.push([t, w]); tot += w; }
        });
        out = tot ? arr.map(([t, w]) => [t, w / tot]) : [[4, 1]];
      }
      distCache[i] = out;
      return out;
    }

    function outcome(a, t) {
      const r = E.duel(a, t);
      if (r === 'flag' || r === 'win') return val(t, foe);
      if (r === 'lose') return t === E.BOMB ? val(t, foe) - val(a, me) : -val(a, me); // o Paiol sai junto
      return val(t, foe) - val(a, me);
    }

    const evCache = {};
    function ev(a, i) {
      const key = a + '_' + i;
      if (key in evCache) return evCache[key];
      let sum = 0;
      distOf(i).forEach(([t, p]) => { sum += p * outcome(a, t); });
      evCache[key] = sum;
      return sum;
    }

    // Probabilidade de a peça inimiga em i vencer minha peça de tipo a caso me ataque.
    function pBeats(i, a) {
      let sum = 0;
      distOf(i).forEach(([t, p]) => {
        if (!E.isMovable(t)) return;
        if (E.duel(t, a) === 'win') sum += p;
      });
      return sum;
    }

    function danger(i, a, ignore) {
      const r = (i / N) | 0;
      const c = i % N;
      let d = 0;
      for (const [dr, dc] of E.DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (!E.inside(nr, nc)) continue;
        const n = nr * N + nc;
        if (n === ignore) continue;
        const q = V[n];
        if (!q || q.o !== foe) continue;
        d += pBeats(n, a) * val(a, me) * (q.t !== null ? 0.8 : 0.35);
      }
      return d;
    }

    const foeCells = [];
    V.forEach((p, i) => { if (p && p.o === foe) foeCells.push(i); });
    function attract(pos, a) {
      const r = (pos / N) | 0;
      const c = pos % N;
      let best = 0;
      for (const f of foeCells) {
        const e = Math.min(ev(a, f), 400);
        if (e <= 0) continue;
        const d = Math.abs(r - ((f / N) | 0)) + Math.abs(c - (f % N));
        const v = e / (d + 1);
        if (v > best) best = v;
      }
      return best;
    }

    const fwdSign = me === 1 ? 1 : -1;
    const lastOwn = s.hist[me][s.hist[me].length - 1];

    let bestMove = moves[0];
    let bestScore = -Infinity;
    for (const m of moves) {
      const me_p = V[m.from];
      const a = me_p.t;
      const target = V[m.to];
      let sc = 0;
      if (target) {
        sc = ev(a, m.to);
        if (target.t === null) {
          sc += L.info;
          if (!me_p.revealed && a >= 8) sc -= 10; // não entregar de graça a identidade dos graduados
        }
        sc -= danger(m.to, a, m.from) * 0.5 * L.safety;
      } else {
        const dr = ((m.to / N) | 0) - ((m.from / N) | 0);
        sc += dr * fwdSign * 0.6;
        sc += 2 * (attract(m.to, a) - attract(m.from, a));
        sc += (danger(m.from, a, -1) - danger(m.to, a, m.from)) * L.safety;
        if (lastOwn && lastOwn.id === me_p.id && lastOwn.from === m.to) sc -= 4;
      }
      sc += (Math.random() - 0.5) * 2 * L.noise;
      if (sc > bestScore) { bestScore = sc; bestMove = m; }
    }
    return bestMove;
  }

  g.AI = { chooseMove: chooseMove };
})(typeof window !== 'undefined' ? window : globalThis);
