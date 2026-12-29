/* G1073 - Fjord Inclinometer | Application Entry Point */
(function () {
  const canvas = document.getElementById("game-canvas");
  const hudTop = document.getElementById("hud-top");
  const hudControlsBar = document.getElementById("hud-controls-bar");
  const touchControls = document.getElementById("touch-controls");

  const overlayMenu = document.getElementById("overlay-menu");
  const overlayLevels = document.getElementById("overlay-levels");
  const levelsGrid = document.getElementById("levels-grid");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayGameOver = document.getElementById("overlay-gameover");

  const hudScore = document.getElementById("hud-score");
  const hudSector = document.getElementById("hud-sector");
  const hudReadings = document.getElementById("hud-readings");
  const hudTimer = document.getElementById("hud-timer");
  const hudTimerChip = document.getElementById("hud-timer-chip");
  const hudMission = document.getElementById("hud-mission");
  const hudComboChip = document.getElementById("hud-combo-chip");
  const hudCombo = document.getElementById("hud-combo");
  const hullFill = document.getElementById("hull-fill");
  const batteryFill = document.getElementById("battery-fill");
  const hudBatteryPct = document.getElementById("hud-battery-pct");
  const hudBatteryChip = document.getElementById("hud-battery-chip");
  const ballastFill = document.getElementById("ballast-fill");
  const hudDampenerState = document.getElementById("hud-dampener-state");
  const hudTiltVal = document.getElementById("hud-tilt-val");
  const hudStabilityChip = document.getElementById("hud-stability-chip");
  const hudStabilityPct = document.getElementById("hud-stability-pct");
  const stabilityFill = document.getElementById("stability-fill");
  const hudStabilityState = document.getElementById("hud-stability-state");

  const menuBestScore = document.getElementById("menu-best-score");
  const menuBestSector = document.getElementById("menu-best-sector");
  const goReason = document.getElementById("gameover-reason");
  const goHeading = document.getElementById("gameover-heading");
  const goScore = document.getElementById("go-score");
  const goStability = document.getElementById("go-stability");
  const goTime = document.getElementById("go-time");
  const goSector = document.getElementById("go-sector");
  const goReadings = document.getElementById("go-readings");
  const goNewBest = document.getElementById("go-new-best");
  const btnNextLevel = document.getElementById("btn-next-level");
  const muteIcon = document.getElementById("mute-icon");

  function padScore(val) {
    return String(Math.floor(val)).padStart(4, "0");
  }

  function padTwo(val) {
    return String(Math.floor(val)).padStart(2, "0");
  }

  function isTouchDevice() {
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    return coarse || "ontouchstart" in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 860;
  }

  function updateHud(session) {
    hudScore.textContent = padScore(session.score);
    hudSector.textContent = padTwo(session.sector);
    hudReadings.textContent = String(session.readings);

    if (hudTimer) {
      const t = Math.max(0, Math.ceil(session.survivalTimer != null ? session.survivalTimer : 75));
      const mm = Math.floor(t / 60);
      const ss = t % 60;
      hudTimer.textContent = `${padTwo(mm)}:${padTwo(ss)}`;
      hudTimer.style.color = t <= 15 ? "#ffb4ad" : "#eff4f6";
      if (hudTimerChip) hudTimerChip.style.borderColor = t <= 15 ? "rgba(226, 100, 90, 0.85)" : "";
    }

    if (hudMission) {
      if (session.missionStatus === "COMPLETE") {
        hudMission.textContent = "COMPLETE ✓";
        hudMission.style.color = "#7ee0c6";
      } else if (session.missionStatus === "FAILED") {
        hudMission.textContent = "FAILED";
        hudMission.style.color = "#ffb4ad";
      } else {
        hudMission.textContent = `${session.missionProgress || 0}/${session.missionTarget || 5}`;
        hudMission.style.color = "#f2cf8d";
      }
    }

    if (session.combo > 1) {
      hudComboChip.classList.remove("hidden");
      hudCombo.textContent = `x${session.combo}`;
    } else {
      hudComboChip.classList.add("hidden");
    }

    const hullPct = Math.max(0, Math.min(100, session.hull));
    hullFill.style.width = `${hullPct}%`;
    hullFill.style.background =
      hullPct < 30
        ? "linear-gradient(90deg, #e2645a, #ff9d94)"
        : hullPct < 60
          ? "linear-gradient(90deg, #d4ab62, #f2cf8d)"
          : "linear-gradient(90deg, #3fb8a8, #7ee0c6)";

    if (hudTiltVal && typeof game !== "undefined" && game.getSession) {
      const tilt = session.tiltDeg != null ? session.tiltDeg : 0;
      const sign = tilt >= 0 ? "+" : "";
      hudTiltVal.textContent = `${sign}${tilt.toFixed(1)}°`;
      const absT = Math.abs(tilt);
      hudTiltVal.style.color = absT >= 30 ? "#ffb4ad" : absT > 18 ? "#f2cf8d" : "#7ee0c6";
    }

    const stabPct = Math.max(0, Math.min(100, session.stabilityPct != null ? session.stabilityPct : 100));
    const stabState = (session.stabilityState || "STABLE").toUpperCase();
    const stabClass = stabState.toLowerCase();
    hudStabilityPct.textContent = `${stabPct}%`;
    stabilityFill.style.width = `${stabPct}%`;
    stabilityFill.style.background =
      stabClass === "critical"
        ? "linear-gradient(90deg, #e2645a, #ff9d94)"
        : stabClass === "warning"
          ? "linear-gradient(90deg, #d4ab62, #f2cf8d)"
          : "linear-gradient(90deg, #3fb8a8, #7ee0c6)";
    hudStabilityState.textContent = stabState;
    hudStabilityState.className = `stability-badge ${stabClass}`;
    hudStabilityChip.classList.remove("stable", "warning", "critical");
    hudStabilityChip.classList.add(stabClass);

    const batPct = Math.max(0, Math.min(100, Math.round(session.battery != null ? session.battery : 100)));
    if (batteryFill && hudBatteryPct) {
      batteryFill.style.width = `${batPct}%`;
      if (session.batteryLow || batPct <= 25) {
        batteryFill.style.background = "linear-gradient(90deg, #e2645a, #ff9d94)";
        hudBatteryPct.textContent = batPct < 10 ? "LOW!" : `${batPct}%`;
        hudBatteryPct.style.color = "#ffb4ad";
        if (hudBatteryChip) hudBatteryChip.style.borderColor = "rgba(226, 100, 90, 0.85)";
      } else if (session.dashActive) {
        batteryFill.style.background = "linear-gradient(90deg, #f2b857, #fff0bf)";
        hudBatteryPct.textContent = `${batPct}%`;
        hudBatteryPct.style.color = "#f2cf8d";
        if (hudBatteryChip) hudBatteryChip.style.borderColor = "rgba(242, 184, 87, 0.72)";
      } else {
        batteryFill.style.background = "linear-gradient(90deg, #3fb8a8, #7ee0c6)";
        hudBatteryPct.textContent = `${batPct}%`;
        hudBatteryPct.style.color = "#7ee0c6";
        if (hudBatteryChip) hudBatteryChip.style.borderColor = "";
      }
    }

    ballastFill.style.width = `${Math.max(0, Math.min(100, session.ballast))}%`;
    if (hudDampenerState) {
      if (session.ballastActive) {
        hudDampenerState.textContent = `${session.dampenerTimer.toFixed(1)}s`;
        hudDampenerState.style.color = "#fff0bf";
        ballastFill.style.background = "linear-gradient(90deg, #3fb8a8, #7ee0c6)";
      } else if (session.dampenerCooldown > 0) {
        hudDampenerState.textContent = `${Math.ceil(session.dampenerCooldown)}s`;
        hudDampenerState.style.color = "#9fb8c7";
        ballastFill.style.background = "linear-gradient(90deg, #647d8c, #9fb8c7)";
      } else {
        hudDampenerState.textContent = "READY";
        hudDampenerState.style.color = "#7ee0c6";
        ballastFill.style.background = "linear-gradient(90deg, #c99d55, #f2cf8d)";
      }
    }
    menuBestScore.textContent = padScore(session.bestScore);
    menuBestSector.textContent = padTwo(session.bestSector);
  }

  function renderLevelsGrid(bestSector) {
    if (!levelsGrid) return;
    const levels = window.FJORD_CONFIG.LEVELS || [];
    levelsGrid.innerHTML = "";
    for (let i = 0; i < levels.length; i++) {
      const lvl = levels[i];
      const unlocked = lvl.sector <= bestSector;
      const card = document.createElement("button");
      card.type = "button";
      card.className = `level-card${unlocked ? "" : " locked"}`;
      card.disabled = !unlocked;
      card.setAttribute("role", "listitem");

      const pips = "●".repeat(lvl.stars) + "○".repeat(Math.max(0, 5 - lvl.stars));
      const statusText = unlocked ? "UNLOCKED" : "LOCKED";
      card.innerHTML = `
        <div class="level-card-top">
          <span class="level-sector">SECTOR ${padTwo(lvl.sector)}</span>
          <span class="level-status${unlocked ? "" : " locked"}">${statusText}</span>
        </div>
        <div class="level-name">${lvl.name}</div>
        <div class="level-desc">${unlocked ? lvl.desc : `Reach Sector ${padTwo(lvl.sector)} to unlock.`}</div>
        <div class="level-diff">
          <span>${lvl.difficulty}</span>
          <span>${pips}</span>
        </div>
      `;

      if (unlocked) {
        card.addEventListener("click", function () {
          overlayLevels.classList.add("hidden");
          game.startNewGame(lvl.sector);
        });
      }
      levelsGrid.appendChild(card);
    }
  }

  function handleModeChange(mode, session) {
    overlayMenu.classList.toggle("hidden", mode !== "menu");
    if (overlayLevels) overlayLevels.classList.add("hidden");
    overlayPause.classList.toggle("hidden", mode !== "paused");
    overlayGameOver.classList.toggle("hidden", mode !== "gameover");
    hudTop.classList.toggle("hidden", mode === "menu");
    if (hudControlsBar) hudControlsBar.classList.toggle("hidden", mode !== "playing");

    const showTouch = isTouchDevice() && mode === "playing";
    touchControls.classList.toggle("hidden", !showTouch);

    if (mode === "gameover") {
      const isWin = session.missionStatus === "COMPLETE";
      const maxSectors = (window.FJORD_CONFIG.LEVELS || []).length || 6;
      const hasNext = isWin && session.sector < maxSectors;

      goReason.textContent = isWin ? "MISSION COMPLETE" : session.gameoverReason;
      goReason.classList.toggle("badge-danger", !isWin);
      if (goHeading) {
        goHeading.textContent = isWin ? "Route Cleared" : "Survey Interrupted";
      }
      goScore.textContent = padScore(session.score);
      if (goStability) {
        goStability.textContent = `${Math.max(0, Math.min(100, Math.round(session.stabilityPct != null ? session.stabilityPct : 100)))}%`;
      }
      if (goTime) {
        const secs = Math.max(0, Math.floor(session.time || 0));
        goTime.textContent = `${padTwo(Math.floor(secs / 60))}:${padTwo(secs % 60)}`;
      }
      goSector.textContent = padTwo(session.sector);
      goReadings.textContent = String(session.readings);
      goNewBest.classList.toggle("hidden", !session.newBest);
      if (btnNextLevel) btnNextLevel.classList.toggle("hidden", !hasNext);
    }

    updateHud(session);
  }

  const game = window.FjordGame(canvas, {
    onHudUpdate: updateHud,
    onModeChange: handleModeChange,
    isTouch: isTouchDevice
  });

  // Smooth title-screen exit transition into gameplay
  function launchWithTransition(startSector) {
    if (!overlayMenu.classList.contains("hidden")) {
      overlayMenu.classList.add("overlay-exit");
      window.setTimeout(function () {
        overlayMenu.classList.remove("overlay-exit");
        game.startNewGame(startSector);
      }, 280);
    } else {
      game.startNewGame(startSector);
    }
  }

  // Primary buttons
  document.getElementById("btn-start").addEventListener("click", function () {
    launchWithTransition(1);
  });
  const btnLevels = document.getElementById("btn-levels");
  if (btnLevels && overlayLevels) {
    btnLevels.addEventListener("click", function () {
      renderLevelsGrid(game.getSession().bestSector);
      overlayMenu.classList.add("hidden");
      overlayLevels.classList.remove("hidden");
    });
  }
  const btnLevelsBack = document.getElementById("btn-levels-back");
  if (btnLevelsBack && overlayLevels) {
    btnLevelsBack.addEventListener("click", function () {
      overlayLevels.classList.add("hidden");
      overlayMenu.classList.remove("hidden");
    });
  }
  if (btnNextLevel) {
    btnNextLevel.addEventListener("click", function () {
      const cur = game.getSession().sector || 1;
      game.startNewGame(cur + 1);
    });
  }
  document.getElementById("btn-retry").addEventListener("click", function () {
    game.startNewGame(game.getSession().sector || 1);
  });
  document.getElementById("btn-restart-pause").addEventListener("click", function () {
    game.startNewGame();
  });
  document.getElementById("btn-resume").addEventListener("click", function () {
    game.togglePause();
  });
  document.getElementById("btn-pause").addEventListener("click", function () {
    game.togglePause();
  });
  document.getElementById("btn-menu-pause").addEventListener("click", function () {
    game.returnToMenu();
  });
  document.getElementById("btn-menu-go").addEventListener("click", function () {
    game.returnToMenu();
  });
  document.getElementById("btn-mute").addEventListener("click", function () {
    const muted = window.FjordAudio.toggleMute();
    muteIcon.textContent = muted ? "×" : "♪";
  });
  const volumeSlider = document.getElementById("volume-slider");
  if (volumeSlider) {
    volumeSlider.addEventListener("input", function () {
      window.FjordAudio.unlock();
      const val = Number(volumeSlider.value) / 100;
      window.FjordAudio.setVolume(val);
      if (val > 0 && window.FjordAudio.isMuted()) {
        window.FjordAudio.setMuted(false);
        muteIcon.textContent = "♪";
      }
    });
  }

  // Helper to resolve keyboard event to canonical code (supports e.code and e.key fallback)
  function normalizeKeyCode(e) {
    const code = e.code;
    if (
      code === "ArrowLeft" || code === "KeyA" ||
      code === "ArrowRight" || code === "KeyD" ||
      code === "Space" || code === "ShiftLeft" || code === "ShiftRight" ||
      code === "KeyP" || code === "Escape" || code === "KeyM" || code === "Enter"
    ) {
      return code;
    }
    const k = (e.key || "").toLowerCase();
    if (k === "a") return "KeyA";
    if (k === "d") return "KeyD";
    if (k === "arrowleft" || k === "left") return "ArrowLeft";
    if (k === "arrowright" || k === "right") return "ArrowRight";
    if (k === " ") return "Space";
    if (k === "shift") return "ShiftLeft";
    if (k === "p") return "KeyP";
    if (k === "escape") return "Escape";
    if (k === "m") return "KeyM";
    if (k === "enter") return "Enter";
    return "";
  }

  function resetTouchVisuals() {
    const ids = ["btn-left", "btn-right", "btn-ballast"];
    for (let i = 0; i < ids.length; i++) {
      const el = document.getElementById(ids[i]);
      if (el) el.classList.remove("active");
    }
  }

  // Keyboard bindings
  window.addEventListener("keydown", function (e) {
    const code = normalizeKeyCode(e);
    if (!code) return;

    if (code === "ArrowLeft" || code === "ArrowRight" || code === "Space") {
      e.preventDefault();
    }

    if (e.repeat && (code === "KeyP" || code === "Escape" || code === "KeyM" || code === "Enter")) {
      return;
    }

    if (code === "KeyP" || code === "Escape") {
      game.togglePause();
      resetTouchVisuals();
      return;
    }

    if (code === "KeyM") {
      const muted = window.FjordAudio.toggleMute();
      muteIcon.textContent = muted ? "×" : "♪";
      return;
    }

    if (code === "Enter" && game.getSession().mode !== "playing") {
      game.startNewGame();
      return;
    }

    game.setKey(code, true);
    if (code === "ArrowLeft" || code === "KeyA") {
      const el = document.getElementById("btn-left");
      if (el) el.classList.add("active");
    } else if (code === "ArrowRight" || code === "KeyD") {
      const el = document.getElementById("btn-right");
      if (el) el.classList.add("active");
    } else if (code === "Space" || code === "ShiftLeft" || code === "ShiftRight") {
      const el = document.getElementById("btn-ballast");
      if (el) el.classList.add("active");
    }
  });

  window.addEventListener("keyup", function (e) {
    const code = normalizeKeyCode(e);
    if (!code) return;
    game.setKey(code, false);
    if (code === "ArrowLeft" || code === "KeyA") {
      const el = document.getElementById("btn-left");
      if (el) el.classList.remove("active");
    } else if (code === "ArrowRight" || code === "KeyD") {
      const el = document.getElementById("btn-right");
      if (el) el.classList.remove("active");
    } else if (code === "Space" || code === "ShiftLeft" || code === "ShiftRight") {
      const el = document.getElementById("btn-ballast");
      if (el) el.classList.remove("active");
    }
  });

  // Stuck-key & stuck-touch protection on blur / tab switch
  function handleFocusLoss() {
    game.clearInputs();
    resetTouchVisuals();
  }
  window.addEventListener("blur", handleFocusLoss);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) handleFocusLoss();
  });

  // Multi-touch safe pointer bindings for mobile / tablet controls
  function bindTouchButton(id, control) {
    const el = document.getElementById(id);
    if (!el) return;
    const activePointers = new Set();

    const press = function (e) {
      e.preventDefault();
      window.FjordAudio.unlock();
      activePointers.add(e.pointerId);
      if (el.setPointerCapture) {
        try {
          el.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
      el.classList.add("active");
      game.setTouch(control, true);
    };

    const release = function (e) {
      e.preventDefault();
      activePointers.delete(e.pointerId);
      if (activePointers.size === 0) {
        el.classList.remove("active");
        game.setTouch(control, false);
      }
    };

    el.addEventListener("pointerdown", press);
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", function () {
      activePointers.clear();
      el.classList.remove("active");
      game.setTouch(control, false);
    });
    el.addEventListener("contextmenu", function (e) {
      e.preventDefault();
    });
  }

  bindTouchButton("btn-left", "left");
  bindTouchButton("btn-right", "right");
  bindTouchButton("btn-ballast", "ballast");

  function handleViewportChange() {
    game.resize();
    const session = game.getSession();
    const showTouch = isTouchDevice() && session.mode === "playing";
    touchControls.classList.toggle("hidden", !showTouch);
  }

  window.addEventListener("resize", handleViewportChange);
  window.addEventListener("orientationchange", function () {
    window.setTimeout(handleViewportChange, 120);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", handleViewportChange);
  }

  // Simulated instrument calibration loading sequence on the live Arctic title screen
  const menuLoader = document.getElementById("menu-loader");
  const loaderFill = document.getElementById("loader-fill");
  const loaderLabel = document.getElementById("loader-label");
  const menuActions = document.getElementById("menu-actions");

  if (menuLoader && loaderFill && loaderLabel && menuActions) {
    let pct = 0;
    const stages = [
      "CALIBRATING INCLINOMETER…",
      "SYNCING FJORD CHARTS…",
      "PRIMING BALLAST RAILS…",
      "INSTRUMENTS READY"
    ];
    const timer = window.setInterval(function () {
      pct = Math.min(100, pct + 10 + Math.floor(Math.random() * 14));
      loaderFill.style.width = `${pct}%`;
      const idx = pct >= 100 ? 3 : pct >= 65 ? 2 : pct >= 35 ? 1 : 0;
      loaderLabel.textContent = `${stages[idx]} ${pct}%`;
      if (pct >= 100) {
        window.clearInterval(timer);
        window.setTimeout(function () {
          menuLoader.classList.add("hidden");
          menuActions.classList.remove("hidden");
        }, 200);
      }
    }, 85);
  }

  handleModeChange("menu", game.getSession());
  game.startLoop();
})();
