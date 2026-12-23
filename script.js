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

  // Game state (Phase 1 Title Screen + Phase 4 Playing view)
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

  // Phase 5: Keyboard input state
  const keys = {
    left: false,
    right: false,
    up: false,
    down: false,
  };

  // Phase 4 & 5: Main Player Character ("Kinetic Alchemist")
  const player = {
    x: LOGICAL_WIDTH / 2,
    y: LOGICAL_HEIGHT / 2 + 78,
    vx: 0,
    vy: 0,
    maxSpeed: 310,
    acceleration: 14,
    deceleration: 10,
    tilt: 0,
    scale: 1,
    facing: 1,
    hoverOffset: 0,
    cloakWave: 0,
    orbAngle: 0,
    corePulse: 0,

    resetPosition() {
      this.x = LOGICAL_WIDTH / 2;
      this.y = LOGICAL_HEIGHT / 2 + 20;
      this.vx = 0;
      this.vy = 0;
      this.tilt = 0;
      this.facing = 1;
    },

    update(dt, time) {
      if (gameState.screen === "TITLE") {
        const targetX = LOGICAL_WIDTH / 2;
        const targetY = LOGICAL_HEIGHT / 2 + 78;
        const lerpFactor = Math.min(1, dt * 6);
        this.x += (targetX - this.x) * lerpFactor;
        this.y += (targetY - this.y) * lerpFactor;
        this.vx = 0;
        this.vy = 0;
        this.tilt += (0 - this.tilt) * lerpFactor;
        this.scale += (0.85 - this.scale) * lerpFactor;
      } else {
        this.scale += (1.25 - this.scale) * Math.min(1, dt * 8);

        // Horizontal & vertical input vector
        let inputX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        let inputY = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);

        // Normalize diagonal movement
        if (inputX !== 0 && inputY !== 0) {
          const invSqrt2 = 1 / Math.SQRT2;
          inputX *= invSqrt2;
          inputY *= invSqrt2;
        }

        const targetVx = inputX * this.maxSpeed;
        const targetVy = inputY * this.maxSpeed;

        // Smooth acceleration & deceleration
        const blendX = Math.min(
          1,
          dt * (inputX !== 0 ? this.acceleration : this.deceleration)
        );
        const blendY = Math.min(
          1,
          dt * (inputY !== 0 ? this.acceleration : this.deceleration)
        );

        this.vx += (targetVx - this.vx) * blendX;
        this.vy += (targetVy - this.vy) * blendY;

        if (Math.abs(this.vx) < 0.5 && inputX === 0) this.vx = 0;
        if (Math.abs(this.vy) < 0.5 && inputY === 0) this.vy = 0;

        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Update facing direction and subtle banking tilt
        if (this.vx > 8) {
          this.facing = 1;
        } else if (this.vx < -8) {
          this.facing = -1;
        }
        const targetTilt = (this.vx / this.maxSpeed) * 0.14;
        this.tilt += (targetTilt - this.tilt) * Math.min(1, dt * 10);

        // Restrict movement within the logical game area
        const minX = 34 * this.scale;
        const maxX = LOGICAL_WIDTH - 34 * this.scale;
        const minY = 44 * this.scale;
        const maxY = LOGICAL_HEIGHT - 46 * this.scale;

        if (this.x < minX) {
          this.x = minX;
          this.vx = 0;
        } else if (this.x > maxX) {
          this.x = maxX;
          this.vx = 0;
        }

        if (this.y < minY) {
          this.y = minY;
          this.vy = 0;
        } else if (this.y > maxY) {
          this.y = maxY;
          this.vy = 0;
        }
      }

      // Character animations (intensify slightly while moving)
      const speedRatio = Math.min(
        1,
        Math.hypot(this.vx, this.vy) / this.maxSpeed
      );
      this.hoverOffset = Math.sin(time * 2.4) * (6 - speedRatio * 2.5);
      this.cloakWave = time * (3.6 + speedRatio * 2.6);
      this.orbAngle = time * (1.9 + speedRatio * 1.1);
      this.corePulse = 0.5 + 0.5 * Math.sin(time * 4.2);
    },

    draw(ctx, time) {
      ctx.save();
      ctx.translate(this.x, this.y + this.hoverOffset);
      ctx.rotate(this.tilt);
      ctx.scale(this.scale * this.facing, this.scale);

      // 1. Arcane hover aura beneath character
      const auraGrad = ctx.createRadialGradient(0, 34, 2, 0, 34, 34);
      auraGrad.addColorStop(
        0,
        `rgba(98, 210, 255, ${(0.35 + this.corePulse * 0.25).toFixed(2)})`
      );
      auraGrad.addColorStop(0.5, "rgba(242, 209, 107, 0.14)");
      auraGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.ellipse(0, 34, 32, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Orbiting kinetic orb (back half when behind character)
      const orbX = Math.cos(this.orbAngle) * 34;
      const orbY = -4 + Math.sin(this.orbAngle) * 10;
      const orbInFront = Math.sin(this.orbAngle) >= 0;

      if (!orbInFront) {
        this.drawKineticOrb(ctx, orbX, orbY);
      }

      // 3. Flowing animated alchemist cloak
      const wave1 = Math.sin(this.cloakWave) * 4;
      const wave2 = Math.cos(this.cloakWave * 1.2) * 5;

      const cloakGrad = ctx.createLinearGradient(-18, -18, 12, 32);
      cloakGrad.addColorStop(0, "#29355c");
      cloakGrad.addColorStop(0.6, "#1b2240");
      cloakGrad.addColorStop(1, "#11162b");

      ctx.fillStyle = cloakGrad;
      ctx.strokeStyle = "rgba(242, 209, 107, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-6, -16);
      ctx.quadraticCurveTo(-24 + wave1 * 0.5, 4, -22 + wave2, 26);
      ctx.quadraticCurveTo(-8, 22 + wave1 * 0.4, 8 + wave1 * 0.3, 25);
      ctx.quadraticCurveTo(14, 4, 8, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 4. Alchemical alembic vessel on back
      ctx.save();
      ctx.translate(-13, -2);
      ctx.rotate(-0.18 + Math.sin(time * 2.4) * 0.04);
      ctx.fillStyle = "rgba(18, 28, 48, 0.9)";
      ctx.strokeStyle = "#d4af37";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 4, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing kinetic liquid inside alembic
      const liquidGrad = ctx.createRadialGradient(-1, 3, 1, 0, 4, 6);
      liquidGrad.addColorStop(0, "#9beeff");
      liquidGrad.addColorStop(1, "#2fa8e0");
      ctx.fillStyle = liquidGrad;
      ctx.beginPath();
      ctx.arc(0, 4, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Alembic neck
      ctx.strokeStyle = "#d4af37";
      ctx.beginPath();
      ctx.moveTo(-2, -3);
      ctx.lineTo(-2, -8);
      ctx.lineTo(2, -8);
      ctx.lineTo(2, -3);
      ctx.stroke();
      ctx.restore();

      // 5. Character torso / tunic
      const tunicGrad = ctx.createLinearGradient(0, -16, 0, 18);
      tunicGrad.addColorStop(0, "#374978");
      tunicGrad.addColorStop(1, "#1e2745");
      ctx.fillStyle = tunicGrad;
      ctx.beginPath();
      ctx.roundRect(-9, -15, 18, 28, 5);
      ctx.fill();

      // Golden alchemical chest sigil & belt
      ctx.strokeStyle = "#f2d16b";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-8, 4);
      ctx.lineTo(8, 4);
      ctx.stroke();

      ctx.fillStyle = `rgba(110, 220, 255, ${(0.7 + this.corePulse * 0.3).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, -5, 3, 0, Math.PI * 2);
      ctx.fill();

      // 6. Legs / hovering boots
      ctx.fillStyle = "#161d34";
      ctx.beginPath();
      ctx.roundRect(-7, 13, 5, 12, 2);
      ctx.roundRect(2, 13, 5, 12, 2);
      ctx.fill();

      // 7. Hooded head & luminous visor
      const hoodGrad = ctx.createLinearGradient(-10, -34, 10, -14);
      hoodGrad.addColorStop(0, "#3d4f82");
      hoodGrad.addColorStop(1, "#1c2442");
      ctx.fillStyle = hoodGrad;
      ctx.strokeStyle = "rgba(242, 209, 107, 0.65)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-11, -15);
      ctx.quadraticCurveTo(-12, -32, 0, -35);
      ctx.quadraticCurveTo(12, -32, 11, -15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dark face shadow inside hood
      ctx.fillStyle = "#0a0e1a";
      ctx.beginPath();
      ctx.ellipse(2, -23, 6.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glowing arcane eyes / visor
      ctx.shadowColor = "#6ee6ff";
      ctx.shadowBlur = 8;
      ctx.fillStyle = "#9ef0ff";
      ctx.beginPath();
      ctx.ellipse(4.2, -23.5, 2.4, 1.3, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // 8. Front-facing arm & arcane gauntlet
      ctx.strokeStyle = "#485d96";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(6, -10);
      ctx.lineTo(13, -1 + Math.sin(time * 2.4) * 1.5);
      ctx.stroke();

      ctx.fillStyle = "#f2d16b";
      ctx.beginPath();
      ctx.arc(13, -1 + Math.sin(time * 2.4) * 1.5, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting kinetic orb (front half when in front of character)
      if (orbInFront) {
        this.drawKineticOrb(ctx, orbX, orbY);
      }

      ctx.restore();
    },

    drawKineticOrb(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);

      const orbGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, 11);
      orbGlow.addColorStop(0, "#ffffff");
      orbGlow.addColorStop(0.35, "rgba(110, 225, 255, 0.9)");
      orbGlow.addColorStop(1, "rgba(110, 225, 255, 0)");

      ctx.fillStyle = orbGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e8fbff";
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    },
  };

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

    const halo = ctx.createRadialGradient(0, 0, radius * 0.85, 0, 0, radius * 1.65);
    halo.addColorStop(0, glowColor);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.65, 0, Math.PI * 2);
    ctx.fill();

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

    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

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

    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 5);
    glow.addColorStop(0, tint);
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 5, 0, Math.PI * 2);
    ctx.fill();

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

    drawPlanet({
      x: 116,
      y: 492,
      radius: 14,
      lightColor: "#c3a6ff",
      midColor: "#533d82",
      darkColor: "#120d22",
      glowColor: "rgba(175, 140, 255, 0.2)",
    });

    for (const mote of cosmicMotes) {
      const mx =
        ((mote.x + time * mote.speedX) % LOGICAL_WIDTH + LOGICAL_WIDTH) %
        LOGICAL_WIDTH;
      const my =
        ((mote.y + time * mote.speedY) % LOGICAL_HEIGHT + LOGICAL_HEIGHT) %
        LOGICAL_HEIGHT;

      const moteGlow = ctx.createRadialGradient(
        mx,
        my,
        0,
        mx,
        my,
        mote.radius * 2.5
      );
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

    ctx.strokeStyle = `rgba(212, 175, 55, ${0.24 + pulse * 0.14})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 120, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.rotate(time * 0.25);
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = "rgba(98, 196, 224, 0.32)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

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
   * Renders the Title Screen with the animated player character preview.
   */
  function renderTitleScreen(time) {
    drawSpaceBackground(time);
    drawEmblem(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 45, time);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#f2d16b";
    ctx.font = 'bold 54px "Georgia", "Times New Roman", serif';
    ctx.shadowColor = "rgba(242, 209, 107, 0.38)";
    ctx.shadowBlur = 20;
    ctx.fillText("KINETIC ALEMBIC", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 60);

    ctx.shadowBlur = 0;

    ctx.fillStyle = "#b8c6de";
    ctx.font = '18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      "Transmute Motion. Master the Elements.",
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2 - 4
    );

    // Display the animated player character on the canvas
    player.draw(ctx, time);

    const promptAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3));
    ctx.fillStyle = `rgba(232, 226, 213, ${promptAlpha.toFixed(2)})`;
    ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      "PRESS START TO BEGIN",
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT / 2 + 150
    );

    ctx.fillStyle = "rgba(169, 183, 208, 0.45)";
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      "Phase 4 — Player Character Creation",
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT - 28
    );
  }

  /**
   * Renders the active game canvas showcasing the player character.
   */
  function renderGameScreen(time) {
    drawSpaceBackground(time);
    player.draw(ctx, time);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(169, 183, 208, 0.5)";
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      "Phase 5 — Move: WASD / Arrow Keys  •  ESC: Title",
      LOGICAL_WIDTH / 2,
      LOGICAL_HEIGHT - 28
    );
  }

  // Toggle between Title Screen and Playing View
  function startGame() {
    if (gameState.screen === "TITLE") {
      gameState.screen = "PLAYING";
      player.resetPosition();
    }
  }

  function setMovementKey(code, isPressed) {
    switch (code) {
      case "ArrowLeft":
      case "KeyA":
        keys.left = isPressed;
        return true;
      case "ArrowRight":
      case "KeyD":
        keys.right = isPressed;
        return true;
      case "ArrowUp":
      case "KeyW":
        keys.up = isPressed;
        return true;
      case "ArrowDown":
      case "KeyS":
        keys.down = isPressed;
        return true;
      default:
        return false;
    }
  }

  canvas.addEventListener("click", startGame);
  window.addEventListener("keydown", (event) => {
    if (setMovementKey(event.code, true)) {
      if (gameState.screen === "PLAYING") {
        event.preventDefault();
      }
      return;
    }

    if (event.code === "Space" || event.code === "Enter") {
      startGame();
    } else if (event.code === "Escape" && gameState.screen === "PLAYING") {
      gameState.screen = "TITLE";
      keys.left = false;
      keys.right = false;
      keys.up = false;
      keys.down = false;
    }
  });

  window.addEventListener("keyup", (event) => {
    setMovementKey(event.code, false);
  });

  window.addEventListener("blur", () => {
    keys.left = false;
    keys.right = false;
    keys.up = false;
    keys.down = false;
  });

  let lastTimestamp = 0;

  function gameLoop(timestamp) {
    if (!lastTimestamp) {
      lastTimestamp = timestamp;
    }
    const deltaSeconds = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    gameState.elapsedTime += deltaSeconds;
    player.update(deltaSeconds, gameState.elapsedTime);

    if (gameState.screen === "TITLE") {
      renderTitleScreen(gameState.elapsedTime);
    } else {
      renderGameScreen(gameState.elapsedTime);
    }

    requestAnimationFrame(gameLoop);
  }

  // Initialize responsive canvas sizing
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  requestAnimationFrame(gameLoop);
})();
