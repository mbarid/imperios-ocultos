// Impérios Ocultos — modo online: sala de espera com código e comunicação com o servidor.
// O servidor guarda a partida; aqui só chegam as peças que este jogador pode ver.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const STORE = 'io-online';
  let session = null;   // { room, token, version }

  async function api(path, body) {
    let res;
    try {
      res = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    } catch (e) {
      throw new Error(location.protocol === 'file:' ? 'O modo online precisa do servidor (python3 server.py).' : 'Sem conexão com o servidor.');
    }
    let data = {};
    try { data = await res.json(); } catch (e) { /* resposta vazia */ }
    if (!res.ok || data.error) { const err = new Error(data.error || 'Erro no servidor.'); err.status = res.status; throw err; }
    return data;
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function save() { try { sessionStorage.setItem(STORE, JSON.stringify({ room: session.room, token: session.token })); } catch (e) { /* sem armazenamento */ } }
  function forget() { try { sessionStorage.removeItem(STORE); } catch (e) { /* sem armazenamento */ } }

  // Espera longa: o servidor só responde quando algo muda (ou a cada 20s).
  async function poll(sess) {
    while (session === sess) {
      try {
        const data = await api('/api/state?room=' + encodeURIComponent(sess.room) + '&token=' + encodeURIComponent(sess.token) + '&v=' + sess.version);
        if (session !== sess) return;
        receive(data.view);
      } catch (e) {
        if (session !== sess) return;
        if (e.status === 403 || e.status === 404) { endSession(); window.Game.onLost(e.message); return; }
        await sleep(2000);
      }
    }
  }

  function receive(view) {
    if (!session || view.version < session.version) return;
    session.version = view.version;
    if (lobbyOpen) lobbyView(view);
    else window.Game.onView(view);
  }

  function startSession(room, token, view) {
    session = { room, token, version: 0 };
    save();
    receive(view);
    poll(session);
  }
  function endSession() { session = null; forget(); }

  // Ações durante a partida (usadas pelo ui.js)
  async function act(action, extra) {
    if (!session) throw new Error('Sem sala.');
    const data = await api('/api/' + action, Object.assign({ room: session.room, token: session.token }, extra || {}));
    receive(data.view);
    return data.view;
  }
  window.Net = {
    ready: (layout) => act('ready', { layout }),
    move: (from, to) => act('move', { from, to }),
    rematch: () => act('rematch'),
    leave: () => { const s = session; endSession(); if (s) api('/api/leave', { room: s.room, token: s.token }).catch(() => {}); },
    // O rival saiu: o servidor entrega o tabuleiro inteiro e encerra a sala; a partida segue aqui contra o bot.
    takeover: async () => {
      if (!session) throw new Error('Sem sala.');
      const s = session;
      const data = await api('/api/takeover', { room: s.room, token: s.token });
      endSession();
      return data.game;
    },
    get active() { return !!session; },
    get room() { return session && session.room; },
  };

  // ---------- sala de espera ----------
  let lobbyOpen = false;
  let lobbyMode = 'create';
  const REHIDE_TXT = { off: 'ficam visíveis', now: 'ocultam após o duelo', round: 'ocultam após 1 rodada' };

  function openLobby(mode, code) {
    lobbyMode = mode;
    lobbyOpen = true;
    $('mainMenu').hidden = true;
    $('lobby').hidden = false;
    $('lobbyForm').hidden = false;
    $('lobbyWait').hidden = true;
    $('lobbyErr').textContent = '';
    $('lobbyTitle').textContent = mode === 'create' ? 'Criar sala' : 'Entrar numa sala';
    $('codeField').hidden = mode === 'create';
    $('rehideField').hidden = mode !== 'create';
    $('timerField').hidden = mode !== 'create';
    if (mode === 'create') { $('inRehide').value = $('rehide').value; $('inRehide').dispatchEvent(new Event('change')); }
    $('lobbyGo').textContent = mode === 'create' ? 'Criar sala' : 'Entrar';
    $('lobbyGo').disabled = false;
    try { $('inName').value = localStorage.getItem('io-name') || ''; } catch (e) { /* sem armazenamento */ }
    if (code) $('inCode').value = code;
    (mode === 'join' && !$('inCode').value ? $('inCode') : $('inName')).focus();
  }
  function closeLobby() {
    lobbyOpen = false;
    $('lobby').hidden = true;
    $('mainMenu').hidden = false;
  }

  async function go() {
    const name = $('inName').value.trim();
    try { localStorage.setItem('io-name', name); } catch (e) { /* sem armazenamento */ }
    $('lobbyErr').textContent = '';
    $('titleMsg').textContent = '';
    $('lobbyGo').disabled = true;
    try {
      const data = lobbyMode === 'create'
        ? await api('/api/create', { name, rehide: $('inRehide').value, timer: $('inTimer').value })
        : await api('/api/join', { name, room: $('inCode').value.trim().toUpperCase() });
      $('lobbyForm').hidden = true;
      $('lobbyWait').hidden = false;
      startSession(data.room, data.token, data.view);
    } catch (e) {
      $('lobbyErr').textContent = e.message;
      $('lobbyGo').disabled = false;
    }
  }

  let starting = false;
  let latest = null;
  function lobbyView(v) {
    latest = v;
    $('roomCode').textContent = v.room;
    $('pMe').textContent = v.me.name + ' (você)';
    $('roomRehide').textContent = REHIDE_TXT[v.rehide];
    $('roomTimer').textContent = v.timer ? v.timer + ' segundos' : 'sem limite';
    const foeHere = v.foe && !v.foe.left;
    $('pFoe').textContent = foeHere ? v.foe.name + ' entrou!' : 'Aguardando adversário...';
    $('pFoeRow').classList.toggle('waiting', !foeHere);
    $('lobbyHint').textContent = foeHere ? 'Abrindo o campo de batalha...' : 'Mande o código ou o link para quem vai jogar com você.';
    if (foeHere && !starting) {
      starting = true;
      setTimeout(() => {
        starting = false;
        if (!session) return;
        closeLobby();
        window.Game.enterOnline(latest);
      }, 900);
    }
  }

  $('btnCreate').addEventListener('click', () => openLobby('create'));
  $('btnJoinOpen').addEventListener('click', () => openLobby('join'));
  $('lobbyBack').addEventListener('click', closeLobby);
  $('lobbyGo').addEventListener('click', go);
  [$('inName'), $('inCode')].forEach((el) => el.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }));
  $('inCode').addEventListener('input', () => { $('inCode').value = $('inCode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  $('lobbyCancel').addEventListener('click', () => { window.Net.leave(); closeLobby(); });
  $('btnCopy').addEventListener('click', async () => {
    const link = location.origin + location.pathname + '?sala=' + (session ? session.room : '');
    const msg = 'Venha jogar Impérios Ocultos comigo: ' + link;
    // No celular abre o compartilhar do sistema (WhatsApp etc.); no computador copia a mensagem.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ text: msg }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(msg); $('btnCopy').textContent = 'Convite copiado!'; }
    catch (e) { $('btnCopy').textContent = msg; }
    setTimeout(() => { $('btnCopy').textContent = 'Copiar link do convite'; }, 2200);
  });

  // Fechou a aba (ou recarregou): avisa o servidor na hora para o rival não ficar esperando.
  window.addEventListener('pagehide', () => {
    if (!session) return;
    const body = JSON.stringify({ room: session.room, token: session.token });
    try { navigator.sendBeacon('/api/away', new Blob([body], { type: 'application/json' })); } catch (e) { /* sem beacon */ }
  });

  // Link de convite (?sala=CÓDIGO) ou volta para a sala depois de recarregar a página.
  const invite = new URLSearchParams(location.search).get('sala');
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(STORE) || 'null'); } catch (e) { saved = null; }
  if (saved && saved.room && saved.token) {
    api('/api/state?room=' + encodeURIComponent(saved.room) + '&token=' + encodeURIComponent(saved.token) + '&v=-1')
      .then((data) => {
        const v = data.view;
        if (v.foe && !v.foe.left) {
          session = { room: saved.room, token: saved.token, version: 0 };
          window.Game.enterOnline(v);
          receive(v);
          poll(session);
        } else {
          openLobby('create');
          $('lobbyForm').hidden = true;
          $('lobbyWait').hidden = false;
          startSession(saved.room, saved.token, v);
        }
      })
      .catch(() => { forget(); if (invite) openLobby('join', invite.toUpperCase()); });
  } else if (invite) {
    openLobby('join', invite.toUpperCase().slice(0, 4));
  }
})();
