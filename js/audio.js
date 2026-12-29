/* G1073 - Fjord Inclinometer | Procedural Web Audio Synthesizer */
window.FjordAudio = (function () {
  let ctx = null;
  let masterGain = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;
  let volume = 0.75;
  let sledTickTimer = 0;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : volume;
      masterGain.connect(ctx.destination);
      initWindLoop(ctx);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function initWindLoop(audio) {
    // 2-second seamless noise buffer for ambient Arctic wind
    const bufferSize = audio.sampleRate * 2;
    const buffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = audio.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    windFilter = audio.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.6;

    windGain = audio.createGain();
    windGain.gain.value = 0.0001;

    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    noise.start();
  }

  function updateGain() {
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.04);
    }
  }

  function playTone(freq, endFreq, duration, type, vol, delay) {
    if (muted) return;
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
    gain.gain.linearRampToValueAtTime(vol || 0.1, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoiseBurst(duration, filterFreq, q, vol, delay) {
    if (muted) return;
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + (delay || 0);
    const len = Math.max(128, Math.floor(audio.sampleRate * duration));
    const buf = audio.createBuffer(1, len, audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = audio.createBufferSource();
    src.buffer = buf;

    const filter = audio.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq || 900;
    filter.Q.value = q || 2.0;

    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol || 0.1, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  return {
    unlock: function () {
      ensureContext();
    },
    setMuted: function (value) {
      muted = Boolean(value);
      updateGain();
    },
    isMuted: function () {
      return muted;
    },
    toggleMute: function () {
      muted = !muted;
      updateGain();
      return muted;
    },
    setVolume: function (v) {
      volume = Math.max(0, Math.min(1, Number(v)));
      updateGain();
      return volume;
    },
    getVolume: function () {
      return volume;
    },
    updateWind: function (intensity, active) {
      if (!windGain || !windFilter || !ctx) return;
      const targetGain = active && !muted ? Math.min(0.11, 0.022 + intensity * 0.065) : 0.0001;
      const targetFreq = 260 + intensity * 420;
      windGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.25);
      windFilter.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.25);
    },
    playStart: function () {
      playTone(196, 196, 0.45, "triangle", 0.1, 0);
      playTone(293.66, 293.66, 0.52, "sine", 0.08, 0.04);
    },
    playReading: function (combo) {
      const pitchBoost = Math.min(combo - 1, 8) * 32;
      playTone(523.25 + pitchBoost, 659.25 + pitchBoost, 0.16, "sine", 0.11, 0);
      playTone(783.99 + pitchBoost, 987.77 + pitchBoost, 0.24, "triangle", 0.07, 0.06);
    },
    playSectorUp: function () {
      // Celebratory mission completion / sector fanfare
      playTone(261.63, 261.63, 0.26, "triangle", 0.1, 0);
      playTone(329.63, 329.63, 0.28, "triangle", 0.1, 0.08);
      playTone(392.0, 392.0, 0.30, "triangle", 0.1, 0.16);
      playTone(523.25, 659.25, 0.48, "sine", 0.12, 0.24);
    },
    playIceCrack: function () {
      playNoiseBurst(0.18, 1800, 3.2, 0.12, 0);
      playNoiseBurst(0.14, 950, 2.0, 0.10, 0.09);
      playTone(110, 48, 0.28, "sawtooth", 0.06, 0);
    },
    playSledMove: function (speedNorm) {
      const now = performance.now();
      if (now - sledTickTimer < 110 || speedNorm < 0.25) return;
      sledTickTimer = now;
      playNoiseBurst(0.055, 620 + speedNorm * 380, 2.8, 0.028 * Math.min(1, speedNorm), 0);
    },
    playHit: function () {
      // Collision thud + ice crunch
      playTone(135, 52, 0.24, "sawtooth", 0.13, 0);
      playTone(90, 40, 0.28, "triangle", 0.14, 0.02);
      playNoiseBurst(0.16, 1200, 1.5, 0.11, 0);
    },
    playBallast: function () {
      // Dampener activation resonant lock chime
      playTone(220, 165, 0.22, "sine", 0.08, 0);
      playTone(440, 330, 0.28, "triangle", 0.06, 0.03);
    },
    playBatteryWarn: function () {
      playTone(720, 620, 0.08, "square", 0.04, 0);
      playTone(580, 480, 0.09, "square", 0.04, 0.11);
    },
    playWarn: function () {
      playTone(440, 392, 0.1, "triangle", 0.05, 0);
    },
    playGameOver: function () {
      playTone(220, 165, 0.32, "triangle", 0.1, 0);
      playTone(165, 110, 0.52, "sine", 0.11, 0.18);
    }
  };
})();
