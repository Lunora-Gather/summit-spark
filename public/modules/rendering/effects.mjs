import {
  palette, W, H
} from "../runtime/tuning.mjs?v=20261213-p346";
import {
  effectQueueLimit, enforceEffectQueueBudget
} from "../game/effect-budget.mjs?v=20261213-p346";
import {
  chapterIndexForRoom
} from "../runtime/run-state.mjs?v=20261213-p346";
import {
  CHAPTER_SURFACE_FEEDBACK
} from "../game/room-data.mjs?v=20261213-p346";

// Transient queues are owned by one game instance. Rendering never advances their clocks.
export function createEffects({
  settings, player, ctx, performanceShadowBlur, view, game
}) {
  const LIGHT_TRAIL_LIFE = 0.26;
  const LIGHT_TRAIL_WIDTH = 24;
  const LIGHT_TRAIL_HEIGHT = 2;
  const LIGHT_TRAIL_STEP = 11;

  const particles = [];
  const shards = [];
  const ghosts = [];
  const lightTrails = [];
  let shakeTimer = 0;
  let shakeDuration = 0;
  let shakePower = 0;

  function spawnLightTrail(dx, dy) {
    const count = settings.lowPerformance ? 1 : settings.calmEffects ? 2 : 3;
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2 + 7;
    const angle = Math.atan2(dy, dx);
    const color = player.overdrive > 0 ? palette.gold : palette.cyan;
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      lightTrails.push({
        x: cx - dx * LIGHT_TRAIL_STEP * i,
        y: cy - dy * LIGHT_TRAIL_STEP * i + Math.sin(t * Math.PI) * 2,
        w: LIGHT_TRAIL_WIDTH - i * 5,
        h: LIGHT_TRAIL_HEIGHT,
        angle,
        color,
        life: LIGHT_TRAIL_LIFE - i * 0.055,
        max: LIGHT_TRAIL_LIFE,
        pulse: 0.08
      });
    }
    budgetEffectQueue("lightTrails", lightTrails);
  }

  function updateLightTrails(dt) {
    for (let i = lightTrails.length - 1; i >= 0; i--) {
      const trail = lightTrails[i];
      trail.life -= dt;
      trail.pulse = Math.max(0, trail.pulse - dt);
      if (trail.life <= 0) lightTrails.splice(i, 1);
    }
  }

  function drawLightTrails(time) {
    void time;
    for (const trail of lightTrails) {
      const age = Math.max(0, trail.life / trail.max);
      const pulse = trail.pulse > 0 ? 1 + trail.pulse * 0.9 : 1;
      const width = trail.w * pulse;
      const color = trail.color || palette.cyan;
      ctx.save();
      ctx.translate(trail.x, trail.y);
      ctx.rotate(trail.angle || 0);
      ctx.globalAlpha = Math.min(0.34, age * 0.32);
      ctx.shadowColor = color;
      ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 2 : 5);
      ctx.strokeStyle = color;
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(1, trail.h * age);
      ctx.beginPath();
      ctx.moveTo(-width / 2, 0);
      ctx.lineTo(width / 2, 0);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha *= 0.45;
      ctx.strokeStyle = "rgba(255,255,255,0.72)";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(-width * 0.18, 0);
      ctx.lineTo(width * 0.28, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  function shake(duration, power) {
    if (settings.shake <= 0) return;
    shakeTimer = Math.max(shakeTimer, duration);
    shakeDuration = Math.max(shakeDuration, duration);
    shakePower = Math.max(shakePower, power * settings.shake);
  }

  function updateShake(dt) {
    if (shakeTimer > 0) {
      shakeTimer = Math.max(0, shakeTimer - dt);
      if (shakeTimer === 0) {
        shakePower = 0;
        shakeDuration = 0;
      }
    }
  }

  function shakeOffset() {
    if (shakeTimer <= 0 || shakeDuration <= 0) return { x: 0, y: 0 };
    const strength = shakePower * (shakeTimer / shakeDuration);
    return {
      x: (Math.random() * 2 - 1) * strength,
      y: (Math.random() * 2 - 1) * strength
    };
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 280 * dt;
      p.rot += p.spin * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = shards.length - 1; i >= 0; i--) {
      const shard = shards[i];
      shard.life -= dt;
      if (shard.life <= 0) shards.splice(i, 1);
    }

    if (!view.prefersReducedMotion && dt > 0.012 && Math.random() < (settings.lowPerformance ? 0.16 : 0.5)) {
      particles.push({
        x: Math.random() * W,
        y: -8,
        vx: -8 - Math.random() * 18,
        vy: 20 + Math.random() * 35,
        life: 4,
        max: 4,
        size: 1 + Math.random() * 2,
        color: "rgba(236,249,255,0.85)",
        rot: 0,
        spin: 0
      });
    }
    budgetEffectQueue("particles", particles);
    budgetEffectQueue("shards", shards);
  }

  function currentEffectLimit(kind) {
    return effectQueueLimit(kind, {
      lowPerformance: settings.lowPerformance,
      reducedMotion: view.prefersReducedMotion,
      calmEffects: settings.calmEffects
    });
  }

  function budgetEffectQueue(kind, queue) {
    return enforceEffectQueueBudget(queue, currentEffectLimit(kind));
  }

  function addGhost(alpha) {
    const life = settings.calmEffects ? 0.16 : 0.18;
    const resolvedAlpha = settings.calmEffects ? Math.min(alpha, 0.3) : alpha;
    ghosts.push({
      x: player.x,
      y: player.y,
      facing: player.facing,
      life,
      max: life,
      alpha: resolvedAlpha
    });
    budgetEffectQueue("ghosts", ghosts);
  }

  function updateGhosts(dt) {
    for (let i = ghosts.length - 1; i >= 0; i--) {
      ghosts[i].life -= dt;
      if (ghosts[i].life <= 0) ghosts.splice(i, 1);
    }
  }

  function burst(x, y, color, count, speed, options = {}) {
    const effectScale = settings.lowPerformance ? 0.42 : view.prefersReducedMotion ? 0.5 : settings.calmEffects ? 0.68 : 1;
    const budgetedCount = Math.max(2, Math.ceil(count * effectScale));
    const sizeScale = Number.isFinite(options.sizeScale) ? Math.max(0.2, options.sizeScale) : 1;
    const lifeScale = Number.isFinite(options.lifeScale) ? Math.max(0.2, options.lifeScale) : 1;
    for (let i = 0; i < budgetedCount; i++) {
      const directional = Number.isFinite(options.directionX) || Number.isFinite(options.directionY);
      const baseAngle = directional
        ? Math.atan2(Number(options.directionY) || 0, Number(options.directionX) || 0)
        : 0;
      const spread = Number.isFinite(options.spread) ? Math.max(0, options.spread) : Math.PI * 2;
      const angle = options.grounded
        ? Math.PI + Math.random() * Math.PI
        : directional
          ? baseAngle + (Math.random() - 0.5) * spread
          : Math.random() * Math.PI * 2;
      const power = speed * (0.28 + Math.random() * 0.72);
      const life = (0.28 + Math.random() * 0.48) * lifeScale;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power - 40,
        life,
        max: 0.7 * lifeScale,
        size: (2 + Math.random() * 5) * sizeScale,
        color: options.accentColor && i % 3 === 0 ? options.accentColor : color,
        shape: options.shape || "square",
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 8
      });
    }
    budgetEffectQueue("particles", particles);
  }

  function surfaceFeedbackForRoom(index = game.roomIndex) {
    const chapter = chapterIndexForRoom(index);
    return CHAPTER_SURFACE_FEEDBACK[chapter] || CHAPTER_SURFACE_FEEDBACK[0];
  }

  function emitSurfaceLandingFeedback(fallSpeed, strong) {
    const feedback = surfaceFeedbackForRoom();
    const energy = Math.max(0.72, Math.min(1.18, fallSpeed / 520));
    burst(
      player.x + player.w / 2,
      player.y + player.h,
      feedback.primary,
      strong ? 6 : 3,
      (strong ? 104 : 58) * energy,
      {
        accentColor: feedback.accent,
        grounded: true,
        lifeScale: strong ? 0.72 : 0.55,
        shape: feedback.kind,
        sizeScale: strong ? 0.72 : 0.52
      }
    );
  }

  function emitSurfaceWallContact(x, y, count, wallDir, mode) {
    const feedback = surfaceFeedbackForRoom();
    const effectScale = settings.lowPerformance ? 0.42 : view.prefersReducedMotion ? 0.5 : settings.calmEffects ? 0.68 : 1;
    const budgetedCount = Math.max(1, Math.ceil(count * effectScale));
    const direction = wallDir || 1;
    for (let i = 0; i < budgetedCount; i++) {
      const life = 0.18 + Math.random() * 0.2;
      particles.push({
        x,
        y,
        vx: -direction * (18 + Math.random() * (mode === "slide" ? 42 : 30)),
        vy: (mode === "slide" ? 32 : 18) + Math.random() * 58,
        life,
        max: 0.42,
        size: 0.8 + Math.random() * 1.8,
        color: i % 3 === 0 ? feedback.accent : feedback.primary,
        shape: feedback.kind,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 5
      });
    }
    budgetEffectQueue("particles", particles);
  }

  function emitSurfaceWallJumpFeedback(wallDir, climbJump) {
    const feedback = surfaceFeedbackForRoom();
    burst(
      player.x + (wallDir > 0 ? player.w : 0),
      player.y + player.h * 0.55,
      climbJump ? palette.green : feedback.primary,
      6,
      170,
      {
        accentColor: feedback.accent,
        directionX: -(wallDir || 1),
        directionY: -0.34,
        lifeScale: 0.78,
        shape: feedback.kind,
        sizeScale: 0.68,
        spread: 1.25
      }
    );
  }

  function addSnow(x, y, count) {
    const budgetedCount = settings.lowPerformance ? Math.max(1, Math.ceil(count * 0.5)) : count;
    for (let i = 0; i < budgetedCount; i++) {
      particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 80,
        vy: -80 - Math.random() * 100,
        life: 0.28 + Math.random() * 0.24,
        max: 0.6,
        size: 1 + Math.random() * 2,
        color: "rgba(236,249,255,0.8)",
        rot: 0,
        spin: 0
      });
    }
    budgetEffectQueue("particles", particles);
  }

  function glow(x, y, color) {
    if (Math.random() > 0.82) burst(x, y, color, 1, 80);
  }

  function drawParticles() {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.max);
      ctx.save();
      ctx.globalAlpha = alpha * 0.82;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === "warm-dust") {
        ctx.globalAlpha *= 0.58;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.75, p.size * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === "ice-flake") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(0.7, p.size * 0.18);
        ctx.beginPath();
        ctx.moveTo(-p.size * 0.55, 0);
        ctx.lineTo(p.size * 0.55, 0);
        ctx.moveTo(0, -p.size * 0.55);
        ctx.lineTo(0, p.size * 0.55);
        ctx.stroke();
      } else if (p.shape === "star-spark") {
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 0.72);
        ctx.lineTo(p.size * 0.42, 0);
        ctx.lineTo(0, p.size * 0.72);
        ctx.lineTo(-p.size * 0.42, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === "slate-chip") {
        ctx.fillRect(-p.size * 0.7, -p.size * 0.24, p.size * 1.4, p.size * 0.48);
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }
  }

  function drawVignette() {
    const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.72);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(17,29,43,0.18)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  function resetEffects() {
    shakeTimer = shakeDuration = shakePower = 0;
    particles.length = ghosts.length = lightTrails.length = shards.length = 0;
  }

  return {
    ghosts, particles, lightTrails, shards, updateParticles, updateGhosts, addGhost,
    emitSurfaceWallContact, burst, shake, emitSurfaceLandingFeedback, updateLightTrails,
    emitSurfaceWallJumpFeedback, spawnLightTrail, budgetEffectQueue, addSnow, glow, updateShake,
    shakeOffset, drawLightTrails, drawParticles, drawVignette, currentEffectLimit,
    surfaceFeedbackForRoom, resetEffects
  };
}
