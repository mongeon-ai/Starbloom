'use strict';
/* =========================================================================
   STARBLOOM — background music. An original piece played live by a small
   synth: warm pads, harp, bamboo flute, singing bowls and a soft night breeze.
   No audio files. Everything is in C major so the game's chimes fit on top.
   ========================================================================= */
const Music = (() => {
  const BEAT = 60 / 52, SEG = BEAT * 8;           // one chord lasts 8 slow beats
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* chord: low note, pad notes, harp notes */
  const CH = {
    C:  { bass: 36, pad: [48, 55, 62, 64], harp: [60, 64, 67, 69, 72, 74, 76] },
    Am: { bass: 45, pad: [45, 52, 55, 60], harp: [57, 60, 64, 67, 69, 72, 76] },
    F:  { bass: 41, pad: [41, 48, 57, 64], harp: [57, 60, 64, 65, 69, 72, 76] },
    G:  { bass: 43, pad: [43, 50, 57, 60], harp: [55, 60, 62, 67, 69, 74, 79] },
    Dm: { bass: 38, pad: [50, 57, 60, 64], harp: [57, 60, 62, 64, 69, 72, 74] },
    CE: { bass: 40, pad: [40, 55, 60, 62], harp: [55, 60, 64, 67, 72, 74, 76] },
  };
  const PROG = { A: ['C', 'Am', 'F', 'G'], B: ['Dm', 'F', 'CE', 'G'] };
  /* melody for each chord: [beat, note, length in beats] */
  const TUNE = {
    A: [[[0, 76, 3], [3, 74, 1], [4, 72, 3.5]],
        [[0, 67, 2], [2, 69, 1], [3, 72, 4.3]],
        [[0, 74, 2], [2, 76, 1], [3, 79, 1], [4, 76, 3.4]],
        [[0, 74, 6]]],
    B: [[[1, 69, 1], [2, 72, 1], [3, 74, 4.2]],
        [[0, 76, 2], [2, 74, 1], [3, 72, 1], [4, 69, 3.5]],
        [[0, 67, 1.5], [1.5, 69, .5], [2, 72, 2], [4, 76, 3.5]],
        [[0, 74, 2], [2, 72, 1], [3, 67, 4.6]]],
  };
  /* The whole piece: 8 sections of about 37 seconds, then around again. */
  const FORM = [
    { p: 'A', bowl: 1 },
    { p: 'A', harp: .75 },
    { p: 'A', harp: .5, flute: 1 },
    { p: 'B', harp: .5, flute: 1 },
    { p: 'A', bowl: 1, bells: 1 },
    { p: 'B', harp: .35, koto: 1, bells: .4 },
    { p: 'A', harp: .8, flute: .8, bells: .4 },
    { p: 'B', bowl: 1, harp: .35 },
  ];

  /* ---------- the instruments, on any audio context (live or offline) ---------- */
  function build(c) {
    const out = c.createGain(); out.gain.setValueAtTime(0, c.currentTime);
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -14; limit.knee.value = 10; limit.ratio.value = 4; limit.attack.value = .02; limit.release.value = .4;
    const mix = c.createGain(); mix.connect(limit); limit.connect(out);
    /* a big soft hall */
    const len = Math.floor(c.sampleRate * 4.2), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len, k = .55 * (1 - t) + .04;   // the tail gets darker as it fades
        lp += k * ((Math.random() * 2 - 1) - lp);
        d[i] = lp * Math.pow(1 - t, 2.6) * Math.min(1, i / (c.sampleRate * .015));
      }
    }
    const hall = c.createConvolver(); hall.buffer = ir;
    const wet = c.createGain(); wet.gain.value = .9; hall.connect(wet); wet.connect(mix);

    /* one voice = some oscillators into one envelope; cleaned up when it ends */
    function voice(t, end, v, env, parts, o = {}) {
      const g = c.createGain(); env(g.gain, v);
      let node = g, extra = [];
      if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = .3; if (o.lpEnv) o.lpEnv(f.frequency); g.connect(f); node = f; extra.push(f); }
      if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = o.pan; node.connect(p); node = p; extra.push(p); }
      if (o.dry !== 0) { const d = c.createGain(); d.gain.value = o.dry == null ? 1 : o.dry; node.connect(d); d.connect(mix); extra.push(d); }
      const s = c.createGain(); s.gain.value = o.send == null ? .5 : o.send; node.connect(s); s.connect(hall); extra.push(s);
      let left = parts.length;
      parts.forEach(([type, fr, amp, det]) => {
        const os = c.createOscillator(); os.type = type; os.frequency.value = fr; if (det) os.detune.value = det;
        if (o.vib) o.vib(os.detune);
        const a = c.createGain(); a.gain.value = amp; os.connect(a); a.connect(g);
        os.start(t); os.stop(end);
        os.onended = () => { os.disconnect(); a.disconnect(); if (--left === 0) { g.disconnect(); extra.forEach(x => x.disconnect()); if (o.done) o.done(); } };
      });
    }
    const pluck = (t, d) => (g, v) => { g.setValueAtTime(0, t); g.linearRampToValueAtTime(v, t + .008); g.exponentialRampToValueAtTime(.0001, t + d); g.linearRampToValueAtTime(0, t + d + .04); };

    const I = {
      pad(t, m, i) {
        const d = SEG + 4.5, f = hz(m);
        voice(t, t + d + .1, .032, (g, v) => {
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(v, t + 4); g.setValueAtTime(v, t + SEG - .5); g.linearRampToValueAtTime(0, t + d);
        }, [['triangle', f, .7, -5], ['triangle', f, .7, 5], ['sine', f * 2, .16, 3]],
        { lp: 650, lpEnv: q => { q.setValueAtTime(450, t); q.linearRampToValueAtTime(1100, t + SEG * .55); q.linearRampToValueAtTime(450, t + d); }, pan: [-.45, .3, -.2, .5][i % 4], send: .55, dry: .8 });
      },
      bass(t, m) {
        const d = SEG + 1.5, f = hz(m);
        voice(t, t + d + .1, .07, (g, v) => { g.setValueAtTime(0, t); g.linearRampToValueAtTime(v, t + 1.6); g.linearRampToValueAtTime(v * .6, t + SEG - 1); g.linearRampToValueAtTime(0, t + d); },
          [['sine', f, 1], ['sine', f * 2, .35]], { send: .1 });
      },
      harp(t, m, v, pan) {
        const f = hz(m);
        voice(t, t + 3.1, .06 * v, pluck(t, 3), [['sine', f, 1], ['triangle', f * 2, .16], ['sine', f * 3, .06]], { lp: 2600, pan, send: .6, dry: .7 });
      },
      koto(t, m, d) {
        const f = hz(m);
        voice(t, t + d + 2.1, .075, pluck(t, d + 2), [['triangle', f, .8], ['sine', f * 2, .25], ['sine', f * 4.01, .05]],
          { lp: 2200, lpEnv: q => { q.setValueAtTime(3000, t); q.exponentialRampToValueAtTime(700, t + 1.2); }, send: .6, dry: .7,
            vib: p => { p.setValueAtTime(-35, t); p.linearRampToValueAtTime(0, t + .12); } });
      },
      flute(t, m, d, v) {
        const f = hz(m), end = t + d + .5;
        const lfo = c.createOscillator(), depth = c.createGain(); lfo.frequency.value = 4.6;
        depth.gain.setValueAtTime(0, t); depth.gain.setValueAtTime(0, t + .5); depth.gain.linearRampToValueAtTime(9, t + 1.5);
        lfo.connect(depth); lfo.start(t); lfo.stop(end + .1);
        const at = Math.min(.28, d * .4);
        voice(t, end + .1, .05 * v, (g, x) => {
          g.setValueAtTime(0, t); g.linearRampToValueAtTime(x, t + at); g.linearRampToValueAtTime(x * .75, t + Math.max(at + .02, d - .15)); g.linearRampToValueAtTime(0, end);
        }, [['sine', f, 1], ['sine', f * 2, .13], ['triangle', f, .12]],
        { lp: 2400, pan: .12, send: .75, dry: .55, vib: p => { p.setValueAtTime(-22, t); p.linearRampToValueAtTime(0, t + .22); depth.connect(p); },
          done: () => { lfo.disconnect(); depth.disconnect(); } });
      },
      bell(t, m, v) {
        const f = hz(m);
        voice(t, t + 5.1, .016 * v, pluck(t, 5), [['sine', f, 1], ['sine', f * 2.76, .22], ['sine', f * 5.4, .06]], { pan: rnd(-.7, .7), send: 1, dry: .25 });
      },
      bowl(t) {
        voice(t, t + 11.1, .075, (g, v) => { g.setValueAtTime(0, t); g.linearRampToValueAtTime(v, t + .06); g.exponentialRampToValueAtTime(.0001, t + 11); g.linearRampToValueAtTime(0, t + 11.05); },
          [['sine', 130.81, .8], ['sine', 131.45, .6], ['sine', 261.63 * 1.5, .32], ['sine', 393.4, .24], ['sine', 783.99, .07]], { send: .7, dry: .6 });
      },
    };

    /* night breeze: looped noise through a slowly wandering filter */
    (() => {
      const n = Math.floor(c.sampleRate * 8), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), fade = Math.floor(c.sampleRate * .5);
      const raw = new Float32Array(n + fade); let lp = 0;
      for (let i = 0; i < n + fade; i++) { lp += .12 * ((Math.random() * 2 - 1) - lp); raw[i] = lp; }
      for (let i = 0; i < n; i++) { const k = i / fade; d[i] = i < fade ? raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k) : raw[i]; } // seamless loop
      const src = c.createBufferSource(); src.buffer = b; src.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 480; bp.Q.value = .6;
      const g = c.createGain(); g.gain.value = .03;
      const lfo = (hzv, amt, target) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = hzv; a.gain.value = amt; o.connect(a); a.connect(target); o.start(); };
      lfo(.071, 190, bp.frequency); lfo(.107, .016, g.gain);
      src.connect(bp); bp.connect(g); g.connect(mix); src.start();
    })();

    /* write one chord's worth of music, starting at time t */
    function segment(n, t) {
      const sec = FORM[Math.floor(n / 4) % FORM.length], k = n % 4, ch = CH[PROG[sec.p][k]];
      const hum = () => rnd(0, .03);
      ch.pad.forEach((m, i) => I.pad(t, m, i));
      I.bass(t, ch.bass);
      if (sec.bowl && k % 2 === 0) I.bowl(t);
      if (sec.harp) {
        /* a rising, then falling ripple; notes drop out at random so it never repeats exactly */
        const path = [0, 2, 3, 4, 5, 4, 6, 5, 4, 3, 2, 4, 3, 2, 1, 2];
        path.forEach((p, i) => {
          if (i && Math.random() > sec.harp) return;
          I.harp(t + i * BEAT / 2 + hum(), ch.harp[p], (i % 4 ? .7 : 1) * rnd(.75, 1), -.35 + p * .1);
        });
      }
      if (sec.flute) TUNE[sec.p][k].forEach(([b, m, d]) => I.flute(t + b * BEAT + hum(), m, d * BEAT, sec.flute));
      if (sec.koto) TUNE[sec.p][k].forEach(([b, m, d]) => I.koto(t + b * BEAT + hum(), m, d * BEAT));
      if (sec.bells) for (let i = 0; i < 3; i++) if (Math.random() < sec.bells) {
        const list = [84, 86, 88, 91, 93]; I.bell(t + Math.floor(rnd(1, 15)) * BEAT / 2 + hum(), list[Math.floor(rnd(0, list.length))], rnd(.7, 1));
      }
    }
    return { out, segment };
  }

  /* ---------- recorded playback, for TVs too weak to play it live ---------- */
  let tape = null, tapeUrl = '', tapeSrc = '', tapeGoal = 0, tapeTimer = 0, tapeFails = 0, tapeWait = 0, tapeLoading = false;
  function tapeFailed() {
    clearInterval(tapeTimer); tape = null; tapeGoal = 0; tapeLoading = false;
    tapeWait = Date.now() + [2000, 10000, 30000][Math.min(tapeFails++, 2)]; // try again later, less and less often
  }
  function tapeTo(v) {
    if (!tape) {
      if (!v || tapeLoading || Date.now() < tapeWait) return;
      if (!tapeUrl) { // fetch the whole piece first, so it never stops to load
        tapeLoading = true; const src = tapeSrc = Theme.music() || 'audio/starbloom.mp3';
        fetch(src).then(r => r.ok ? r.blob() : Promise.reject(r.status))
          .then(b => { if (src !== (Theme.music() || 'audio/starbloom.mp3')) { tapeLoading = false; return; } tapeUrl = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })); tapeLoading = false; sync(); }).catch(tapeFailed);
        return;
      }
      const el = tape = new Audio(); el.loop = true; el.volume = 0;
      el.onerror = () => { if (tape === el) tapeFailed(); };
      el.onplaying = () => { tapeFails = 0; };
      el.src = tapeUrl;
    }
    if (v && tape.paused) { const p = tape.play(); if (p && p.catch) p.catch(() => {}); } // a blocked start is tried again
    if (tapeGoal === v) return;
    tapeGoal = v; clearInterval(tapeTimer);
    const el = tape, step = (v - el.volume) / 8; let n = 0;
    tapeTimer = setInterval(() => {
      if (++n >= 8) { el.volume = v; clearInterval(tapeTimer); if (!v) el.pause(); } else el.volume = Math.max(0, Math.min(1, el.volume + step));
    }, 120);
  }

  /* ---------- live playback ---------- */
  const NAMES = ['Off', 'Soft', 'Full'], VOL = [0, .28, .62];
  let eng = null, seg = 0, next = 0, joined = false, cut = 0;
  /* Phones stay quiet by default so the music comes from the TV or tablet. Each role remembers its own choice. */
  const role = () => {
    const small = Math.min(screen.width, screen.height) < 600 && Math.max(screen.width, screen.height) < 950;
    return small || String(app.mode || '').startsWith('phone') ? 'phone' : 'main';
  };
  const key = () => 'starbloom-music-' + role();
  const level = () => { const v = store.get(key(), null); return v === 0 || v === 1 || v === 2 ? v : role() === 'phone' ? 0 : 2; };
  const saved = () => app.tv ? (app.tvMusic || 0) : level();
  const hiddenNow = () => document.visibilityState === 'hidden' && !String(app.mode || '').startsWith('host'); // a cast TV tab may be in the background

  function sync() {
    const c = Sound.ctx; if (!c) return;
    const want = hiddenNow() || Cast.audio() ? 0 : saved(); // while casting, the TV page plays it
    const onTape = Gfx.tv() || !!Theme.music(); // if the recording cannot play, a TV stays quiet rather than choppy; a theme brings its own recording
    tapeTo(onTape && c.state === 'running' ? VOL[want] : 0);
    const lv = onTape ? 0 : want;
    if (!lv) {
      if (eng && joined && !cut) {
        fade(0, hiddenNow() ? .15 : .5);
        cut = setTimeout(() => { eng.out.disconnect(); joined = false; cut = 0; }, 2500); // silent music costs nothing
      }
      return;
    }
    if (c.state !== 'running') return; // waits for the first tap
    clearTimeout(cut); cut = 0;
    if (!eng) eng = build(c);
    if (!joined) { eng.out.connect(c.destination); joined = true; }
    fade(VOL[lv], 1.2);
    if (next < c.currentTime) next = c.currentTime + .1;
    while (next < c.currentTime + 2.5) { eng.segment(seg++, next); next += SEG; }
  }
  /* a new theme may bring its own recording: drop the old one, then play again */
  function retheme() {
    if (tape) { tape.pause(); tape = null; } clearInterval(tapeTimer); tapeGoal = 0; tapeFails = 0; tapeWait = 0;
    if (tapeUrl) URL.revokeObjectURL(tapeUrl); tapeUrl = ''; tapeSrc = ''; tapeLoading = false;
    sync();
  }
  let goal = -1;
  function fade(v, speed) {
    if (goal === v) return; goal = v;
    eng.out.gain.setTargetAtTime(v, Sound.ctx.currentTime, speed); // starts from wherever the volume is now
  }
  function set(v) { store.set(key(), v); if (v) store.set(key() + '-last', v); sync(); refresh(); Cast.push(); }

  /* Browsers stay silent until the first tap. If that tap is the music button, start the music instead of switching it off. */
  let wasOn = false;
  document.addEventListener('click', () => { wasOn = Sound.ctx && Sound.ctx.state === 'running' && ((joined && !cut) || (Gfx.tv() && (tape ? !tape.paused && !!tapeGoal : tapeFails > 0))); }, true);
  function toggle() {
    if (level() && !wasOn && !Cast.audio()) return sync();
    set(level() ? 0 : store.get(key() + '-last', 2) === 1 ? 1 : 2);
  }
  setInterval(sync, 400); // keeps the notes coming, and follows changes such as joining a TV game

  /* ---------- button ---------- */
  const ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>';
  const icon = () => ICON + (level() ? '' : '<path d="M3 3l18 18"/>') + '</svg>';
  const title = () => level() ? 'Turn music off' : 'Turn music on';
  const btn = (cls = 'iconbtn') => `<button class="${cls} musicbtn" data-act="music" title="${title()}" aria-label="${title()}">${icon()}</button>`;
  function refresh() { $$('.musicbtn').forEach(b => { b.innerHTML = icon(); b.title = title(); b.setAttribute('aria-label', title()); }); }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Sound.ctx && Sound.ctx.state !== 'running') Sound.ctx.resume().catch(() => {}); sync(); });

  return {
    sync, saved, btn, build, retheme, SEG, FORM, label: () => NAMES[level()],
    toggle, cycle: () => set((level() + 2) % 3), // Full → Soft → Off
  };
})();
