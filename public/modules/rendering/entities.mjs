import {
  H, palette, W, RELAY_CHAIN_TIME, REFILL_RESET_TIME, RELAY_RESET_TIME, PRISM_RESET_TIME
} from "../runtime/tuning.mjs?v=20261213-p344";
import {
  TILE, updraftFieldBounds
} from "../game/player-physics.mjs?v=20261213-p344";
import {
  paintPhaseSpan, paintDriftShard, paintExitSign
} from "../game/terrain-art.mjs?v=20261213-p344";
import {
  DRIFT_SHARD_AMPLITUDE
} from "../game/obstacles.mjs?v=20261213-p344";
import {
  chapterIndexForRoom
} from "../runtime/run-state.mjs?v=20261213-p344";
import {
  aabb
} from "../core/math.mjs?v=20261213-p344";

// Entity painting and collectible sprites. Animation time comes from the display frame.
export function createEntityArt({
  coach, game, player, roomWorldWidth, ctx, performanceShadowBlur, settings, replayArt, interactions,
  roundRect, view, terrainMap, getPlayerBox, overlayArt, drawRoomTerrainPreview
}) {
  let lumenSheet = null;
  const lightPools = new Map();

  function drawRelayRoutes(time) {
    if (!coach.practiceVisualsActive()) return;
    if (game.room.entities.relays.length === 0 && game.room.entities.prisms.length === 0) return;
    const relays = [...game.room.entities.relays, ...game.room.entities.prisms].sort((a, b) => a.x - b.x || a.y - b.y);
    const start = game.room.entities.checkpoints[0] || {
      x: game.room.entities.start.x + player.w / 2,
      y: game.room.entities.start.y + player.h / 2
    };
    const finish = game.room.entities.goal || game.room.entities.refills[0] || { x: roomWorldWidth() - 24, y: H - TILE * 2.4 };
    const points = [start, ...relays, finish];
    ctx.save();
    ctx.setLineDash([7, 9]);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = palette.cyan;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 5 : 11);
    ctx.strokeStyle = `rgba(118, 215, 255, ${settings.calmEffects ? 0.24 : 0.34})`;

    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const wave = Math.sin(time * 2.2 + i * 0.7) * 4;
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2 + wave;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y);
      ctx.stroke();
      replayArt.drawRouteArrow(a.x, a.y, b.x, b.y, i);
    }
    ctx.restore();
  }

  function drawDynamicObstacles() {
    for (const run of game.room.visualGroups.phaseRuns) {
      for (let start = 0; start < run.length;) {
        const block = run[start];
        let end = start + 1;
        while (end < run.length && run[end].active === block.active && run[end].warning === block.warning) end++;
        paintPhaseSpan(ctx, block, (end - start) * TILE);
        start = end;
      }
    }
    for (const column of game.room.visualGroups.dashGateColumns) {
      const seal = column[Math.floor(column.length / 2)];
      for (const gate of column) {
        if (!gate.broken) drawGatePlate(gate, gate === seal);
      }
    }

    for (const shard of game.room.entities.driftShards) {
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = palette.hot;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 6]);
      ctx.beginPath();
      if (shard.axis === "x") {
        ctx.moveTo(shard.baseX - DRIFT_SHARD_AMPLITUDE, shard.baseY);
        ctx.lineTo(shard.baseX + DRIFT_SHARD_AMPLITUDE, shard.baseY);
      } else {
        ctx.moveTo(shard.baseX, shard.baseY - DRIFT_SHARD_AMPLITUDE);
        ctx.lineTo(shard.baseX, shard.baseY + DRIFT_SHARD_AMPLITUDE);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.translate(shard.x, shard.y);
      ctx.globalAlpha = 0.94;
      paintDriftShard(ctx);
      ctx.restore();
    }
  }

  function drawGatePlate(gate, seal) {
    ctx.save();
    ctx.translate(gate.x, gate.y);
    ctx.fillStyle = "#584a40";
    ctx.fillRect(2, 0, 28, TILE);
    ctx.fillStyle = "#ae865e";
    ctx.beginPath();
    ctx.moveTo(3,0); ctx.lineTo(16,0); ctx.lineTo(12,12); ctx.lineTo(18,18);
    ctx.lineTo(14,32); ctx.lineTo(3,31); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#886a51";
    ctx.beginPath();
    ctx.moveTo(19,0); ctx.lineTo(29,1); ctx.lineTo(29,32); ctx.lineTo(17,32);
    ctx.lineTo(21,17); ctx.lineTo(15,11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#c5a57a";
    ctx.fillRect(4,2,2,3); ctx.fillRect(26,26,2,3);
    if (seal) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffdc93";
      ctx.beginPath();
      ctx.moveTo(6,9); ctx.lineTo(13,16); ctx.lineTo(6,23);
      ctx.moveTo(17,9); ctx.lineTo(24,16); ctx.lineTo(17,23);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEntities(time) {
    drawDynamicObstacles();
    for (const updraft of game.room.entities.updrafts) {
      drawUpdraft(updraft, time);
    }

    for (const shelf of game.room.exits) {
      const x = (shelf.x + 0.5) * TILE;
      if (x < game.cameraX - TILE || x > game.cameraX + W + TILE) continue;
      ctx.save();
      ctx.translate(x, shelf.y * TILE);
      paintExitSign(ctx, chapterIndexForRoom(game.roomIndex));
      ctx.restore();
    }
    for (const waypoint of game.room.entities.waypoints) {
      const active = interactions.isActiveCamp(waypoint);
      drawWaypointCamp(waypoint, time, active);
    }

    for (const checkpoint of game.room.entities.checkpoints) {
      const active = interactions.isActiveCamp(checkpoint);
      const baseY = checkpoint.y + TILE / 2 - 2;
      const poleX = checkpoint.x - 15;
      ctx.save();
      ctx.globalAlpha = active ? 0.72 : 0.4;
      ctx.strokeStyle = active ? palette.green : "rgba(143,227,155,0.62)";
      ctx.fillStyle = active ? "rgba(143,227,155,0.34)" : "rgba(143,227,155,0.14)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(poleX, baseY);
      ctx.lineTo(poleX, baseY - 24);
      ctx.lineTo(poleX + 13, baseY - 18);
      ctx.lineTo(poleX, baseY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(poleX - 6, baseY + 1);
      ctx.lineTo(poleX + 7, baseY + 1);
      ctx.stroke();
      ctx.restore();
    }

    for (const spring of game.room.entities.springs) {
      const squash = spring.pulse > 0 ? 5 : 0;
      const capY = spring.y + 1 + squash;
      const baseY = spring.y + 11;
      const coilTop = capY + 5;
      const coilBottom = baseY + 1;
      ctx.fillStyle = "#355563";
      roundRect(ctx, spring.x + 3, baseY, spring.w - 6, 5, 2);
      ctx.fill();
      ctx.save();
      ctx.globalAlpha = spring.pulse > 0 ? 0.8 : 0.62;
      ctx.strokeStyle = "#8fd19a";
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const offset of [9, 19]) {
        ctx.beginPath();
        ctx.moveTo(spring.x + offset, coilTop);
        ctx.lineTo(spring.x + offset + 3, (coilTop + coilBottom) / 2);
        ctx.lineTo(spring.x + offset, coilBottom);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = palette.green;
      roundRect(ctx, spring.x + 5, capY, spring.w - 10, 6, 2);
      ctx.fill();
      ctx.fillStyle = "#f8fbff";
      ctx.fillRect(spring.x + 9, capY + 1, spring.w - 18, 1.5);
    }

    for (const lumen of game.room.entities.lumens) {
      if (lumen.taken) continue;
      drawLumen(lumen, time);
    }

    for (const refill of game.room.entities.refills) {
      drawRefill(refill);
    }

    for (const relay of game.room.entities.relays) {
      drawRelay(relay, time);
    }

    for (const prism of game.room.entities.prisms) {
      drawPrism(prism, time);
    }

    for (const anchor of game.room.entities.anchors) {
      drawAnchor(anchor, time);
    }

    if (game.room.entities.goal) {
      drawSummitGoal(game.room.entities.goal, time);
    }
  }

  function drawWaypointCamp(waypoint, time, active) {
    const motionTime = view.prefersReducedMotion ? 0 : time;
    const pulse = 0.5 + Math.sin(motionTime * 2.8 + waypoint.x * 0.01) * 0.5;
    const flare = Math.max(0, Math.min(1, waypoint.pulse / 0.5));
    const glowStrength = active ? 0.16 + pulse * 0.035 + flare * 0.08 : 0.075 + pulse * 0.02;
    const baseY = waypoint.y + 16;
    const lampY = waypoint.y - 7;
    ctx.save();

    const pool = ctx.createRadialGradient(waypoint.x, lampY, 4, waypoint.x, lampY, active ? 58 : 44);
    pool.addColorStop(0, `rgba(247,198,93,${glowStrength})`);
    pool.addColorStop(0.55, `rgba(247,198,93,${glowStrength * 0.42})`);
    pool.addColorStop(1, "rgba(247,198,93,0)");
    ctx.fillStyle = pool;
    ctx.fillRect(waypoint.x - 62, lampY - 60, 124, 118);

    ctx.globalAlpha = active ? 0.64 : 0.38;
    ctx.strokeStyle = active ? palette.gold : "rgba(239,204,112,0.72)";
    ctx.fillStyle = "rgba(43,61,70,0.72)";
    ctx.lineWidth = active ? 1.8 : 1.3;
    ctx.beginPath();
    ctx.moveTo(waypoint.x - 26, baseY);
    ctx.lineTo(waypoint.x - 18, baseY - 5);
    ctx.lineTo(waypoint.x - 8, baseY - 2);
    ctx.lineTo(waypoint.x, baseY - 7);
    ctx.lineTo(waypoint.x + 9, baseY - 2);
    ctx.lineTo(waypoint.x + 20, baseY - 5);
    ctx.lineTo(waypoint.x + 27, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(waypoint.x - 18, baseY - 6);
    ctx.lineTo(waypoint.x - 18, lampY - 23);
    ctx.quadraticCurveTo(waypoint.x, lampY - 35, waypoint.x + 18, lampY - 23);
    ctx.lineTo(waypoint.x + 18, baseY - 6);
    ctx.stroke();
    ctx.globalAlpha *= 0.52;
    ctx.beginPath();
    ctx.moveTo(waypoint.x - 14, lampY - 25);
    ctx.lineTo(waypoint.x, lampY - 15);
    ctx.lineTo(waypoint.x + 14, lampY - 25);
    ctx.stroke();

    ctx.globalAlpha = active ? 0.88 : 0.62;
    ctx.fillStyle = active ? palette.gold : "rgba(239,204,112,0.76)";
    ctx.strokeStyle = "rgba(255,240,160,0.9)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(waypoint.x, lampY - 13 - flare * 2);
    ctx.lineTo(waypoint.x + 7, lampY - 5);
    ctx.lineTo(waypoint.x, lampY + 5);
    ctx.lineTo(waypoint.x - 7, lampY - 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,249,211,0.9)";
    ctx.fillRect(waypoint.x - 1.5, lampY - 7, 3, 7);

    if (active && !settings.lowPerformance && !view.prefersReducedMotion) {
      ctx.globalAlpha = 0.26 + pulse * 0.12;
      ctx.fillStyle = palette.gold;
      for (let i = 0; i < 3; i += 1) {
        const rise = (motionTime * (9 + i * 2) + i * 11) % 24;
        ctx.fillRect(waypoint.x - 8 + i * 8, lampY - 13 - rise, 1.5, 1.5);
      }
    }
    ctx.restore();
  }

  function drawSummitGoal(goal, time) {
    const motionTime = view.prefersReducedMotion ? 0 : time;
    const y = goal.y + Math.sin(motionTime * 3.2) * 1.5;
    const pulse = 0.86 + Math.sin(motionTime * 3.2) * 0.08;
    ctx.save();
    ctx.translate(goal.x, y);

    const beacon = ctx.createLinearGradient(0, -92, 0, 30);
    beacon.addColorStop(0, "rgba(255,240,200,0)");
    beacon.addColorStop(0.72, `rgba(255,240,200,${0.025 + pulse * 0.025})`);
    beacon.addColorStop(1, "rgba(255,240,200,0)");
    ctx.fillStyle = beacon;
    ctx.beginPath();
    ctx.moveTo(-24, 28);
    ctx.lineTo(-7, -92);
    ctx.lineTo(7, -92);
    ctx.lineTo(24, 28);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.08 + pulse * 0.05;
    ctx.fillStyle = "#fff0c8";
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.72 + pulse * 0.18;
    ctx.strokeStyle = "#f6d477";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = "rgba(246, 212, 119, 0.72)";
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 5 : 9);
    ctx.beginPath();
    ctx.arc(0, 0, 20, -Math.PI * 0.88, Math.PI * 0.88);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#fff4c7";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, 7);
    ctx.lineTo(-2, -5);
    ctx.lineTo(3, 1);
    ctx.lineTo(7, -4);
    ctx.lineTo(12, 7);
    ctx.stroke();

    ctx.fillStyle = "#fff4c7";
    ctx.beginPath();
    ctx.arc(-2, -10, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(246, 212, 119, 0.78)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 21);
    ctx.lineTo(0, 27);
    ctx.moveTo(-5, 27);
    ctx.lineTo(5, 27);
    ctx.stroke();
    ctx.restore();
  }

  // The broken stone collar appears on both the key ring and its two bridge seats.
  function drawRelayCollar(lit) {
    ctx.save();
    ctx.fillStyle = lit ? "#547673" : "#586760";
    ctx.strokeStyle = "#304748";
    ctx.lineWidth = 1.8;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-18, 1); ctx.lineTo(-17, 8); ctx.lineTo(-10, 16); ctx.lineTo(-3, 18);
    ctx.lineTo(-3, 12); ctx.lineTo(-8, 10); ctx.lineTo(-13, 4); ctx.lineTo(-14, 0); ctx.closePath();
    ctx.moveTo(18, 1); ctx.lineTo(17, 8); ctx.lineTo(10, 16); ctx.lineTo(3, 18);
    ctx.lineTo(3, 12); ctx.lineTo(8, 10); ctx.lineTo(13, 4); ctx.lineTo(14, 0); ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = lit ? "#dbf9dc" : "#c5c9a4";
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-15.5, 4); ctx.lineTo(-11, 11); ctx.lineTo(-5, 14);
    ctx.moveTo(15.5, 4); ctx.lineTo(11, 11); ctx.lineTo(5, 14);
    ctx.stroke();
    ctx.restore();
  }

  function drawResonantStep() {
    const step = game.room.lightStep;
    if (!step || step.x + step.w < game.cameraX || step.x > game.cameraX + W) return;
    const { x, y, w, ring } = step;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineCap = "round";
    const seatScale = game.roomIndex === 1 ? 0.61 : 0.43;
    const inset = 18 * seatScale;
    for (const seatX of [inset, w - inset]) {
      ctx.save();
      ctx.translate(seatX, 0);
      ctx.scale(seatScale, seatScale);
      // A tapered heel supports the inlay without closing the open lip above it.
      ctx.fillStyle = "#52605a";
      ctx.beginPath();
      ctx.moveTo(-16, 4); ctx.lineTo(-8, 12); ctx.lineTo(8, 12); ctx.lineTo(16, 4);
      ctx.lineTo(12, 15); ctx.lineTo(4, 22); ctx.lineTo(-6, 20); ctx.lineTo(-13, 14);
      ctx.closePath(); ctx.fill();
      drawRelayCollar(ring.awakened);
      ctx.restore();
    }
    if (ring.awakened) {
      const chapter = chapterIndexForRoom(game.roomIndex);
      const stone = chapter === 1 ? "#736b61" : chapter === 3 ? "#63647e" : "#496b69";
      ctx.fillStyle = stone;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w - 5, 5);
      ctx.quadraticCurveTo(w * 0.52, 13, 5, 5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#e3fff1";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(w - 1, 0); ctx.stroke();
      ctx.strokeStyle = chapter === 1 ? "#c4ac85" : "#a0c7bc";
      ctx.lineWidth = 1;
      for (let seam = 15; seam < w - 6; seam += 24) {
        ctx.beginPath(); ctx.moveTo(seam + 3, 2); ctx.lineTo(seam, 4);
        ctx.lineTo(seam - 5, 4); ctx.lineTo(seam - 7, 7); ctx.stroke();
      }
      // Collision starts as soon as the rim appears; the inlay follows one beat later.
      const age = game.room.dynamicTime - step.litAt;
      if (age < 0.38 && !view.prefersReducedMotion && !settings.calmEffects && !settings.lowPerformance) {
        const progress = Math.min(1, age / 0.28);
        ctx.globalAlpha = Math.min(0.72, (0.38 - age) * 4);
        ctx.strokeStyle = "#b7ffed";
        ctx.beginPath(); ctx.moveTo(ring.x - x, ring.y - y);
        ctx.quadraticCurveTo((ring.x - x) / 2, -9, 0, 0);
        ctx.lineTo(w * progress, 0); ctx.stroke();
        ctx.fillStyle = "#ffedbd";
        ctx.fillRect(w * progress - 2, 0, 4, 2);
      }
    }
    ctx.restore();
  }

  function drawActiveRelayThread(time) {
    if (game.relayChainPath.length < 2 || game.relayChainTimer <= 0) return;
    const life = Math.max(0, Math.min(1, game.relayChainTimer / RELAY_CHAIN_TIME));
    const points = game.relayChainPath;
    const drawPath = () => {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i += 1) {
        const previous = points[i - 1];
        const current = points[i];
        const midX = (previous.x + current.x) * 0.5;
        const midY = (previous.y + current.y) * 0.5;
        const bend = ((game.roomIndex + i) % 2 === 0 ? -1 : 1) * Math.min(18, Math.abs(current.x - previous.x) * 0.08);
        ctx.quadraticCurveTo(midX, midY + bend, current.x, current.y);
      }
    };

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = palette.cyan;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 2 : 8);
    ctx.globalAlpha = life * (settings.calmEffects ? 0.1 : 0.14);
    ctx.strokeStyle = palette.cyan;
    ctx.lineWidth = settings.lowPerformance ? 3 : 5;
    drawPath();
    ctx.stroke();
    ctx.globalAlpha = life * (settings.calmEffects ? 0.38 : 0.56);
    ctx.strokeStyle = points.length >= 3 ? palette.gold : "#dff8ff";
    ctx.lineWidth = 1.4;
    drawPath();
    ctx.stroke();

    if (!view.prefersReducedMotion && !settings.calmEffects && !settings.lowPerformance) {
      for (let i = 1; i < points.length; i += 1) {
        const from = points[i - 1];
        const to = points[i];
        const progress = (time * 1.65 + i * 0.31) % 1;
        const x = from.x + (to.x - from.x) * progress;
        const y = from.y + (to.y - from.y) * progress;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.globalAlpha = life * 0.72;
        ctx.fillStyle = points.length >= 3 ? palette.gold : "#f8fbff";
        ctx.fillRect(-2, -2, 4, 4);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function requestLumenSheet() {
    if (lumenSheet) return;
    const image = new Image();
    lumenSheet = image;
    image.decoding = "async";
    image.src = "assets/lumens.png";
    image.decode().then(() => {
      document.documentElement.classList.add("lumen-art-ready");
      delete terrainMap.dataset.room;
      drawRoomTerrainPreview();
    }).catch(() => { lumenSheet = null; });
  }

  function paintLumenToken(pen, chapter, x, y, size) {
    if (lumenSheet?.complete && lumenSheet.naturalWidth) {
      const cell = lumenSheet.naturalWidth / 2;
      pen.drawImage(lumenSheet, (chapter % 2) * cell, Math.floor(chapter / 2) * cell, cell, cell,
        x - size / 2, y - size / 2, size, size);
      return;
    }
    // The amber flame is shared by all four objects and remains visible while the sheet loads.
    pen.save();
    pen.translate(x, y);
    pen.scale(size / 32, size / 32);
    pen.fillStyle = "#f1b449";
    pen.strokeStyle = "#69492f";
    pen.lineWidth = 2.2;
    pen.beginPath();
    pen.moveTo(1, -13);
    pen.bezierCurveTo(2, -5, 12, -2, 8, 6);
    pen.bezierCurveTo(4, 14, -9, 12, -9, 3);
    pen.bezierCurveTo(-9, -2, -2, -6, 1, -13);
    pen.fill();
    pen.stroke();
    pen.restore();
  }

  function drawLightPool(x, y, rx, ry, color, opacity) {
    let pool = lightPools.get(color);
    if (!pool) {
      pool = document.createElement("canvas");
      pool.width = pool.height = 80;
      const pen = pool.getContext("2d");
      const light = pen.createRadialGradient(40, 40, 0, 40, 40, 40);
      light.addColorStop(0, color);
      light.addColorStop(1, color + "00");
      pen.fillStyle = light;
      pen.fillRect(0, 0, 80, 80);
      lightPools.set(color, pool);
    }
    ctx.save();
    ctx.globalAlpha *= opacity;
    ctx.drawImage(pool, x - rx, y - ry, rx * 2, ry * 2);
    ctx.restore();
  }

  // Only a nearby solid receiver catches the light. A broken ice cell immediately loses it.
  function drawPickupReflection(entity, warm) {
    const col = Math.floor(entity.x / TILE), row = Math.floor(entity.y / TILE) + 1;
    const floor = game.room.tiles[row]?.[col];
    if (floor !== "#" && floor !== "C") return;
    drawLightPool(entity.x, row * TILE + 2.4, 13, 2.4, warm ? "#ffd380" : "#9fe8db", .62);
  }

  function drawLumen(lumen, time) {
    drawPickupReflection(lumen, true);
    const quiet = view.prefersReducedMotion || settings.lowPerformance;
    const y = lumen.y + (quiet ? 0 : Math.sin(lumen.bob) * 2);
    const chapter = chapterIndexForRoom(game.roomIndex);
    ctx.save();
    ctx.shadowColor = "rgba(255,204,106,0.7)";
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 3 : 6);
    paintLumenToken(ctx, chapter, lumen.x, y, 36);
    ctx.shadowBlur = 0;
    if (!quiet && !settings.calmEffects) {
      const phase = (time * 0.55 + lumen.x / 73) % 1;
      ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.7;
      ctx.fillStyle = "#ffe7a0";
      ctx.beginPath();
      ctx.arc(lumen.x + Math.sin(phase * 4) * 5, y - 14 - phase * 7, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRefill(refill) {
    if (refill.ready) drawPickupReflection(refill, false);
    const y = refill.y + (refill.ready && !view.prefersReducedMotion ? Math.sin(refill.bob) * 2 : 0);
    ctx.save();
    ctx.translate(refill.x, y);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-10, 12);
    ctx.bezierCurveTo(-15, 1, -4, -9, 13, -15);
    ctx.quadraticCurveTo(12, -7, 8, -3);
    ctx.lineTo(4, -2);
    ctx.lineTo(8, -2);
    ctx.quadraticCurveTo(7, 2, 3, 4);
    ctx.lineTo(-1, 4);
    ctx.lineTo(2, 6);
    ctx.quadraticCurveTo(-3, 12, -10, 12);
    ctx.closePath();
    ctx.fillStyle = refill.ready ? "#7ed4d7" : "rgba(36,69,75,0.45)";
    ctx.fill();
    ctx.strokeStyle = refill.ready ? "#254c58" : "#759da0";
    ctx.lineWidth = 2;
    ctx.stroke();
    if (refill.ready) {
      ctx.fillStyle = "#c5f1e9";
      ctx.beginPath();
      ctx.moveTo(-10, 10);
      ctx.quadraticCurveTo(-8, -2, 12, -14);
      ctx.quadraticCurveTo(-1, -1, -10, 10);
      ctx.fill();
      ctx.strokeStyle = "#337785";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-13, 15);
      ctx.quadraticCurveTo(-6, 5, 6, -7);
      ctx.stroke();
    } else {
      drawCooldownRing(0, 0, 17, 1 - refill.timer / REFILL_RESET_TIME, palette.cyan);
    }
    ctx.restore();
  }

  function drawUpdraft(updraft, time) {
    const motionTime = view.prefersReducedMotion ? 0 : time;
    const pulse = updraft.pulse > 0 ? updraft.pulse / 0.26 : 0;
    const fieldBounds = updraftFieldBounds(updraft);
    const x = fieldBounds.x + fieldBounds.w / 2;
    const top = fieldBounds.y;
    const bottom = fieldBounds.y + fieldBounds.h;
    ctx.save();
    const field = ctx.createLinearGradient(0, top, 0, bottom);
    field.addColorStop(0, `rgba(32,88,96,${0.16 + pulse * 0.05})`);
    field.addColorStop(0.5, `rgba(44,134,126,${0.19 + pulse * 0.075})`);
    field.addColorStop(1, "rgba(247,245,240,0)");
    ctx.fillStyle = field;
    ctx.fillRect(fieldBounds.x, top, fieldBounds.w, bottom - top);
    ctx.globalAlpha = 0.48 + pulse * 0.08;
    ctx.strokeStyle = "rgba(248,251,255,0.72)";
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(fieldBounds.x + 3, bottom - 4);
    ctx.lineTo(fieldBounds.x + 3, top + 12);
    ctx.moveTo(fieldBounds.x + fieldBounds.w - 3, bottom - 4);
    ctx.lineTo(fieldBounds.x + fieldBounds.w - 3, top + 12);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.40 + pulse * 0.1;
    ctx.strokeStyle = "rgba(226, 236, 224, 0.82)";
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    const streamSegments = settings.calmEffects ? 3 : 4;
    const streamSpan = Math.max(28, bottom - top - 54);
    for (let i = 0; i < streamSegments; i += 1) {
      const y = bottom - 24 - i * (streamSpan / Math.max(1, streamSegments - 1));
      const wave = Math.sin(motionTime * 3.1 + i * 1.7 + updraft.bob) * 3.5;
      ctx.beginPath();
      ctx.moveTo(x + wave, y + 10);
      ctx.bezierCurveTo(x - wave * 0.5, y + 4, x + wave * 0.5, y - 7, x - wave * 0.25, y - 14);
      ctx.stroke();
    }
    drawUpdraftPlayerWake(fieldBounds, motionTime, pulse);
    const arrowY = bottom - 34 + Math.sin(motionTime * 2.2 + updraft.bob) * 3;
    ctx.globalAlpha = 0.34 + pulse * 0.1;
    ctx.beginPath();
    ctx.moveTo(x - 6, arrowY + 4);
    ctx.lineTo(x, arrowY - 3);
    ctx.lineTo(x + 6, arrowY + 4);
    ctx.stroke();
    ctx.globalAlpha = 0.84 + pulse * 0.1;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x - 5, top + 7);
    ctx.lineTo(x, top + 1 - pulse * 2);
    ctx.lineTo(x + 5, top + 7);
    ctx.moveTo(x, top + 2);
    ctx.lineTo(x, top + 13);
    ctx.strokeStyle = "rgba(26,57,64,0.86)";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = "#e5f2e6";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawUpdraftPlayerWake(fieldBounds, time, pulse) {
    if (!player.inUpdraft || !aabb(getPlayerBox(), fieldBounds)) return;
    const centerX = Math.max(fieldBounds.x + 10, Math.min(fieldBounds.x + fieldBounds.w - 10, player.x + player.w / 2));
    const centerY = player.y + player.h / 2;
    const lift = Math.max(0.28, Math.min(1, (-player.vy + 180) / 520));
    const sway = view.prefersReducedMotion ? 0 : Math.sin(time * 5.2 + player.x * 0.018) * 2.4;
    ctx.save();
    ctx.globalAlpha = (settings.calmEffects ? 0.28 : 0.42) + pulse * 0.08;
    ctx.strokeStyle = "rgba(235,249,246,0.9)";
    ctx.lineWidth = settings.lowPerformance ? 1.3 : 1.6;
    ctx.lineCap = "round";
    ctx.shadowColor = palette.green;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 1 : 5);
    for (const side of [-1, 1]) {
      const shoulder = centerX + side * (player.w * 0.62 + 4);
      ctx.beginPath();
      ctx.moveTo(shoulder - sway * side * 0.25, centerY + player.h * 0.72);
      ctx.bezierCurveTo(
        shoulder + side * 5 + sway,
        centerY + 5,
        shoulder - side * 4 - sway * 0.5,
        centerY - 15 - lift * 8,
        shoulder + side * 2,
        centerY - 28 - lift * 12
      );
      ctx.stroke();
    }
    if (!view.prefersReducedMotion && !settings.calmEffects && !settings.lowPerformance) {
      ctx.globalAlpha *= 0.68;
      ctx.fillStyle = "#f8fbff";
      for (const side of [-1, 1]) {
        const rise = (time * 34 + (side > 0 ? 9 : 0)) % 22;
        ctx.fillRect(centerX + side * 15 + sway - 1, centerY + 8 - rise, 2, 4);
      }
    }
    ctx.restore();
  }

  function drawRelay(relay, time) {
    if (relay.ready) drawPickupReflection(relay, false);
    const motion = view.prefersReducedMotion ? 0 : time;
    const pulse = Math.min(1, relay.pulse / 0.3);
    const y = relay.y + (view.prefersReducedMotion ? 0 : Math.sin(relay.bob) * 2);
    ctx.save();
    ctx.translate(relay.x, y);
    if (game.room.lightStep?.ring === relay) drawRelayCollar(relay.awakened);
    ctx.save();
    ctx.rotate(motion * (settings.calmEffects ? 0.32 : 0.75));
    ctx.lineCap = "round";
    const radius = 10.5 + pulse * 3;
    for (let i = 0; i < 3; i++) {
      const angle = i * Math.PI * 2 / 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius, angle, angle + 1.55);
      ctx.strokeStyle = "#295460";
      ctx.lineWidth = 6.5;
      ctx.stroke();
      ctx.strokeStyle = relay.ready ? "#9fe4dd" : "#648a93";
      ctx.lineWidth = 3.6;
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = relay.ready ? "#e1f7e7" : "#6d9295";
    ctx.strokeStyle = "#32616a";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 3.4 + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!relay.ready) drawCooldownRing(0, 0, 18, 1 - relay.timer / RELAY_RESET_TIME, palette.cyan);
    ctx.restore();
  }

  function drawPrism(prism, time) {
    if (prism.ready) drawPickupReflection(prism, true);
    const pulse = Math.min(1, prism.pulse / 0.5);
    const motion = view.prefersReducedMotion || settings.calmEffects ? 0 : Math.sin(time * 1.3) * 0.07;
    const y = prism.y + (view.prefersReducedMotion ? 0 : Math.sin(prism.bob) * 2);
    ctx.save();
    ctx.translate(prism.x, y);
    ctx.save();
    ctx.rotate(motion);
    ctx.scale(1 + pulse * 0.16, 1 + pulse * 0.16);
    ctx.lineJoin = "round";
    ctx.fillStyle = prism.ready ? "#99c5c1" : "#748891";
    ctx.strokeStyle = "#3e4a5b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-2, -15);
    ctx.lineTo(5, -11);
    ctx.lineTo(16, 9);
    ctx.lineTo(9, 13);
    ctx.lineTo(-15, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (prism.ready) {
      ctx.fillStyle = "#f4d791";
      ctx.beginPath();
      ctx.moveTo(-2, -14);
      ctx.lineTo(9, 11);
      ctx.lineTo(-14, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#bd9db4";
      ctx.beginPath();
      ctx.moveTo(-14, 8);
      ctx.lineTo(4, 1);
      ctx.lineTo(9, 11);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#fff1c6";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-12, 6);
      ctx.lineTo(3, 0);
      ctx.lineTo(12, 2);
      ctx.stroke();
    }
    ctx.restore();
    if (!prism.ready) drawCooldownRing(0, 0, 20, 1 - prism.timer / PRISM_RESET_TIME, palette.gold);
    ctx.restore();
  }

  function drawAnchor(anchor, time) {
    const active = game.echoAnchor && game.echoAnchor.room === game.roomIndex && Math.abs(game.echoAnchor.x + player.w / 2 - anchor.x) < 2;
    const pulse = Math.max(anchor.pulse / 0.3, game.recallPulseTimer / 0.42);
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.globalAlpha = active ? 0.78 + pulse * 0.12 : 0.64 + pulse * 0.1;
    ctx.shadowColor = palette.green;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? (active ? 3 : 0) : (active ? 10 : 4));
    ctx.strokeStyle = active ? palette.green : "rgba(143,227,155,0.78)";
    ctx.lineWidth = active ? 2.4 : 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 13 + pulse * 4 + Math.sin((view.prefersReducedMotion ? 0 : time) * 3) * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -6, 3.5, 0, Math.PI * 2);
    ctx.moveTo(0, -2.5);
    ctx.lineTo(0, 8);
    ctx.moveTo(-8, 3);
    ctx.lineTo(-8, 7);
    ctx.lineTo(0, 11);
    ctx.lineTo(8, 7);
    ctx.lineTo(8, 3);
    ctx.stroke();
    if (active) {
      ctx.fillStyle = "rgba(143,227,155,0.42)";
      ctx.beginPath();
      ctx.arc(0, -6, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (active && player.deadTimer <= 0 && game.recallCooldown <= 0) drawActiveEchoMemory(anchor, time);
    if (active && game.echoLessonTimer > 0) overlayArt.drawEchoLessonCue(anchor, time);
  }

  function drawActiveEchoMemory(anchor, time) {
    const distance = Math.hypot(player.x + player.w / 2 - anchor.x, player.y + player.h / 2 - anchor.y);
    const separation = Math.max(0, Math.min(1, (distance - 48) / 260));
    const breathe = view.prefersReducedMotion ? 0.45 : 0.5 + Math.sin(time * 3.4) * 0.5;
    const radius = 20 + separation * 5 + breathe * 2;
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.globalAlpha = (settings.calmEffects ? 0.18 : 0.25) + separation * 0.12;
    ctx.strokeStyle = palette.green;
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    ctx.shadowColor = palette.green;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 1 : 5);
    ctx.beginPath();
    ctx.arc(0, 0, radius, -Math.PI * 0.82, -Math.PI * 0.18);
    ctx.arc(0, 0, radius, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
    ctx.globalAlpha *= 0.62;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 6, -Math.PI * 0.62, -Math.PI * 0.38);
    ctx.arc(0, 0, radius + 6, Math.PI * 0.38, Math.PI * 0.62);
    ctx.stroke();
    ctx.restore();
  }

  function drawCooldownRing(x, y, radius, progress, color) {
    const clamped = Math.max(0, Math.min(1, progress));
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = "rgba(248,251,255,0.16)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamped);
    ctx.stroke();
    ctx.restore();
  }

  return {
    requestLumenSheet, paintLumenToken, drawResonantStep, drawRelayRoutes, drawActiveRelayThread,
    drawEntities, drawLightPool
  };
}
