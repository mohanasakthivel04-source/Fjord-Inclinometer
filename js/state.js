/* G1073 - Fjord Inclinometer | State, Save Data & Input */
window.FjordState = (function () {
  const CFG = window.FJORD_CONFIG;

  function loadBest() {
    try {
      const raw = localStorage.getItem(CFG.STORAGE_KEY);
      if (!raw) return { bestScore: 0, bestSector: 1 };
      const parsed = JSON.parse(raw);
      return {
        bestScore: Number(parsed.bestScore) || 0,
        bestSector: Math.max(1, Number(parsed.bestSector) || 1)
      };
    } catch (_) {
      return { bestScore: 0, bestSector: 1 };
    }
  }

  function saveBest(bestScore, bestSector) {
    try {
      localStorage.setItem(
        CFG.STORAGE_KEY,
        JSON.stringify({ bestScore: Math.floor(bestScore), bestSector: Math.floor(bestSector) })
      );
    } catch (_) {}
  }

  function createInputState() {
    return {
      leftKeys: new Set(),
      rightKeys: new Set(),
      ballastKeys: new Set(),
      touchLeft: false,
      touchRight: false,
      touchBallast: false
    };
  }

  function createSession() {
    const best = loadBest();
    return {
      mode: "menu", // menu | playing | paused | gameover
      time: 0,
      worldX: 0,
      score: 0,
      sector: 1,
      readings: 0,
      combo: 1,
      bestCombo: 1,
      hull: CFG.MAX_HULL,
      ballast: 100,
      ballastActive: false,
      battery: 100,
      batteryLow: false,
      dashActive: false,
      dashWarnCooldown: 0,
      dampenerTimer: 0,      // remaining active duration (s)
      dampenerCooldown: 0,   // remaining cooldown (s)
      dampenerPulse: 0,      // 0..1 expanding activation ring
      survivalTimer: 75,     // remaining time in seconds
      missionTarget: 5,      // readings required for current level objective
      missionProgress: 0,    // readings completed in current level
      missionStatus: "ACTIVE", // ACTIVE | COMPLETE | FAILED
      stabilityPct: 100,
      stabilityState: "STABLE", // STABLE | WARNING | CRITICAL
      bestScore: best.bestScore,
      bestSector: best.bestSector,
      newBest: false,
      gameoverReason: "VESSEL CAPSIZED",

      // Dynamic fjord environment & winding route progression
      windForce: 0,          // deg/s^2 external push
      windTarget: 0,
      windTimer: 3,
      waveAmp: 18,
      waveSpeed: 1.55,
      routePhase: 0,         // advances through winding fjord bends
      routeBankDeg: 0,       // smooth changing platform slope bias from the fjord bend
      routeNarrow: 0,        // 0 = open sound, 1 = tight glacier gorge
      routeLabel: "OPEN SOUND",
      targetTilt: 0,         // deg target calibration center
      targetBand: 11,        // +/- deg half-width of green band
      screenShake: 0,
      flashAlpha: 0,
      flashColor: "#7ee0c6",
      sectorBannerTimer: 0,
      warnCooldown: 0,

      // Spawners
      nextBeaconDist: 260,
      nextHazardDist: 520,
      calvingTimer: 14,      // seconds until next glacier-calving event
      calvingWarnTimer: 0,   // active warning countdown before iceberg drops

      // Level 1 beginner tutorial progress
      tutMovedSled: false,
      tutHeldSafe: 0,
      tutUsedDampener: false,
      tutComplete: false,

      // Floating callouts
      popups: []
    };
  }

  return {
    loadBest: loadBest,
    saveBest: saveBest,
    createInputState: createInputState,
    createSession: createSession
  };
})();
