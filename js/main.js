/* G1073 - Fjord Inclinometer | Application Entry Point */
(function () {
  const canvas = document.getElementById("game-canvas");
  const hudTop = document.getElementById("hud-top");
  const touchControls = document.getElementById("touch-controls");

  const overlayMenu = document.getElementById("overlay-menu");
  const overlayPause = document.getElementById("overlay-pause");
  const overlayGameOver = document.getElementById("overlay-gameover");

  const hudScore = document.getElementById("hud-score");
  const hudSector = document.getElementById("hud-sector");
  const hudReadings = document.getElementById("hud-readings");
  const hudComboChip = document.getElementById("hud-combo-chip");
  const hudCombo = document.getElementById("hud-combo");
  const hullFill = document.getElementById("hull-fill");
  const ballastFill = document.getElementById("ballast-fill");

  const menuBestScore = document.getElementById("menu-best-score");
  const menuBestSector = document.getElementById("menu-best-sector");
  const goReason = document.getElementById("gameover-reason");
  const goScore = document.getElementById("go-score");
  const goSector = document.getElementById("go-sector");
  const goReadings = document.getElementById("go-readings");
  const goNewBest = document.getElementById("go-new-best");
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

    ballastFill.style.width = `${Math.max(0, Math.min(100, session.ballast))}%`;
    menuBestScore.textContent = padScore(session.bestScore);
    menuBestSector.textContent = padTwo(session.bestSector);
  }

  function handleModeChange(mode, session) {
    overlayMenu.classList.toggle("hidden", mode !== "menu");
    overlayPause.classList.toggle("hidden", mode !== "paused");
    overlayGameOver.classList.toggle("hidden", mode !== "gameover");
    hudTop.classList.toggle("hidden", mode === "menu");

    const showTouch = isTouchDevice() && mode === "playing";
    touchControls.classList.toggle("hidden", !showTouch);

    if (mode === "gameover") {
      goReason.textContent = session.gameoverReason;
      goScore.textContent = padScore(session.score);
      goSector.textContent = padTwo(session.sector);
      goReadings.textContent = String(session.readings);
      goNewBest.classList.toggle("hidden", !session.newBest);
    }

    updateHud(session);
  }

  const game = window.FjordGame(canvas, {
    onHudUpdate: updateHud,
    onModeChange: handleModeChange,
    isTouch: isTouchDevice
  });

  // Primary buttons
  document.getElementById("btn-start").addEventListener("click", function () {
    game.startNewGame();
  });
  document.getElementById("btn-retry").addEventListener("click", function () {
    game.startNewGame();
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

  // Keyboard bindings
  window.addEventListener("keydown", function (e) {
    if (
      e.code === "ArrowLeft" ||
      e.code === "ArrowRight" ||
      e.code === "Space"
    ) {
      e.preventDefault();
    }

    if (e.code === "KeyP" || e.code === "Escape") {
      game.togglePause();
      return;
    }

    if (e.code === "KeyM") {
      const muted = window.FjordAudio.toggleMute();
      muteIcon.textContent = muted ? "×" : "♪";
      return;
    }

    if (e.code === "Enter" && game.getSession().mode !== "playing") {
      game.startNewGame();
      return;
    }

    game.setKey(e.code, true);
  });

  window.addEventListener("keyup", function (e) {
    game.setKey(e.code, false);
  });

  // Touch / pointer bindings
  function bindTouchButton(id, control) {
    const el = document.getElementById(id);
    if (!el) return;
    const press = function (e) {
      e.preventDefault();
      el.classList.add("active");
      game.setTouch(control, true);
    };
    const release = function (e) {
      e.preventDefault();
      el.classList.remove("active");
      game.setTouch(control, false);
    };
    el.addEventListener("pointerdown", press);
    el.addEventListener("pointerup", release);
    el.addEventListener("pointerleave", release);
    el.addEventListener("pointercancel", release);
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

  handleModeChange("menu", game.getSession());
  game.startLoop();
})();
