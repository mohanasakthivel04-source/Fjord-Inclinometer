/* G1073 - Fjord Inclinometer | Configuration & Nordic Palette */
window.FJORD_CONFIG = {
  STORAGE_KEY: "g1073_fjord_inclinometer_save_v1",

  // Physics & timing
  FIXED_DT: 1 / 60,
  MAX_DT: 0.05,

  // Vessel / floe tilt limits (degrees)
  MAX_TILT_DEG: 45,
  SAFE_TILT_DEG: 18,        // -18° to +18° safe balance zone
  DANGER_TILT_DEG: 30,      // beyond ±30° = dangerous balance condition
  CAPSIZE_TILT_DEG: 44.5,

  // Battery & high-speed ballast sled dash
  BATTERY_DASH_DRAIN: 34,     // %/s while high-speed dashing
  BATTERY_REGEN_REST: 14,     // %/s while resting (not steering)
  BATTERY_REGEN_MOVE: 6.5,    // %/s during normal movement
  BATTERY_LOW_THRESHOLD: 25,  // % low-battery warning threshold
  BATTERY_MIN_DASH: 10,       // % minimum energy required to dash
  DASH_SPEED_MULT: 1.65,      // speed & accel multiplier while dashing

  // Movable ballast sled physics
  SLED_ACCEL: 5.2,          // normalized rail units/s^2 from player input
  SLED_DRAG: 3.4,           // natural rail runner friction
  SLED_MAX_SPEED: 1.85,     // normalized rail units/s
  MAX_SLED_EQ_DEG: 32,      // platform equilibrium tilt at full sled offset (±1)
  SLED_TORQUE: 62,          // deg/s^2 tipping torque from sled weight offset

  // Cargo weight distribution mechanics
  MAX_CARGO_CRATES: 4,
  CARGO_EQ_FACTOR: 0.095,   // deg equilibrium tilt per (kg * normalized_offset)
  CARGO_SPAWN_MIN: 5.5,     // seconds between cargo load changes
  CARGO_SPAWN_MAX: 9.0,

  // Vessel control & damping
  CONTROL_TORQUE: 12,       // subtle direct trim torque layered with sled weight
  RIGHTING_TORQUE: 26,      // buoyancy spring restoring toward balance equilibrium
  ANGULAR_DAMPING: 2.35,    // natural water drag on roll velocity
  // SPACE-key dampener ability
  DAMPENER_DURATION: 2.2,   // seconds of strong stabilization
  DAMPENER_COOLDOWN: 6.5,   // seconds cooldown after activation
  BALLAST_DAMPING: 7.8,     // extra roll damping when dampener active
  BALLAST_RIGHTING: 48,     // extra pull toward 0 deg when dampener active
  BALLAST_DRAIN: 36,        // legacy meter drain (kept for compatibility)
  BALLAST_REGEN: 16,

  // Hull & scoring
  MAX_HULL: 100,
  OVER_TILT_DAMAGE: 18,     // per second beyond danger angle
  HAZARD_DAMAGE: 22,        // ice floe impact
  READING_HULL_RECOVER: 6,
  READING_BALLAST_RECOVER: 20,
  READINGS_PER_SECTOR: 5,

  // Expedition levels for Level Selection interface
  LEVELS: [
    { sector: 1, name: "Skagerrak Inlet", difficulty: "EASY", stars: 1, timeLimit: 75, targetReadings: 5, desc: "Calm dawn swell & gentle bends." },
    { sector: 2, name: "Boreal Narrows", difficulty: "MODERATE", stars: 2, timeLimit: 90, targetReadings: 6, desc: "Shifting winds & heavier cargo." },
    { sector: 3, name: "Alpenglow Sound", difficulty: "MODERATE", stars: 3, timeLimit: 95, targetReadings: 7, desc: "Steeper banks & drifting floes." },
    { sector: 4, name: "Aurora Channel", difficulty: "HARD", stars: 3, timeLimit: 105, targetReadings: 8, desc: "Night visibility & active calving." },
    { sector: 5, name: "Glacier Gorge", difficulty: "EXPERT", stars: 4, timeLimit: 115, targetReadings: 9, desc: "Tight cliffs & strong cross-gusts." },
    { sector: 6, name: "Svalbard Abyss", difficulty: "EXTREME", stars: 5, timeLimit: 120, targetReadings: 10, desc: "Relentless swells & heavy ice." }
  ],

  // World scroll & spawning
  BASE_SCROLL_SPEED: 165,   // world px/s
  SPEED_PER_SECTOR: 18,
  WATER_RATIO: 0.68,        // horizon waterline position as fraction of height

  // Sector lighting palettes (Arctic fjord atmosphere cycle)
  SECTORS: [
    {
      name: "ARCTIC DAWN",
      skyTop: "#122b3f",
      skyMid: "#396783",
      skyHorizon: "#bfd6e2",
      sunColor: "#fff1d6",
      sunGlow: "rgba(255, 236, 200, 0.34)",
      cloudColor: "rgba(232, 243, 248, 0.24)",
      farCliff: "#385a70",
      farShadow: "#223b4d",
      midCliff: "#274357",
      midShadow: "#162a39",
      nearCliff: "#162b3a",
      nearShadow: "#0d1b26",
      snowCap: "#e6f2f7",
      snowShade: "#9dc0d2",
      glacierLight: "#d8f0f7",
      glacierMid: "#89bfd2",
      glacierDeep: "#4d869e",
      iceTop: "#e8f6fb",
      iceSide: "#7db7cb",
      waterTop: "#1e6375",
      waterMid: "#113d4f",
      waterDeep: "#081f2c",
      waterReflect: "rgba(218, 240, 248, 0.16)",
      foam: "rgba(232, 247, 252, 0.72)",
      aurora: 0
    },
    {
      name: "GLACIAL NOON",
      skyTop: "#1b4b6b",
      skyMid: "#508aa8",
      skyHorizon: "#d6e9f0",
      sunColor: "#fff8e8",
      sunGlow: "rgba(255, 248, 224, 0.32)",
      cloudColor: "rgba(242, 250, 253, 0.28)",
      farCliff: "#426c82",
      farShadow: "#28485b",
      midCliff: "#2d5368",
      midShadow: "#1b3647",
      nearCliff: "#193545",
      nearShadow: "#0f2330",
      snowCap: "#f2f9fc",
      snowShade: "#b0d0de",
      glacierLight: "#e4f6fc",
      glacierMid: "#94c9dc",
      glacierDeep: "#528fa8",
      iceTop: "#f0fafd",
      iceSide: "#86c1d4",
      waterTop: "#227a8c",
      waterMid: "#144b5e",
      waterDeep: "#092533",
      waterReflect: "rgba(230, 248, 255, 0.20)",
      foam: "rgba(240, 251, 253, 0.78)",
      aurora: 0
    },
    {
      name: "FJORD ALPENGLOW",
      skyTop: "#17243a",
      skyMid: "#474a6b",
      skyHorizon: "#dfae96",
      sunColor: "#ffd8b0",
      sunGlow: "rgba(255, 198, 152, 0.34)",
      cloudColor: "rgba(250, 214, 198, 0.22)",
      farCliff: "#38415b",
      farShadow: "#232a3e",
      midCliff: "#283148",
      midShadow: "#171e2f",
      nearCliff: "#161f30",
      nearShadow: "#0c1320",
      snowCap: "#f0ded8",
      snowShade: "#a89bb0",
      glacierLight: "#d8dce6",
      glacierMid: "#89a5be",
      glacierDeep: "#4d6b88",
      iceTop: "#e6edf2",
      iceSide: "#7c9fb8",
      waterTop: "#1f5368",
      waterMid: "#133447",
      waterDeep: "#081826",
      waterReflect: "rgba(245, 210, 190, 0.16)",
      foam: "rgba(240, 228, 222, 0.64)",
      aurora: 0.18
    },
    {
      name: "AURORA SOUND",
      skyTop: "#07131e",
      skyMid: "#112f42",
      skyHorizon: "#275e70",
      sunColor: "#d8f2f7",
      sunGlow: "rgba(110, 232, 196, 0.20)",
      cloudColor: "rgba(145, 214, 218, 0.12)",
      farCliff: "#1a3545",
      farShadow: "#0e202d",
      midCliff: "#122735",
      midShadow: "#0a1822",
      nearCliff: "#0b1a25",
      nearShadow: "#060e15",
      snowCap: "#b2d4df",
      snowShade: "#5d8699",
      glacierLight: "#9fd6dc",
      glacierMid: "#4d8e9e",
      glacierDeep: "#26596b",
      iceTop: "#c4e7ee",
      iceSide: "#498ca1",
      waterTop: "#124858",
      waterMid: "#0a2a38",
      waterDeep: "#04111a",
      waterReflect: "rgba(108, 232, 198, 0.14)",
      foam: "rgba(176, 238, 232, 0.56)",
      aurora: 0.90
    }
  ],

  COLORS: {
    brass: "#d4ab62",
    brassBright: "#f2cf8d",
    brassDark: "#7a5b2b",
    slateDark: "#0c1923",
    ivory: "#eff4f6",
    teal: "#3fb8a8",
    tealBright: "#7ee0c6",
    amber: "#f2b857",
    danger: "#e2645a"
  }
};
