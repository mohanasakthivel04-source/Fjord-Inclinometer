/* G1073 - Fjord Inclinometer | Core Game Loop & Simulation */
window.FjordGame = function (canvas, ui) {
  const CFG = window.FJORD_CONFIG;
  const ENT = window.FjordEntities;
  const AUDIO = window.FjordAudio;
  const STATE = window.FjordState;
  const RENDERER = window.FjordRenderer;

  const ctx = canvas.getContext("2d");
  const input = STATE.createInputState();

  let width = window.innerWidth;
  let height = window.innerHeight;
  let isTouch = Boolean(ui.isTouch ? ui.isTouch() : false);
  let layout = RENDERER.getLayout(width, height, isTouch);
  let rafId = null;
  let lastTimestamp = 0;
  let accumulator = 0;

  let session = STATE.createSession();
  let vessel = ENT.createVessel();
  let beacons = [];
  let hazards = [];
  let cargo = [];
  let cargoTimer = 4.5;
  let sprays = [];
  const isCompactDevice = Boolean(ui.isTouch ? ui.isTouch() : false) || window.innerWidth <= 640;
  let atmosphere = ENT.createAtmosphere(isCompactDevice ? 52 : 72);
  let iceParticles = ENT.createFloatingIceParticles(isCompactDevice ? 18 : 28);

  function resize() {
    const maxDpr = (window.innerWidth <= 640 || isTouch) ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    width = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    height = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    isTouch = Boolean(ui.isTouch ? ui.isTouch() : false);
    layout = RENDERER.getLayout(width, height, isTouch);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function resetEntities() {
    vessel = ENT.createVessel();
    beacons = [ENT.createBeacon(width * 0.78, 1)];
    hazards = [];
    cargo = [ENT.createCargoCrate(1, 160)];
    cargo[0].dropOffset = 0;
    cargo[0].landed = true;
    cargoTimer = 4.5;
    sprays = [];
    session.targetTilt = beacons[0].targetTilt;
    session.targetBand = beacons[0].bandHalf;
  }

  function computeStability(absTilt) {
    if (absTilt <= CFG.SAFE_TILT_DEG) {
      // 0° -> 100%, 18° -> 70%
      const ratio = absTilt / CFG.SAFE_TILT_DEG;
      return {
        pct: Math.round(100 - ratio * 30),
        state: "STABLE"
      };
    }
    if (absTilt < CFG.DANGER_TILT_DEG) {
      // 18° -> 70%, 30° -> 30%
      const ratio = (absTilt - CFG.SAFE_TILT_DEG) / (CFG.DANGER_TILT_DEG - CFG.SAFE_TILT_DEG);
      return {
        pct: Math.round(70 - ratio * 40),
        state: "WARNING"
      };
    }
    // 30° -> 30%, 44.5° -> 0%
    const ratio = Math.min(1, (absTilt - CFG.DANGER_TILT_DEG) / (CFG.CAPSIZE_TILT_DEG - CFG.DANGER_TILT_DEG));
    return {
      pct: Math.max(0, Math.round(30 - ratio * 30)),
      state: "CRITICAL"
    };
  }

  function syncHud() {
    session.tiltDeg = vessel.tiltDeg;
    if (ui.onHudUpdate) {
      ui.onHudUpdate(session);
    }
  }

  const MAX_SPRAYS = 64;
  function spawnSprayBurst(x, y, count, color, speedScale) {
    if (sprays.length >= MAX_SPRAYS) return;
    const allowed = Math.min(count, MAX_SPRAYS - sprays.length);
    for (let i = 0; i < allowed; i++) {
      const ang = -Math.PI * (0.15 + Math.random() * 0.7);
      const spd = (45 + Math.random() * 95) * (speedScale || 1);
      sprays.push(
        ENT.createSpray(
          x,
          y,
          Math.cos(ang) * spd,
          Math.sin(ang) * spd,
          color,
          0.45 + Math.random() * 0.35,
          2 + Math.random() * 2.5
        )
      );
    }
  }

  function clearInputs() {
    input.leftKeys.clear();
    input.rightKeys.clear();
    input.ballastKeys.clear();
    input.touchLeft = false;
    input.touchRight = false;
    input.touchBallast = false;
  }

  function triggerGameOver(reason) {
    clearInputs();
    session.mode = "gameover";
    session.gameoverReason = reason;
    session.screenShake = 10;
    session.flashColor = CFG.COLORS.danger;
    session.flashAlpha = 0.25;

    if (session.score > session.bestScore || session.sector > session.bestSector) {
      session.newBest = session.score > session.bestScore;
      session.bestScore = Math.max(session.bestScore, Math.floor(session.score));
      session.bestSector = Math.max(session.bestSector, session.sector);
      STATE.saveBest(session.bestScore, session.bestSector);
    }

    AUDIO.playGameOver();
    if (ui.onModeChange) ui.onModeChange("gameover", session);
  }

  function updateAtmosphere(dt) {
    for (let i = 0; i < atmosphere.length; i++) {
      const m = atmosphere[i];
      const sway = Math.sin(session.time * m.swayFreq + m.phase) * m.swayAmp;
      const windPush = session.windForce * (0.0008 + m.layer * 0.0006);
      m.x += (m.vx + sway - windPush) * dt;
      m.y += m.vy * dt;
      if (m.x < -0.03) m.x = 1.03;
      if (m.x > 1.03) m.x = -0.03;
      if (m.y > 0.90) {
        m.y = -0.03;
        m.x = Math.random();
      }
    }

    const scrollRatio = (session.mode === "playing" ? 1 : 0.35);
    for (let i = 0; i < iceParticles.length; i++) {
      const ip = iceParticles[i];
      ip.x -= ip.speed * (0.65 + ip.depth * 0.9) * scrollRatio * dt;
      ip.rot += ip.rotSpeed * dt;
      if (ip.x < -0.04) {
        ip.x = 1.04;
        ip.depth = 0.06 + Math.random() * 0.78;
      }
    }
  }

  function updateParticles(dt) {
    for (let i = sprays.length - 1; i >= 0; i--) {
      const p = sprays[i];
      p.life -= dt;
      if (p.life <= 0) {
        sprays.splice(i, 1);
        continue;
      }
      p.vy += 190 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = session.popups.length - 1; i >= 0; i--) {
      const p = session.popups[i];
      p.life -= dt;
      if (p.life <= 0) {
        session.popups.splice(i, 1);
        continue;
      }
      p.y += p.vy * dt;
    }
  }

  function stepPlaying(dt) {
    const scrollSpeed = CFG.BASE_SCROLL_SPEED + (session.sector - 1) * CFG.SPEED_PER_SECTOR;
    session.worldX += scrollSpeed * dt;
    session.score += dt * 8 * session.combo;

    // --- Survival Timer & Mission Objective ---
    if (session.missionStatus === "ACTIVE") {
      session.survivalTimer = Math.max(0, session.survivalTimer - dt);
      if (session.survivalTimer <= 0) {
        session.missionStatus = "FAILED";
        triggerGameOver("TIME EXPIRED");
        return;
      }
    }

    // --- Winding fjord route profile & smooth gradual difficulty ramp ---
    const difficulty = Math.min(1, (session.sector - 1) * 0.16);
    const smoothDiff = difficulty * difficulty * (3 - 2 * difficulty); // smoothstep

    // Advance along winding fjord bends
    session.routePhase += dt * (0.28 + smoothDiff * 0.24);
    const bendWave =
      Math.sin(session.routePhase) * 0.68 +
      Math.sin(session.routePhase * 2.17 + 0.9) * 0.32;

    // Gradual narrowing of the fjord gorge walls (oscillates through narrows and openings)
    const targetNarrow = Math.max(
      0,
      Math.min(1, 0.15 + smoothDiff * 0.62 + Math.sin(session.routePhase * 0.65) * 0.25)
    );
    session.routeNarrow += (targetNarrow - session.routeNarrow) * Math.min(1, dt * 0.9);

    // Steep winding platform angle bias that ramps gently with sector
    const maxRouteBank = 4.5 + smoothDiff * 8.5; // up to ±13° in deep gorges
    const targetBank = bendWave * maxRouteBank;
    session.routeBankDeg += (targetBank - session.routeBankDeg) * Math.min(1, dt * 1.6);

    // Human-readable route segment label
    if (session.routeNarrow > 0.68 && Math.abs(session.routeBankDeg) > 6) {
      session.routeLabel = "STEEP GORGE";
    } else if (session.routeNarrow > 0.56) {
      session.routeLabel = "WINDING NARROWS";
    } else if (Math.abs(session.routeBankDeg) > 5) {
      session.routeLabel = "STEEP BEND";
    } else {
      session.routeLabel = "OPEN SOUND";
    }

    // Gradual wave energy scaling
    session.waveAmp = Math.min(34, 16 + smoothDiff * 16 + session.routeNarrow * 4);
    session.waveSpeed = Math.min(2.6, 1.45 + smoothDiff * 0.85 + Math.abs(bendWave) * 0.2);

    // Shifting fjord wind gusts
    session.windTimer -= dt;
    if (session.windTimer <= 0) {
      const maxWind = Math.min(26, 6 + (session.sector - 1) * 3.8);
      session.windTarget = (Math.random() * 2 - 1) * maxWind;
      session.windTimer = 2.6 + Math.random() * 2.4;
    }
    session.windForce += (session.windTarget - session.windForce) * Math.min(1, dt * 1.4);

    // Vessel physics
    const vesselX = width * layout.vesselXRatio;
    const waterY = layout.waterY;
    const wave = ENT.sampleWave(vesselX, session.worldX, session.time, session.waveAmp, session.waveSpeed);

    const moveLeft = input.leftKeys.size > 0 || input.touchLeft;
    const moveRight = input.rightKeys.size > 0 || input.touchRight;
    const steerInput = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
    // Space triggers the timed Dampener; Shift triggers high-speed sled dash
    const wantsDampener = input.ballastKeys.has("Space") || input.touchBallast;
    const wantsDash = (input.ballastKeys.has("ShiftLeft") || input.ballastKeys.has("ShiftRight")) && steerInput !== 0;

    // --- SPACE-key Dampener Ability (timed active stabilization + cooldown) ---
    if (session.dampenerTimer > 0) {
      session.dampenerTimer = Math.max(0, session.dampenerTimer - dt);
    } else if (session.dampenerCooldown > 0) {
      session.dampenerCooldown = Math.max(0, session.dampenerCooldown - dt);
    }
    if (session.dampenerPulse > 0) {
      session.dampenerPulse = Math.max(0, session.dampenerPulse - dt * 1.9);
    }

    // --- Battery recovery & high-speed sled dash gating ---
    if (session.dashWarnCooldown > 0) session.dashWarnCooldown -= dt;
    if (wantsDash && session.battery >= CFG.BATTERY_MIN_DASH) {
      session.dashActive = true;
      session.battery = Math.max(0, session.battery - CFG.BATTERY_DASH_DRAIN * dt);
    } else {
      if (wantsDash && session.dashWarnCooldown <= 0) {
        session.popups.push(
          ENT.createPopup(vesselX, waterY + wave.offsetY - 96 * layout.entityScale, "LOW BATTERY", CFG.COLORS.danger)
        );
        AUDIO.playBatteryWarn();
        session.dashWarnCooldown = 0.85;
      }
      session.dashActive = false;
      const regenRate = steerInput === 0 ? CFG.BATTERY_REGEN_REST : CFG.BATTERY_REGEN_MOVE;
      session.battery = Math.min(100, session.battery + regenRate * dt);
    }
    session.batteryLow = session.battery <= CFG.BATTERY_LOW_THRESHOLD;

    if (wantsDampener && session.dampenerTimer <= 0 && session.dampenerCooldown <= 0) {
      session.dampenerTimer = CFG.DAMPENER_DURATION;
      session.dampenerCooldown = CFG.DAMPENER_COOLDOWN;
      session.dampenerPulse = 1.0;
      session.flashColor = CFG.COLORS.tealBright;
      session.flashAlpha = 0.12;
      session.popups.push(
        ENT.createPopup(vesselX, waterY + wave.offsetY - 104 * layout.entityScale, "DAMPENER ON", CFG.COLORS.tealBright)
      );
      spawnSprayBurst(vesselX, waterY + wave.offsetY - 60 * layout.entityScale, 10, CFG.COLORS.tealBright, 0.75);
      AUDIO.playBallast();
    }

    session.ballastActive = session.dampenerTimer > 0;
    if (session.ballastActive) {
      session.ballast = Math.round((session.dampenerTimer / CFG.DAMPENER_DURATION) * 100);
    } else if (session.dampenerCooldown > 0) {
      session.ballast = Math.round((1 - session.dampenerCooldown / CFG.DAMPENER_COOLDOWN) * 100);
    } else {
      session.ballast = 100;
    }

    // Ambient Arctic wind audio follows live wind force
    AUDIO.updateWind(Math.min(1, Math.abs(session.windForce) / 22), session.mode === "playing");

    // --- Movable Ballast Sled horizontal physics (-1 = port, +1 = starboard) ---
    const dashMult = session.dashActive ? CFG.DASH_SPEED_MULT : 1;
    let sledAccel = steerInput * CFG.SLED_ACCEL * dashMult;
    // Slight gravity slide when the glacier-floe is tilted
    sledAccel += Math.sin((vessel.tiltDeg * Math.PI) / 180) * 1.1;
    // Auto-centering magnetic assist while stabilizer ballast is engaged
    if (session.ballastActive) {
      sledAccel += -vessel.sledPos * 4.2;
    }
    const prevSledVel = vessel.sledVel;
    const sledDrag = session.ballastActive ? CFG.SLED_DRAG * 1.7 : CFG.SLED_DRAG;
    const maxSledSpeed = CFG.SLED_MAX_SPEED * dashMult;
    vessel.sledVel += (sledAccel - vessel.sledVel * sledDrag) * dt;
    vessel.sledVel = Math.max(-maxSledSpeed, Math.min(maxSledSpeed, vessel.sledVel));
    const netSledAccel = (vessel.sledVel - prevSledVel) / dt;
    vessel.sledPos += vessel.sledVel * dt;

    // Cushioned end-stop bumpers at ±1
    if (vessel.sledPos < -1) {
      vessel.sledPos = -1;
      if (vessel.sledVel < 0) vessel.sledVel *= -0.25;
    } else if (vessel.sledPos > 1) {
      vessel.sledPos = 1;
      if (vessel.sledVel > 0) vessel.sledVel *= -0.25;
    }

    // Subtle snow puffs & slide audio from the moving sled runners
    vessel.sledPuffTimer -= dt;
    if (Math.abs(vessel.sledVel) > 0.4) {
      AUDIO.playSledMove(Math.abs(vessel.sledVel) / CFG.SLED_MAX_SPEED);
    }
    if (vessel.sledPuffTimer <= 0 && Math.abs(vessel.sledVel) > 0.35) {
      const localX = vessel.sledPos * 92 * layout.entityScale;
      const tiltRad = (vessel.tiltDeg * Math.PI) / 180;
      const puffX = vesselX + localX * Math.cos(tiltRad);
      const puffY = waterY + wave.offsetY + vessel.bobY - 18 * layout.entityScale + localX * Math.sin(tiltRad);
      spawnSprayBurst(puffX, puffY, 1, "rgba(235, 247, 252, 0.72)", 0.28);
      vessel.sledPuffTimer = 0.07;
    }

    // --- Cargo weight distribution & periodic supply drops ---
    cargoTimer -= dt;
    if (cargoTimer <= 0) {
      if (cargo.length >= CFG.MAX_CARGO_CRATES) {
        cargo.shift(); // unload oldest crate as expedition progresses
      }
      // Bias slightly toward adding interesting imbalance (occasionally heavier in higher sectors)
      const side = Math.random() > 0.5 ? 1 : -1;
      const masses = session.sector >= 3 ? [160, 200, 240, 260] : [120, 160, 200, 240];
      const mass = masses[Math.floor(Math.random() * masses.length)];
      const crate = ENT.createCargoCrate(side, mass);
      cargo.push(crate);
      const sideLabel = side < 0 ? "PORT" : "STBD";
      session.popups.push(
        ENT.createPopup(
          vesselX + crate.pos * 78 * layout.entityScale,
          waterY + wave.offsetY - 94 * layout.entityScale,
          `+${mass}kg ${sideLabel}`,
          CFG.COLORS.amber
        )
      );
      const minT = Math.max(3.8, CFG.CARGO_SPAWN_MIN - (session.sector - 1) * 0.35);
      const maxT = Math.max(6.2, CFG.CARGO_SPAWN_MAX - (session.sector - 1) * 0.45);
      cargoTimer = minT + Math.random() * (maxT - minT);
    }

    let cargoNetMoment = 0;
    for (let i = 0; i < cargo.length; i++) {
      const c = cargo[i];
      c.age += dt;
      if (!c.landed) {
        c.dropVel += 220 * dt;
        c.dropOffset += c.dropVel * dt;
        if (c.dropOffset >= 0) {
          c.dropOffset = 0;
          c.dropVel = 0;
          c.landed = true;
          const cx = vesselX + c.pos * 84 * layout.entityScale;
          spawnSprayBurst(cx, waterY + wave.offsetY - 16 * layout.entityScale, 4, "rgba(235, 247, 252, 0.72)", 0.38);
          AUDIO.playBallast();
        }
      }
      cargoNetMoment += c.mass * c.pos;
    }
    // Clamp extreme imbalance so player can always recover with the ballast sled
    cargoNetMoment = Math.max(-220, Math.min(220, cargoNetMoment));
    vessel.cargoNetMoment = cargoNetMoment;

    // --- Balance-driven equilibrium physics ---
    // Center-of-mass equilibrium shifts continuously with ballast sled, cargo load, winding route bank, wave slope & wind
    const ballastEqDeg = vessel.sledPos * CFG.MAX_SLED_EQ_DEG;
    const cargoEqDeg = cargoNetMoment * CFG.CARGO_EQ_FACTOR;
    const windEqDeg = session.windForce * 0.42;
    const eqTiltDeg = Math.max(
      -CFG.MAX_TILT_DEG,
      Math.min(
        CFG.MAX_TILT_DEG,
        ballastEqDeg + cargoEqDeg + session.routeBankDeg + wave.slopeDeg * 0.92 + windEqDeg
      )
    );
    vessel.eqTiltDeg = eqTiltDeg;

    // Buoyancy restores the platform smoothly toward its live balance equilibrium
    const rightingTorque = (eqTiltDeg - vessel.tiltDeg) * (CFG.RIGHTING_TORQUE / 11);
    const playerTorque = steerInput * CFG.CONTROL_TORQUE;
    const ballastTorque = session.ballastActive ? -vessel.tiltDeg * (CFG.BALLAST_RIGHTING / 22) : 0;
    const damping = session.ballastActive ? CFG.BALLAST_DAMPING : CFG.ANGULAR_DAMPING;

    const angularAcc =
      rightingTorque + playerTorque + ballastTorque - vessel.angularVel * damping;

    vessel.angularAcc = angularAcc;
    vessel.angularVel += angularAcc * dt;
    vessel.tiltDeg += vessel.angularVel * dt;
    vessel.tiltDeg = Math.max(-CFG.MAX_TILT_DEG, Math.min(CFG.MAX_TILT_DEG, vessel.tiltDeg));
    vessel.bobY = Math.sin(session.time * 3.1) * 2.2;
    if (vessel.invulnTimer > 0) vessel.invulnTimer = Math.max(0, vessel.invulnTimer - dt);

    // Continuous damped gravity pendulum physics for the plumb-bob
    // Responds to both platform tilt acceleration and live ballast weight shift
    const angleRad = (vessel.plumbAngleDeg * Math.PI) / 180;
    const gravityRestore = -26 * Math.sin(angleRad) * (180 / Math.PI); // deg/s^2
    const pivotInertia = -angularAcc * 0.58; // inertial kick from platform tilt changes
    const weightShiftKick = -netSledAccel * 3.2; // continuous response to moving ballast mass
    const subtleWind = session.windForce * 0.14;
    const plumbDamping = session.ballastActive ? 4.2 : 2.25;
    const plumbAcc = gravityRestore + pivotInertia + weightShiftKick + subtleWind - vessel.plumbVel * plumbDamping;
    vessel.plumbVel += plumbAcc * dt;
    vessel.plumbAngleDeg += vessel.plumbVel * dt;
    // Clamp to avoid unrealistic wrap-around relative to the scale frame
    const relBob = Math.max(-52, Math.min(52, vessel.plumbAngleDeg - vessel.tiltDeg));
    vessel.plumbAngleDeg = vessel.tiltDeg + relBob;

    // Spray off the glacier-floe flanks when rocking in swells
    vessel.splashTimer -= dt;
    if (vessel.splashTimer <= 0 && (Math.abs(vessel.tiltDeg) > 10 || Math.abs(steerInput) > 0)) {
      const flankOffset = (vessel.tiltDeg >= 0 ? 112 : -112) * layout.entityScale;
      spawnSprayBurst(vesselX + flankOffset, waterY + wave.offsetY + 6, 3, "rgba(226,246,252,0.72)", 0.6);
      vessel.splashTimer = 0.085;
    }

    // Update live stability percentage & condition from current tilt angle
    const absTilt = Math.abs(vessel.tiltDeg);
    const stability = computeStability(absTilt);
    session.stabilityPct = stability.pct;
    session.stabilityState = stability.state;

    // Over-tilt hull damage & warning
    if (absTilt >= CFG.CAPSIZE_TILT_DEG) {
      triggerGameOver("VESSEL CAPSIZED");
      return;
    }

    if (session.warnCooldown > 0) session.warnCooldown -= dt;
    if (absTilt >= CFG.DANGER_TILT_DEG) {
      const severity = (absTilt - CFG.DANGER_TILT_DEG) / (CFG.CAPSIZE_TILT_DEG - CFG.DANGER_TILT_DEG);
      session.hull -= CFG.OVER_TILT_DAMAGE * (0.55 + severity) * dt;
      session.screenShake = Math.max(session.screenShake, 2.5 + severity * 3);
      if (session.warnCooldown <= 0) {
        AUDIO.playWarn();
        session.warnCooldown = 0.45;
      }
      if (session.hull <= 0) {
        session.hull = 0;
        triggerGameOver("HULL COMPROMISED");
        return;
      }
    }

    // Spawn upcoming survey beacons
    session.nextBeaconDist -= scrollSpeed * dt;
    if (session.nextBeaconDist <= 0) {
      beacons.push(ENT.createBeacon(width + 90, session.sector));
      session.nextBeaconDist = Math.max(330, 470 - (session.sector - 1) * 14) + Math.random() * 110;
    }

    // Level 1 calm Arctic onboarding pacing & tutorial progress
    const isLevel1 = session.sector === 1;
    if (isLevel1) {
      session.waveAmp = Math.min(13, session.waveAmp);
      session.waveSpeed = Math.min(1.25, session.waveSpeed);
      session.routeBankDeg *= 0.45;
      session.windTarget *= 0.35;
      if (!session.tutComplete) {
        if (Math.abs(vessel.sledPos) > 0.22) session.tutMovedSled = true;
        if (session.tutMovedSled && Math.abs(vessel.tiltDeg) <= CFG.SAFE_TILT_DEG) {
          session.tutHeldSafe = Math.min(2.5, session.tutHeldSafe + dt);
        }
        if (session.ballastActive) session.tutUsedDampener = true;
        if (session.tutMovedSled && session.tutHeldSafe >= 2.5 && session.tutUsedDampener) {
          session.tutComplete = true;
          session.popups.push(
            ENT.createPopup(vesselX, waterY + wave.offsetY - 108 * layout.entityScale, "TRAINING COMPLETE!", CFG.COLORS.tealBright)
          );
          AUDIO.playSectorUp();
        }
      }
    }

    // Level 2 ("Boreal Narrows") heightened switchbacks, narrower channel & livelier icebergs
    const isLevel2 = session.sector === 2;
    if (isLevel2) {
      session.routeNarrow = Math.max(session.routeNarrow, 0.52 + 0.16 * Math.sin(session.routePhase * 1.1));
      session.routeBankDeg *= 1.38;
      session.waveAmp = Math.max(session.waveAmp, 21);
      session.waveSpeed = Math.max(session.waveSpeed, 1.72);
      session.windTarget *= 1.25;
    }

    // --- Dynamic Glacier-Calving Event (warning rumble -> calved iceberg enters route) ---
    if (session.calvingWarnTimer > 0) {
      session.calvingWarnTimer = Math.max(0, session.calvingWarnTimer - dt);
      session.screenShake = Math.max(session.screenShake, 2.2);
      if (session.calvingWarnTimer === 0) {
        const calved = ENT.createHazard(width + 85, Math.max(3, session.sector));
        calved.kind = "iceberg";
        calved.width = 64 + Math.random() * 20;
        calved.height = 50 + Math.random() * 14;
        calved.damage = 28;
        hazards.push(calved);
        spawnSprayBurst(width - 28, waterY, 22, "#e4f6fc", 1.25);
        session.flashColor = "#d8f0f7";
        session.flashAlpha = 0.14;
        session.screenShake = 6.5;
        AUDIO.playHit();
        session.calvingTimer = Math.max(10, 18 - (session.sector - 1) * 1.1) + Math.random() * 5;
      }
    } else if (!isLevel1 || session.readings >= 2) {
      session.calvingTimer -= dt;
      if (session.calvingTimer <= 0) {
        session.calvingWarnTimer = 2.2;
        session.popups.push(
          ENT.createPopup(width * 0.56, waterY - 120, "▲ GLACIER CALVING", CFG.COLORS.amber)
        );
        AUDIO.playIceCrack();
      }
    }

    // Spawn glacial ice floe & iceberg obstacles
    session.nextHazardDist -= scrollSpeed * dt;
    if (session.nextHazardDist <= 0) {
      const hz = ENT.createHazard(width + 120, session.sector);
      if (isLevel2 && Math.random() < 0.65) {
        hz.kind = "iceberg";
        hz.width = Math.max(hz.width, 50 + Math.random() * 18);
        hz.height = Math.max(hz.height, 40 + Math.random() * 14);
        hz.damage = 24;
        hz.surgeAmp = Math.max(hz.surgeAmp, 16);
      }
      hazards.push(hz);
      session.nextHazardDist = Math.max(360, 620 - (session.sector - 1) * 28) + Math.random() * (isLevel2 ? 150 : 210);
    }

    // Track nearest upcoming beacon for the inclinometer's green target band
    let nextBeacon = null;
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      b.x -= scrollSpeed * dt;
      if (!b.scored && !b.missed && b.x >= vesselX - 36 && (!nextBeacon || b.x < nextBeacon.x)) {
        nextBeacon = b;
      }
    }

    if (nextBeacon) {
      session.targetTilt += (nextBeacon.targetTilt - session.targetTilt) * Math.min(1, dt * 8);
      session.targetBand = nextBeacon.bandHalf;
    } else {
      session.targetTilt += (0 - session.targetTilt) * Math.min(1, dt * 3);
    }

    const tiltErr = Math.abs(vessel.tiltDeg - session.targetTilt);
    vessel.inTargetBand = Boolean(nextBeacon && tiltErr <= session.targetBand);

    // Evaluate beacon pass / capture
    for (let i = beacons.length - 1; i >= 0; i--) {
      const b = beacons[i];
      if (!b.scored && !b.missed && b.x <= vesselX) {
        const err = Math.abs(vessel.tiltDeg - b.targetTilt);
        if (err <= b.bandHalf) {
          b.scored = true;
          session.readings += 1;
          session.missionProgress += 1;
          if (session.missionStatus === "ACTIVE" && session.missionProgress >= session.missionTarget) {
            session.missionStatus = "COMPLETE";
            const maxSectors = (CFG.LEVELS || []).length || 6;
            const unlockSector = Math.min(maxSectors, session.sector + 1);
            if (unlockSector > session.bestSector || session.score > session.bestScore) {
              session.newBest = session.score > session.bestScore;
              session.bestScore = Math.max(session.bestScore, Math.floor(session.score));
              session.bestSector = Math.max(session.bestSector, unlockSector);
              STATE.saveBest(session.bestScore, session.bestSector);
            }
            session.mode = "gameover";
            session.gameoverReason = "MISSION COMPLETE";
            clearInputs();
            AUDIO.playSectorUp();
            if (ui.onModeChange) ui.onModeChange("gameover", session);
            return;
          }
          session.combo = Math.min(8, session.combo + 1);
          session.bestCombo = Math.max(session.bestCombo, session.combo);
          const pts = 100 * session.combo;
          session.score += pts;
          session.hull = Math.min(CFG.MAX_HULL, session.hull + CFG.READING_HULL_RECOVER);
          session.ballast = Math.min(100, session.ballast + CFG.READING_BALLAST_RECOVER);
          session.flashColor = CFG.COLORS.tealBright;
          session.flashAlpha = 0.14;
          session.popups.push(
            ENT.createPopup(vesselX, waterY + wave.offsetY - 82, `+${pts} LOCKED`, CFG.COLORS.tealBright)
          );
          spawnSprayBurst(b.x, waterY + wave.offsetY - 40, 12, CFG.COLORS.tealBright, 1.0);
          AUDIO.playReading(session.combo);

          // Advance sector every N readings
          const newSector = Math.floor(session.readings / CFG.READINGS_PER_SECTOR) + 1;
          if (newSector > session.sector) {
            session.sector = newSector;
            session.sectorBannerTimer = 2.6;
            AUDIO.playSectorUp();
          }
        } else {
          b.missed = true;
          session.combo = 1;
          session.popups.push(
            ENT.createPopup(vesselX, waterY + wave.offsetY - 80, "OFF-LEVEL", CFG.COLORS.danger)
          );
        }
      }

      if (b.x < -120) beacons.splice(i, 1);
    }

    // Update & collide moving ice obstacles + detect nearest approaching hazard
    const hitRadius = 92 * layout.entityScale;
    let nearestThreat = null;
    for (let i = hazards.length - 1; i >= 0; i--) {
      const hz = hazards[i];
      const surge = Math.sin(session.time * hz.surgeSpeed + hz.phase) * hz.surgeAmp * dt;
      hz.x -= (scrollSpeed * dt) - surge;

      const distAhead = hz.x - vesselX;
      if (!hz.hit && distAhead > 20 && distAhead < width * 0.62) {
        if (!nearestThreat || distAhead < nearestThreat.dist) {
          nearestThreat = { kind: hz.kind, dist: distAhead };
        }
      }

      if (
        !hz.hit &&
        vessel.invulnTimer <= 0 &&
        Math.abs(hz.x - vesselX) < hitRadius + hz.width * 0.32 * layout.entityScale
      ) {
        hz.hit = true;
        vessel.invulnTimer = 1.1;
        const dmg = hz.damage || CFG.HAZARD_DAMAGE;
        session.hull = Math.max(0, session.hull - dmg);
        session.combo = 1;
        const kick = hz.kind === "iceberg" ? 56 : 42;
        vessel.angularVel += (Math.random() > 0.5 ? 1 : -1) * kick;
        // Ice impact rattles cargo slightly outward
        for (let ci = 0; ci < cargo.length; ci++) {
          const push = (cargo[ci].pos >= 0 ? 1 : -1) * 0.08;
          cargo[ci].pos = Math.max(-0.84, Math.min(0.84, cargo[ci].pos + push));
        }
        session.screenShake = hz.kind === "iceberg" ? 11 : 8;
        session.flashColor = CFG.COLORS.danger;
        session.flashAlpha = 0.22;
        session.popups.push(
          ENT.createPopup(
            vesselX,
            waterY + wave.offsetY - 76,
            hz.kind === "iceberg" ? "ICEBERG HIT" : "ICE STRIKE",
            CFG.COLORS.danger
          )
        );
        spawnSprayBurst(hz.x, waterY + wave.offsetY, hz.kind === "iceberg" ? 22 : 16, "#dff4fb", 1.15);
        AUDIO.playHit();

        if (session.hull <= 0) {
          triggerGameOver(hz.kind === "iceberg" ? "STRUCK ICEBERG" : "HULL BREACHED BY ICE");
          return;
        }
      }
      if (hz.x < -120) hazards.splice(i, 1);
    }
    session.nearestThreat = nearestThreat;
  }

  function stepMenuAmbient(dt) {
    session.worldX += 46 * dt;
    const wave = ENT.sampleWave(width * layout.vesselXRatio, session.worldX, session.time, 14, 1.25);
    const prevTilt = vessel.tiltDeg;
    const nextTilt = wave.slopeDeg * 0.85;
    const nextVel = (nextTilt - prevTilt) / dt;
    const accel = (nextVel - vessel.angularVel) / dt;
    vessel.angularVel = nextVel;
    vessel.tiltDeg = nextTilt;
    vessel.bobY = Math.sin(session.time * 2.2) * 2;

    // Gentle ambient pendulum swing on title screen
    const angleRad = (vessel.plumbAngleDeg * Math.PI) / 180;
    const gravityRestore = -24 * Math.sin(angleRad) * (180 / Math.PI);
    const plumbAcc = gravityRestore - Math.max(-120, Math.min(120, accel)) * 0.14 - vessel.plumbVel * 2.6;
    vessel.plumbVel += plumbAcc * dt;
    vessel.plumbAngleDeg += vessel.plumbVel * dt;

    // Gentle ambient ballast sled sway on title screen
    const sledA = Math.sin((vessel.tiltDeg * Math.PI) / 180) * 1.4 - vessel.sledPos * 2.1 - vessel.sledVel * 2.8;
    vessel.sledVel += sledA * dt;
    vessel.sledPos = Math.max(-0.45, Math.min(0.45, vessel.sledPos + vessel.sledVel * dt));
  }

  function fixedUpdate(dt) {
    if (session.mode === "paused") return;
    session.time += dt;
    updateAtmosphere(dt);
    updateParticles(dt);

    if (session.screenShake > 0) session.screenShake = Math.max(0, session.screenShake - dt * 26);
    if (session.flashAlpha > 0) session.flashAlpha = Math.max(0, session.flashAlpha - dt * 0.9);
    if (session.sectorBannerTimer > 0) session.sectorBannerTimer = Math.max(0, session.sectorBannerTimer - dt);

    if (session.mode === "playing") {
      stepPlaying(dt);
      syncHud();
    } else if (session.mode === "menu") {
      stepMenuAmbient(dt);
    }
  }

  function frame(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDt = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;
    accumulator += Math.min(CFG.MAX_DT, Math.max(0, rawDt));

    while (accumulator >= CFG.FIXED_DT) {
      fixedUpdate(CFG.FIXED_DT);
      accumulator -= CFG.FIXED_DT;
    }

    RENDERER.render(ctx, layout, session, vessel, beacons, hazards, atmosphere, sprays, iceParticles, cargo);
    rafId = window.requestAnimationFrame(frame);
  }

  return {
    startLoop: function () {
      resize();
      syncHud();
      if (rafId) window.cancelAnimationFrame(rafId);
      lastTimestamp = 0;
      accumulator = 0;
      rafId = window.requestAnimationFrame(frame);
    },
    resize: resize,
    startNewGame: function (startSector) {
      AUDIO.unlock();
      AUDIO.playStart();
      session = STATE.createSession();
      const chosenSector = Math.max(1, Number(startSector) || 1);
      const lvlCfg = (CFG.LEVELS || []).find(function (l) { return l.sector === chosenSector; });
      session.sector = chosenSector;
      session.readings = (chosenSector - 1) * CFG.READINGS_PER_SECTOR;
      session.survivalTimer = lvlCfg ? lvlCfg.timeLimit : 90;
      session.missionTarget = lvlCfg ? lvlCfg.targetReadings : CFG.READINGS_PER_SECTOR;
      session.missionProgress = 0;
      session.missionStatus = "ACTIVE";
      session.mode = "playing";
      session.sectorBannerTimer = 2.0;
      resetEntities();
      syncHud();
      if (ui.onModeChange) ui.onModeChange("playing", session);
    },
    togglePause: function () {
      if (session.mode === "playing") {
        clearInputs();
        session.mode = "paused";
        if (ui.onModeChange) ui.onModeChange("paused", session);
      } else if (session.mode === "paused") {
        clearInputs();
        session.mode = "playing";
        if (ui.onModeChange) ui.onModeChange("playing", session);
      }
    },
    returnToMenu: function () {
      clearInputs();
      session = STATE.createSession();
      session.mode = "menu";
      resetEntities();
      syncHud();
      if (ui.onModeChange) ui.onModeChange("menu", session);
    },
    setKey: function (code, down) {
      if (code === "ArrowLeft" || code === "KeyA") {
        if (down) input.leftKeys.add(code);
        else input.leftKeys.delete(code);
      } else if (code === "ArrowRight" || code === "KeyD") {
        if (down) input.rightKeys.add(code);
        else input.rightKeys.delete(code);
      } else if (code === "Space" || code === "ShiftLeft" || code === "ShiftRight") {
        if (down) input.ballastKeys.add(code);
        else input.ballastKeys.delete(code);
      }
    },
    setTouch: function (control, down) {
      if (control === "left") input.touchLeft = Boolean(down);
      if (control === "right") input.touchRight = Boolean(down);
      if (control === "ballast") input.touchBallast = Boolean(down);
    },
    clearInputs: clearInputs,
    getSession: function () {
      return session;
    }
  };
};
