/* G1073 - Fjord Inclinometer | Configuration & Nordic Palette */
window.FJORD_CONFIG = {
  STORAGE_KEY: "g1073_fjord_inclinometer_save_v1",

  // Physics & timing
  FIXED_DT: 1 / 60,
  MAX_DT: 0.05,

  // Vessel tilt limits (degrees)
  MAX_TILT_DEG: 45,
  SAFE_TILT_DEG: 26,
  DANGER_TILT_DEG: 34,
  CAPSIZE_TILT_DEG: 44.5,

  // Vessel control & damping
  CONTROL_TORQUE: 68,       // deg/s^2 from player steering
  RIGHTING_TORQUE: 18,      // passive keel stability toward wave slope
  ANGULAR_DAMPING: 2.35,    // natural water drag on roll velocity
  BALLAST_DAMPING: 6.4,     // extra roll damping when ballast engaged
  BALLAST_RIGHTING: 42,     // extra pull toward 0 deg when ballast engaged
  BALLAST_DRAIN: 36,        // % per second while active
  BALLAST_REGEN: 16,        // % per second while inactive

  // Hull & scoring
  MAX_HULL: 100,
  OVER_TILT_DAMAGE: 18,     // per second beyond danger angle
  HAZARD_DAMAGE: 22,        // ice floe impact
  READING_HULL_RECOVER: 6,
  READING_BALLAST_RECOVER: 20,
  READINGS_PER_SECTOR: 5,

  // World scroll & spawning
  BASE_SCROLL_SPEED: 165,   // world px/s
  SPEED_PER_SECTOR: 18,
  WATER_RATIO: 0.68,        // horizon waterline position as fraction of height

  // Sector lighting palettes (Nordic fjord atmosphere cycle)
  SECTORS: [
    {
      name: "DAWN MIST",
      skyTop: "#142736",
      skyMid: "#35586e",
      skyHorizon: "#a8bec8",
      sunColor: "#f7dfb6",
      sunGlow: "rgba(247, 223, 182, 0.28)",
      farCliff: "#274152",
      midCliff: "#1b303f",
      nearCliff: "#11212d",
      snowCap: "#c9dce4",
      waterTop: "#1b5866",
      waterDeep: "#09212c",
      foam: "rgba(221, 240, 245, 0.65)",
      aurora: 0
    },
    {
      name: "GLACIAL NOON",
      skyTop: "#1d445d",
      skyMid: "#4d7d96",
      skyHorizon: "#c7dce3",
      sunColor: "#fff4d9",
      sunGlow: "rgba(255, 244, 217, 0.30)",
      farCliff: "#2f5366",
      midCliff: "#1f3d4e",
      nearCliff: "#132936",
      snowCap: "#e4f0f4",
      waterTop: "#207281",
      waterDeep: "#0a2a38",
      foam: "rgba(235, 248, 250, 0.72)",
      aurora: 0
    },
    {
      name: "NORDIC DUSK",
      skyTop: "#182135",
      skyMid: "#45415e",
      skyHorizon: "#d69f7e",
      sunColor: "#ffd09b",
      sunGlow: "rgba(255, 190, 130, 0.30)",
      farCliff: "#2a3047",
      midCliff: "#1d2438",
      nearCliff: "#111725",
      snowCap: "#d6c8c6",
      waterTop: "#1d4b5e",
      waterDeep: "#091826",
      foam: "rgba(234, 218, 206, 0.58)",
      aurora: 0.15
    },
    {
      name: "AURORA SOUND",
      skyTop: "#08121c",
      skyMid: "#102838",
      skyHorizon: "#235362",
      sunColor: "#cfeef5",
      sunGlow: "rgba(110, 232, 196, 0.16)",
      farCliff: "#142936",
      midCliff: "#0e1f2b",
      nearCliff: "#08131c",
      snowCap: "#98bac8",
      waterTop: "#103f4d",
      waterDeep: "#05121a",
      foam: "rgba(160, 232, 224, 0.52)",
      aurora: 0.85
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
