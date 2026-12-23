(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  if (!canvas) {
    console.error("Could not find #gameCanvas element.");
    return;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    console.error("2D canvas context is not supported.");
    return;
  }

  // Logical canvas dimensions (16:10 aspect ratio)
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 600;
  const ASPECT_RATIO = LOGICAL_WIDTH / LOGICAL_HEIGHT;

  // Game state (Phase 1 Title Screen preserved)
  const gameState = {
    screen: "TITLE",
    elapsedTime: 0,
  };

  // Deterministic pseudo-random helper for consistent star/mote placement
  function seededRandom(seedValue) {
    const x = Math.sin(seedValue * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  // Multi-layered starfield
  const STAR_COUNT = 175;
  const stars = Array.from({ length: STAR_COUNT }, (_, i) => {
    const r1 = seededRandom(i + 1);
    const r2 = seededRandom(i + 1001);
    const r3 = seededRandom(i + 2001);
    const r4 = seededRandom(i + 3001);

    const isBrightStar = i < 14;
    return {
      x: r1 * LOGICAL_WIDTH,
      y: r2 * LOGICAL_HEIGHT,
      radius: isBrightStar ? 1.7 + r3 * 1.1 : 0.5 + r3 * 1.3,
      baseAlpha: isBrightStar ? 0.72 + r4 * 0.25 : 0.2 + r4 * 0.6,
      twinkleSpeed: 0.9 + r2 * 2.5,
      twinkleOffset: r3 * Math.PI * 2,
      isBright: isBrightStar,
      tint:
        r4 > 0.8
          ? "#a8d8ff"
          : r4 < 0.16
            ? "#ffe2a6"
            : r4 > 0.62 && r4 <= 0.7
              ? "#d7b8ff"
              : "#ffffff",
    };
  });

  // Subtle drifting cosmic motes for depth
  const MOTE_COUNT = 24;
  const cosmicMotes = Array.from({ length: MOTE_COUNT }, (_, i) => {
    const r1 = seededRandom(i + 5001);
    const r2 = seededRandom(i + 6001);
    const r3 = seededRandom(i + 7001);
    return {
      x: r1 * LOGICAL_WIDTH,
      y: r2 * LOGICAL_HEIGHT,
      radius: 1.5 + r3 * 2.5,
      speedX: (r1 - 0.5) * 6,
      speedY: -4 - r2 * 8,
      alpha: 0.12 + r3 * 0.2,
      tint: r3 > 0.5 ? "110, 195, 255" : "242, 209, 107",
    };
  });

  /**
   * Resizes the canvas to fit the viewport responsively while maintaining
   * the logical 16:10 aspect ratio and sharp HiDPI rendering.
   */
  function resizeCanvas() {
    const container = canvas.parentElement;
    const padding = 32;
    const availableWidth = Math.max(
      240,
      (container ? container.clientWidth : window.innerWidth) - padding
    );
    const availableHeight = Math.max(
      150,
      (container ? container.clientHeight : window.innerHeight) - padding
    );

    let displayWidth = availableWidth;
    let displayHeight = displayWidth / ASPECT_RATIO;

    if (displayHeight > availableHeight) {
      displayHeight = availableHeight;
      displayWidth = displayHeight * ASPECT_RATIO;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.style.width = `${Math.floor(displayWidth)}px`;
    canvas.style.height = `${Math.floor(displayHeight)}px`;

    canvas.width = Math.round(displayWidth * dpr);
    canvas.height = Math.round(displayHeight * dpr);

    ctx.setTransform(
      canvas.width / LOGICAL_WIDTH,
      0,
      0,
      canvas.height / LOGICAL_HEIGHT,
      0,
      0
    );
  }

  /**
   * Draws a soft glowing nebula cloud.
   */
  function drawNebulaGlow(x, y, radius, colorStops) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    for (const [offset, color] of colorStops) {
      grad.addColorStop(offset, color);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  /**
   * Draws a distant shaded planet with an atmospheric rim glow and optional rings.
   */
  function drawPlanet({
    x,
    y,
    radius,
    lightColor,
    midColor,
    darkColor,
    glowColor,
    lightOffsetX = -0.35,
    lightOffsetY = -0.35,
    hasRing = false,
    ringAngle = -0.32,
  }) {
    ctx.save();
    ctx.translate(x, y);

    // Outer atmospheric halo
    const halo = ctx.createRadialGradient(0, 0, radius * 0.85, 0, 0, radius * 1.65);
    halo.addColorStop(0, glowColor);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Back half of planetary ring (behind planet)
    if (hasRing) {
      ctx.save();
      ctx.rotate(ringAngle);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 2.15, radius * 0.48, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = "rgba(214, 198, 165, 0.28)";
      ctx.lineWidth = Math.max(3, radius * 0.14);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 1.8, radius * 0.38, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = "rgba(130, 175, 235, 0.16)";
      ctx.lineWidth = Math.max(1.5, radius * 0.06);
      ctx.stroke();
      ctx.restore();
    }

    // Planet body with spherical lighting gradient
    const sphereGrad = ctx.createRadialGradient(
      radius * lightOffsetX,
      radius * lightOffsetY,
      radius * 0.12,
      0,
      0,
      radius * 1.15
    );
    sphereGrad.addColorStop(0, lightColor);
    sphereGrad.addColorStop(0.55, midColor);
    sphereGrad.addColorStop(1, darkColor);

    ctx.fillStyle = sphereGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Subtle atmospheric rim highlight
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Front half of planetary ring (in front of planet)
    if (hasRing) {
      ctx.save();
      ctx.rotate(ringAngle);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 2.15, radius * 0.48, 0, 0, Math.PI);
      ctx.strokeStyle = "rgba(228, 212, 178, 0.38)";
      ctx.lineWidth = Math.max(3, radius * 0.14);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 1.8, radius * 0.38, 0, 0, Math.PI);
      ctx.strokeStyle = "rgba(130, 175, 235, 0.22)";
      ctx.lineWidth = Math.max(1.5, radius * 0.06);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Draws a 4-point star flare for brighter stars.
   */
  function drawStarFlare(x, y, radius, alpha, tint) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;

    // Soft glow halo
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 5);
    glow.addColorStop(0, tint);
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 5, 0, Math.PI * 2);
    ctx.fill();

    // Crisp 4-point diffraction spikes
    ctx.strokeStyle = tint;
    ctx.lineWidth = 0.8;
    const spike = radius * 3.2;
    ctx.beginPath();
    ctx.moveTo(-spike, 0);
    ctx.lineTo(spike, 0);
    ctx.moveTo(0, -spike);
    ctx.lineTo(0, spike);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Renders the Phase 3 dark space-themed background with nebulae,
   * distant planets, glowing effects, and twinkling stars.
   */
  function drawSpaceBackground(time) {
    // Deep space radial backdrop
    const bgGradient = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.44,
      40,
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.5,
      LOGICAL_WIDTH * 0.78
    );
    bgGradient.addColorStop(0, "#131c36");
    bgGradient.addColorStop(0.5, "#080d1b");
    bgGradient.addColorStop(1, "#03040a");

    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle breathing nebula clouds
    const pulseA = 0.85 + 0.15 * Math.sin(time * 0.6);
    const pulseB = 0.85 + 0.15 * Math.cos(time * 0.5);

    drawNebulaGlow(LOGICAL_WIDTH * 0.2, LOGICAL_HEIGHT * 0.28, 300, [
      [0, `rgba(68, 120, 235, ${(0.16 * pulseA).toFixed(3)})`],
      [0.5, `rgba(92, 68, 185, ${(0.08 * pulseA).toFixed(3)})`],
      [1, "rgba(0, 0, 0, 0)"],
    ]);

    drawNebulaGlow(LOGICAL_WIDTH * 0.8, LOGICAL_HEIGHT * 0.7, 290, [
      [0, `rgba(196, 134, 54, ${(0.12 * pulseB).toFixed(3)})`],
      [0.55, `rgba(110, 56, 130, ${(0.06 * pulseB).toFixed(3)})`],
      [1, "rgba(0, 0, 0, 0)"],
    ]);

    drawNebulaGlow(LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT * 0.48, 260, [
      [0, "rgba(56, 168, 210, 0.08)"],
      [1, "rgba(0, 0, 0, 0)"],
    ]);

    // Twinkling stars & bright star flares
    for (const star of stars) {
      const twinkle =
        0.5 + 0.5 * Math.sin(time * star.twinkleSpeed + star.twinkleOffset);
      const alpha = star.baseAlpha * (0.52 + 0.48 * twinkle);

      if (star.isBright) {
        drawStarFlare(star.x, star.y, star.radius, alpha * 0.65, star.tint);
      }

      ctx.globalAlpha = alpha;
      ctx.fillStyle = star.tint;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Distant planets framing the scene
    // 1. Distant ringed gas giant (upper-left)
    drawPlanet({
      x: 138,
      y: 128,
      radius: 46,
      lightColor: "#7ea8d8",
      midColor: "#334d7a",
      darkColor: "#0e1629",
      glowColor: "rgba(126, 178, 245, 0.24)",
      hasRing: true,
      ringAngle: -0.28,
    });

    // 2. Distant cyan ice moon (upper-right)
    drawPlanet({
      x: 825,
      y: 112,
      radius: 22,
      lightColor: "#a8e6ff",
      midColor: "#3e7898",
      darkColor: "#0d1b2a",
      glowColor: "rgba(118, 215, 255, 0.26)",
      lightOffsetX: -0.4,
      lightOffsetY: -0.3,
    });

    // 3. Distant warm amber planetoid (bottom-right)
    drawPlanet({
      x: 835,
      y: 486,
      radius: 34,
      lightColor: "#e6b873",
      midColor: "#7c4c34",
      darkColor: "#1b1014",
      glowColor: "rgba(235, 178, 96, 0.2)",
      lightOffsetX: -0.32,
      lightOffsetY: -0.38,
    });

    // 4. Tiny far-off violet dwarf planet (bottom-left)
    drawPlanet({
      x: 116,
      y: 492,
      radius: 14,
      lightColor: "#c3a6ff",
      midColor: "#533d82",
      darkColor: "#120d22",
      glowColor: "rgba(175, 140, 255, 0.2)",
    });

    // Soft drifting cosmic motes
    for (const mote of cosmicMotes) {
      const mx =
        ((mote.x + time * mote.speedX) % LOGICAL_WIDTH + LOGICAL_WIDTH) %
        LOGICAL_WIDTH;
      const my =
        ((mote.y + time * mote.speedY) % LOGICAL_HEIGHT + LOGICAL_HEIGHT) %
        LOGICAL_HEIGHT;

      const moteGlow = ctx.createRadialGradient(mx, my, 0, mx, my, mote.radius * 2.5);
      moteGlow.addColorStop(0, `rgba(${mote.tint}, ${mote.alpha})`);
      moteGlow.addColorStop(1, `rgba(${mote.tint}, 0)`);

      ctx.fillStyle = moteGlow;
      ctx.beginPath();
      ctx.arc(mx, my, mote.radius * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Draws the Phase 1 decorative alchemical emblem behind the title.
   */
  function drawEmblem(centerX, centerY, time) {
    ctx.save();
    ctx.translate(centerX, centerY);

    const pulse = 0.5 + 0.5 * Math.sin(time * 2);

    // Outer arcane ring
    ctx.strokeStyle = `rgba(212, 175, 55, ${0.24 + pulse * 0.14})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 120, 0, Math.PI * 2);
    ctx.stroke();

    // Inner dashed ring
    ctx.save();
    ctx.rotate(time * 0.25);
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = "rgba(98, 196, 224, 0.32)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Simple alembic diamond / triangle motif
    ctx.strokeStyle = "rgba(212, 175, 55, 0.34)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -78);
    ctx.lineTo(68, 42);
    ctx.lineTo(-68, 42);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Renders the Title Screen over the dark space-themed background.
   */
  function renderTitleScreen(time) {
    drawSpaceBackground(time);

    // Phase 1 Decorative emblem
    drawEmblem(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 30, time);

    // Phase 1 Game Title
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#f2d16b";
    ctx.font = 'bold 54px "Georgia", "Times New Roman", serif';
    ctx.shadowColor = "rgba(242, 209, 107, 0.38)";
    ctx.shadowBlur = 20;
    ctx.fillText("KINETIC ALEMBIC", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 45);

    // Reset shadow for crisp subtitle & prompt
    ctx.shadowBlur = 0;

    // Phase 1 Subtitle
    ctx.fillStyle = "#b8c6de";
    ctx.font = '18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      "Transmute Motion. Master the Elements.",
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2 + 12
    );

    // Phase 1 Pulsing Start Prompt
    const promptAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3));
    ctx.fillStyle = `rgba(232, 226, 213, ${promptAlpha.toFixed(2)})`;
    ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("PRESS START TO BEGIN", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 135);

    // Footer label
    ctx.fillStyle = "rgba(169, 183, 208, 0.45)";
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      "Phase 3 — Space Background Design",
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT - 28
    );
  }

  let lastTimestamp = 0;

  function gameLoop(timestamp) {
    if (!lastTimestamp) {
      lastTimestamp = timestamp;
    }
    const deltaSeconds = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;

    gameState.elapsedTime += deltaSeconds;

    if (gameState.screen === "TITLE") {
      renderTitleScreen(gameState.elapsedTime);
    }

    requestAnimationFrame(gameLoop);
  }

  // Initialize responsive canvas sizing
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  requestAnimationFrame(gameLoop);
})();
