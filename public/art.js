// Impérios Ocultos — arte em pixel (casas de 32px; personagens montados por camadas)
(function () {
  'use strict';
  const E = window.Engine;
  const CELL = 32;
  let CH = CELL;  // altura da casa no tabuleiro: 32 (quadrada) ou mais alta quando a tela em pé sobra
  let bigNum = false; // números grandes nas peças do tabuleiro (celular em pé)
  function setCellH(h, big) { CH = h; bigNum = !!big; }

  const PAL_STD = [
    { main: '#2f5fd0', light: '#7fa6ff', dark: '#132a66', shade: '#2148a8', tint: '#cfdcf8', ground: '#9db5e8' },
    { main: '#c23b3b', light: '#f59a88', dark: '#5e1717', shade: '#992b2b', tint: '#f7d6cc', ground: '#e2a898' },
  ];
  // Paleta dos mortos-vivos: as mesmas cores dos impérios, mais sujas.
  const PAL_Z = [
    { main: '#34589c', light: '#7f9cc8', dark: '#121f3d', shade: '#26437a', tint: '#c3cdb4', ground: '#7d8a66' },
    { main: '#a32e2e', light: '#d77a6c', dark: '#4a1010', shade: '#7c2121', tint: '#d6c7b0', ground: '#8f7a5c' },
  ];
  const PAL = PAL_STD.map((p) => Object.assign({}, p));
  const INK = {
    k: '#1a1423', s: '#f2c79a', d: '#c98f62', w: '#f7f2e4', y: '#f6c744', o: '#b9861f',
    g: '#dbe1e8', h: '#8b95a3', b: '#9a6a36', n: '#5a3a1c', r: '#d6453d', e: '#33293a', p: '#7b4fb0',
    // tons dos mortos-vivos
    z: '#8fb86a', Z: '#5d8645', v: '#a8ff5a', G: '#3f7a3a', q: '#9fd8b0', P: '#e894a4', R: '#b45468', x: '#8a1f1f', c: '#ff3b2f',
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
  // Corpo do morto-vivo: pele verde, olhos vermelhos, braço esticado e roupa rasgada.
  const ZBASE = [
    '................',
    '................',
    '................',
    '................',
    '.....kkkkkk.....',
    '....kzzzzzzk....',
    '....kzczzcZk....',
    '....kzzzzZZk....',
    '.....kwkwkk.....',
    '....kkTTTTkk....',
    '...ktTTkTTTkkkk.',
    '...ktTTTTzTuuzzk',
    '...kzTTTTTTkkkk.',
    '...kxTTzTTTk....',
    '....kTkTTkTk....',
    '....kwwkkwwk....',
    '....kzwkkwzk....',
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

  const FULL_Z = {
    11: [ // Barril tóxico
      '................', '.......v........', '......v.v.......', '........v.......', '................',
      '................', '....kkkkkkkk....', '...kvvvvvvvvk...', '..kGGvGGGGvGGk..', '..khhhhhhhhhhk..',
      '..kGGGGyyGGGGk..', '..kGGGyyyyGGGk..', '..kGGGGyyGGGGk..', '..kGGGyGGyGGGk..', '..khhhhhhhhhhk..',
      '..kGGGGGGGGvGk..', '...kGGGGGGGvk...', '....kkkkkkkvk...', '...........v....',
    ],
    0: [ // Cérebro no pote
      '................', '................', '.....kkkkkk.....', '....khhhhhhk....', '....kkkkkkkk....',
      '...kqqqqqqqqk...', '...kqPPPPPPqk...', '...kPPRPPRPPk...', '...kPRPPRPPPk...', '...kPPPRPPRPk...',
      '...kqPPPPPPqk...', '...kqqqPPqqqk...', '...kqqqqqqvqk...', '...kqvqqqqqqk...', '...kqqqqqvqqk...',
      '..kkkkkkkkkkkk..', '..kTTTTTTTTTTk..', '..kuuuuuuuuuuk..', '..kkkkkkkkkkkk..',
    ],
  };
  const CREST_Z = ['..www..', '.wwwww.', 'wwwwwww', 'wkkwkkw', 'wwwwwww', '.wwkww.', '.w.w.w.', '.wwwww.'];

  // Nomes e descrições na versão dos mortos-vivos (o motor continua o mesmo).
  const STD_NAMES = {};
  const STD_DESC = {};
  E.TYPES.forEach((x) => { STD_NAMES[x.t] = x.name; STD_DESC[x.t] = x.desc; });
  const Z_NAMES = { 10: 'Rei Zumbi', 9: 'Necromante', 8: 'Capitão Podre', 7: 'Cavaleiro Morto', 6: 'Pirata Zumbi', 5: 'Lanceiro Podre',
                    4: 'Atirador Zumbi', 3: 'Coveiro', 2: 'Corredor', 1: 'Sussurrador', 11: 'Barril Tóxico', 0: 'Cérebro' };
  const Z_DESC = {
    10: 'O morto mais forte. Só cai para o Sussurrador (quando atacado) ou para um Barril Tóxico.',
    9: 'Levanta os mortos e comanda a horda.', 8: 'Afundou com o navio e voltou.', 7: 'Armadura enferrujada, fome intacta.',
    6: 'Perdeu o olho, não o sabre.', 5: 'Ainda segura a lança.', 4: 'Mira mal, morde bem.',
    3: 'Único que sabe lacrar um Barril Tóxico.', 2: 'Zumbi veloz: corre quantas casas livres quiser em linha reta.',
    1: 'Derrota o Rei Zumbi se atacar primeiro. Perde para todo o resto.',
    11: 'Não se move. Derrete quem o atacar e some junto; só o Coveiro o lacra.',
    0: 'Não se move. Quem capturar o do rival vence.',
  };
  let zombie = false;
  function setZombie(on) {
    zombie = !!on;
    (zombie ? PAL_Z : PAL_STD).forEach((p, i) => Object.assign(PAL[i], p));
    E.TYPES.forEach((x) => {
      x.name = zombie ? Z_NAMES[x.t] : STD_NAMES[x.t];
      x.desc = zombie ? Z_DESC[x.t] : STD_DESC[x.t];
      E.NAMES[x.t] = x.name;
    });
  }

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
    const full = zombie ? FULL_Z : FULL;
    if (full[t]) { rowsAt(c, full[t], x, y, p); return; }
    rowsAt(c, zombie ? ZBASE : BASE, x, y, p);
    PARTS[t].forEach(([dx, dy, rows]) => rowsAt(c, rows, x + dx, y + dy, p));
  }

  const CREST = ['y.y.y.y', 'yyyyyyy', 'yoyoyoy', 'yyyyyyy', '.......', '..yyy..', '.yyoyy.', '..yyy..'];

  function glyph2(c, ch, x, y, color) {
    const gph = GLYPH[ch];
    for (let i = 0; i < 15; i++) if (gph[i] === '1') px(c, x + (i % 3) * 2, y + ((i / 3) | 0) * 2, 2, 2, color);
  }

  // h = altura da casa (32 normal). Em casas altas o número fica grande, para ler fácil no celular.
  function drawToken(c, x, y, t, owner, hidden, marked, h) {
    const ex = (h || CELL) - CELL;
    const p = PAL[owner];
    px(c, x + 2, y + 3, 29, 28 + ex, 'rgba(0,0,0,.35)');
    px(c, x + 1, y + 1, 30, 29 + ex, p.dark);
    px(c, x + 2, y + 2, 28, 27 + ex, p.main);
    px(c, x + 2, y + 2, 28, 1, p.light);
    px(c, x + 2, y + 2, 1, 27 + ex, p.light);
    px(c, x + 2, y + 28 + ex, 28, 1, p.shade);
    px(c, x + 29, y + 3, 1, 26 + ex, p.shade);
    if (hidden) {
      px(c, x + 5, y + 5, 22, 21 + ex, p.shade);
      px(c, x + 6, y + 6, 20, 1, p.dark); px(c, x + 6, y + 24 + ex, 20, 1, p.dark);
      px(c, x + 6, y + 6, 1, 19 + ex, p.dark); px(c, x + 25, y + 6, 1, 19 + ex, p.dark);
      rowsAt(c, zombie ? CREST_Z : CREST, x + 12, y + 11 + (ex >> 1), p);
      return;
    }
    px(c, x + 4, y + 4, 24, 23 + ex, p.tint);
    px(c, x + 4, y + 23 + ex, 24, 4, p.ground);
    px(c, x + 4, y + 23 + ex, 24, 1, 'rgba(0,0,0,.12)');
    sprite(c, t, owner, x + (E.isMovable(t) ? 10 : 8), y + 5 + ex);
    if (E.isMovable(t)) {
      const txt = String(t);
      if (ex >= 6 || (h && bigNum)) {
        const w = txt.length * 8 - 2;
        px(c, x + 2, y + 2, w + 6, 15, p.dark);
        px(c, x + 3, y + 3, w + 4, 13, '#1a1423');
        for (let i = 0; i < txt.length; i++) glyph2(c, txt[i], x + 5 + i * 8, y + 5, '#ffffff');
      } else {
        const w = txt.length * 4 - 1;
        px(c, x + 3, y + 3, w + 4, 9, p.dark);
        px(c, x + 4, y + 4, w + 2, 7, '#1a1423');
        for (let i = 0; i < txt.length; i++) glyph(c, txt[i], x + 5 + i * 4, y + 5, '#ffffff');
      }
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
    const y = r * CH;
    const EX = CH - CELL;
    if (zombie) { zombieTile(c, r, col, tick, x, y, EX); return; }
    if (E.isWater(r, col)) {
      px(c, x, y, CELL, CH, '#2a6fb5');
      for (let k = 0; k < 3; k++) {
        const h = hash(r, col, 20 + k);
        px(c, x + (h % 22) + 2, y + ((h >> 6) % (24 + EX)) + 3, 8, 3, '#2565a8');
      }
      for (let k = 0; k < 7; k++) {
        const h = hash(r, col, k);
        const wx = ((h % 26) + tick * (k % 2 ? 1 : 2)) % 26;
        const wy = ((h >> 5) % (28 + EX)) + 2;
        px(c, x + wx, y + wy, k % 3 ? 5 : 3, 1, k % 2 ? '#a9d4f7' : '#5a9cdc');
      }
      const top = !E.isWater(r - 1, col);
      const bot = !E.isWater(r + 1, col);
      const lef = !E.isWater(r, col - 1);
      const rig = !E.isWater(r, col + 1);
      if (top) { px(c, x, y, CELL, 3, '#e3d095'); px(c, x, y + 3, CELL, 1, '#8fc4f2'); }
      if (lef) { px(c, x, y, 3, CH, '#e3d095'); px(c, x + 3, y + (top ? 3 : 0), 1, CH, '#8fc4f2'); }
      if (bot) { px(c, x, y + CH - 3, CELL, 3, '#c9b67c'); }
      if (rig) { px(c, x + CELL - 3, y, 3, CH, '#c9b67c'); }
      return;
    }
    const zone = r < 4 ? 1 : r > 5 ? 0 : 2;
    const base = zone === 2 ? ['#6aa84f', '#64a04a'] : zone === 0 ? ['#5c9c52', '#57954e'] : ['#7a9c48', '#749544'];
    px(c, x, y, CELL, CH, base[(r + col) % 2]);
    for (let k = 0; k < 5; k++) {
      const h = hash(r, col, k);
      const tx = x + (h % 26) + 2;
      const ty = y + ((h >> 6) % (26 + EX)) + 2;
      px(c, tx, ty, 1, 2, '#4a8340'); px(c, tx + 2, ty, 1, 2, '#4a8340'); px(c, tx + 1, ty + 1, 1, 1, '#8cc46a');
    }
    for (let k = 0; k < 4; k++) {
      const h = hash(r, col, 40 + k);
      px(c, x + (h % 28) + 2, y + ((h >> 7) % (28 + EX)) + 2, 2, 1, '#86bf63');
    }
    const f = hash(r, col, 99);
    if (f % 5 === 0) {
      const fx = x + ((f >> 4) % 22) + 4;
      const fy = y + ((f >> 9) % (22 + EX)) + 4;
      const petal = (f >> 3) % 2 ? '#f7f2e4' : '#f6c744';
      px(c, fx, fy - 1, 1, 3, petal); px(c, fx - 1, fy, 3, 1, petal); px(c, fx, fy, 1, 1, '#d6453d');
    } else if (f % 11 === 3) {
      const sx = x + ((f >> 4) % 20) + 5;
      const sy = y + ((f >> 9) % (20 + EX)) + 6;
      px(c, sx, sy, 4, 2, '#9aa2a8'); px(c, sx + 1, sy - 1, 2, 1, '#c3cace'); px(c, sx, sy + 2, 4, 1, '#4a8340');
    }
    px(c, x + CELL - 1, y, 1, CH, 'rgba(0,0,0,.10)');
    px(c, x, y + CH - 1, CELL, 1, 'rgba(0,0,0,.10)');
  }

  // Campo dos mortos: grama seca, ossos, lápides e um pântano tóxico no lugar da água.
  function zombieTile(c, r, col, tick, x, y, EX) {
    if (E.isWater(r, col)) {
      px(c, x, y, CELL, CH, '#365f27');
      for (let k = 0; k < 3; k++) {
        const h = hash(r, col, 20 + k);
        px(c, x + (h % 22) + 2, y + ((h >> 6) % (24 + EX)) + 3, 8, 3, '#2f5422');
      }
      for (let k = 0; k < 6; k++) {
        const h = hash(r, col, k);
        const wx = ((h % 26) + tick * (k % 2 ? 1 : 2)) % 26;
        const wy = ((h >> 5) % (28 + EX)) + 2;
        px(c, x + wx, y + wy, k % 3 ? 4 : 2, 1, k % 2 ? '#a8ff5a' : '#6fbf3a');
      }
      const b = hash(r, col, 77 + (tick >> 1));
      if (b % 3 === 0) { const bx = x + (b % 24) + 4, by = y + ((b >> 6) % (22 + EX)) + 5; px(c, bx, by, 2, 2, '#c8ff8a'); px(c, bx, by, 1, 1, '#ffffff'); }
      const top = !E.isWater(r - 1, col);
      const bot = !E.isWater(r + 1, col);
      const lef = !E.isWater(r, col - 1);
      const rig = !E.isWater(r, col + 1);
      if (top) { px(c, x, y, CELL, 3, '#6b5a3a'); px(c, x, y + 3, CELL, 1, '#7fd04a'); }
      if (lef) { px(c, x, y, 3, CH, '#6b5a3a'); px(c, x + 3, y + (top ? 3 : 0), 1, CH, '#7fd04a'); }
      if (bot) { px(c, x, y + CH - 3, CELL, 3, '#54462c'); }
      if (rig) { px(c, x + CELL - 3, y, 3, CH, '#54462c'); }
      return;
    }
    const zone = r < 4 ? 1 : r > 5 ? 0 : 2;
    const base = zone === 2 ? ['#5d6a43', '#58653f'] : zone === 0 ? ['#56633f', '#515e3b'] : ['#65653f', '#5f5f3b'];
    px(c, x, y, CELL, CH, base[(r + col) % 2]);
    for (let k = 0; k < 5; k++) {
      const h = hash(r, col, k);
      const tx = x + (h % 26) + 2;
      const ty = y + ((h >> 6) % (26 + EX)) + 2;
      px(c, tx, ty, 1, 2, '#3f4a2c'); px(c, tx + 2, ty, 1, 2, '#3f4a2c'); px(c, tx + 1, ty + 1, 1, 1, '#8a8a55');
    }
    for (let k = 0; k < 3; k++) {
      const h = hash(r, col, 40 + k);
      px(c, x + (h % 28) + 2, y + ((h >> 7) % (28 + EX)) + 2, 2, 1, '#6e7a4c');
    }
    const f = hash(r, col, 99);
    if (f % 5 === 0) { // osso
      const fx = x + ((f >> 4) % 20) + 5;
      const fy = y + ((f >> 9) % (22 + EX)) + 4;
      px(c, fx, fy, 5, 1, '#e6dfc8'); px(c, fx - 1, fy - 1, 1, 1, '#e6dfc8'); px(c, fx - 1, fy + 1, 1, 1, '#e6dfc8');
      px(c, fx + 5, fy - 1, 1, 1, '#e6dfc8'); px(c, fx + 5, fy + 1, 1, 1, '#e6dfc8');
    } else if (f % 11 === 3) { // lápide
      const sx = x + ((f >> 4) % 18) + 6;
      const sy = y + ((f >> 9) % (18 + EX)) + 6;
      px(c, sx + 1, sy - 1, 3, 1, '#8d939a'); px(c, sx, sy, 5, 6, '#8d939a'); px(c, sx + 4, sy, 1, 6, '#5f656c');
      px(c, sx + 2, sy + 1, 1, 3, '#4b5056'); px(c, sx + 1, sy + 2, 3, 1, '#4b5056'); px(c, sx - 1, sy + 6, 7, 1, '#3a2e1c');
    } else if (f % 13 === 6) { // mão saindo da terra
      const hx = x + ((f >> 4) % 20) + 6;
      const hy = y + ((f >> 9) % (18 + EX)) + 8;
      px(c, hx - 1, hy + 4, 6, 1, '#3a2e1c'); px(c, hx + 1, hy, 2, 4, '#8fb86a');
      px(c, hx, hy - 2, 1, 2, '#8fb86a'); px(c, hx + 1, hy - 3, 1, 3, '#8fb86a'); px(c, hx + 2, hy - 3, 1, 3, '#8fb86a'); px(c, hx + 3, hy - 1, 1, 2, '#8fb86a');
    }
    px(c, x + CELL - 1, y, 1, CH, 'rgba(0,0,0,.14)');
    px(c, x, y + CH - 1, CELL, 1, 'rgba(0,0,0,.14)');
  }

  window.Art = { CELL, setCellH, get CH() { return CH; }, PAL, px, sprite, drawToken, drawTile, setZombie, get zombie() { return zombie; } };
})();
