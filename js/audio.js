/* Synthesized Web Audio sound effects (zero external assets needed) */
window.SoundFX = (function () {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = "sine", vol = 0.14, delay = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    const peakAt = now + Math.min(0.012, duration * 0.4);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, peakAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    setMuted(m) { muted = !!m; },
    isMuted() { return muted; },
    toggle() {
      muted = !muted;
      if (!muted) tone(520, 0.08, "triangle", 0.1);
      return muted;
    },
    click() {
      tone(580, 0.055, "triangle", 0.08, 0, 420);
    },
    move() {
      tone(280, 0.075, "triangle", 0.14, 0, 170);
      tone(190, 0.04, "sine", 0.08, 0.015);
    },
    capture() {
      tone(220, 0.09, "sawtooth", 0.08, 0, 95);
      tone(420, 0.07, "triangle", 0.12, 0.03, 180);
    },
    castle() {
      tone(290, 0.07, "triangle", 0.12, 0, 210);
      tone(370, 0.08, "triangle", 0.12, 0.09, 250);
    },
    check() {
      tone(660, 0.12, "triangle", 0.14, 0);
      tone(520, 0.14, "triangle", 0.13, 0.1);
    },
    king() {
      tone(440, 0.1, "triangle", 0.13, 0);
      tone(554, 0.1, "triangle", 0.13, 0.08);
      tone(659, 0.16, "triangle", 0.14, 0.16);
    },
    dice() {
      for (let i = 0; i < 4; i++) {
        tone(260 + Math.random() * 240, 0.04, "square", 0.045, i * 0.05, 160);
      }
    },
    hop() {
      tone(380, 0.055, "sine", 0.09, 0, 520);
    },
    ladder() {
      const notes = [330, 392, 494, 587, 659];
      notes.forEach((n, i) => tone(n, 0.11, "triangle", 0.11, i * 0.065));
    },
    snake() {
      tone(580, 0.36, "sawtooth", 0.07, 0, 140);
      tone(460, 0.32, "sine", 0.08, 0.04, 110);
    },
    win() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, i) => tone(n, 0.22, "triangle", 0.14, i * 0.1));
    },
    error() {
      tone(180, 0.12, "sawtooth", 0.07, 0, 130);
    }
  };
})();
