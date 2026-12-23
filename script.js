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

  // Space-themed starfield data
  const STAR_COUNT = 130;
  const stars = Array.from({ length: STAR_COUNT }, (_, index) => {
    const seed = Math.sin(index * 12.9898 + 78.233) * 43758.5453;
    const rand1 = seed - Math.floor(seed);
    const seed2 = Math.sin(index * 93.9898 + 19.133) * 24634.6345;
    const rand2 = seed2 - Math.floor(seed2);
    const seed3 = Math.sin(index * 45.164 + 63.726) * 19283.4712;
    const rand3 = seed3 - Math.floor(seed3);

    return {
      x: rand1 * LOGICAL_WIDTH,
      y: rand2 * LOGICAL_HEIGHT,
      radius: 0.6 + rand3 * 1.6,
      baseAlpha: 0.25 + rand1 * 0.65,
      twinkleSpeed: 1.2 + rand2 * 2.4,
      twinkleOffset: rand3 * Math.PI * 2,
      tint: rand3 > 0.82 ? "#a8d5ff" : rand3 < 0.14 ? "#ffe4a8" : "#ffffff",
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

    // Map logical coordinates (960x600) onto the physical backing store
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
   * Renders the dark space-themed background with subtle nebulae and stars.
   */
  function drawSpaceBackground(time) {
    // Deep space gradient
    const bgGradient = ctx.createRadialGradient(
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2 - 40,
      40,
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2,
      LOGICAL_WIDTH * 0.72
    );
    bgGradient.addColorStop(0, "#121a30");
    bgGradient.addColorStop(0.55, "#090d1a");
    bgGradient.addColorStop(1, "#04060c");

    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle cosmic nebula accents
    const nebulaLeft = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.22,
      LOGICAL_HEIGHT * 0.32,
      10,
      LOGICAL_WIDTH * 0.22,
      LOGICAL_HEIGHT * 0.32,
      260
    );
    nebulaLeft.addColorStop(0, "rgba(74, 118, 224, 0.14)");
    nebulaLeft.addColorStop(1, "rgba(74, 118, 224, 0)");
    ctx.fillStyle = nebulaLeft;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    const nebulaRight = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.78,
      LOGICAL_HEIGHT * 0.68,
      10,
      LOGICAL_WIDTH * 0.78,
      LOGICAL_HEIGHT * 0.68,
      240
    );
    nebulaRight.addColorStop(0, "rgba(186, 138, 52, 0.09)");
    nebulaRight.addColorStop(1, "rgba(186, 138, 52, 0)");
    ctx.fillStyle = nebulaRight;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Twinkling starfield
    for (const star of stars) {
      const twinkle =
        0.5 + 0.5 * Math.sin(time * star.twinkleSpeed + star.twinkleOffset);
      ctx.globalAlpha = star.baseAlpha * (0.55 + 0.45 * twinkle);
      ctx.fillStyle = star.tint;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Draws the Phase 1 decorative alchemical emblem behind the title.
   */
  function drawEmblem(centerX, centerY, time) {
    ctx.save();
    ctx.translate(centerX, centerY);

    const pulse = 0.5 + 0.5 * Math.sin(time * 2);

    // Outer arcane ring
    ctx.strokeStyle = `rgba(212, 175, 55, ${0.22 + pulse * 0.14})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 120, 0, Math.PI * 2);
    ctx.stroke();

    // Inner dashed ring
    ctx.save();
    ctx.rotate(time * 0.25);
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = "rgba(98, 196, 224, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Simple alembic diamond / triangle motif
    ctx.strokeStyle = "rgba(212, 175, 55, 0.32)";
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
    ctx.shadowColor = "rgba(242, 209, 107, 0.35)";
    ctx.shadowBlur = 18;
    ctx.fillText("KINETIC ALEMBIC", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 45);

    // Reset shadow for crisp subtitle & prompt
    ctx.shadowBlur = 0;

    // Phase 1 Subtitle
    ctx.fillStyle = "#a9b7d0";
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
      "Phase 2 — Game Canvas Setup",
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
