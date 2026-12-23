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

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;

  // Game state (Phase 1: Title Screen only)
  const gameState = {
    screen: "TITLE",
    elapsedTime: 0,
  };

  /**
   * Draws a simple decorative alchemical emblem behind the title.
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
   * Renders the Phase 1 Title Screen onto the canvas.
   */
  function renderTitleScreen(time) {
    // Background gradient
    const bgGradient = ctx.createRadialGradient(
      WIDTH / 2,
      HEIGHT / 2 - 40,
      40,
      WIDTH / 2,
      HEIGHT / 2,
      WIDTH * 0.65
    );
    bgGradient.addColorStop(0, "#1b2234");
    bgGradient.addColorStop(1, "#0d111b");

    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Decorative emblem
    drawEmblem(WIDTH / 2, HEIGHT / 2 - 30, time);

    // Game Title
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#f2d16b";
    ctx.font = 'bold 54px "Georgia", "Times New Roman", serif';
    ctx.shadowColor = "rgba(242, 209, 107, 0.35)";
    ctx.shadowBlur = 18;
    ctx.fillText("KINETIC ALEMBIC", WIDTH / 2, HEIGHT / 2 - 45);

    // Reset shadow for crisp subtitle & prompt
    ctx.shadowBlur = 0;

    // Subtitle
    ctx.fillStyle = "#a9b7d0";
    ctx.font = '18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("Transmute Motion. Master the Elements.", WIDTH / 2, HEIGHT / 2 + 12);

    // Pulsing Start Prompt (visual placeholder for Phase 2)
    const promptAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3));
    ctx.fillStyle = `rgba(232, 226, 213, ${promptAlpha.toFixed(2)})`;
    ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("PRESS START TO BEGIN", WIDTH / 2, HEIGHT / 2 + 135);

    // Phase 1 footer label
    ctx.fillStyle = "rgba(169, 183, 208, 0.45)";
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("Phase 1 — Project Setup", WIDTH / 2, HEIGHT - 28);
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

  requestAnimationFrame(gameLoop);
})();
