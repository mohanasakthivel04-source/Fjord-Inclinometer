/* G1073 - Fjord Inclinometer | Layered HTML5 Canvas Renderer */
window.FjordRenderer = (function () {
  const CFG = window.FJORD_CONFIG;
  const ENT = window.FjordEntities;

  function getLayout(width, height, isTouch) {
    const isPortrait = height > width;
    const isMobile = width <= 640;
    const isShort = height <= 520;

    // Unified scale factor anchored to a 1280x720 desktop reference
    const scaleW = width / 1280;
    const scaleH = height / 720;
    const rawScale = isPortrait
      ? Math.min(scaleW * 1.65, scaleH * 0.92)
      : Math.min(scaleW * 1.15, scaleH * 1.05);
    const entityScale = Math.max(0.62, Math.min(1.18, rawScale));

    // Keep vessel sightlines balanced on narrow portrait vs wide desktop
    const vesselXRatio = isMobile && isPortrait ? 0.28 : isPortrait ? 0.29 : 0.30;

    // Keep waterline comfortably above the inclinometer dial and touch controls
    const waterRatio = isShort ? 0.60 : isMobile && isPortrait ? 0.60 : isPortrait ? 0.63 : CFG.WATER_RATIO;

    // Dial sizing & safe vertical clearance above bottom touch controls
    const maxDialByWidth = width * (isMobile ? 0.25 : 0.19);
    const maxDialByHeight = height * (isShort ? 0.20 : 0.155);
    const dialRadius = Math.max(52, Math.min(98, maxDialByWidth, maxDialByHeight));

    const touchClearance = isTouch
      ? (isShort ? 18 : isMobile ? 74 : 26)
      : 18;
    const dialBottomOffset = Math.max(touchClearance + 14, dialRadius * 0.28 + touchClearance * 0.6);

    const windY = isMobile && isPortrait ? Math.max(108, height * 0.19) : isShort ? Math.max(66, height * 0.19) : height * 0.22;

    return {
      width: width,
      height: height,
      isPortrait: isPortrait,
      isMobile: isMobile,
      isShort: isShort,
      entityScale: entityScale,
      vesselXRatio: vesselXRatio,
      waterRatio: waterRatio,
      waterY: height * waterRatio,
      dialRadius: dialRadius,
      dialBottomOffset: dialBottomOffset,
      windY: windY
    };
  }

  function drawSky(ctx, w, h, waterY, palette, time) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, waterY);
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(0.55, palette.skyMid);
    skyGrad.addColorStop(1, palette.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, waterY + 4);

    // Subtle Nordic sun / moon disc
    const sunX = w * 0.72;
    const sunY = waterY * 0.36;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, Math.min(w, h) * 0.34);
    glow.addColorStop(0, palette.sunGlow);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, Math.min(w, h) * 0.34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.sunColor;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(sunX, sunY, Math.max(18, Math.min(w, h) * 0.042), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Aurora ribbons in dusk/night sectors
    if (palette.aurora > 0) {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        const baseY = waterY * (0.16 + i * 0.11);
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= w; x += 28) {
          const wave = Math.sin(x * 0.006 + time * (0.35 + i * 0.12) + i * 2) * 26;
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(w, baseY + 60);
        ctx.lineTo(0, baseY + 60);
        ctx.closePath();

        const aurGrad = ctx.createLinearGradient(0, baseY - 25, 0, baseY + 55);
        aurGrad.addColorStop(0, "rgba(63, 232, 184, 0)");
        aurGrad.addColorStop(0.5, `rgba(${i === 1 ? "95, 224, 240" : "74, 232, 178"}, ${palette.aurora * 0.16})`);
        aurGrad.addColorStop(1, "rgba(63, 232, 184, 0)");
        ctx.fillStyle = aurGrad;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function ridgeHeight(x, seed, amp, freq) {
    return (
      Math.abs(Math.sin(x * freq + seed)) * amp * 0.56 +
      Math.sin(x * freq * 2.13 + seed * 1.7) * amp * 0.24 +
      Math.cos(x * freq * 0.49 - seed * 0.8) * amp * 0.2 +
      amp * 0.42
    );
  }

  function drawMountainLayer(ctx, w, waterY, scroll, seed, amp, freq, color, snowColor, snowAmount) {
    const step = 18;
    ctx.beginPath();
    ctx.moveTo(0, waterY + 12);
    const points = [];
    for (let x = 0; x <= w + step; x += step) {
      const h = ridgeHeight(x + scroll, seed, amp, freq);
      const y = waterY - h;
      points.push({ x: x, y: y, h: h });
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w + step, waterY + 12);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    // Snow highlight along the upper crests
    if (snowAmount > 0) {
      ctx.save();
      ctx.strokeStyle = snowColor;
      ctx.globalAlpha = snowAmount;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = "round";
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        if (p.h > amp * 0.72) {
          if (!drawing) {
            ctx.moveTo(p.x, p.y + 1.5);
            drawing = true;
          } else {
            ctx.lineTo(p.x, p.y + 1.5);
          }
        } else {
          drawing = false;
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawMist(ctx, w, waterY) {
    const mistGrad = ctx.createLinearGradient(0, waterY - 95, 0, waterY + 6);
    mistGrad.addColorStop(0, "rgba(210, 228, 236, 0)");
    mistGrad.addColorStop(1, "rgba(210, 228, 236, 0.22)");
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, waterY - 95, w, 101);
  }

  function drawWater(ctx, w, h, waterY, session, palette) {
    const step = 14;
    const path = new Path2D();
    path.moveTo(0, h);
    for (let x = 0; x <= w + step; x += step) {
      const wave = ENT.sampleWave(x, session.worldX, session.time, session.waveAmp, session.waveSpeed);
      path.lineTo(x, waterY + wave.offsetY);
    }
    path.lineTo(w + step, h);
    path.closePath();

    const waterGrad = ctx.createLinearGradient(0, waterY - 25, 0, h);
    waterGrad.addColorStop(0, palette.waterTop);
    waterGrad.addColorStop(0.55, "#0e3747");
    waterGrad.addColorStop(1, palette.waterDeep);
    ctx.fillStyle = waterGrad;
    ctx.fill(path);

    // Foam crest highlight
    ctx.save();
    ctx.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      const wave = ENT.sampleWave(x, session.worldX, session.time, session.waveAmp, session.waveSpeed);
      if (x === 0) ctx.moveTo(x, waterY + wave.offsetY);
      else ctx.lineTo(x, waterY + wave.offsetY);
    }
    ctx.strokeStyle = palette.foam;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Subtle secondary depth swell line
    ctx.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      const wave = ENT.sampleWave(
        x + 40,
        session.worldX * 0.85,
        session.time * 0.9,
        session.waveAmp * 0.6,
        session.waveSpeed * 0.85
      );
      if (x === 0) ctx.moveTo(x, waterY + 34 + wave.offsetY);
      else ctx.lineTo(x, waterY + 34 + wave.offsetY);
    }
    ctx.strokeStyle = "rgba(180, 224, 232, 0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawBeacon(ctx, beacon, layout, session) {
    const screenX = beacon.x;
    const wave = ENT.sampleWave(screenX, session.worldX, session.time, session.waveAmp, session.waveSpeed);
    const y = layout.waterY + wave.offsetY;
    const bobAngle = (wave.slopeDeg * 0.45 * Math.PI) / 180;

    ctx.save();
    ctx.translate(screenX, y);
    ctx.rotate(bobAngle);
    ctx.scale(layout.entityScale, layout.entityScale);

    const activeColor = beacon.scored
      ? CFG.COLORS.tealBright
      : beacon.missed
        ? "rgba(226, 100, 90, 0.7)"
        : CFG.COLORS.amber;

    // Vertical calibration beam
    if (!beacon.scored && !beacon.missed) {
      const beamGrad = ctx.createLinearGradient(0, -155, 0, -8);
      beamGrad.addColorStop(0, "rgba(126, 224, 198, 0)");
      beamGrad.addColorStop(1, "rgba(242, 207, 141, 0.24)");
      ctx.fillStyle = beamGrad;
      ctx.fillRect(-16, -155, 32, 147);
    }

    // Buoy hull
    ctx.fillStyle = "#1a2f3d";
    ctx.strokeStyle = CFG.COLORS.brass;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.lineTo(14, 4);
    ctx.lineTo(10, -10);
    ctx.lineTo(-10, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Mast
    ctx.strokeStyle = "#b8c7ce";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, -54);
    ctx.stroke();

    // Beacon lantern glow
    const pulse = 0.7 + 0.3 * Math.sin(session.time * 5 + beacon.pulse);
    ctx.fillStyle = activeColor;
    ctx.globalAlpha = beacon.scored ? 0.9 : pulse;
    ctx.beginPath();
    ctx.arc(0, -58, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(0, -58, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Target angle placard above buoy
    if (!beacon.scored && !beacon.missed) {
      const sign = beacon.targetTilt > 0 ? "+" : "";
      const label = `${sign}${beacon.targetTilt.toFixed(0)}°`;
      ctx.fillStyle = "rgba(11, 24, 34, 0.84)";
      ctx.strokeStyle = CFG.COLORS.brass;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-24, -92, 48, 22, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = CFG.COLORS.brassBright;
      ctx.font = "700 11px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 0, -81);
    }

    ctx.restore();
  }

  function drawHazard(ctx, hazard, layout, session) {
    const wave = ENT.sampleWave(hazard.x, session.worldX, session.time, session.waveAmp, session.waveSpeed);
    const y = layout.waterY + wave.offsetY;
    const rad = (wave.slopeDeg * 0.6 * Math.PI) / 180;
    const hw = hazard.width * 0.5;
    const hh = hazard.height;

    ctx.save();
    ctx.translate(hazard.x, y);
    ctx.rotate(rad);
    ctx.scale(layout.entityScale, layout.entityScale);

    // Submerged ice keel tint
    ctx.fillStyle = "rgba(42, 128, 146, 0.45)";
    ctx.beginPath();
    ctx.moveTo(-hw * 0.85, 2);
    ctx.lineTo(hw * 0.85, 2);
    ctx.lineTo(hw * 0.45, 16);
    ctx.lineTo(-hw * 0.55, 14);
    ctx.closePath();
    ctx.fill();

    // Jagged above-water glacial floe
    ctx.fillStyle = "#b9dae6";
    ctx.strokeStyle = "#e8f6fb";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-hw, 5);
    ctx.lineTo(-hw * 0.6, -hh * 0.78);
    ctx.lineTo(-hw * 0.08, -hh);
    ctx.lineTo(hw * 0.45, -hh * 0.62);
    ctx.lineTo(hw, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shadow facet
    ctx.fillStyle = "rgba(25, 78, 99, 0.34)";
    ctx.beginPath();
    ctx.moveTo(-hw * 0.08, -hh);
    ctx.lineTo(hw * 0.45, -hh * 0.62);
    ctx.lineTo(hw, 5);
    ctx.lineTo(hw * 0.04, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawVessel(ctx, layout, vessel, session) {
    const x = layout.width * layout.vesselXRatio;
    const wave = ENT.sampleWave(x, session.worldX, session.time, session.waveAmp, session.waveSpeed);
    const y = layout.waterY + wave.offsetY + vessel.bobY;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((vessel.tiltDeg * Math.PI) / 180);
    ctx.scale(layout.entityScale, layout.entityScale);

    // Invulnerability blink after ice impact
    if (vessel.invulnTimer > 0 && Math.floor(vessel.invulnTimer * 16) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // Ballast stabilizer aura
    if (session.ballastActive) {
      const aura = ctx.createRadialGradient(0, -10, 8, 0, -10, 62);
      aura.addColorStop(0, "rgba(242, 207, 141, 0.28)");
      aura.addColorStop(1, "rgba(242, 207, 141, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -10, 62, 0, Math.PI * 2);
      ctx.fill();
    }

    // Target lock ring on vessel when inside beacon band
    if (vessel.inTargetBand) {
      ctx.strokeStyle = "rgba(126, 224, 198, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -14, 52, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Hull shadow keel
    ctx.fillStyle = "#101f2b";
    ctx.beginPath();
    ctx.moveTo(-48, -4);
    ctx.lineTo(52, -4);
    ctx.lineTo(38, 16);
    ctx.lineTo(-34, 16);
    ctx.closePath();
    ctx.fill();

    // Main survey vessel hull (deep Nordic slate with brass trim)
    const hullGrad = ctx.createLinearGradient(0, -18, 0, 14);
    hullGrad.addColorStop(0, "#2b4657");
    hullGrad.addColorStop(1, "#132633");
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = CFG.COLORS.brass;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-54, -12);
    ctx.lineTo(58, -14);
    ctx.lineTo(44, 10);
    ctx.lineTo(-40, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brass waterline stripe
    ctx.strokeStyle = CFG.COLORS.brassBright;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-46, 0);
    ctx.lineTo(49, -1);
    ctx.stroke();

    // Cabin / wheelhouse
    ctx.fillStyle = "#d9e4e8";
    ctx.strokeStyle = "#223947";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-22, -38, 38, 25, 4);
    ctx.fill();
    ctx.stroke();

    // Warm lit cabin windows
    ctx.fillStyle = "#f2c879";
    ctx.fillRect(-15, -31, 9, 9);
    ctx.fillRect(-2, -31, 11, 9);

    // Cabin roof
    ctx.fillStyle = "#1f3545";
    ctx.fillRect(-26, -42, 46, 5);

    // Inclinometer mast + brass lamp
    ctx.strokeStyle = CFG.COLORS.brass;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, -42);
    ctx.lineTo(10, -76);
    ctx.stroke();

    // Mast pennant
    const flutter = Math.sin(session.time * 9) * 3.5;
    ctx.fillStyle = CFG.COLORS.danger;
    ctx.beginPath();
    ctx.moveTo(10, -75);
    ctx.lineTo(-14, -69 + flutter);
    ctx.lineTo(10, -64);
    ctx.closePath();
    ctx.fill();

    // Bow lantern
    ctx.fillStyle = "#ffe29e";
    ctx.beginPath();
    ctx.arc(54, -18, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawParticles(ctx, atmosphere, sprays, w, h) {
    // Snow / mist motes
    ctx.save();
    for (let i = 0; i < atmosphere.length; i++) {
      const m = atmosphere[i];
      ctx.fillStyle = `rgba(235, 246, 250, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Water spray & spark particles
    for (let i = 0; i < sprays.length; i++) {
      const p = sprays[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawInclinometerDial(ctx, layout, vessel, session) {
    const radius = layout.dialRadius;
    const cx = layout.width * 0.5;
    const cy = layout.height - layout.dialBottomOffset;

    ctx.save();
    ctx.translate(cx, cy);

    // Outer slate backing arc
    ctx.fillStyle = "rgba(9, 21, 30, 0.84)";
    ctx.strokeStyle = CFG.COLORS.brass;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 12, Math.PI * 1.08, Math.PI * 1.92);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bevel ring
    ctx.strokeStyle = "rgba(242, 207, 141, 0.26)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 6, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    // Map [-45°, +45°] -> angle around top (-PI/2)
    const maxAngle = CFG.MAX_TILT_DEG;
    const spanRad = Math.PI * 0.76; // total arc sweep
    function degToArc(deg) {
      return -Math.PI / 2 + (deg / maxAngle) * (spanRad * 0.5);
    }

    // Danger zones on outer rim
    ctx.lineWidth = 7;
    ctx.strokeStyle = "rgba(226, 100, 90, 0.75)";
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1, degToArc(-maxAngle), degToArc(-CFG.DANGER_TILT_DEG));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1, degToArc(CFG.DANGER_TILT_DEG), degToArc(maxAngle));
    ctx.stroke();

    // Target green calibration band
    const bandStart = Math.max(-maxAngle, session.targetTilt - session.targetBand);
    const bandEnd = Math.min(maxAngle, session.targetTilt + session.targetBand);
    ctx.lineWidth = 10;
    ctx.strokeStyle = vessel.inTargetBand
      ? "rgba(126, 224, 198, 0.92)"
      : "rgba(63, 184, 168, 0.52)";
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1, degToArc(bandStart), degToArc(bandEnd));
    ctx.stroke();

    // Degree tick marks
    for (let deg = -45; deg <= 45; deg += 5) {
      const a = degToArc(deg);
      const isMajor = deg % 15 === 0;
      const inner = isMajor ? radius - 20 : radius - 13;
      const outer = radius - 6;
      ctx.strokeStyle = isMajor ? CFG.COLORS.ivory : "rgba(239, 244, 246, 0.45)";
      ctx.lineWidth = isMajor ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      ctx.stroke();
    }

    // Needle pointing to current vessel tilt
    const needleAngle = degToArc(vessel.tiltDeg);
    const absTilt = Math.abs(vessel.tiltDeg);
    const needleColor =
      absTilt >= CFG.DANGER_TILT_DEG
        ? CFG.COLORS.danger
        : vessel.inTargetBand
          ? CFG.COLORS.tealBright
          : CFG.COLORS.brassBright;

    ctx.strokeStyle = needleColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(needleAngle) * (radius - 10), Math.sin(needleAngle) * (radius - 10));
    ctx.stroke();

    // Center brass pivot cap
    ctx.fillStyle = CFG.COLORS.brass;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#11202c";
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Live numeric tilt readout
    const sign = vessel.tiltDeg >= 0 ? "+" : "";
    ctx.fillStyle = needleColor;
    ctx.font = "700 15px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${sign}${vessel.tiltDeg.toFixed(1)}°`, 0, -radius * 0.44);

    // Label below readout
    ctx.fillStyle = CFG.COLORS.brass;
    ctx.font = "600 9px Consolas, monospace";
    ctx.fillText(
      vessel.inTargetBand ? "LOCKED" : `TARGET ${session.targetTilt >= 0 ? "+" : ""}${session.targetTilt.toFixed(0)}°`,
      0,
      -radius * 0.25
    );

    ctx.restore();
  }

  function drawWindIndicator(ctx, layout, session) {
    const cx = layout.width - (layout.isMobile ? 12 : 24);
    const cy = layout.windY;
    const strength = Math.max(-1, Math.min(1, session.windForce / 24));
    if (Math.abs(strength) < 0.08) return;

    const boxW = layout.isMobile ? 96 : 108;
    const boxH = layout.isMobile ? 32 : 36;
    const barHalf = layout.isMobile ? 34 : 42;

    ctx.save();
    ctx.fillStyle = "rgba(9, 21, 30, 0.72)";
    ctx.strokeStyle = "rgba(212, 171, 98, 0.42)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cx - boxW, cy - boxH * 0.5, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = CFG.COLORS.brass;
    ctx.font = "600 9px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText("GUST", cx - boxW + 10, cy - 3);

    const barMid = cx - boxW * 0.5;
    const barLen = strength * barHalf;
    ctx.strokeStyle = Math.abs(strength) > 0.6 ? CFG.COLORS.danger : CFG.COLORS.tealBright;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(barMid, cy + 8);
    ctx.lineTo(barMid + barLen, cy + 8);
    ctx.stroke();
    ctx.restore();
  }

  function drawPopupsAndBanner(ctx, w, h, session, palette) {
    // Floating score / status popups
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < session.popups.length; i++) {
      const p = session.popups[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.font = "700 15px Consolas, monospace";
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();

    // Sector transition banner
    if (session.sectorBannerTimer > 0) {
      const alpha = Math.min(1, session.sectorBannerTimer * 0.9);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = "center";
      ctx.fillStyle = CFG.COLORS.brassBright;
      ctx.font = "700 12px Consolas, monospace";
      ctx.fillText(`SECTOR ${String(session.sector).padStart(2, "0")}`, w * 0.5, h * 0.22);
      ctx.fillStyle = CFG.COLORS.ivory;
      ctx.font = "700 28px Georgia, serif";
      ctx.fillText(palette.name, w * 0.5, h * 0.22 + 30);
      ctx.restore();
    }
  }

  function render(ctx, layout, session, vessel, beacons, hazards, atmosphere, sprays) {
    const width = layout.width;
    const height = layout.height;
    const waterY = layout.waterY;
    const palette = CFG.SECTORS[(session.sector - 1) % CFG.SECTORS.length];

    ctx.save();

    // Subtle screen shake on impact or heavy over-tilt
    if (session.screenShake > 0.1) {
      const sx = (Math.random() - 0.5) * session.screenShake;
      const sy = (Math.random() - 0.5) * session.screenShake;
      ctx.translate(sx, sy);
    }

    drawSky(ctx, width, height, waterY, palette, session.time);

    // Three parallax fjord cliff layers
    drawMountainLayer(
      ctx, width, waterY, session.worldX * 0.10, 1.2,
      Math.min(195, height * 0.30), 0.0029, palette.farCliff, palette.snowCap, 0.55
    );
    drawMountainLayer(
      ctx, width, waterY, session.worldX * 0.22, 3.8,
      Math.min(145, height * 0.22), 0.0041, palette.midCliff, palette.snowCap, 0.40
    );
    drawMist(ctx, width, waterY);
    drawMountainLayer(
      ctx, width, waterY, session.worldX * 0.38, 7.1,
      Math.min(82, height * 0.13), 0.0056, palette.nearCliff, palette.snowCap, 0.18
    );

    // Beacons behind/along waterline
    for (let i = 0; i < beacons.length; i++) {
      drawBeacon(ctx, beacons[i], layout, session);
    }

    // Hazards
    for (let i = 0; i < hazards.length; i++) {
      drawHazard(ctx, hazards[i], layout, session);
    }

    // Vessel
    drawVessel(ctx, layout, vessel, session);

    // Animated glacial water foreground
    drawWater(ctx, width, height, waterY, session, palette);

    // Atmosphere & sprays
    drawParticles(ctx, atmosphere, sprays, width, height);

    // Live inclinometer dial & wind indicator during gameplay/paused
    if (session.mode === "playing" || session.mode === "paused") {
      drawInclinometerDial(ctx, layout, vessel, session);
      drawWindIndicator(ctx, layout, session);
      drawPopupsAndBanner(ctx, width, height, session, palette);
    }

    // Screen flash on capture / collision
    if (session.flashAlpha > 0.01) {
      ctx.fillStyle = session.flashColor;
      ctx.globalAlpha = session.flashAlpha;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
  }

  return {
    getLayout: getLayout,
    render: render
  };
})();
