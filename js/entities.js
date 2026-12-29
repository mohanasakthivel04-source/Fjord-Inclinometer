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
      angularAcc: 0,
      bobY: 0,
      invulnTimer: 0,
      lockProgress: 0,
      inTargetBand: false,
      splashTimer: 0,
      // Real damped pendulum state for the plumb-bob (in world degrees, 0° = straight down)
      plumbAngleDeg: 0,
      plumbVel: 0,
      // Movable ballast sled riding horizontally across the glacier-floe rail (-1 .. +1)
      sledPos: 0,
      sledVel: 0,
      sledPuffTimer: 0,
      // Instantaneous balance equilibrium angle driven by sled weight + cargo + waves + wind
      eqTiltDeg: 0,
      cargoNetMoment: 0 // signed kg*offset summary for HUD/visual feedback
    };
  }

  function createCargoCrate(side, mass) {
    // Place crates along port (-0.82..-0.30) or starboard (+0.30..+0.82) deck slots
    const chosenSide = side || (Math.random() > 0.5 ? 1 : -1);
    const pos = chosenSide * (0.34 + Math.random() * 0.44);
    const kg = mass || [120, 160, 200, 240][Math.floor(Math.random() * 4)];
    const kind = kg >= 200 ? "steel" : kg >= 160 ? "wood" : "drum";
    return {
      pos: pos,
      mass: kg,
      kind: kind,
      dropOffset: -42, // falls smoothly onto deck
      dropVel: 0,
      landed: false,
      age: 0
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

  function createHazard(x, sector) {
    const isIceberg = Math.random() < Math.min(0.55, 0.25 + (sector - 1) * 0.08);
    return {
      x: x,
      kind: isIceberg ? "iceberg" : "floe",
      width: isIceberg ? 48 + Math.random() * 24 : 34 + Math.random() * 22,
      height: isIceberg ? 38 + Math.random() * 18 : 18 + Math.random() * 12,
      damage: isIceberg ? 26 : 18,
      hit: false,
      seed: Math.random() * 100,
      surgeSpeed: 1.4 + Math.random() * 1.4,
      surgeAmp: isIceberg ? 10 : 18,
      phase: Math.random() * Math.PI * 2
    };
  }

  function createAtmosphere(count) {
    const list = [];
    for (let i = 0; i < count; i++) {
      const layer = i % 3; // 0 = far, 1 = mid, 2 = near
      list.push({
        x: Math.random(),
        y: Math.random() * 0.88,
        r: layer === 0 ? 0.7 + Math.random() * 0.8 : layer === 1 ? 1.2 + Math.random() * 1.1 : 1.9 + Math.random() * 1.5,
        vx: -(0.008 + layer * 0.011) - Math.random() * 0.012,
        vy: (0.012 + layer * 0.016) + Math.random() * 0.014,
        swayAmp: 0.004 + layer * 0.006,
        swayFreq: 0.9 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        alpha: layer === 0 ? 0.22 + Math.random() * 0.18 : layer === 1 ? 0.36 + Math.random() * 0.22 : 0.52 + Math.random() * 0.28,
        layer: layer
      });
    }
    return list;
  }

  function createFloatingIceParticles(count) {
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({
        x: Math.random(),
        depth: 0.06 + Math.random() * 0.78, // 0 near waterline, 1 deeper foreground
        w: 3 + Math.random() * 8,
        h: 1.5 + Math.random() * 3.5,
        speed: 0.018 + Math.random() * 0.028,
        rot: (Math.random() - 0.5) * 0.5,
        rotSpeed: (Math.random() - 0.5) * 0.35,
        shimmerPhase: Math.random() * Math.PI * 2,
        alpha: 0.22 + Math.random() * 0.38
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
    createCargoCrate: createCargoCrate,
    createBeacon: createBeacon,
    createHazard: createHazard,
    createAtmosphere: createAtmosphere,
    createFloatingIceParticles: createFloatingIceParticles,
    createSpray: createSpray,
    createPopup: createPopup
  };
})();
