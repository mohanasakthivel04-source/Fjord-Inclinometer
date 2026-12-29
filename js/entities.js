/* G1073 - Fjord Inclinometer | Entities & Wave Helpers */
window.FjordEntities = (function () {
  function sampleWave(x, worldX, time, amp, speed) {
    const px = x + worldX;
    const y1 = Math.sin(px * 0.0085 + time * speed) * amp;
    const y2 = Math.sin(px * 0.0175 - time * speed * 0.72 + 1.4) * (amp * 0.42);
    const y3 = Math.cos(px * 0.0042 + time * speed * 0.46) * (amp * 0.58);
    const dy1 = Math.cos(px * 0.0085 + time * speed) * amp * 0.0085;
    const dy2 = Math.cos(px * 0.0175 - time * speed * 0.72 + 1.4) * (amp * 0.42) * 0.0175;
    const dy3 = -Math.sin(px * 0.0042 + time * speed * 0.46) * (amp * 0.58) * 0.0042;
    const slopeRad = Math.atan(dy1 + dy2 + dy3);
    return {
      offsetY: y1 + y2 + y3,
      slopeDeg: slopeRad * (180 / Math.PI)
    };
  }

  function createVessel() {
    return {
      screenXRatio: 0.30,
      tiltDeg: 0,
      angularVel: 0,
      bobY: 0,
      invulnTimer: 0,
      lockProgress: 0,
      inTargetBand: false,
      splashTimer: 0
    };
  }

  function createBeacon(x, sector) {
    const maxAngle = Math.min(20, 8 + (sector - 1) * 2.6);
    const rawTarget = (Math.random() * 2 - 1) * maxAngle;
    const targetTilt = Math.round(rawTarget / 2) * 2;
    const bandHalf = Math.max(6.5, 11.5 - (sector - 1) * 0.65);
    return {
      x: x,
      targetTilt: targetTilt,
      bandHalf: bandHalf,
      scored: false,
      missed: false,
      pulse: Math.random() * Math.PI * 2,
      capturedProgress: 0
    };
  }

  function createHazard(x) {
    return {
      x: x,
      width: 34 + Math.random() * 24,
      height: 18 + Math.random() * 14,
      hit: false,
      seed: Math.random() * 100
    };
  }

  function createAtmosphere(count) {
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({
        x: Math.random(),
        y: Math.random() * 0.78,
        r: 0.9 + Math.random() * 1.9,
        vx: -0.012 - Math.random() * 0.025,
        vy: 0.008 + Math.random() * 0.02,
        alpha: 0.25 + Math.random() * 0.45
      });
    }
    return list;
  }

  function createSpray(x, y, vx, vy, color, life, size) {
    return {
      x: x,
      y: y,
      vx: vx,
      vy: vy,
      color: color,
      life: life,
      maxLife: life,
      size: size
    };
  }

  function createPopup(x, y, text, color) {
    return {
      x: x,
      y: y,
      vy: -42,
      text: text,
      color: color,
      life: 1.05,
      maxLife: 1.05
    };
  }

  return {
    sampleWave: sampleWave,
    createVessel: createVessel,
    createBeacon: createBeacon,
    createHazard: createHazard,
    createAtmosphere: createAtmosphere,
    createSpray: createSpray,
    createPopup: createPopup
  };
})();
