import {
  MAX_STAMINA, TILE, updraftFieldBounds
} from "../game/player-physics.mjs?v=20261213-p344";
import {
  distRectPoint, aabb
} from "../core/math.mjs?v=20261213-p344";
import {
  LUMEN_NAMES, palette, UPDRAFT_RISE_SPEED, UPDRAFT_FORCE, REFILL_RESET_TIME, RELAY_TRIGGER_SPEED,
  RELAY_RESET_TIME, SPARK_HOP_WINDOW, PRISM_RESET_TIME, OVERDRIVE_TIME, ECHO_LESSON_TIME,
  SPRING_APEX_WINDOW, NEAR_MISS_COOLDOWN, H
} from "../runtime/tuning.mjs?v=20261213-p344";
import {
  chapterIndexForRoom
} from "../runtime/run-state.mjs?v=20261213-p344";

// Entity contacts are resolved in map order within each mechanic.
export function createInteractions({
  assistActive, player, getPlayerBox, game, scoring, playSound, totalLumens, notices, effects, settings,
  movement, triggerActionVisual, controlState, attempts, paths, beginSummitReveal, physics, obstacles
}) {
  function playerNeedsRefill() {
    const dashCapacity = assistActive() || player.lumenReserve ? 2 : 1;
    return player.dashes < dashCapacity || player.stamina < MAX_STAMINA - 0.001;
  }

  function updateEntities(dt, input) {
    // Every contact in this tick uses the same box, even if a spring moves the player.
    const box = getPlayerBox();
    updateLumens(dt, box);
    updateUpdrafts(dt, box, input);
    updateRefills(dt, box);
    updateRelays(dt, box);
    updatePrisms(dt, box, input);
    updateCheckpoints(dt, box);
    updateAnchors(dt, box);
    updateSprings(dt, box);
    resolveFinishAndHazards(box);
  }

  function updateLumens(dt, box) {
    for (const lumen of game.room.entities.lumens) {
      if (!lumen.taken && distRectPoint(box, lumen.x, lumen.y) < 22) {
        lumen.taken = true;
        game.collected.add(lumen.id);
        player.dashes = Math.min(2, player.dashes + 1);
        player.lumenReserve = player.dashes > 1;
        player.dashCooldown = 0;
        scoring.addFlow(18, "lumen");
        playSound("lumen", 0.65);
        const name = LUMEN_NAMES[chapterIndexForRoom(game.roomIndex)];
        let benefit = player.lumenReserve ? "已储备第二次冲刺" : "冲刺已恢复";
        if (game.collected.size === 1 && !player.lumenReserve) benefit += "，满冲刺拾取可多储备一次";
        const detail = `${game.collected.size}/${totalLumens} · ${benefit}`;
        if (!notices.showGameTip(name, detail, "lumen", 1.5, 2)) notices.setGameStatus(`拾获${name} · ${detail}`);
        effects.burst(lumen.x, lumen.y, palette.gold, 10, 190);
      }
      lumen.bob += dt * 4;
    }
  }

  function updateUpdrafts(dt, box, input) {
    const wasInUpdraft = player.inUpdraft;
    player.inUpdraft = false;
    for (const updraft of game.room.entities.updrafts) {
      updraft.bob += dt * 5.2;
      updraft.pulse = Math.max(0, updraft.pulse - dt);
      const field = updraftFieldBounds(updraft);
      if (aabb(box, field)) {
        const enteredUpdraft = !wasInUpdraft && !player.inUpdraft;
        player.inUpdraft = true;
        scoring.markRoomTech("updraft");
        notices.showMechanicFirstTouchCue("updraft");
        if (enteredUpdraft) {
          playSound("wind", 0.58);
        }
        const center = field.x + field.w / 2;
        const pull = Math.max(-1, Math.min(1, (center - (player.x + player.w / 2)) / 34));
        const downResist = input.y > 0 ? 0.72 : 1;
        player.vy = Math.max(-UPDRAFT_RISE_SPEED, player.vy - UPDRAFT_FORCE * downResist * dt);
        player.vx += pull * 60 * dt;
        player.stamina = Math.min(MAX_STAMINA, player.stamina + 0.22 * dt);
        updraft.pulse = 0.26;
        if (Math.random() < (settings.calmEffects ? 0.14 : 0.22)) effects.addSnow(center + (Math.random() - 0.5) * 26, field.y + field.h - 8, 1);
      }
    }
  }

  function updateRefills(dt, box) {
    for (const refill of game.room.entities.refills) {
      refill.bob += dt * 4.3;
      if (!refill.ready) {
        refill.timer -= dt;
        if (refill.timer <= 0) refill.ready = true;
      }
      if (refill.ready && playerNeedsRefill() && distRectPoint(box, refill.x, refill.y) < 24) {
        refill.ready = false;
        refill.timer = REFILL_RESET_TIME;
        movement.restoreDashCharge();
        player.stamina = MAX_STAMINA;
        player.dashCooldown = 0;
        scoring.addFlow(14, "refill");
        playSound("refill");
        effects.burst(refill.x, refill.y, palette.cyan, 26, 310);
      }
    }
  }

  function updateRelays(dt, box) {
    for (const relay of game.room.entities.relays) {
      relay.bob += dt * 4.1;
      relay.pulse = Math.max(0, relay.pulse - dt);
      if (!relay.ready) {
        relay.timer -= dt;
        if (relay.timer <= 0) relay.ready = true;
      }
      const speed = Math.hypot(player.vx, player.vy);
      const charged = player.dashTimer > 0 || player.sparkHopTimer > 0 || speed >= RELAY_TRIGGER_SPEED;
      if (relay.ready && charged && distRectPoint(box, relay.x, relay.y) < 26) {
        const chain = scoring.scoreRelayChain(relay);
        scoring.markRoomTech("relay");
        if (game.roomIndex === 1 && game.room.entities.relays.some(other => other !== relay && other.followedByLanding)) {
          scoring.markRoomTech("relayLanding");
        }
        notices.showMechanicFirstTouchCue("relay");
        if (chain >= 3) scoring.markRoomTech("relayChain");
        if (!relay.awakened && game.room.lightStep?.ring === relay) game.room.lightStep.litAt = game.room.dynamicTime;
        relay.awakened = true;
        relay.ready = false;
        relay.timer = RELAY_RESET_TIME;
        relay.pulse = Math.min(0.46, 0.24 + chain * 0.045);
        movement.restoreDashCharge();
        player.dashCooldown = 0;
        player.stamina = MAX_STAMINA;
        player.sparkHopTimer = Math.max(player.sparkHopTimer, SPARK_HOP_WINDOW * 0.72);
        player.sparkHopDirX = player.vx === 0 ? player.facing : Math.sign(player.vx);
        player.sparkHopDirY = Math.sign(player.vy);
        player.sparkHopVariant = player.overdrive > 0 ? "prismSpark" : "spark";
        player.vy = Math.min(player.vy, -140 - Math.min(90, chain * 18));
        scoring.addFlow(22 + chain * 8, chain >= 3 ? "chain" : "relay");
        triggerActionVisual("relay", chain >= 3 ? 0.34 : 0.24);
        playSound(chain >= 3 ? "chain" : "relay");
        effects.burst(relay.x, relay.y, "#f8fbff", 8 + chain * 2, 220 + chain * 18);
        effects.burst(relay.x, relay.y, chain >= 3 ? palette.gold : palette.cyan, 18 + chain * 3, 330 + chain * 20);
      } else if (relay.ready && distRectPoint(box, relay.x, relay.y) < 30) {
        relay.pulse = Math.max(relay.pulse, 0.08);
      }
    }
  }

  function updatePrisms(dt, box, input) {
    for (const prism of game.room.entities.prisms) {
      prism.bob += dt * 3.8;
      prism.pulse = Math.max(0, prism.pulse - dt);
      if (!prism.ready) {
        prism.timer -= dt;
        if (prism.timer <= 0) prism.ready = true;
      }
      const speed = Math.hypot(player.vx, player.vy);
      const charged = player.dashTimer > 0 || player.sparkHopTimer > 0 || player.overdrive > 0 || speed >= RELAY_TRIGGER_SPEED;
      if (prism.ready && charged && distRectPoint(box, prism.x, prism.y) < 30) {
        const aimX = input.x || controlState.lastAimX || player.facing;
        const aimY = input.y || controlState.lastAimY;
        const len = Math.hypot(aimX, aimY) || 1;
        const dx = aimX / len;
        const dy = aimY / len;
        prism.ready = false;
        prism.timer = PRISM_RESET_TIME;
        prism.pulse = 0.5;
        scoring.markRoomTech("prism");
        notices.showMechanicFirstTouchCue("prism");
        player.overdrive = OVERDRIVE_TIME;
        movement.restoreDashCharge();
        player.dashCooldown = 0;
        player.stamina = MAX_STAMINA;
        player.vx += dx * 180;
        player.vy = Math.min(player.vy + dy * 150, -160);
        scoring.addFlow(34, "prism");
        triggerActionVisual("prism", 0.42);
        playSound("prism");
        game.hitStopTimer = Math.max(game.hitStopTimer, 0.014);
        effects.burst(prism.x, prism.y, "#f8fbff", 12, 260);
        effects.burst(prism.x, prism.y, palette.gold, 26, 390);
      } else if (prism.ready && distRectPoint(box, prism.x, prism.y) < 34) {
        prism.pulse = Math.max(prism.pulse, 0.1);
      }
    }
  }

  function updateCheckpoints(dt, box) {
    for (const checkpoint of game.room.entities.checkpoints) {
      if (distRectPoint(box, checkpoint.x, checkpoint.y) < 26) {
        if (game.room.entities.waypoints.some(isActiveCamp)) continue;
        const nextX = checkpoint.x - player.w / 2;
        const nextY = checkpoint.y + TILE / 2 - player.h;
        const changed = player.respawnRoom !== game.roomIndex
          || Math.abs(player.respawnX - nextX) > 1
          || Math.abs(player.respawnY - nextY) > 1;
        player.respawnRoom = game.roomIndex;
        player.respawnX = nextX;
        player.respawnY = nextY;
        player.respawnLumens = attempts.currentRoomLumenSnapshot();
        if (changed) {
          playSound("checkpoint", 0.72);
          notices.setGameStatus(`检查点已点亮 · R${game.roomIndex + 1}`);
          effects.glow(checkpoint.x, checkpoint.y, palette.green);
          effects.burst(checkpoint.x, checkpoint.y + 8, palette.green, 4, 90);
        }
      }
    }

    for (const waypoint of game.room.entities.waypoints) {
      waypoint.pulse = Math.max(0, waypoint.pulse - dt);
      if (distRectPoint(box, waypoint.x, waypoint.y) >= 27) continue;
      const nextX = waypoint.x - player.w / 2;
      const nextY = waypoint.y + TILE / 2 - player.h;
      const changed = player.respawnRoom !== game.roomIndex
        || Math.abs(player.respawnX - nextX) > 1
        || Math.abs(player.respawnY - nextY) > 1;
      player.respawnRoom = game.roomIndex;
      player.respawnX = nextX;
      player.respawnY = nextY;
      player.respawnLumens = attempts.currentRoomLumenSnapshot();
      if (changed) {
        player.respawnRoomTime = game.roomTime;
        paths.campReplay = { points: paths.roomPath.filter(point => point.t < game.roomTime), interval: paths.roomPathSampleInterval };
        waypoint.pulse = 0.5;
        playSound("checkpoint", 0.58);
        notices.setGameStatus(`中段营灯已点亮 · R${game.roomIndex + 1}，失败从这里继续`);
        effects.glow(waypoint.x, waypoint.y, palette.gold);
        effects.burst(waypoint.x, waypoint.y + 7, palette.gold, 6, 110);
      }
    }
  }

  function updateAnchors(dt, box) {
    for (const anchor of game.room.entities.anchors) {
      anchor.pulse = Math.max(0, anchor.pulse - dt);
      if (distRectPoint(box, anchor.x, anchor.y) < 26) {
        const next = { room: game.roomIndex, x: anchor.x - player.w / 2, y: anchor.y + TILE / 2 - player.h };
        const changed = !game.echoAnchor || game.echoAnchor.room !== next.room || Math.abs(game.echoAnchor.x - next.x) > 1 || Math.abs(game.echoAnchor.y - next.y) > 1;
        game.echoAnchor = next;
        scoring.markRoomTech("echo");
        anchor.pulse = 0.3;
        game.recallPulseTimer = Math.max(game.recallPulseTimer, 0.35);
        if (changed) {
          if (!game.echoLessonShown) {
            game.echoLessonShown = true;
            game.echoLessonTimer = ECHO_LESSON_TIME;
          }
          scoring.addFlow(10, "echo");
          triggerActionVisual("recall", 0.2);
          playSound("echo");
          notices.setGameStatus("回声锚点已激活，可随时召回");
          effects.burst(anchor.x, anchor.y, palette.green, 14, 220);
        }
      }
    }
  }

  function updateSprings(dt, box) {
    for (const spring of game.room.entities.springs) {
      spring.pulse = Math.max(0, spring.pulse - dt);
      if (aabb(box, spring) && player.vy >= 0) {
        player.y = spring.y - player.h;
        player.onGround = false;
        player.wasGrounded = false;
        player.vy = -720;
        player.springLaunchTimer = SPRING_APEX_WINDOW;
        spring.used = true;
        scoring.markRoomTech("spring");
        notices.showMechanicFirstTouchCue("spring");
        movement.restoreDashCharge();
        player.stamina = MAX_STAMINA;
        spring.pulse = 0.22;
        triggerActionVisual("spring", 0.24);
        playSound("spring");
        effects.burst(spring.x + spring.w / 2, spring.y + 6, palette.green, 16, 260);
      }
    }
  }

  function resolveFinishAndHazards(box) {
    if (game.room.entities.goal && distRectPoint(box, game.room.entities.goal.x, game.room.entities.goal.y) < 28) {
      const result = scoring.completeRun();
      if (result.drillResult === false) return;
      beginSummitReveal(result);
      return;
    }

    const hazard = physics.touchingHazard(game.room, chapterIndexForRoom(game.roomIndex), box);
    if (!hazard && game.nearMissCooldown <= 0 && Math.hypot(player.vx, player.vy) > 320 && physics.nearHazard(game.room, chapterIndexForRoom(game.roomIndex), box, 10)) {
      game.nearMissCooldown = NEAR_MISS_COOLDOWN;
      scoring.addFlow(16, "edge");
      effects.burst(player.x + player.w / 2, player.y + player.h / 2, palette.hot, 5, 150);
    }

    if ((hazard && game.respawnRecoveryTimer <= 0) || player.y > H + 80) {
      attempts.die(hazard ? "spike" : game.room.crumbleSlipTimer > 0 ? "crumble" : "fall");
    }
  }

  function updateDynamicObstacles(dt) {
    const events = obstacles.advance(game.room, player, chapterIndexForRoom(game.roomIndex), dt);
    if (events.cracked) {
      for (const block of events.cracked) {
        scoring.markRoomTech("crumble");
        notices.showMechanicFirstTouchCue("crumble");
        playSound("crack", 0.62);
        effects.shake(0.035, 1.2);
        effects.burst(block.x * TILE + TILE / 2, block.y * TILE + 6, "#e7f4f7", 5, 95);
      }
    }
    if (events.broken) {
      for (const block of events.broken) {
        playSound("crumble", block.rippleOrder === 0 ? 0.72 : 0.46);
        effects.burst(
          block.x * TILE + TILE / 2,
          block.y * TILE + TILE / 2,
          palette.cyan,
          block.rippleOrder === 0 ? 12 : settings.lowPerformance ? 3 : 6,
          210
        );
        effects.addSnow(block.x * TILE + TILE / 2, block.y * TILE + 4, 4);
      }
    }
    if (events.phase) {
      scoring.markRoomTech("phase");
      notices.showMechanicFirstTouchCue("phase");
    }
    if (events.drift) {
      scoring.markRoomTech("drift");
      notices.showMechanicFirstTouchCue("drift");
    }
  }

  function isActiveCamp(marker) {
    return player.respawnRoom === game.roomIndex
      && Math.abs(player.respawnX - (marker.x - player.w / 2)) < 2
      && Math.abs(player.respawnY - (marker.y + TILE / 2 - player.h)) < 2;
  }

  return {
    updateDynamicObstacles, updateEntities, isActiveCamp
  };
}
