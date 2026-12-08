// Monsoon Derby — synthesized sound effects (WebAudio only, no files).
// Every sound is built from oscillators and filtered noise at play time.

(function (global) {
  "use strict";

  var ctx = null;
  var master = null;
  var enabled = true;

  function ensureCtx() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return ctx;
  }

  // Unlock audio on the first user gesture (browsers require it).
  function unlock() {
    ensureCtx();
  }
  if (typeof document !== "undefined") {
    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });
  }

  function tone(freq, dur, type, vol, slideTo) {
    var c = ensureCtx();
    if (!c || !enabled) return;
    var t0 = c.currentTime;
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.25, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq) {
    var c = ensureCtx();
    if (!c || !enabled) return;
    var t0 = c.currentTime;
    var len = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource();
    src.buffer = buf;
    var filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq || 1200;
    filter.Q.value = 0.8;
    var g = c.createGain();
    g.gain.setValueAtTime(vol || 0.3, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  // Short low thump when a foot meets the ball.
  function kick(power) {
    var p = Math.min(1, Math.max(0.15, power || 0.5));
    tone(150, 0.12, "sine", 0.45 * p, 55);
    noiseBurst(0.06, 0.2 * p, 900);
  }

  // Two-tone referee whistle: one blast, or a long blast for full time.
  function whistle(longBlast) {
    var c = ensureCtx();
    if (!c || !enabled) return;
    var blast = function (start, dur) {
      var t0 = c.currentTime + start;
      var osc = c.createOscillator();
      var g = c.createGain();
      var lfo = c.createOscillator();
      var lfoGain = c.createGain();
      osc.type = "square";
      osc.frequency.value = 2350;
      lfo.type = "sine";
      lfo.frequency.value = 28;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.02);
      g.gain.setValueAtTime(0.16, t0 + dur - 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.02);
    };
    if (longBlast) {
      blast(0, 0.5);
      blast(0.6, 0.5);
      blast(1.2, 0.9);
    } else {
      blast(0, 0.35);
    }
  }

  // Rising crowd cheer with a noise swell when a goal goes in.
  function goalCheer() {
    noiseBurst(1.6, 0.5, 1000);
    tone(523, 0.5, "triangle", 0.12);
    tone(659, 0.5, "triangle", 0.12);
    tone(784, 0.9, "triangle", 0.16);
    tone(1047, 1.1, "triangle", 0.1);
  }

  // Soft tick for menu / kickoff.
  function click() {
    tone(880, 0.07, "triangle", 0.15);
  }

  global.MD_AUDIO = {
    kick: kick,
    whistle: whistle,
    goalCheer: goalCheer,
    click: click,
    unlock: unlock,
    setEnabled: function (v) {
      enabled = !!v;
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
