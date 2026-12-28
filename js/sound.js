/* All sound is generated: engine, sea, hooter, clicks. Nothing plays until the visitor picks sound. */
export const sound = (() => {
  let ctx, on = false, master, engine, engGain, engLP, seaGain;
  const noise = (len, fn) => { const b = ctx.createBuffer(1, len * ctx.sampleRate | 0, ctx.sampleRate), d = b.getChannelData(0); fn(d, ctx.sampleRate); return b; };
  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp).connect(ctx.destination);
    /* engine: eight slightly uneven putts, looped; the playback rate is the revs */
    const putts = noise(.64, (d, sr) => { const n = 8, step = d.length / n; let lp = 0;
      for (let k = 0; k < n; k++) { const amp = .8 + Math.random() * .3, f = 62 + Math.random() * 6, o = Math.round(k * step + (k % 2 ? sr * .003 : 0));
        for (let i = 0; i < step && o + i < d.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * .25;
          d[o + i] += amp * (Math.sin(6.283 * f * t) * Math.exp(-t * 38) + lp * .7 * Math.exp(-t * 60)) * Math.min(1, i / 40); } } });
    engine = ctx.createBufferSource(); engine.buffer = putts; engine.loop = true;
    engLP = ctx.createBiquadFilter(); engLP.type = 'lowpass'; engLP.frequency.value = 500;
    engGain = ctx.createGain(); engGain.gain.value = 0; engine.connect(engLP).connect(engGain).connect(master); engine.start();
    /* sea */
    const sea = ctx.createBufferSource(); sea.buffer = noise(6, d => { let l = 0; const fade = d.length * .1 | 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3; } for (let i = 0; i < fade; i++) { const k = i / fade; d[d.length - fade + i] = d[d.length - fade + i] * (1 - k) + d[i] * k; } });
    sea.loop = true; sea.loopStart = .6; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    seaGain = ctx.createGain(); seaGain.gain.value = .14; const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .11; lg.gain.value = .07; lfo.connect(lg).connect(seaGain.gain); lfo.start();
    sea.connect(lp).connect(seaGain).connect(master); sea.start();
  }
  function set(v) {
    on = v; if (on && !ctx) try { init(); } catch (_) { on = false; return on; }
    if (ctx) { if (on) ctx.resume(); master.gain.setTargetAtTime(on ? .8 : 0, ctx.currentTime, .2); }
    return on;
  }
  document.addEventListener('visibilitychange', () => { if (ctx && on) master.gain.setTargetAtTime(document.hidden ? 0 : .8, ctx.currentTime, .15); });
  function rev(speed, running) {           // speed 0..1
    if (!ctx || !on) return; const t = ctx.currentTime;
    engine.playbackRate.setTargetAtTime(.95 + speed * 1.7, t, .12); engLP.frequency.setTargetAtTime(420 + speed * 1300, t, .12);
    engGain.gain.setTargetAtTime(running ? .2 + speed * .22 : .09, t, .25);
  }
  function hoot() {
    if (!ctx || !on) return; const t = ctx.currentTime, g = ctx.createGain(), bp = ctx.createBiquadFilter(), p = .97 + Math.random() * .06;
    bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = .8; g.gain.value = 0;
    for (const [s, len] of [[0, .1], [.16, .26]]) { g.gain.setTargetAtTime(.32, t + s, .006); g.gain.setTargetAtTime(0, t + s + len, .015); }
    for (const f of [415, 523]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * p; o.connect(bp); o.start(t); o.stop(t + .6); }
    bp.connect(g).connect(master);
  }
  let last = 0;
  function tick() {                        // indicator relay click
    if (!ctx || !on || performance.now() - last < 90) return; last = performance.now();
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = noise(.03, (d, sr) => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / sr * 260); });
    s.playbackRate.value = .8 + Math.random() * .4; g.gain.value = .22; s.connect(g).connect(master); s.start();
  }
  return { set, rev, hoot, tick, get on() { return on; }, get ctx() { return ctx; } };
})();
