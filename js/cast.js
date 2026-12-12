'use strict';
/* =========================================================================
   STARBLOOM — cast to the TV from inside the game (Chrome on a computer).
   Chrome opens a separate TV-only page (?tv=1) and streams it to the TV. This
   page keeps running the room and sends the TV page what to show, so it
   doesn't have to draw the board itself.
   ========================================================================= */
const Cast = (() => {
  const isTV = new URLSearchParams(location.search).has('tv');
  const supported = () => !isTV && typeof PresentationRequest !== 'undefined' && window.isSecureContext && /^http/.test(location.protocol);
  let conn = null, busy = false, tvAudio = false, req = null;
  const on = () => !!conn && /^host/.test(app.mode || '');   // this page's room is on the TV
  const castable = () => /^host/.test(app.mode || '') || (!app.mode && !!$('.screen.title'));

  /* ---------- on the computer ---------- */
  function snapshotMsg() {
    const h = app.host, base = { t: 'sync', music: Music.saved(), sound: Sound.on, lan: app.lanBase, theme: Theme.id };
    if (!h || !/^host/.test(app.mode || '')) return { ...base, mode: 'idle' };
    return {
      ...base, mode: app.mode, code: h.code, limit: h.limit, state: app.mode === 'host' ? app.state : null,
      seats: h.seats.map(x => ({ name: x.name, bot: x.bot, connected: x.connected })),
    };
  }
  function push() { if (conn && conn.state === 'connected') try { conn.send(JSON.stringify(snapshotMsg())); } catch (e) { console.warn('cast send', e); } }
  function redraw() {
    Gfx.apply(); Music.sync();
    if (app.mode === 'host' && app.state) renderGame(); else if (app.mode === 'host-lobby') renderHostLobby(); else if (!app.mode && $('.screen.title')) showTitle();
  }
  function request() { return req = req || new PresentationRequest([location.origin + location.pathname + '?tv=1']); }
  /* Ask Chrome to start looking for TVs early, so they are listed by the time Cast is pressed. */
  let avail = null;
  function warm() {
    if (!supported()) return;
    try { request().getAvailability().then(a => { avail = a; }).catch(() => {}); } catch { }
  }
  async function helpModal() {
    const lan = isLocalHost() ? (app.lanBase || await findLanBase()) : location.origin;
    openModal(`<div class="modal rules"><button class="x" data-act="closeModal">✕</button><h2>Chrome found no TV</h2>
      <p><b>Best picture:</b> open your TV’s own web browser and go to <b>${esc(lan ? lan.split('//')[1] + location.pathname : 'this computer’s Wi-Fi address')}</b>. Then choose <b>Host on the TV</b>. Nothing is streamed, so it’s smoother.</p>
      <p><b>To try casting again:</b></p>
      <ul><li>Put this computer and the TV on the same Wi-Fi (not a guest network, no VPN).</li><li>Stop any other casting to the TV.</li><li>Close Chrome completely, open it again, wait 10 seconds, then press Cast to TV.</li></ul></div>`, { kind: 'rules' });
  }
  async function start() {
    if (conn) return stop();
    if (busy || !supported() || !castable()) return;
    busy = true;
    let c;
    try {
      request();
      const p = req.start();                 // must happen right inside the tap
      c = await p;
    } catch (e) {
      busy = false;
      if (e.name === 'NotAllowedError' || e.name === 'AbortError') return;        // the person closed Chrome's list
      if (e.name === 'NotFoundError') { helpModal(); return; }
      toast('Casting couldn’t start. Try Chrome’s ⋮ menu → Cast', 'err');
      console.warn('cast', e); return;
    }
    busy = false;
    if (!castable()) { try { if (c.state === 'connecting') c.onconnect = () => c.terminate(); c.terminate(); } catch { } return; } // moved on while choosing a TV
    attach(c);
  }
  function attach(c) {
    conn = c; tvAudio = false;
    const ended = () => { if (conn !== c) return; conn = null; tvAudio = false; toast('Casting ended'); redraw(); };
    c.onconnect = () => { if (conn === c) push(); };
    c.onclose = ended; c.onterminate = ended;
    c.onmessage = e => {
      if (conn !== c) return;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'hello') push();
      else if (m.t === 'audio') { tvAudio = !!m.ok; Music.sync(); }
    };
    if (c.state === 'closed' || c.state === 'terminated') return ended();
    if (c.state === 'connected') push();
    if (!app.mode) hostStart();              // casting from the menu opens a room
    redraw();
  }
  function stop() { const c = conn; if (!c) return;
    if (c.state === 'connecting') c.onconnect = () => { try { c.terminate(); } catch { } };
    try { c.terminate(); } catch { } if (conn === c) { conn = null; tvAudio = false; redraw(); } }

  const ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5"/><path d="M3 12a8 8 0 0 1 8 8M3 16a4 4 0 0 1 4 4M3 20h.01"/></svg>';
  const label = () => conn ? 'Stop casting' : 'Cast to TV';
  const btn = () => supported() && castable() ? `<button class="iconbtn" data-act="cast" title="${label()}" aria-label="${label()}">${ICON}</button>` : '';

  /* What the computer shows while the board is on the TV. */
  function panelHTML() {
    const s = app.state, p = s.players[s.current], over = s.phase === 'over';
    return `<div class="screen casting"><div class="screen-tools">${fsBtnHTML()}${Music.btn()}<button class="iconbtn" data-act="menu" title="Menu">☰</button></div>
      <div class="glass castbox"><div class="castic">${ICON}</div><h2>Playing on the TV</h2>
        <p>Room <b>${esc(app.host.code || '')}</b> · Round ${s.round}${Engine.goal(s) !== Engine.WIN_POINTS ? ` · ${Engine.goal(s)} ★ to win` : ''} · ${over ? 'game over' : `${esc(p.name)}’s turn`}</p>
        <p class="hint">Leave this window open. It runs the game.</p>
        <div class="row">${over ? '<button class="btn gold" data-act="rematch">Rematch</button>' : ''}<button class="btn" data-act="cast">Stop casting</button></div></div></div>`;
  }

  /* ---------- on the TV ---------- */
  const links = new Set(); let lobby = '';
  function receive(m) {
    if (!m || m.t !== 'sync') return;
    app.tvMusic = m.music; app.lanBase = m.lan; Sound.on = m.sound;
    if (m.theme && Theme.follow(m.theme)) { Art.reset(); Music.retheme(); if (!app.mode) idle(); }
    if (m.mode === 'idle') { if (app.mode || !$('.tvwait')) idle(); return; }
    const h = { peer: null, code: m.code, limit: m.limit === undefined ? null : m.limit, seats: m.seats, conns: new Map(), started: m.mode === 'host', status: 'ready' };
    if (m.mode === 'host' && m.state) {
      if (app.mode !== 'host') { resetView(); app.mode = 'host'; }
      app.host = h; setState(m.state);
    } else {
      const sig = JSON.stringify([m.code, m.seats, m.lan, m.limit]);
      if (app.mode === 'host-lobby' && sig === lobby) { app.host = h; Music.sync(); return; }
      lobby = sig;
      if (app.mode === 'host') resetView();
      app.mode = 'host-lobby'; app.host = h; Gfx.apply(); renderHostLobby();
    }
    Music.sync();
  }
  function idle(msg = 'Getting the garden ready…') {
    resetView(); app.mode = null; app.host = null; app.tvMusic = 0;
    $('#app').innerHTML = `<div class="screen title tvwait"><div class="logo-wrap"><h1 class="logo">${Theme.logo()}</h1><p class="tagline">${Theme.t.tagline}</p></div><p class="hint">${esc(msg)}</p></div>`;
    Gfx.apply(); Music.sync();
  }
  function bootTV() {
    app.tv = true; document.documentElement.classList.add('tv-view');
    idle(); keepAwake(); Sound.unlock();
    /* tell the computer whether this page can make sound; if not, the computer plays it */
    let told = null;
    const send = m => links.forEach(c => { if (c.state === 'connected') try { c.send(JSON.stringify(m)); } catch { } });
    setInterval(() => {
      const ok = !!Sound.ctx && Sound.ctx.state === 'running';
      if (!ok) Sound.unlock();
      if (ok !== told && links.size) { told = ok; send({ t: 'audio', ok }); }
    }, 2000);
    const rc = navigator.presentation && navigator.presentation.receiver;
    if (!rc) { idle('This page is opened by the game’s Cast button.'); return; }
    const link = c => {
      links.add(c); told = null;
      const drop = () => { links.delete(c); if (!links.size) idle('Casting ended'); };
      c.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } receive(m); };
      c.onclose = drop; c.onterminate = drop;
      const hello = () => { try { c.send(JSON.stringify({ t: 'hello' })); } catch { } };
      if (c.state === 'connected') hello(); else c.onconnect = hello;
    };
    rc.connectionList.then(list => { list.connections.forEach(link); list.onconnectionavailable = e => link(e.connection); });
  }
  return { isTV, supported, warm, helpModal, on, push, start, stop, btn, panelHTML, bootTV, receive, label, audio: () => on() && tvAudio };
})();
