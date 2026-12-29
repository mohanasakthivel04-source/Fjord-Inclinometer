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

    // Drifting multi-puff Arctic clouds across two parallax layers
    ctx.save();
    const cloudDefs = [
      { seed: 0.08, y: 0.13, scale: 1.05, speed: 5.5, alpha: 0.85 },
      { seed: 0.34, y: 0.22, scale: 0.82, speed: 3.4, alpha: 0.65 },
      { seed: 0.57, y: 0.11, scale: 1.25, speed: 6.2, alpha: 0.90 },
      { seed: 0.78, y: 0.27, scale: 0.74, speed: 2.8, alpha: 0.55 },
      { seed: 0.92, y: 0.17, scale: 0.96, speed: 4.4, alpha: 0.72 }
    ];
    for (let i = 0; i < cloudDefs.length; i++) {
      const c = cloudDefs[i];
      const span = w + 380;
      const cx = ((c.seed * span - time * c.speed) % span + span) % span - 190;
      const cy = waterY * c.y;
      const s = c.scale;

      ctx.globalAlpha = c.alpha;
      ctx.fillStyle = palette.cloudColor || "rgba(232, 243, 248, 0.22)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 74 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 42 * s, cy + 4 * s, 44 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 38 * s, cy + 3 * s, 52 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 8 * s, cy - 8 * s, 38 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle sunlit underside edge
      ctx.globalAlpha = c.alpha * 0.35;
      ctx.fillStyle = palette.sunColor || "#fff4d9";
      ctx.beginPath();
      ctx.ellipse(cx + 6 * s, cy + 9 * s, 56 * s, 4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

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

  function drawDistantGlacier(ctx, w, waterY, scroll, palette) {
    // Sweeping Arctic glacier massif anchored in the far fjord valley
    const baseWidth = Math.max(460, w * 0.62);
    const wrap = w + baseWidth * 0.9;
    const gx = ((w * 0.52 - scroll * 0.045) % wrap + wrap) % wrap - baseWidth * 0.35;
    const topY = waterY - Math.min(185, waterY * 0.42);
    const midY = waterY - Math.min(92, waterY * 0.21);

    ctx.save();
    // Main glacier body gradient
    const gGrad = ctx.createLinearGradient(gx, topY, gx, waterY);
    gGrad.addColorStop(0, palette.glacierLight || "#d8f0f7");
    gGrad.addColorStop(0.55, palette.glacierMid || "#89bfd2");
    gGrad.addColorStop(1, palette.glacierDeep || "#4d869e");

    ctx.beginPath();
    ctx.moveTo(gx - baseWidth * 0.08, waterY + 6);
    ctx.lineTo(gx + baseWidth * 0.06, midY + 18);
    ctx.lineTo(gx + baseWidth * 0.22, topY + 26);
    ctx.lineTo(gx + baseWidth * 0.42, topY);
    ctx.lineTo(gx + baseWidth * 0.64, topY + 18);
    ctx.lineTo(gx + baseWidth * 0.84, midY - 4);
    ctx.lineTo(gx + baseWidth * 1.02, waterY + 6);
    ctx.closePath();
    ctx.fillStyle = gGrad;
    ctx.fill();

    // Sunlit glacier tongue facet
    ctx.fillStyle = palette.glacierLight || "#e4f6fc";
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(gx + baseWidth * 0.42, topY);
    ctx.lineTo(gx + baseWidth * 0.64, topY + 18);
    ctx.lineTo(gx + baseWidth * 0.72, waterY + 4);
    ctx.lineTo(gx + baseWidth * 0.34, waterY + 4);
    ctx.closePath();
    ctx.fill();

    // Deep blue calving cliff face & vertical crevasses
    ctx.globalAlpha = 0.68;
    ctx.fillStyle = palette.glacierDeep || "#4d869e";
    ctx.beginPath();
    ctx.moveTo(gx + baseWidth * 0.14, waterY + 4);
    ctx.lineTo(gx + baseWidth * 0.16, waterY - 26);
    ctx.lineTo(gx + baseWidth * 0.36, waterY - 34);
    ctx.lineTo(gx + baseWidth * 0.54, waterY - 22);
    ctx.lineTo(gx + baseWidth * 0.78, waterY - 30);
    ctx.lineTo(gx + baseWidth * 0.90, waterY + 4);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = palette.glacierLight || "#e8f6fb";
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 7; i++) {
      const rx = gx + baseWidth * (0.20 + i * 0.095);
      ctx.beginPath();
      ctx.moveTo(rx, waterY - 28 - (i % 3) * 14);
      ctx.lineTo(rx - 10, waterY - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function ridgeHeight(x, seed, amp, freq) {
    return (
      Math.abs(Math.sin(x * freq + seed)) * amp * 0.56 +
      Math.sin(x * freq * 2.13 + seed * 1.7) * amp * 0.24 +
      Math.cos(x * freq * 0.49 - seed * 0.8) * amp * 0.2 +
      amp * 0.42
    );
  }

  function drawMountainLayer(ctx, w, waterY, scroll, seed, amp, freq, color, shadowColor, snowColor, snowShade, snowAmount) {
    const step = 20;
    const points = [];
    ctx.beginPath();
    ctx.moveTo(0, waterY + 12);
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

    // Sculpted shadow slopes for true alpine 3D relief
    ctx.save();
    ctx.fillStyle = shadowColor || "rgba(10, 22, 34, 0.32)";
    ctx.beginPath();
    for (let i = 1; i < points.length - 1; i++) {
      const prev = points[i - 1];
      const curr = points[i];
      const next = points[i + 1];
      if (curr.y <= prev.y && curr.y <= next.y && curr.h > amp * 0.52) {
        ctx.moveTo(curr.x, curr.y);
        ctx.lineTo(curr.x + step * 1.4, Math.min(waterY + 4, curr.y + curr.h * 0.65));
        ctx.lineTo(curr.x - step * 0.25, Math.min(waterY + 4, curr.y + curr.h * 0.72));
        ctx.closePath();
      }
    }
    ctx.fill();

    // Snowcaps on peak triangles
    if (snowAmount > 0) {
      for (let i = 1; i < points.length - 1; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const next = points[i + 1];
        if (curr.y <= prev.y && curr.y <= next.y && curr.h > amp * 0.66) {
          const drop = curr.h * (0.28 + snowAmount * 0.24);
          // Sunlit snow face
          ctx.globalAlpha = Math.min(0.95, snowAmount + 0.18);
          ctx.fillStyle = snowColor;
          ctx.beginPath();
          ctx.moveTo(curr.x, curr.y);
          ctx.lineTo(prev.x - step * 0.15, Math.min(waterY, curr.y + drop));
          ctx.lineTo(curr.x + step * 0.15, Math.min(waterY, curr.y + drop * 0.85));
          ctx.closePath();
          ctx.fill();

          // Shaded snow face
          ctx.globalAlpha = Math.min(0.82, snowAmount);
          ctx.fillStyle = snowShade || snowColor;
          ctx.beginPath();
          ctx.moveTo(curr.x, curr.y);
          ctx.lineTo(next.x + step * 0.25, Math.min(waterY, curr.y + drop * 1.05));
          ctx.lineTo(curr.x + step * 0.15, Math.min(waterY, curr.y + drop * 0.85));
          ctx.closePath();
          ctx.fill();
        }
      }

      // Crisp snow-dusted ridge highlight
      ctx.strokeStyle = snowColor;
      ctx.globalAlpha = snowAmount * 0.72;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        if (p.h > amp * 0.74) {
          if (!drawing) {
            ctx.moveTo(p.x, p.y + 1);
            drawing = true;
          } else {
            ctx.lineTo(p.x, p.y + 1);
          }
        } else {
          drawing = false;
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFloatingIceFormations(ctx, w, waterY, scroll, time, palette) {
    // Distant sculptural icebergs & flat-topped tabular floes along the frozen fjord
    const formations = [
      { offset: 0.14, width: 92, height: 30, speed: 0.14, tabular: true },
      { offset: 0.42, width: 118, height: 46, speed: 0.11, tabular: false },
      { offset: 0.68, width: 78, height: 22, speed: 0.16, tabular: true },
      { offset: 0.91, width: 104, height: 38, speed: 0.12, tabular: false }
    ];
    const span = w + 320;
    ctx.save();
    for (let i = 0; i < formations.length; i++) {
      const f = formations[i];
      const fx = ((f.offset * span - scroll * f.speed) % span + span) % span - 160;
      const fy = waterY + 2 + Math.sin(time * 0.9 + i * 1.7) * 1.5;
      const hw = f.width * 0.5;
      const hh = f.height;

      // Subtle mirror reflection in the frozen fjord
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = palette.glacierMid || "#89bfd2";
      ctx.beginPath();
      ctx.moveTo(fx - hw * 0.85, fy + 2);
      ctx.lineTo(fx + hw * 0.85, fy + 2);
      ctx.lineTo(fx + hw * 0.5, fy + hh * 0.58);
      ctx.lineTo(fx - hw * 0.55, fy + hh * 0.52);
      ctx.closePath();
      ctx.fill();

      // Main ice body
      ctx.globalAlpha = 0.86;
      ctx.fillStyle = palette.iceSide || "#7db7cb";
      ctx.beginPath();
      if (f.tabular) {
        ctx.moveTo(fx - hw, fy + 3);
        ctx.lineTo(fx - hw * 0.82, fy - hh * 0.86);
        ctx.lineTo(fx + hw * 0.72, fy - hh);
        ctx.lineTo(fx + hw, fy + 3);
      } else {
        ctx.moveTo(fx - hw, fy + 3);
        ctx.lineTo(fx - hw * 0.58, fy - hh * 0.68);
        ctx.lineTo(fx - hw * 0.06, fy - hh);
        ctx.lineTo(fx + hw * 0.42, fy - hh * 0.74);
        ctx.lineTo(fx + hw, fy + 3);
      }
      ctx.closePath();
      ctx.fill();

      // Sunlit snow-crusted top face
      ctx.fillStyle = palette.iceTop || "#e8f6fb";
      ctx.beginPath();
      if (f.tabular) {
        ctx.moveTo(fx - hw * 0.82, fy - hh * 0.86);
        ctx.lineTo(fx + hw * 0.72, fy - hh);
        ctx.lineTo(fx + hw * 0.8, fy - hh * 0.72);
        ctx.lineTo(fx - hw * 0.74, fy - hh * 0.62);
      } else {
        ctx.moveTo(fx - hw * 0.58, fy - hh * 0.68);
        ctx.lineTo(fx - hw * 0.06, fy - hh);
        ctx.lineTo(fx + hw * 0.06, fy + 3);
        ctx.lineTo(fx - hw, fy + 3);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFjordGorgeWalls(ctx, w, waterY, session, palette) {
    // Subtle dark steep canyon walls framing the outer viewport edges in narrow fjord routes
    const narrow = Math.max(0, Math.min(1, session.routeNarrow || 0));
    if (narrow < 0.12) return;

    const wallW = Math.min(w * 0.16, 28 + narrow * Math.min(155, w * 0.12));
    ctx.save();
    ctx.globalAlpha = 0.24 + narrow * 0.34;
    ctx.fillStyle = palette.nearShadow || "#0c1b26";

    // Left canyon wall silhouette
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(wallW * 0.92, 0);
    ctx.lineTo(wallW * 0.72, waterY * 0.28);
    ctx.lineTo(wallW * 1.05, waterY * 0.56);
    ctx.lineTo(wallW * 0.62, waterY * 0.84);
    ctx.lineTo(wallW * 0.38, waterY + 12);
    ctx.lineTo(0, waterY + 12);
    ctx.closePath();
    ctx.fill();

    // Right canyon wall silhouette
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w - wallW * 0.88, 0);
    ctx.lineTo(w - wallW * 0.68, waterY * 0.32);
    ctx.lineTo(w - wallW * 1.02, waterY * 0.60);
    ctx.lineTo(w - wallW * 0.58, waterY * 0.86);
    ctx.lineTo(w - wallW * 0.34, waterY + 12);
    ctx.lineTo(w, waterY + 12);
    ctx.closePath();
    ctx.fill();

    // Crisp faint snow rim along the canyon shoulders
    ctx.strokeStyle = palette.snowShade || "#9dc0d2";
    ctx.globalAlpha = narrow * 0.32;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wallW * 0.92, 0);
    ctx.lineTo(wallW * 0.72, waterY * 0.28);
    ctx.lineTo(wallW * 1.05, waterY * 0.56);
    ctx.moveTo(w - wallW * 0.88, 0);
    ctx.lineTo(w - wallW * 0.68, waterY * 0.32);
    ctx.lineTo(w - wallW * 1.02, waterY * 0.60);
    ctx.stroke();

    ctx.restore();
  }

  function drawMist(ctx, w, waterY) {
    const mistGrad = ctx.createLinearGradient(0, waterY - 105, 0, waterY + 8);
    mistGrad.addColorStop(0, "rgba(218, 236, 244, 0)");
    mistGrad.addColorStop(1, "rgba(218, 236, 244, 0.28)");
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, waterY - 105, w, 113);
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
    waterGrad.addColorStop(0.45, palette.waterMid || "#113d4f");
    waterGrad.addColorStop(1, palette.waterDeep);
    ctx.fillStyle = waterGrad;
    ctx.fill(path);

    // Subtle polar sky & sun shimmer reflection ribbons on the icy surface
    ctx.save();
    ctx.clip(path);
    const reflGrad = ctx.createLinearGradient(w * 0.72, waterY, w * 0.72, h);
    reflGrad.addColorStop(0, palette.waterReflect || "rgba(218, 240, 248, 0.16)");
    reflGrad.addColorStop(1, "rgba(218, 240, 248, 0)");
    ctx.fillStyle = reflGrad;
    ctx.fillRect(0, waterY - 30, w, h - waterY + 30);

    // Dancing sun/moon reflection column broken by fjord ripples
    const sunReflX = w * 0.72;
    ctx.fillStyle = palette.sunColor || "#fff4d9";
    for (let i = 0; i < 8; i++) {
      const ry = waterY + 12 + i * ((h - waterY) * 0.09);
      const rw = (22 + i * 9) + Math.sin(session.time * 2.4 + i * 1.1) * 10;
      const rx = sunReflX + Math.sin(session.time * 1.6 + i * 0.9) * (6 + i * 2);
      ctx.globalAlpha = Math.max(0.025, 0.14 - i * 0.014);
      ctx.beginPath();
      ctx.ellipse(rx, ry, rw, 2.6 + i * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle aurora reflection wash in dusk/night sectors
    if (palette.aurora > 0) {
      ctx.fillStyle = "rgba(86, 232, 188, 0.08)";
      ctx.globalAlpha = palette.aurora * (0.65 + 0.35 * Math.sin(session.time * 1.2));
      for (let i = 0; i < 4; i++) {
        const ry = waterY + 24 + i * 32;
        const rx = w * (0.28 + i * 0.14) + Math.sin(session.time * 0.8 + i) * 32;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 110, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Drifting translucent ice plates / frozen water patches
    const floeSpan = w + 260;
    for (let i = 0; i < 9; i++) {
      const fx = ((i * floeSpan * 0.13 - session.worldX * (0.42 + (i % 3) * 0.12)) % floeSpan + floeSpan) % floeSpan - 130;
      const fy = waterY + 26 + (i % 4) * ((h - waterY) * 0.18);
      const fw = 52 + (i % 3) * 28;
      const fh = 5 + (i % 2) * 4;
      ctx.fillStyle = palette.iceTop || "#e8f6fb";
      ctx.globalAlpha = 0.10 + (i % 3) * 0.04;
      ctx.beginPath();
      ctx.ellipse(fx, fy, fw, fh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Foam & frost crest highlight
    ctx.beginPath();
    for (let x = 0; x <= w + step; x += step) {
      const wave = ENT.sampleWave(x, session.worldX, session.time, session.waveAmp, session.waveSpeed);
      if (x === 0) ctx.moveTo(x, waterY + wave.offsetY);
      else ctx.lineTo(x, waterY + wave.offsetY);
    }
    ctx.strokeStyle = palette.foam;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Subtle secondary depth swell lines
    for (let s = 1; s <= 2; s++) {
      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const wave = ENT.sampleWave(
          x + s * 48,
          session.worldX * (0.88 - s * 0.08),
          session.time * (0.9 - s * 0.08),
          session.waveAmp * (0.58 - s * 0.12),
          session.waveSpeed * 0.85
        );
        const yy = waterY + s * 36 + wave.offsetY;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.strokeStyle = s === 1 ? "rgba(210, 240, 248, 0.18)" : "rgba(180, 224, 232, 0.10)";
      ctx.lineWidth = s === 1 ? 2.2 : 1.5;
      ctx.stroke();
    }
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

  function drawGlacierFloePlatform(ctx, layout, vessel, session, palette) {
    const x = layout.width * layout.vesselXRatio;
    const wave = ENT.sampleWave(x, session.worldX, session.time, session.waveAmp, session.waveSpeed);
    const y = layout.waterY + wave.offsetY + vessel.bobY;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((vessel.tiltDeg * Math.PI) / 180);
    ctx.scale(layout.entityScale, layout.entityScale);

    // Invulnerability blink after ice strike
    if (vessel.invulnTimer > 0 && Math.floor(vessel.invulnTimer * 16) % 2 === 0) {
      ctx.globalAlpha = 0.72;
    }

    // Ballast stabilizer aura hugging the floe
    if (session.ballastActive) {
      const aura = ctx.createRadialGradient(0, 0, 18, 0, 0, 148);
      aura.addColorStop(0, "rgba(242, 207, 141, 0.24)");
      aura.addColorStop(1, "rgba(242, 207, 141, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 148, 0, Math.PI * 2);
      ctx.fill();
    }

    // 1. Submerged ice keel visible beneath the waterline
    const keelGrad = ctx.createLinearGradient(0, 14, 0, 74);
    keelGrad.addColorStop(0, "rgba(62, 166, 188, 0.56)");
    keelGrad.addColorStop(0.55, "rgba(28, 102, 128, 0.34)");
    keelGrad.addColorStop(1, "rgba(12, 48, 68, 0)");
    ctx.fillStyle = keelGrad;
    ctx.beginPath();
    ctx.moveTo(-124, 14);
    ctx.lineTo(126, 14);
    ctx.lineTo(98, 48);
    ctx.lineTo(44, 68);
    ctx.lineTo(-18, 74);
    ctx.lineTo(-76, 56);
    ctx.lineTo(-110, 34);
    ctx.closePath();
    ctx.fill();

    // 2. Sculpted front ice cliff face (3D thickness)
    const sideGrad = ctx.createLinearGradient(0, -10, 0, 30);
    sideGrad.addColorStop(0, palette.glacierLight || "#d8f0f7");
    sideGrad.addColorStop(0.32, palette.iceSide || "#7db7cb");
    sideGrad.addColorStop(1, palette.glacierDeep || "#3c7288");
    ctx.fillStyle = sideGrad;
    ctx.beginPath();
    ctx.moveTo(-136, -6);
    ctx.lineTo(138, -6);
    ctx.lineTo(130, 18);
    ctx.lineTo(86, 28);
    ctx.lineTo(24, 24);
    ctx.lineTo(-34, 30);
    ctx.lineTo(-92, 24);
    ctx.lineTo(-128, 16);
    ctx.closePath();
    ctx.fill();

    // 3. Faceted crystalline ice planes along the vertical wall
    ctx.save();
    ctx.fillStyle = "rgba(232, 248, 255, 0.24)";
    ctx.beginPath();
    ctx.moveTo(-116, -6);
    ctx.lineTo(-68, -6);
    ctx.lineTo(-82, 25);
    ctx.lineTo(-118, 17);
    ctx.closePath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(42, -6);
    ctx.lineTo(28, 24);
    ctx.lineTo(-26, 28);
    ctx.closePath();
    ctx.moveTo(82, -6);
    ctx.lineTo(126, -6);
    ctx.lineTo(118, 20);
    ctx.lineTo(74, 27);
    ctx.closePath();
    ctx.fill();

    // Deeper blue shadow facets between crystal planes
    ctx.fillStyle = "rgba(18, 62, 84, 0.30)";
    ctx.beginPath();
    ctx.moveTo(-68, -6);
    ctx.lineTo(-14, -6);
    ctx.lineTo(-26, 28);
    ctx.lineTo(-82, 25);
    ctx.closePath();
    ctx.moveTo(42, -6);
    ctx.lineTo(82, -6);
    ctx.lineTo(74, 27);
    ctx.lineTo(28, 24);
    ctx.closePath();
    ctx.fill();

    // Layered horizontal ice strata & diagonal fracture cracks
    ctx.strokeStyle = "rgba(238, 250, 255, 0.42)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-128, 4);
    ctx.lineTo(-42, 6);
    ctx.lineTo(36, 3);
    ctx.lineTo(128, 5);
    ctx.stroke();

    ctx.strokeStyle = "rgba(24, 78, 102, 0.45)";
    ctx.lineWidth = 1.2;
    const cracks = [
      [-94, -5, -88, 11, -98, 20],
      [-40, -5, -32, 9, -38, 22],
      [16, -5, 22, 8, 14, 19],
      [66, -5, 60, 10, 72, 21],
      [104, -5, 98, 12]
    ];
    for (let i = 0; i < cracks.length; i++) {
      const c = cracks[i];
      ctx.beginPath();
      ctx.moveTo(c[0], c[1]);
      for (let j = 2; j < c.length; j += 2) {
        ctx.lineTo(c[j], c[j + 1]);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 4. Flat bevelled snow-covered gameplay deck on top
    const topGrad = ctx.createLinearGradient(0, -18, 0, -4);
    topGrad.addColorStop(0, palette.snowCap || "#eef7fb");
    topGrad.addColorStop(1, palette.iceTop || "#d8eef6");
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.moveTo(-136, -6);
    ctx.lineTo(-118, -17);
    ctx.lineTo(-56, -18);
    ctx.lineTo(0, -16.5);
    ctx.lineTo(62, -18);
    ctx.lineTo(122, -16.5);
    ctx.lineTo(138, -6);
    ctx.closePath();
    ctx.fill();

    // Crisp sunlit lip highlight & subtle frost shimmer along the deck edge
    const shimmer = 0.78 + 0.16 * Math.sin(session.time * 2.8);
    ctx.strokeStyle = `rgba(255, 255, 255, ${shimmer})`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-135, -6);
    ctx.lineTo(-52, -5.5);
    ctx.lineTo(44, -6.2);
    ctx.lineTo(137, -6);
    ctx.stroke();

    // Soft glacial specular sheen across the upper deck
    const sheenGrad = ctx.createLinearGradient(-120, -18, 120, -6);
    sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    sheenGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.22)");
    sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheenGrad;
    ctx.beginPath();
    ctx.moveTo(-120, -6);
    ctx.lineTo(-56, -18);
    ctx.lineTo(62, -18);
    ctx.lineTo(120, -6);
    ctx.closePath();
    ctx.fill();

    // Subtle snowdrift shading patches across the deck surface
    ctx.fillStyle = "rgba(130, 178, 198, 0.24)";
    ctx.beginPath();
    ctx.ellipse(-78, -12, 26, 3.2, -0.04, 0, Math.PI * 2);
    ctx.ellipse(68, -11.5, 30, 3.5, 0.03, 0, Math.PI * 2);
    ctx.fill();

    // Embedded brass calibration markers at both ends of the floe deck
    ctx.fillStyle = CFG.COLORS.brass;
    ctx.fillRect(-108, -15.5, 6, 4);
    ctx.fillRect(102, -15.5, 6, 4);
    ctx.fillStyle = vessel.inTargetBand ? CFG.COLORS.tealBright : CFG.COLORS.brassBright;
    ctx.beginPath();
    ctx.arc(-105, -17, 2.2, 0, Math.PI * 2);
    ctx.arc(105, -17, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Contact shadow right beneath the survey vessel / rig
    ctx.fillStyle = "rgba(18, 48, 66, 0.34)";
    ctx.beginPath();
    ctx.ellipse(4, -15.5, 58, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated waterline foam collar hugging the floe edges
    const ripple = Math.sin(session.time * 4.2) * 2.5;
    ctx.strokeStyle = palette.foam || "rgba(235, 248, 252, 0.78)";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-142 - ripple, 14);
    ctx.quadraticCurveTo(-124, 10, -104, 14);
    ctx.moveTo(106, 14);
    ctx.quadraticCurveTo(126, 10, 144 + ripple, 14);
    ctx.stroke();

    ctx.restore();
  }

  function drawCargoCrates(ctx, layout, vessel, session, cargo) {
    if (!cargo || !cargo.length) return;
    const x = layout.width * layout.vesselXRatio;
    const wave = ENT.sampleWave(x, session.worldX, session.time, session.waveAmp, session.waveSpeed);
    const y = layout.waterY + wave.offsetY + vessel.bobY;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((vessel.tiltDeg * Math.PI) / 180);
    ctx.scale(layout.entityScale, layout.entityScale);
    // Seated along the snow deck behind the ballast sled rail
    ctx.translate(0, -18);

    for (let i = 0; i < cargo.length; i++) {
      const c = cargo[i];
      const cx = c.pos * 92;
      const cy = c.dropOffset || 0;
      const size = c.mass >= 220 ? 22 : c.mass >= 160 ? 19 : 16;
      const hw = size * 0.5;

      ctx.save();
      ctx.translate(cx, cy);

      // Subtle snow contact shadow once landed
      if (c.landed) {
        ctx.fillStyle = "rgba(18, 48, 66, 0.30)";
        ctx.beginPath();
        ctx.ellipse(0, 1, hw + 2, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      if (c.kind === "steel") {
        ctx.fillStyle = "#334d5c";
        ctx.strokeStyle = "#b8ced9";
      } else if (c.kind === "wood") {
        ctx.fillStyle = "#8a5a32";
        ctx.strokeStyle = "#d9ad6c";
      } else {
        ctx.fillStyle = "#a8463e";
        ctx.strokeStyle = "#f2cf8d";
      }
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-hw, -size, size, size, 2.5);
      ctx.fill();
      ctx.stroke();

      // Diagonal crate bracing
      ctx.strokeStyle = "rgba(15, 28, 38, 0.35)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-hw + 2.5, -size + 2.5);
      ctx.lineTo(hw - 2.5, -2.5);
      ctx.moveTo(hw - 2.5, -size + 2.5);
      ctx.lineTo(-hw + 2.5, -2.5);
      ctx.stroke();

      // Weight label painted onto crate face
      ctx.fillStyle = "#f4f8fa";
      ctx.font = "700 6.5px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${c.mass}`, 0, -size * 0.5);

      ctx.restore();
    }

    ctx.restore();
  }

  function drawBallastSled(ctx, layout, vessel, session) {
    const x = layout.width * layout.vesselXRatio;
    const wave = ENT.sampleWave(x, session.worldX, session.time, session.waveAmp, session.waveSpeed);
    const y = layout.waterY + wave.offsetY + vessel.bobY;
    const railHalf = 100;
    const sledX = vessel.sledPos * 82;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((vessel.tiltDeg * Math.PI) / 180);
    ctx.scale(layout.entityScale, layout.entityScale);
    ctx.translate(0, -17);

    // 1. Horizontal steel/brass guide rail track across the floe deck
    ctx.fillStyle = "rgba(12, 24, 34, 0.78)";
    ctx.beginPath();
    ctx.roundRect(-railHalf, -2.5, railHalf * 2, 5, 2.5);
    ctx.fill();

    // Subtle weight-distribution fill bar from center to current sled position
    const loadColor =
      Math.abs(vessel.sledPos) > 0.78
        ? "rgba(226, 100, 90, 0.85)"
        : Math.abs(vessel.sledPos) > 0.42
          ? "rgba(242, 184, 87, 0.78)"
          : "rgba(63, 184, 168, 0.72)";
    ctx.fillStyle = loadColor;
    const barStart = Math.min(0, sledX);
    ctx.fillRect(barStart, -1.6, Math.abs(sledX), 3.2);

    // Center zero tick on rail
    ctx.fillStyle = CFG.COLORS.ivory;
    ctx.fillRect(-1, -4, 2, 8);

    // Tow / winch cable spanning full rail length
    ctx.strokeStyle = "rgba(212, 171, 98, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-railHalf + 4, -6);
    ctx.lineTo(railHalf - 4, -6);
    ctx.stroke();

    // Brass end-stop bumpers at left & right ends
    const bumpLeftActive = vessel.sledPos <= -0.88;
    const bumpRightActive = vessel.sledPos >= 0.88;
    ctx.fillStyle = bumpLeftActive ? CFG.COLORS.amber : CFG.COLORS.brass;
    ctx.beginPath();
    ctx.roundRect(-railHalf - 3, -9, 6, 11, 1.5);
    ctx.fill();
    ctx.fillStyle = bumpRightActive ? CFG.COLORS.amber : CFG.COLORS.brass;
    ctx.beginPath();
    ctx.roundRect(railHalf - 3, -9, 6, 11, 1.5);
    ctx.fill();

    // 2. Movable weighted Ballast Sled carriage
    ctx.save();
    ctx.translate(sledX, 0);

    // Contact shadow on snow deck
    ctx.fillStyle = "rgba(15, 42, 58, 0.36)";
    ctx.beginPath();
    ctx.ellipse(0, 1.8, 22, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Twin curved steel sled runners
    ctx.strokeStyle = "#b8d0db";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-21, -2.5);
    ctx.quadraticCurveTo(-18, 0.5, -14, 0.5);
    ctx.lineTo(14, 0.5);
    ctx.quadraticCurveTo(18, 0.5, 21, -2.5);
    ctx.stroke();

    // Sled chassis frame
    const chassisGrad = ctx.createLinearGradient(0, -10, 0, -1);
    chassisGrad.addColorStop(0, "#314b5b");
    chassisGrad.addColorStop(1, "#162834");
    ctx.fillStyle = chassisGrad;
    ctx.strokeStyle = CFG.COLORS.brass;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-17, -9, 34, 8.5, 2);
    ctx.fill();
    ctx.stroke();

    // Stacked cast-iron & brass counterweight plates
    ctx.fillStyle = "#1d2f3c";
    ctx.strokeStyle = "#8ca5b2";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-13, -15, 26, 6.5, 1.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = CFG.COLORS.brass;
    ctx.beginPath();
    ctx.roundRect(-9, -20.5, 18, 5.5, 1.5);
    ctx.fill();

    // Top balance beacon LED (glows stronger when ballast magnet brake is active)
    ctx.fillStyle = session.ballastActive ? "#fff0bf" : loadColor;
    ctx.beginPath();
    ctx.arc(0, -22.5, session.ballastActive ? 3.2 : 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Small downward center-of-mass triangle pointer beneath sled
    ctx.fillStyle = loadColor;
    ctx.beginPath();
    ctx.moveTo(0, 7.5);
    ctx.lineTo(-4.5, 2.5);
    ctx.lineTo(4.5, 2.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  function drawInclinometerRig(ctx, layout, vessel, session) {
    const x = layout.width * layout.vesselXRatio;
    const wave = ENT.sampleWave(x, session.worldX, session.time, session.waveAmp, session.waveSpeed);
    const y = layout.waterY + wave.offsetY + vessel.bobY;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((vessel.tiltDeg * Math.PI) / 180);
    ctx.scale(layout.entityScale, layout.entityScale);
    // Anchor rig base firmly onto the flat snow deck of the glacier-floe
    ctx.translate(0, -17);

    // Invulnerability blink after ice strike
    if (vessel.invulnTimer > 0 && Math.floor(vessel.invulnTimer * 16) % 2 === 0) {
      ctx.globalAlpha = 0.72;
    }

    // Expanding stabilizer shockwave ring on SPACE dampener activation
    if (session.dampenerPulse > 0.01) {
      const p = 1 - session.dampenerPulse;
      ctx.save();
      ctx.strokeStyle = `rgba(126, 224, 198, ${session.dampenerPulse * 0.85})`;
      ctx.lineWidth = 3.5 * session.dampenerPulse + 1;
      ctx.beginPath();
      ctx.arc(0, -82, 24 + p * 115, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Target-band lock aura around the rig
    if (vessel.inTargetBand) {
      ctx.strokeStyle = "rgba(126, 224, 198, 0.50)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -76, 62, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();
    }

    // --- 1. Heavy anchored timber/slate base plate ---
    const baseGrad = ctx.createLinearGradient(0, -10, 0, 2);
    baseGrad.addColorStop(0, "#2f4959");
    baseGrad.addColorStop(1, "#142531");
    ctx.fillStyle = baseGrad;
    ctx.strokeStyle = CFG.COLORS.brass;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-64, -10, 128, 12, 3);
    ctx.fill();
    ctx.stroke();

    // Brass anchor bolts along base plate
    const bolts = [-52, -26, 26, 52];
    ctx.fillStyle = CFG.COLORS.brassBright;
    for (let i = 0; i < bolts.length; i++) {
      ctx.beginPath();
      ctx.arc(bolts[i], -4, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Side Arctic survey lantern post
    ctx.strokeStyle = "#263d4b";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(52, -10);
    ctx.lineTo(52, -52);
    ctx.lineTo(42, -52);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 224, 152, 0.25)";
    ctx.beginPath();
    ctx.arc(42, -46, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe29e";
    ctx.beginPath();
    ctx.arc(42, -46, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Side anemometer / pennant mast
    ctx.strokeStyle = CFG.COLORS.brass;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-52, -10);
    ctx.lineTo(-52, -74);
    ctx.stroke();
    const flutter = Math.sin(session.time * 9 + session.windForce * 0.1) * 3;
    ctx.fillStyle = CFG.COLORS.danger;
    ctx.beginPath();
    ctx.moveTo(-52, -73);
    ctx.lineTo(-76, -67 + flutter);
    ctx.lineTo(-52, -61);
    ctx.closePath();
    ctx.fill();

    // --- 2. Twin A-frame brass support struts ---
    const pivotX = 0;
    const pivotY = -82;
    const strutGrad = ctx.createLinearGradient(-34, -82, 34, -10);
    strutGrad.addColorStop(0, CFG.COLORS.brassBright);
    strutGrad.addColorStop(0.5, CFG.COLORS.brass);
    strutGrad.addColorStop(1, CFG.COLORS.brassDark);
    ctx.strokeStyle = strutGrad;
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-36, -10);
    ctx.lineTo(pivotX - 4, pivotY);
    ctx.moveTo(36, -10);
    ctx.lineTo(pivotX + 4, pivotY);
    ctx.stroke();

    // Thin dark bevel outline on struts
    ctx.strokeStyle = "rgba(12, 25, 35, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-36, -10);
    ctx.lineTo(pivotX - 4, pivotY);
    ctx.moveTo(36, -10);
    ctx.lineTo(pivotX + 4, pivotY);
    ctx.stroke();

    // Upper crossbar cap
    ctx.fillStyle = "#1b303f";
    ctx.strokeStyle = CFG.COLORS.brass;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-22, pivotY - 12, 44, 14, 4);
    ctx.fill();
    ctx.stroke();

    // --- 3. Curved measuring scale arc (lower protractor) ---
    const scaleR = 54;
    function tiltToScaleAngle(deg) {
      // 0° straight down (PI/2); ±45° swings left/right across lower arc
      return Math.PI * 0.5 + (deg * Math.PI) / 180;
    }

    // Backing slate arc plate
    ctx.fillStyle = "rgba(11, 24, 34, 0.90)";
    ctx.strokeStyle = CFG.COLORS.brass;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, scaleR + 10, tiltToScaleAngle(-48), tiltToScaleAngle(48));
    ctx.arc(pivotX, pivotY, scaleR - 14, tiltToScaleAngle(48), tiltToScaleAngle(-48), true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Balance zone arcs on the physical rig scale (-18° to +18° safe, ±30°+ danger)
    ctx.lineWidth = 5;
    // Danger zones
    ctx.strokeStyle = "rgba(226, 100, 90, 0.82)";
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, scaleR + 3, tiltToScaleAngle(-45), tiltToScaleAngle(-CFG.DANGER_TILT_DEG));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, scaleR + 3, tiltToScaleAngle(CFG.DANGER_TILT_DEG), tiltToScaleAngle(45));
    ctx.stroke();
    // Caution zones
    ctx.strokeStyle = "rgba(242, 184, 87, 0.68)";
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, scaleR + 3, tiltToScaleAngle(-CFG.DANGER_TILT_DEG), tiltToScaleAngle(-CFG.SAFE_TILT_DEG));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, scaleR + 3, tiltToScaleAngle(CFG.SAFE_TILT_DEG), tiltToScaleAngle(CFG.DANGER_TILT_DEG));
    ctx.stroke();
    // Safe zone (-18° to +18°)
    ctx.strokeStyle = "rgba(63, 184, 168, 0.80)";
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, scaleR + 3, tiltToScaleAngle(-CFG.SAFE_TILT_DEG), tiltToScaleAngle(CFG.SAFE_TILT_DEG));
    ctx.stroke();

    // Outer target calibration bracket for upcoming beacon
    const bandStart = Math.max(-45, session.targetTilt - session.targetBand);
    const bandEnd = Math.min(45, session.targetTilt + session.targetBand);
    ctx.strokeStyle = vessel.inTargetBand
      ? "rgba(126, 224, 198, 0.95)"
      : "rgba(242, 207, 141, 0.65)";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, scaleR + 8.5, tiltToScaleAngle(bandStart), tiltToScaleAngle(bandEnd));
    ctx.stroke();

    // Fine & major angle tick markings + degree numerals
    for (let deg = -45; deg <= 45; deg += 5) {
      const a = tiltToScaleAngle(deg);
      const isMajor = deg % 15 === 0;
      const isZero = deg === 0;
      const rIn = isZero ? scaleR - 12 : isMajor ? scaleR - 9 : scaleR - 5;
      const rOut = scaleR + 1;
      ctx.strokeStyle = isZero ? CFG.COLORS.brassBright : isMajor ? CFG.COLORS.ivory : "rgba(239, 244, 246, 0.48)";
      ctx.lineWidth = isZero ? 2.2 : isMajor ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(pivotX + Math.cos(a) * rIn, pivotY + Math.sin(a) * rIn);
      ctx.lineTo(pivotX + Math.cos(a) * rOut, pivotY + Math.sin(a) * rOut);
      ctx.stroke();
    }

    // Numeric markings at -30, 0, +30
    ctx.fillStyle = CFG.COLORS.ivory;
    ctx.font = "700 8px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const labels = [-30, 0, 30];
    for (let i = 0; i < labels.length; i++) {
      const d = labels[i];
      const a = tiltToScaleAngle(d);
      const lr = scaleR - 19;
      ctx.fillText(d === 0 ? "0°" : `${d > 0 ? "+" : ""}${d}`, pivotX + Math.cos(a) * lr, pivotY + Math.sin(a) * lr);
    }

    // --- 4. Visible gravity-hanging plumb-bob ---
    // Render using true damped pendulum angle relative to the tilting rig frame
    const bobAngleDeg = (vessel.plumbAngleDeg || 0) - vessel.tiltDeg;
    const bobRad = (bobAngleDeg * Math.PI) / 180;
    const wireLen = scaleR + 1;

    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(bobRad);

    // Braided brass plumb line
    ctx.strokeStyle = vessel.inTargetBand ? CFG.COLORS.tealBright : CFG.COLORS.brassBright;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, wireLen - 12);
    ctx.stroke();

    // Pointer tip crossing the scale ticks
    ctx.strokeStyle = Math.abs(vessel.tiltDeg) >= CFG.DANGER_TILT_DEG ? CFG.COLORS.danger : "#fff3d1";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, wireLen - 14);
    ctx.lineTo(0, wireLen + 6);
    ctx.stroke();

    // Turned conical brass plumb-bob weight
    const bobGrad = ctx.createLinearGradient(-7, wireLen - 14, 7, wireLen - 14);
    bobGrad.addColorStop(0, CFG.COLORS.brassDark);
    bobGrad.addColorStop(0.45, CFG.COLORS.brassBright);
    bobGrad.addColorStop(1, CFG.COLORS.brassDark);
    ctx.fillStyle = bobGrad;
    ctx.strokeStyle = "#16242f";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, wireLen + 2);
    ctx.lineTo(-7.5, wireLen - 13);
    ctx.lineTo(-4, wireLen - 20);
    ctx.lineTo(4, wireLen - 20);
    ctx.lineTo(7.5, wireLen - 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle specular glint on the plumb-bob
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.ellipse(-2, wireLen - 13, 1.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // --- 5. Central pivot bearing hub ---
    ctx.fillStyle = "#172936";
    ctx.strokeStyle = CFG.COLORS.brassBright;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = CFG.COLORS.brass;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Machined screw slot
    ctx.strokeStyle = "#11202c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pivotX - 3.2, pivotY - 2);
    ctx.lineTo(pivotX + 3.2, pivotY + 2);
    ctx.stroke();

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
    // Seat survey rig firmly on top of the glacier-floe snow deck
    ctx.translate(0, -18);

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

  function drawFloatingIceParticles(ctx, iceParticles, layout, session, palette) {
    if (!iceParticles || !iceParticles.length) return;
    const w = layout.width;
    const h = layout.height;
    const waterY = layout.waterY;
    const waterDepth = h - waterY;

    ctx.save();
    for (let i = 0; i < iceParticles.length; i++) {
      const ip = iceParticles[i];
      const px = ip.x * w;
      const wave = ENT.sampleWave(px, session.worldX, session.time, session.waveAmp, session.waveSpeed);
      const py = waterY + 8 + ip.depth * waterDepth + wave.offsetY * (0.65 - ip.depth * 0.35);
      const shimmer = 0.72 + 0.28 * Math.sin(session.time * 2.2 + ip.shimmerPhase);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ip.rot + Math.sin(session.time * 1.4 + ip.shimmerPhase) * 0.12);
      ctx.globalAlpha = ip.alpha * shimmer;
      ctx.fillStyle = palette.iceTop || "#eaf7fb";

      // Small crystalline ice shard polygon
      const hw = ip.w * 0.5;
      const hh = ip.h * 0.5;
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(-hw * 0.3, -hh);
      ctx.lineTo(hw, -hh * 0.45);
      ctx.lineTo(hw * 0.45, hh);
      ctx.lineTo(-hw * 0.65, hh * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawParticles(ctx, atmosphere, sprays, w, h) {
    // Multi-depth animated snowfall
    ctx.save();
    for (let i = 0; i < atmosphere.length; i++) {
      const m = atmosphere[i];
      const px = m.x * w;
      const py = m.y * h;
      ctx.globalAlpha = m.alpha;
      ctx.fillStyle = m.layer === 2 ? "#f4fbff" : "#dceef6";
      ctx.beginPath();
      ctx.arc(px, py, m.r, 0, Math.PI * 2);
      ctx.fill();

      // Soft halo around larger foreground flakes
      if (m.layer === 2) {
        ctx.globalAlpha = m.alpha * 0.28;
        ctx.beginPath();
        ctx.arc(px, py, m.r * 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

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

    // Balance status calculation (-18° to +18° SAFE, ±18°–±30° CAUTION, ±30°+ DANGER)
    const absTilt = Math.abs(vessel.tiltDeg);
    const isSafe = absTilt <= CFG.SAFE_TILT_DEG;
    const isDanger = absTilt >= CFG.DANGER_TILT_DEG;
    const dangerPulse = isDanger ? 0.72 + 0.28 * Math.sin(session.time * 12) : 1;

    // Outer slate backing arc with status-reactive border glow
    ctx.fillStyle = "rgba(9, 21, 30, 0.88)";
    ctx.strokeStyle = isDanger
      ? `rgba(226, 100, 90, ${dangerPulse})`
      : isSafe
        ? CFG.COLORS.brass
        : CFG.COLORS.amber;
    ctx.lineWidth = isDanger ? 3.6 : 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 14, Math.PI * 1.08, Math.PI * 1.92);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bevel ring
    ctx.strokeStyle = "rgba(242, 207, 141, 0.22)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 8, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    // Map [-45°, +45°] -> angle around top (-PI/2)
    const maxAngle = CFG.MAX_TILT_DEG;
    const spanRad = Math.PI * 0.76; // total arc sweep
    function degToArc(deg) {
      return -Math.PI / 2 + (deg / maxAngle) * (spanRad * 0.5);
    }

    // 1. DANGER zones (-45° to -30° and +30° to +45°)
    ctx.lineWidth = 8.5;
    ctx.strokeStyle = `rgba(226, 100, 90, ${isDanger ? 0.96 : 0.62})`;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1, degToArc(-maxAngle), degToArc(-CFG.DANGER_TILT_DEG));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1, degToArc(CFG.DANGER_TILT_DEG), degToArc(maxAngle));
    ctx.stroke();

    // 2. CAUTION zones (-30° to -18° and +18° to +30°)
    ctx.strokeStyle = !isSafe && !isDanger
      ? "rgba(242, 184, 87, 0.90)"
      : "rgba(242, 184, 87, 0.45)";
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1, degToArc(-CFG.DANGER_TILT_DEG), degToArc(-CFG.SAFE_TILT_DEG));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1, degToArc(CFG.SAFE_TILT_DEG), degToArc(CFG.DANGER_TILT_DEG));
    ctx.stroke();

    // 3. SAFE zone (-18° to +18°)
    ctx.strokeStyle = isSafe
      ? "rgba(63, 206, 180, 0.92)"
      : "rgba(63, 184, 168, 0.48)";
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1, degToArc(-CFG.SAFE_TILT_DEG), degToArc(CFG.SAFE_TILT_DEG));
    ctx.stroke();

    // Outer bracket showing upcoming beacon target calibration band
    const bandStart = Math.max(-maxAngle, session.targetTilt - session.targetBand);
    const bandEnd = Math.min(maxAngle, session.targetTilt + session.targetBand);
    ctx.lineWidth = 4;
    ctx.strokeStyle = vessel.inTargetBand
      ? "rgba(126, 224, 198, 0.95)"
      : "rgba(242, 207, 141, 0.72)";
    ctx.beginPath();
    ctx.arc(0, 0, radius + 7.5, degToArc(bandStart), degToArc(bandEnd));
    ctx.stroke();

    // Degree tick marks (-18° and +18° safe boundaries highlighted)
    for (let deg = -45; deg <= 45; deg += 5) {
      const a = degToArc(deg);
      const isMajor = deg % 15 === 0;
      const inner = isMajor ? radius - 20 : radius - 13;
      const outer = radius - 6;
      ctx.strokeStyle = isMajor ? CFG.COLORS.ivory : "rgba(239, 244, 246, 0.42)";
      ctx.lineWidth = isMajor ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      ctx.stroke();
    }

    // Crisp boundary ticks at -18° and +18°
    const safeTicks = [-CFG.SAFE_TILT_DEG, CFG.SAFE_TILT_DEG];
    ctx.strokeStyle = CFG.COLORS.tealBright;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < safeTicks.length; i++) {
      const a = degToArc(safeTicks[i]);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (radius - 19), Math.sin(a) * (radius - 19));
      ctx.lineTo(Math.cos(a) * (radius + 4), Math.sin(a) * (radius + 4));
      ctx.stroke();
    }

    // Subtle diamond marker showing live ballast equilibrium angle
    const eqAngle = degToArc(Math.max(-maxAngle, Math.min(maxAngle, vessel.eqTiltDeg || 0)));
    const eqR = radius - 11;
    const eqX = Math.cos(eqAngle) * eqR;
    const eqY = Math.sin(eqAngle) * eqR;
    ctx.save();
    ctx.translate(eqX, eqY);
    ctx.rotate(eqAngle + Math.PI * 0.5);
    ctx.fillStyle = CFG.COLORS.amber;
    ctx.strokeStyle = "#11202c";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(3.5, 0);
    ctx.lineTo(0, 4.5);
    ctx.lineTo(-3.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Needle pointing to current vessel tilt
    const needleAngle = degToArc(vessel.tiltDeg);
    const needleColor = isDanger
      ? CFG.COLORS.danger
      : isSafe
        ? CFG.COLORS.tealBright
        : CFG.COLORS.amber;

    ctx.strokeStyle = needleColor;
    ctx.lineWidth = 3.4;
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
    ctx.font = "700 16px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${sign}${vessel.tiltDeg.toFixed(1)}°`, 0, -radius * 0.48);

    // Status pill badge (STABLE / WARNING / CRITICAL) matching HUD
    const statusText = isDanger
      ? "CRITICAL"
      : isSafe
        ? (vessel.inTargetBand ? "STABLE · LOCK" : "STABLE")
        : "WARNING";
    const pillBg = isDanger
      ? `rgba(226, 100, 90, ${0.28 * dangerPulse})`
      : isSafe
        ? "rgba(63, 184, 168, 0.22)"
        : "rgba(242, 184, 87, 0.22)";
    const pillBorder = isDanger
      ? CFG.COLORS.danger
      : isSafe
        ? CFG.COLORS.tealBright
        : CFG.COLORS.amber;

    ctx.fillStyle = pillBg;
    ctx.strokeStyle = pillBorder;
    ctx.lineWidth = 1;
    const pw = statusText.length > 9 ? 90 : statusText.length > 6 ? 70 : 58;
    ctx.beginPath();
    ctx.roundRect(-pw * 0.5, -radius * 0.30 - 8, pw, 16, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pillBorder;
    ctx.font = "700 9px Consolas, monospace";
    ctx.fillText(statusText, 0, -radius * 0.30);

    ctx.restore();
  }

  function drawRouteIndicator(ctx, layout, session) {
    const cx = layout.width - (layout.isMobile ? 12 : 24);
    const cy = layout.windY + (layout.isMobile ? 42 : 48);
    const boxW = layout.isMobile ? 112 : 126;
    const boxH = layout.isMobile ? 32 : 34;
    const bank = session.routeBankDeg || 0;
    const label = session.routeLabel || "OPEN SOUND";
    const isSteep = Math.abs(bank) > 5;

    ctx.save();
    ctx.fillStyle = "rgba(9, 21, 30, 0.72)";
    ctx.strokeStyle = isSteep ? "rgba(242, 184, 87, 0.58)" : "rgba(212, 171, 98, 0.34)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cx - boxW, cy - boxH * 0.5, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isSteep ? CFG.COLORS.amber : CFG.COLORS.brass;
    ctx.font = "700 8.5px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, cx - boxW + 9, cy - 5);

    const sign = bank >= 0 ? "+" : "";
    ctx.fillStyle = CFG.COLORS.ivory;
    ctx.font = "700 10px Consolas, monospace";
    ctx.fillText(`GRADE ${sign}${bank.toFixed(1)}°`, cx - boxW + 9, cy + 7);
    ctx.restore();
  }

  function drawCalvingWarning(ctx, layout, session, palette) {
    if (!session.calvingWarnTimer || session.calvingWarnTimer <= 0) return;
    const progress = 1 - Math.min(1, session.calvingWarnTimer / 2.2);
    const pulse = 0.55 + 0.45 * Math.sin(session.time * 18);
    const w = layout.width;
    const waterY = layout.waterY;

    ctx.save();

    // Right-edge calving fracture glow & falling ice dust
    const edgeGrad = ctx.createLinearGradient(w - 110, 0, w, 0);
    edgeGrad.addColorStop(0, "rgba(226, 100, 90, 0)");
    edgeGrad.addColorStop(1, `rgba(226, 100, 90, ${0.18 + pulse * 0.22})`);
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(w - 110, 0, 110, waterY + 24);

    // Expanding target impact ring on the waterline where the calved iceberg will enter
    const ringX = w - 26;
    ctx.strokeStyle = palette.iceTop || "#e8f6fb";
    ctx.globalAlpha = 0.45 + pulse * 0.4;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(ringX, waterY + 4, 22 + progress * 34, 6 + progress * 7, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Compact top-center calving warning banner with countdown bar
    const bw = layout.isMobile ? 196 : 232;
    const bh = 38;
    const bx = w * 0.5 - bw * 0.5;
    const by = layout.isMobile ? 116 : 68;

    ctx.globalAlpha = 0.92;
    ctx.fillStyle = "rgba(44, 16, 18, 0.86)";
    ctx.strokeStyle = `rgba(226, 100, 90, ${0.65 + pulse * 0.35})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffb4ad";
    ctx.font = "700 10px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`▲ GLACIER CALVING · ${session.calvingWarnTimer.toFixed(1)}s`, w * 0.5, by + 13);

    // Countdown progress bar
    const barW = bw - 28;
    const barX = bx + 14;
    const barY = by + 25;
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 5, 3);
    ctx.fill();

    ctx.fillStyle = CFG.COLORS.danger;
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(4, barW * (1 - progress)), 5, 3);
    ctx.fill();

    ctx.restore();
  }

  function drawLevel1Tutorial(ctx, layout, session) {
    if (session.sector !== 1 || session.tutComplete || session.mode !== "playing") return;
    const x = layout.isMobile ? 12 : 20;
    const y = layout.isMobile ? 116 : 74;
    const w = layout.isMobile ? 210 : 238;
    const h = 88;

    const steps = [
      { done: session.tutMovedSled, text: "A / D or ← / →  Slide ballast sled" },
      { done: session.tutHeldSafe >= 2.5, text: "Keep plumb-bob in ±18° SAFE zone" },
      { done: session.tutUsedDampener, text: "SPACE  Engage stabilizer dampener" }
    ];

    ctx.save();
    ctx.fillStyle = "rgba(9, 21, 30, 0.80)";
    ctx.strokeStyle = "rgba(212, 171, 98, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = CFG.COLORS.brassBright;
    ctx.font = "700 9.5px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("LEVEL 1 · TRAINING ROUTE", x + 12, y + 15);

    ctx.font = "600 10.5px Segoe UI, system-ui, sans-serif";
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      const ry = y + 36 + i * 20;
      ctx.fillStyle = s.done ? CFG.COLORS.tealBright : "rgba(239, 244, 246, 0.88)";
      ctx.fillText(`${s.done ? "✓" : "○"}  ${s.text}`, x + 12, ry);
    }
    ctx.restore();
  }

  function drawHazardWarning(ctx, layout, session) {
    const threat = session.nearestThreat;
    if (!threat) return;
    const isClose = threat.dist < layout.width * 0.28;
    const pulse = 0.65 + 0.35 * Math.sin(session.time * (isClose ? 14 : 8));
    const cx = layout.width - (layout.isMobile ? 12 : 24);
    const cy = layout.windY + (layout.isMobile ? 84 : 96);
    const boxW = layout.isMobile ? 126 : 142;
    const boxH = 30;
    const label = threat.kind === "iceberg" ? "ICEBERG AHEAD" : "ICE FLOE AHEAD";
    const meters = Math.max(5, Math.round(threat.dist * 0.12));

    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = isClose ? "rgba(62, 18, 18, 0.86)" : "rgba(48, 34, 14, 0.82)";
    ctx.strokeStyle = isClose ? CFG.COLORS.danger : CFG.COLORS.amber;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cx - boxW, cy - boxH * 0.5, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isClose ? "#ffb4ad" : CFG.COLORS.brassBright;
    ctx.font = "700 9px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`▲ ${label}`, cx - boxW + 9, cy - 4);
    ctx.fillStyle = CFG.COLORS.ivory;
    ctx.font = "700 9px Consolas, monospace";
    ctx.fillText(`${meters}m`, cx - boxW + 9, cy + 7);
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

  function render(ctx, layout, session, vessel, beacons, hazards, atmosphere, sprays, iceParticles, cargo) {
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

    // Distant glacier nestled between the snowy fjord peaks
    drawMountainLayer(
      ctx, width, waterY, session.worldX * 0.08, 1.2,
      Math.min(205, height * 0.31), 0.0028,
      palette.farCliff, palette.farShadow, palette.snowCap, palette.snowShade, 0.68
    );
    drawDistantGlacier(ctx, width, waterY, session.worldX, palette);
    drawMountainLayer(
      ctx, width, waterY, session.worldX * 0.20, 3.8,
      Math.min(150, height * 0.23), 0.0040,
      palette.midCliff, palette.midShadow, palette.snowCap, palette.snowShade, 0.52
    );
    drawMist(ctx, width, waterY);
    drawMountainLayer(
      ctx, width, waterY, session.worldX * 0.34, 7.1,
      Math.min(86, height * 0.14), 0.0055,
      palette.nearCliff, palette.nearShadow, palette.snowCap, palette.snowShade, 0.28
    );
    drawFjordGorgeWalls(ctx, width, waterY, session, palette);
    drawFloatingIceFormations(ctx, width, waterY, session.worldX, session.time, palette);

    // Beacons behind/along waterline
    for (let i = 0; i < beacons.length; i++) {
      drawBeacon(ctx, beacons[i], layout, session);
    }

    // Hazards
    for (let i = 0; i < hazards.length; i++) {
      drawHazard(ctx, hazards[i], layout, session);
    }

    // Central floating glacier-floe platform, cargo crates, inclinometer rig & movable ballast sled
    drawGlacierFloePlatform(ctx, layout, vessel, session, palette);
    drawCargoCrates(ctx, layout, vessel, session, cargo);
    drawInclinometerRig(ctx, layout, vessel, session);
    drawBallastSled(ctx, layout, vessel, session);

    // Animated glacial water foreground
    drawWater(ctx, width, height, waterY, session, palette);

    // Subtle shimmering floating ice particles along the water
    drawFloatingIceParticles(ctx, iceParticles, layout, session, palette);

    // Atmosphere (animated snowfall) & sprays
    drawParticles(ctx, atmosphere, sprays, width, height);

    // Live inclinometer dial, wind, route & approaching obstacle warning during gameplay/paused
    if (session.mode === "playing" || session.mode === "paused") {
      drawInclinometerDial(ctx, layout, vessel, session);
      drawWindIndicator(ctx, layout, session);
      drawRouteIndicator(ctx, layout, session);
      drawHazardWarning(ctx, layout, session);
      drawCalvingWarning(ctx, layout, session, palette);
      drawLevel1Tutorial(ctx, layout, session);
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
