import {
  tickInputBuffers, setInputBuffer, hasInputBuffer, consumeInputBuffer
} from "../systems/input.mjs?v=20261213-p345";
import {
  JUMP_BUFFER_TIME, DASH_BUFFER_TIME, DASH_AIM_MEMORY, COYOTE_TIME, JUMP, palette, WALL_COYOTE_TIME,
  WALL_CLIMB_X, WALL_JUMP_X, WALL_NEUTRAL_X, WALL_JUMP_LOCK_TIME, SPARK_HOP_WINDOW, WALL_SPARK_X_MULT,
  PRISM_SPARK_MULT, SPARK_HOP_X, SPARK_HOP_Y, SPRING_APEX_SPEED, DASH_SPEED, OVERDRIVE_DASH_MULT,
  DASH_TIME, DASH_HITSTOP, ECHO_RECALL_COOLDOWN, FEEL_CUE_TIME, JUMP_CUT_MULTIPLIER
} from "../runtime/tuning.mjs?v=20261213-p345";
import {
  TILE, MAX_STAMINA
} from "../game/player-physics.mjs?v=20261213-p345";

// Consume input buffers and resolve movement actions at physics cadence.
export function createMovement({
  player, devices, game, controlState, training, scoring, triggerActionVisual, notices, playSound,
  effects, triggerSparkVariantVisual, physics, settings, assistActive, pathRecorder, jumpHeld,
  isGamePaused
}) {
  function updateBuffers(dt) {
    tickInputBuffers(player, dt);

    if (devices.justPressed("jump")) {
      setInputBuffer(player, "jump", JUMP_BUFFER_TIME);
    }
    if (devices.justPressed("dash")) {
      setInputBuffer(player, "dash", DASH_BUFFER_TIME);
    }
    if (devices.devicePressed("recall") && game.started && !game.won) {
      recallToAnchor();
    }
  }

  function updateLastAim(input, dt) {
    if (input.x !== 0 || input.y !== 0) {
      controlState.lastAimX = input.x;
      controlState.lastAimY = input.y;
      controlState.lastAimTimer = DASH_AIM_MEMORY;
      return;
    }
    controlState.lastAimTimer = Math.max(0, controlState.lastAimTimer - dt);
  }

  function jump(input) {
    if (!hasInputBuffer(player, "jump")) return;
    const bufferedJump = player.jumpBuffer < JUMP_BUFFER_TIME - 0.026;

    if (player.coyote > 0 || player.wasGrounded) {
      const coyoteJump = !player.wasGrounded && player.coyote > 0;
      if (coyoteJump) training.recordFeelAction("COYOTE_TIME", "jump", COYOTE_TIME - player.coyote);
      else if (player.jumpBuffer < JUMP_BUFFER_TIME) {
        training.recordFeelAction("JUMP_BUFFER_TIME", "jump", JUMP_BUFFER_TIME - player.jumpBuffer);
      }
      player.vy = -JUMP;
      consumeInputBuffer(player, "jump");
      player.coyote = 0;
      scoring.addFlow(4, "jump");
      triggerActionVisual("jump", 0.2);
      if (coyoteJump) notices.showFeelCue("COYOTE", "离地宽限命中", palette.gold);
      else if (bufferedJump) notices.showFeelCue("BUFFER", "提前输入接住落地", palette.green);
      playSound("jump");
      effects.shake(0.035, 1.1);
      return;
    }

    if (player.sparkHopTimer > 0 && player.dashTimer <= 0) {
      sparkHop();
      return;
    }

    const wallJumpDir = player.wallDir || (player.wallCoyote > 0 ? player.wallCoyoteDir : 0);
    if (wallJumpDir !== 0) {
      const wallGrace = player.wallDir === 0 && player.wallCoyote > 0;
      if (wallGrace) training.recordFeelAction("WALL_COYOTE_TIME", "wall", WALL_COYOTE_TIME - player.wallCoyote);
      const away = input.x === -wallJumpDir;
      const climbJump = input.grab && player.stamina > 0;
      const push = climbJump ? WALL_CLIMB_X : away ? WALL_JUMP_X : WALL_NEUTRAL_X;
      const lift = climbJump ? JUMP * (input.y > 0 ? 0.9 : 1.02) : away ? JUMP * 0.96 : JUMP * 0.91;
      player.vx = -wallJumpDir * push;
      player.vy = -lift;
      consumeInputBuffer(player, "jump");
      player.facing = -wallJumpDir;
      player.wallJumpLock = WALL_JUMP_LOCK_TIME;
      player.wallCoyote = 0;
      player.wallCoyoteDir = 0;
      if (climbJump) player.stamina = Math.max(0, player.stamina - 0.18);
      scoring.addFlow(climbJump ? 8 : 6, climbJump ? "climb" : "wall");
      triggerActionVisual("wall", 0.22);
      triggerActionVisual("jump", 0.16);
      notices.showFeelCue(wallGrace ? "WALL GRACE" : climbJump ? "CLIMB JUMP" : "WALL JUMP", wallGrace ? "离墙宽限命中" : away ? "反向推离墙面" : "墙面节奏重置", wallGrace ? palette.gold : palette.cyan);
      playSound("wall");
      effects.shake(0.04, 1.35);
      effects.emitSurfaceWallJumpFeedback(wallJumpDir, climbJump);
    }
  }

  function sparkHop() {
    const dir = player.sparkHopDirX || player.facing;
    const variant = player.sparkHopVariant === "prismSpark" ? "prismSpark" : player.sparkHopVariant === "wallSpark" ? "wallSpark" : "spark";
    training.recordFeelAction("SPARK_HOP_WINDOW", variant, SPARK_HOP_WINDOW - player.sparkHopTimer);
    const xMult = variant === "wallSpark" ? WALL_SPARK_X_MULT : variant === "prismSpark" ? PRISM_SPARK_MULT : 1;
    const yMult = variant === "prismSpark" ? PRISM_SPARK_MULT : 1;
    if (dir !== 0) {
      player.vx = Math.sign(dir) * Math.max(Math.abs(player.vx), SPARK_HOP_X * xMult);
    }
    player.vy = Math.min(player.vy, -SPARK_HOP_Y * yMult);
    consumeInputBuffer(player, "jump");
    player.sparkHopTimer = 0;
    player.sparkHopVariant = "spark";
    player.wallJumpLock = WALL_JUMP_LOCK_TIME;
    scoring.markRoomTech("spark");
    scoring.markRoomTech(variant);
    scoring.addFlow(12, "spark");
    triggerSparkVariantVisual(variant);
    playSound(variant);
    game.hitStopTimer = Math.max(game.hitStopTimer, 0.012);
    effects.burst(player.x + player.w / 2, player.y + player.h / 2, "#f8fbff", 7, 200);
    effects.burst(player.x + player.w / 2, player.y + player.h, palette.cyan, 4, 155);
  }

  function armSparkHop() {
    if (player.wasGrounded || player.onGround || player.deadTimer > 0) return;
    player.sparkHopTimer = SPARK_HOP_WINDOW;
    player.sparkHopDirX = player.dashDirX;
    player.sparkHopDirY = player.dashDirY;
    player.sparkHopVariant = player.overdrive > 0 ? "prismSpark" : (player.wallDir || physics.wallDirection(game.room, player)) !== 0 ? "wallSpark" : "spark";
  }

  function startDash(input) {
    let dx = input.x;
    let dy = input.y;
    const usedAimMemory = dx === 0 && dy === 0 && controlState.lastAimTimer > 0;
    if (usedAimMemory) {
      training.recordFeelAction("DASH_AIM_MEMORY", "dash", DASH_AIM_MEMORY - controlState.lastAimTimer);
      dx = controlState.lastAimX;
      dy = controlState.lastAimY;
    }
    if (dx === 0 && dy === 0) dx = player.facing;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const springApex = player.springLaunchTimer > 0
      && !player.wasGrounded
      && Math.abs(player.vy) <= SPRING_APEX_SPEED;
    player.springLaunchTimer = 0;
    const dashSpeed = DASH_SPEED * (player.overdrive > 0 ? OVERDRIVE_DASH_MULT : 1);
    player.vx = dx * dashSpeed;
    player.vy = dy * dashSpeed;
    if (player.dashes > 1) player.lumenReserve = false;
    player.dashes -= 1;
    player.dashTimer = DASH_TIME;
    player.dashCooldown = 0.07;
    player.dashDirX = dx;
    player.dashDirY = dy;
    player.sparkHopTimer = 0;
    player.ghostTimer = 0;
    consumeInputBuffer(player, "dash");
    player.coyote = 0;
    player.facing = dx === 0 ? player.facing : Math.sign(dx);
    scoring.addFlow(springApex ? 15 : player.overdrive > 0 ? 8 : 5, springApex ? "springApex" : player.overdrive > 0 ? "over" : "dash");
    triggerActionVisual("dash", 0.24);
    if (springApex) {
      scoring.markRoomTech("springApex");
      triggerActionVisual("springApex", 0.34);
      notices.showFeelCue("SPRING APEX", "顶点冲刺", palette.green, 0.58);
      playSound("spring", 0.45);
      effects.burst(player.x + player.w / 2, player.y + player.h / 2, palette.green, 8, 190);
    }
    if (usedAimMemory) notices.showFeelCue("AIM MEMORY", "沿用上一冲刺方向", palette.cyan, 0.54);
    playSound(player.overdrive > 0 ? "prism" : "dash");
    game.hitStopTimer = Math.max(game.hitStopTimer, DASH_HITSTOP);
    effects.shake(0.08, 2.4);
    effects.addGhost(0.36);
    effects.spawnLightTrail(dx, dy);
    effects.burst(player.x + player.w / 2, player.y + player.h / 2, palette.cyan, 8, 285);
    const shardCount = settings.lowPerformance ? 3 : 5;
    for (let i = 0; i < shardCount; i++) {
      effects.shards.push({
        x: player.x + player.w / 2 - dx * i * 8,
        y: player.y + player.h / 2 - dy * i * 5,
        life: 0.18 + i * 0.018,
        max: 0.22 + i * 0.018,
        r: 8 - i * 0.55
      });
    }
    effects.budgetEffectQueue("shards", effects.shards);
  }

  function restoreDashCharge() {
    const before = player.dashes;
    if (assistActive()) {
      player.dashes = 2;
      player.lumenReserve = true;
      return player.dashes > before;
    }
    player.dashes = player.lumenReserve ? 2 : 1;
    return player.dashes > before;
  }

  function restoreGroundDashCharge() {
    if (restoreDashCharge()) triggerActionVisual("recharge", 0.26);
  }

  function onGateBreak(broken) {
    for (const gate of broken) {
      effects.burst(gate.x + TILE / 2, gate.y + TILE / 2, palette.gold, settings.calmEffects ? 5 : 9, 230);
    }
    scoring.markRoomTech("gate");
    notices.showMechanicFirstTouchCue("gate");
    scoring.addFlow(12 + broken.length * 3, "gate");
    playSound("crumble", 0.58);
    effects.shake(0.045, 1.5);
  }

  function recallToAnchor() {
    if (!game.echoAnchor || game.echoAnchor.room !== game.roomIndex || game.recallCooldown > 0 || player.deadTimer > 0) return;
    scoring.markRoomTech("recall");
    player.x = game.echoAnchor.x;
    player.y = game.echoAnchor.y;
    player.vx = 0;
    player.vy = 0;
    restoreDashCharge();
    player.stamina = MAX_STAMINA;
    player.dashTimer = 0;
    player.dashCooldown = 0;
    player.sparkHopTimer = 0;
    player.springLaunchTimer = 0;
    player.wallJumpLock = 0;
    player.wallCoyote = 0;
    player.wallCoyoteDir = 0;
    player.overdrive = 0;
    game.recallCooldown = ECHO_RECALL_COOLDOWN;
    game.recallPulseTimer = 0.42;
    triggerActionVisual("recall", 0.34);
    notices.showFeelCue("回声召回", "冲刺与体力已恢复", palette.green, FEEL_CUE_TIME * 1.05);
    playSound("recall");
    notices.setGameStatus("回声召回：冲刺与体力已恢复");
    game.hitStopTimer = Math.max(game.hitStopTimer, 0.012);
    scoring.resetRelayChain();
    pathRecorder.clearRecentPath();
    effects.burst(player.x + player.w / 2, player.y + player.h / 2, palette.green, 20, 260);
  }

  function cutJump() {
    if (!jumpHeld() && game.started && !game.won && !isGamePaused()
      && player.vy < -120 && player.dashTimer <= 0 && player.deadTimer <= 0) {
      player.vy *= JUMP_CUT_MULTIPLIER;
    }
  }

  return {
    cutJump, recallToAnchor, startDash, restoreDashCharge, updateBuffers, updateLastAim,
    restoreGroundDashCharge, armSparkHop, jump, onGateBreak
  };
}
