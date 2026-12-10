'use strict';
/* =========================================================================
   STARBLOOM — backup connection. When Wi-Fi keeps phones from reaching each
   other, messages go through relay.php on our own site, as plain https.
   A link here looks like a PeerJS connection: open, send, close, on.
   ========================================================================= */
const Relay = (() => {
  const HOME = 'https://studiomoribond.com/Starbloom/relay.php';
  const url = /(^|\.)studiomoribond\.com$/.test(location.hostname) ? '/Starbloom/relay.php' : HOME;
  const rid = () => Array.from({ length: 22 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 62)]).join('');
  let mem = null;
  function key() {
    if (mem) return mem;
    let k = store.get('starbloom-rk', null);
    if (typeof k !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(k)) { k = rid(); store.set('starbloom-rk', k); }
    return mem = k;
  }

  async function call(body) {
    const ctl = typeof AbortController === 'undefined' ? null : new AbortController();
    const timer = ctl && setTimeout(() => ctl.abort(), 9000);
    try {
      const r = await fetch(url, { method: 'POST', body: JSON.stringify(body), cache: 'no-store', credentials: 'omit', signal: ctl ? ctl.signal : undefined });
      const j = await r.json();
      if (!j || typeof j !== 'object') throw new Error('relay');
      return j;
    } finally { clearTimeout(timer); }
  }

  /* one end of a link */
  function makeLink(poke) {
    const ev = {}, L = {
      relay: true, open: false, out: [], seq: 0, ack: 0,
      on(n, f) { (ev[n] = ev[n] || []).push(f); },
      emit(n, x) { (ev[n] || []).forEach(f => f(x)); },
      send(m) {
        if (!L.open) return;
        /* only the newest full picture of the game matters, so older ones still waiting are skipped */
        if (m && m.t === 'sync') L.out = L.out.filter(x => x.sent || x.t !== 'sync');
        L.out.push({ n: 0, t: m.t, m: JSON.stringify(m), sent: false }); poke();
      },
      /* number a message only when it first leaves, so skipped ones leave no gap */
      batch() { return L.out.slice(0, 20).map(x => { if (!x.sent) { x.sent = true; x.n = ++L.seq; } return [x.n, x.m]; }); },
      take(res) {
        L.out = L.out.filter(x => !x.sent || x.n > res.got);
        for (const [n, m] of res.msgs || []) if (n === L.ack + 1) { L.ack = n; if (L.open) { let v; try { v = JSON.parse(m); } catch (e) { continue; } L.emit('data', v); } }
      },
      end() { if (!L.open) return; L.open = false; L.emit('close'); },
    };
    return L;
  }
  /* a repeating exchange that never overlaps itself; poke() asks for one right away */
  function loop(step, wait) {
    let timer = 0, busy = false, again = false, dead = false;
    async function run() {
      clearTimeout(timer); if (dead) return;
      if (busy) { again = true; return; }
      busy = true; again = false;
      try { await step(); } catch (e) { }
      busy = false; if (dead) return;
      clearTimeout(timer); timer = setTimeout(run, again ? 150 : wait());
    }
    return { poke: () => { if (busy) again = true; else { clearTimeout(timer); timer = setTimeout(run, 30); } }, stop() { dead = true; clearTimeout(timer); }, run };
  }

  /* the phone or TV that runs the room */
  function host(room, o) {
    const boot = rid(), links = new Map(), gone = new Set(); let drop = [], fails = 0, up = false, last = Date.now(), dead = false;
    const lp = loop(async () => {
      const conns = {}; links.forEach((L, id) => { conns[id] = { ack: L.ack, send: L.batch() }; });
      const dropping = drop.slice();
      let r; try { r = await call({ op: 'host', room, key: key(), boot, new: up ? 0 : 1, conns, drop: dropping }); } catch (e) { fails = Math.min(98, fails + 1); throw e; }
      if (dead) return;
      if (r.err === 'taken') { dead = true; lp.stop(); links.forEach(L => L.end()); links.clear(); o.taken && o.taken(); return; }
      if (r.err || !r.conns) { fails = Math.min(98, fails + 1); return; }
      fails = 0; drop = drop.filter(x => !dropping.includes(x));
      if (!up) { up = true; o.open && o.open(); }
      const list = r.conns || {};
      Object.keys(list).forEach(id => {
        let L = links.get(id);
        if (!L) {
          if (list[id].gone || gone.has(id)) return;
          L = makeLink(lp.poke); L.open = true; links.set(id, L);
          L.close = () => { if (!L.open) return; L.open = false; L.closing = true; lp.poke(); }; // last messages leave first
          o.conn(L);
        }
        L.take(list[id]);
        if (list[id].gone) { links.delete(id); L.end(); return; }
        if (L.closing && !L.out.length) { links.delete(id); gone.add(id); drop.push(id); lp.poke(); return; }
        if (L.out.length || (list[id].msgs || []).length) { last = Date.now(); lp.poke(); }
      });
      links.forEach((L, id) => { if (!list[id]) { links.delete(id); L.end(); } });
    }, () => {
      if (fails >= 3 && !up) return 60000;               // relay not there: hardly ever ask
      if (fails) return 1200;
      if (links.size) return Date.now() - last > 120000 ? 2000 : 900;
      return 4000;
    });
    lp.run();
    return { get up() { return up && !dead && !fails; }, poke: lp.poke, stop() { if (dead) return; dead = true; lp.stop(); if (up) call({ op: 'host', room, key: key(), boot, bye: 1 }).catch(() => {}); links.forEach(L => { L.open = false; }); links.clear(); } };
  }

  /* a phone that joins */
  function guest(room, o) {
    const id = rid(); let first = true, bad = 0, over = false, last = Date.now();
    const lp = loop(async () => {
      let r; try { r = await call({ op: 'guest', room, id, key: key(), ack: L.ack, send: L.batch(), new: first ? 1 : 0 }); }
      catch (e) { if (++bad >= (L.open ? 4 : 2)) finish('fail'); return; }
      if (over) return;
      if (!r.err && !r.ok) return finish('fail');
      if (r.err) { if ((r.err === 'busy' || r.err === 'storage') && ++bad < 4) return; return finish(r.err); }
      bad = 0;
      if (first) { first = false; L.open = true; L.emit('open'); }
      const n = (r.msgs || []).length; L.take(r);
      if (n || L.out.length) last = Date.now();
      if (n) lp.poke();
    }, () => bad ? 800 : Date.now() - last > 120000 ? 2000 : 900);
    const L = makeLink(lp.poke);
    function finish(why) { if (over) return; over = true; lp.stop(); const was = L.open; L.open = false; if (was) L.emit('close'); else o.fail && o.fail(why); }
    L.close = () => { if (over) return; over = true; lp.stop(); L.open = false; if (!first) call({ op: 'guest', room, id, key: key(), ack: L.ack, send: [], bye: 1 }).catch(() => {}); };
    L.poke = lp.poke;
    lp.run();
    return L;
  }
  return { host, guest, url };
})();
