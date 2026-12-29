/* G1073 - Fjord Inclinometer | Procedural Web Audio Synthesizer */
window.FjordAudio = (function () {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function playTone(freq, endFreq, duration, type, volume, delay) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + (delay || 0);
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume || 0.1, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    unlock: function () {
      ensureContext();
    },
    setMuted: function (value) {
      muted = Boolean(value);
    },
    isMuted: function () {
      return muted;
    },
    toggleMute: function () {
      muted = !muted;
      return muted;
    },
    playStart: function () {
      // Soft fjord brass horn chord
      playTone(196, 196, 0.45, "triangle", 0.09, 0);
      playTone(293.66, 293.66, 0.52, "sine", 0.08, 0.04);
    },
    playReading: function (combo) {
      const pitchBoost = Math.min(combo - 1, 8) * 32;
      playTone(523.25 + pitchBoost, 659.25 + pitchBoost, 0.16, "sine", 0.11, 0);
      playTone(783.99 + pitchBoost, 987.77 + pitchBoost, 0.24, "triangle", 0.07, 0.06);
    },
    playSectorUp: function () {
      playTone(261.63, 261.63, 0.28, "triangle", 0.09, 0);
      playTone(329.63, 329.63, 0.30, "triangle", 0.09, 0.09);
      playTone(392.00, 523.25, 0.46, "sine", 0.11, 0.18);
    },
    playHit: function () {
      playTone(135, 58, 0.22, "sawtooth", 0.11, 0);
      playTone(90, 42, 0.26, "triangle", 0.12, 0.02);
    },
    playBallast: function () {
      playTone(180, 115, 0.14, "sine", 0.05, 0);
    },
    playWarn: function () {
      playTone(440, 392, 0.1, "triangle", 0.045, 0);
    },
    playGameOver: function () {
      playTone(220, 165, 0.32, "triangle", 0.1, 0);
      playTone(165, 110, 0.52, "sine", 0.11, 0.18);
    }
  };
})();
