// Impérios Ocultos — arte em pixel (casas de 32px; personagens montados por camadas)
(function () {
  'use strict';
  const E = window.Engine;
  const CELL = 32;

  const PAL = [
    { main: '#2f5fd0', light: '#7fa6ff', dark: '#132a66', shade: '#2148a8', tint: '#cfdcf8', ground: '#9db5e8' },
    { main: '#c23b3b', light: '#f59a88', dark: '#5e1717', shade: '#992b2b', tint: '#f7d6cc', ground: '#e2a898' },
  ];
  const INK = {
    k: '#1a1423', s: '#f2c79a', d: '#c98f62', w: '#f7f2e4', y: '#f6c744', o: '#b9861f',
    g: '#dbe1e8', h: '#8b95a3', b: '#9a6a36', n: '#5a3a1c', r: '#d6453d', e: '#33293a', p: '#7b4fb0',
  };

  // Corpo base (16x19). T/t/u = cores do império.
  const BASE = [
    '................',
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '....kssssssk....',
    '....ksksskdk....',
    '....kssssddk....',
    '.....kssssk.....',
    '....kkTTTTkk....',
    '...ktTTTTTTuk...',
    '...ktTTTTTTuk...',
    '...ksTTTTTTsk...',
    '...kkTTTTTTkk...',
    '....kTTTTTTk....',
    '....kwwkkwwk....',
    '....kwwkkwwk....',
    '....knnkknnk....',
    '....kkkkkkkk....',
  ];
  const EPAULETTES = [[3, 9, ['yy']], [11, 9, ['yy']]];

  // Camadas por patente: [x, y, linhas]
  const PARTS = {
    10: [ // Imperador: coroa, manto púrpura, gola de arminho
      [4, 1, ['y..yy..y', 'yyyyyyyy', 'yryyyyry']],
      [1, 9, ['.k', 'kp', 'kp', 'kp', 'kp', 'kp', 'kp', 'kk']],
      [13, 9, ['k.', 'pk', 'pk', 'pk', 'pk', 'pk', 'pk', 'kk']],
      [5, 9, ['wwwwww']],
      [7, 11, ['yy', 'yy']],
    ],
    9: [ // Governador: tricórnio, peruca, faixa
      [3, 2, ['...kkkk...', '.kkeeeekk.', 'kyyyyyyyyk']],
      [3, 5, ['kw', 'kw', 'kw', 'kk']],
      [11, 5, ['wk', 'wk', 'wk', 'kk']],
      [5, 10, ['ww....', '.ww...', '..ww..', '...ww.']],
    ].concat(EPAULETTES),
    8: [ // Almirante: bicorne, dragonas, botões
      [2, 1, ['....kkkk....', '..kkuuuukk..', '.kuuuyyuuuk.', 'kyyyyyyyyyyk']],
      [7, 10, ['yy', '..', 'yy']],
    ].concat(EPAULETTES),
    7: [ // Cavaleiro: elmo com penacho, peitoral, escudo
      [4, 1, ['....rr..', '...rrr..', '.kkkkkk.', 'kggggghk', 'kggggghk', 'kgkkkkhk', 'kggkgghk', '.kgghhk.']],
      [5, 10, ['gggggh', 'gggggh']],
      [0, 10, ['kkkkk', 'kwrwk', 'kwrwk', 'krrrk', '.kwk.', '..k..']],
    ],
    6: [ // Corsário: bandana, tapa-olho, sabre
      [4, 3, ['.kkkkkk.', 'krrrrrrk', 'krrrrrrk']],
      [8, 6, ['kkk']],
      [12, 5, ['...g', '..gg', '.gg.', '.gg.', 'gg..', 'gg..', 'yy..', 'yk..']],
    ],
    5: [ // Lanceiro: morrião, lança
      [3, 2, ['....gg....', '...gggh...', '..gggggh..', 'kggggggghk']],
      [12, 0, ['.g.', 'ggg', '.g.', '.b.', '.b.', '.b.', '.b.', '.b.', '.b.', '.b.', '.b.', '.b.', '.b.', '.b.', '.b.', '.b.', '.b.', '.b.']],
    ],
    4: [ // Mosqueteiro: chapéu de aba larga com pena, mosquete
      [2, 1, ['......ww....', '....kkkkww..', '...knnnnkw..', 'kkknnnnnnkkk']],
      [2, 5, ['h', 'h', 'h', 'h', 'h', 'h', 'n', 'n', 'n', 'n']],
    ],
    3: [ // Sapador: gorro de couro, avental, picareta
      [4, 3, ['.kkkkkk.', 'kbbbbbbk', 'kbssssbk']],
      [5, 11, ['bbbbbb', 'bnbbnb', 'bbbbbb']],
      [10, 2, ['.ggggg', 'g..b.g', '...b..', '...b..', '...b..', '...b..', '...b..', '...b..', '...b..', '...b..', '...b..', '...b..', '...b..']],
    ],
    2: [ // Batedor: boné com pena, luneta
      [4, 2, ['......r.', '.kkkkrr.', 'ktttttkk']],
      [11, 11, ['kkkkk', 'yggyg', 'kkkkk']],
    ],
    1: [ // Emissário: chapéu e capa escuros, máscara, carta lacrada
      [3, 2, ['...kkkk...', '..keeeek..', 'kkkeeeekkk']],
      [3, 9, ['.kkeeeekk.', 'keeeeeeeek', 'keeeeeeeek', 'kseeeeeesk', 'kkeeeeeekk', '.keeeeeek.']],
      [5, 7, ['eeeeee', '.eeee.']],
      [11, 11, ['www', 'wrw']],
    ],
  };

  const FULL = {
    11: [ // Paiol
      '................', '................', '..........y.....', '.........ry.....', '........k.......',
      '.......k........', '....kkkkkkkk....', '...kbbbbbbbbk...', '..kbbnbbbbnbbk..', '..khhhhhhhhhhk..',
      '..kbbnbbbbnbbk..', '..kbbnbbbbnbbk..', '..kbbnbbbbnbbk..', '..kbbnbbbbnbbk..', '..khhhhhhhhhhk..',
      '..kbbnbbbbnbbk..', '...kbbbbbbbbk...', '....kkkkkkkk....', '................',
    ],
    0: [ // Estandarte
      '....k...........', '...kyk..........', '....kkkkkkkk....', '....kwwwwwwwkk..', '....kwwwTwwwwwk.',
      '....kwwTTTwwwwwk', '....kwwwTwwwwwk.', '....kwwwwwwwkk..', '....kkkkkkkk....', '....k...........',
      '....k...........', '....k...........', '....k...........', '....k...........', '....k...........',
      '....k...........', '...kkk..........', '..knnnk.........', '.kkkkkkk........',
    ],
  };

  const GLYPH = {
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111',
    4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001',
    8: '111101111101111', 9: '111101111001111',
  };

  function px(c, x, y, w, h, color) { c.fillStyle = color; c.fillRect(x, y, w, h); }

  function glyph(c, ch, x, y, color) {
    const gph = GLYPH[ch];
    for (let i = 0; i < 15; i++) if (gph[i] === '1') px(c, x + (i % 3), y + ((i / 3) | 0), 1, 1, color);
  }

  function rowsAt(c, rows, x, y, p) {
    for (let r = 0; r < rows.length; r++) {
      const line = rows[r];
      for (let k = 0; k < line.length; k++) {
        const ch = line[k];
        if (ch === '.') continue;
        const col = ch === 'T' ? p.main : ch === 't' ? p.light : ch === 'u' ? p.dark : INK[ch];
        px(c, x + k, y + r, 1, 1, col);
      }
    }
  }

  function sprite(c, t, owner, x, y) {
    const p = PAL[owner];
    if (FULL[t]) { rowsAt(c, FULL[t], x, y, p); return; }
    rowsAt(c, BASE, x, y, p);
    PARTS[t].forEach(([dx, dy, rows]) => rowsAt(c, rows, x + dx, y + dy, p));
  }

  const CREST = ['y.y.y.y', 'yyyyyyy', 'yoyoyoy', 'yyyyyyy', '.......', '..yyy..', '.yyoyy.', '..yyy..'];

  function drawToken(c, x, y, t, owner, hidden, marked) {
    const p = PAL[owner];
    px(c, x + 2, y + 3, 29, 28, 'rgba(0,0,0,.35)');
    px(c, x + 1, y + 1, 30, 29, p.dark);
    px(c, x + 2, y + 2, 28, 27, p.main);
    px(c, x + 2, y + 2, 28, 1, p.light);
    px(c, x + 2, y + 2, 1, 27, p.light);
    px(c, x + 2, y + 28, 28, 1, p.shade);
    px(c, x + 29, y + 3, 1, 26, p.shade);
    if (hidden) {
      px(c, x + 5, y + 5, 22, 21, p.shade);
      px(c, x + 6, y + 6, 20, 1, p.dark); px(c, x + 6, y + 24, 20, 1, p.dark);
      px(c, x + 6, y + 6, 1, 19, p.dark); px(c, x + 25, y + 6, 1, 19, p.dark);
      rowsAt(c, CREST, x + 12, y + 11, p);
      return;
    }
    px(c, x + 4, y + 4, 24, 23, p.tint);
    px(c, x + 4, y + 23, 24, 4, p.ground);
    px(c, x + 4, y + 23, 24, 1, 'rgba(0,0,0,.12)');
    sprite(c, t, owner, x + (E.isMovable(t) ? 10 : 8), y + 5);
    if (E.isMovable(t)) {
      const txt = String(t);
      const w = txt.length * 4 - 1;
      px(c, x + 3, y + 3, w + 4, 9, p.dark);
      px(c, x + 4, y + 4, w + 2, 7, '#1a1423');
      for (let i = 0; i < txt.length; i++) glyph(c, txt[i], x + 5 + i * 4, y + 5, '#ffffff');
    }
    if (marked) { px(c, x + 25, y + 3, 4, 1, '#ffffff'); px(c, x + 28, y + 4, 1, 3, '#ffffff'); }
  }

  function hash(a, b, k) {
    let h = (a * 73856093) ^ (b * 19349663) ^ (k * 83492791);
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0);
  }

  function drawTile(c, r, col, tick) {
    const x = col * CELL;
    const y = r * CELL;
    if (E.isWater(r, col)) {
      px(c, x, y, CELL, CELL, '#2a6fb5');
      for (let k = 0; k < 3; k++) {
        const h = hash(r, col, 20 + k);
        px(c, x + (h % 22) + 2, y + ((h >> 6) % 24) + 3, 8, 3, '#2565a8');
      }
      for (let k = 0; k < 7; k++) {
        const h = hash(r, col, k);
        const wx = ((h % 26) + tick * (k % 2 ? 1 : 2)) % 26;
        const wy = ((h >> 5) % 28) + 2;
        px(c, x + wx, y + wy, k % 3 ? 5 : 3, 1, k % 2 ? '#a9d4f7' : '#5a9cdc');
      }
      const top = !E.isWater(r - 1, col);
      const bot = !E.isWater(r + 1, col);
      const lef = !E.isWater(r, col - 1);
      const rig = !E.isWater(r, col + 1);
      if (top) { px(c, x, y, CELL, 3, '#e3d095'); px(c, x, y + 3, CELL, 1, '#8fc4f2'); }
      if (lef) { px(c, x, y, 3, CELL, '#e3d095'); px(c, x + 3, y + (top ? 3 : 0), 1, CELL, '#8fc4f2'); }
      if (bot) { px(c, x, y + CELL - 3, CELL, 3, '#c9b67c'); }
      if (rig) { px(c, x + CELL - 3, y, 3, CELL, '#c9b67c'); }
      return;
    }
    const zone = r < 4 ? 1 : r > 5 ? 0 : 2;
    const base = zone === 2 ? ['#6aa84f', '#64a04a'] : zone === 0 ? ['#5c9c52', '#57954e'] : ['#7a9c48', '#749544'];
    px(c, x, y, CELL, CELL, base[(r + col) % 2]);
    for (let k = 0; k < 5; k++) {
      const h = hash(r, col, k);
      const tx = x + (h % 26) + 2;
      const ty = y + ((h >> 6) % 26) + 2;
      px(c, tx, ty, 1, 2, '#4a8340'); px(c, tx + 2, ty, 1, 2, '#4a8340'); px(c, tx + 1, ty + 1, 1, 1, '#8cc46a');
    }
    for (let k = 0; k < 4; k++) {
      const h = hash(r, col, 40 + k);
      px(c, x + (h % 28) + 2, y + ((h >> 7) % 28) + 2, 2, 1, '#86bf63');
    }
    const f = hash(r, col, 99);
    if (f % 5 === 0) {
      const fx = x + ((f >> 4) % 22) + 4;
      const fy = y + ((f >> 9) % 22) + 4;
      const petal = (f >> 3) % 2 ? '#f7f2e4' : '#f6c744';
      px(c, fx, fy - 1, 1, 3, petal); px(c, fx - 1, fy, 3, 1, petal); px(c, fx, fy, 1, 1, '#d6453d');
    } else if (f % 11 === 3) {
      const sx = x + ((f >> 4) % 20) + 5;
      const sy = y + ((f >> 9) % 20) + 6;
      px(c, sx, sy, 4, 2, '#9aa2a8'); px(c, sx + 1, sy - 1, 2, 1, '#c3cace'); px(c, sx, sy + 2, 4, 1, '#4a8340');
    }
    px(c, x + CELL - 1, y, 1, CELL, 'rgba(0,0,0,.10)');
    px(c, x, y + CELL - 1, CELL, 1, 'rgba(0,0,0,.10)');
  }

  window.Art = { CELL, PAL, px, sprite, drawToken, drawTile };
})();
