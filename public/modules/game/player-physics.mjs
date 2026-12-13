export const TILE = 32;
export const MOVE_SPEED = 240;
export const MAX_STAMINA = 1;
export const APEX_WINDOW_SPEED = 62;
const GRAVITY = 1700;
const MAX_FALL = 760;
const ACCEL = 5200;
const AIR_ACCEL = 3700;
const TURN_ACCEL = 7600;
const FRICTION = 5600;
const CORNER_CORRECTION = 6;
const DASH_CORNER_CORRECTION = 5;
const FAST_FALL_MAX = 900;
const FAST_FALL_GRAVITY_MULT = 1.42;
const APEX_GRAVITY_MULT = 0.68;
const OVERDRIVE_RUN_MULT = 1.1;
const SOLID = new Set(["#", "C"]);
const HAZARDS = new Set(["^", "v", "<", ">"]);

export function updraftFieldBounds(updraft) {
  const y = Math.max(0, updraft.y - TILE * 2.4);
  return {
    x: updraft.x - 10,
    y,
    w: updraft.w + 20,
    h: updraft.h + TILE * 0.9
  };
}

export function isSpike(tile) {
  return HAZARDS.has(tile);
}

const spikeProfiles = [4, -2, 6, 1].map(lean =>
  [17, 13, 20].map((split, variant) => [[0, split + 3], [split - 2, 32]].map(([a, b], i) => {
    const foot = (a + b) / 2;
    const tip = Math.max(2, Math.min(30, foot + lean + (i === 0 ? 2 : -2)));
    const h = i === variant % 2 ? 1 : 6 + variant;
    return Object.freeze({ a, b, foot, tip, h });
  })).map(Object.freeze)
);

export function spikeProfile(chapter, variant) {
  return spikeProfiles[chapter][variant];
}

export function spikeIntersectsBox(direction, chapter, variant, x0, y0, x1, y1) {
  // Undo the same quarter-turn as the sprite, then clip to this cell.
  let left = x0, right = x1, base = y1;
  if (direction === ">") { left = y0; right = y1; base = 32 - x0; }
  if (direction === "<") { left = 32 - y1; right = 32 - y0; base = x1; }
  if (direction === "v") { left = 32 - x1; right = 32 - x0; base = 32 - y0; }
  if (x1 <= 0 || y1 <= 0 || x0 >= 32 || y0 >= 32) return false;
  if (base > 29) return true;
  for (const { a, b, tip, h } of spikeProfile(chapter, variant)) {
    if (base <= h) continue;
    // A forgiving triangle inside the painted tooth, widest at the bottom of the box.
    const t = (base - h) / (29 - h);
    if (right > tip + (a + 2 - tip) * t && left < tip + (b - 2 - tip) * t) return true;
  }
  return false;
}

export function spikeVariantAt(x, y) {
  return (x + y * 2) % 3;
}

// Bind math once. Room and player are explicit so restarts never retain the previous world.
// Contact queries are read-only. Motion updates the supplied body and any crossed gates.
export function createPlayerPhysics({ aabb, approach, distRectPoint }) {
  function runGroundAir(player, input, dt) {
    const preservingLaunch = player.wallJumpLock > 0 && !player.wasGrounded && Math.abs(player.vx) > MOVE_SPEED;
    if (!preservingLaunch) {
      const lockedAgainstPush = player.wallJumpLock > 0 && input.x !== 0 && Math.sign(player.vx) !== input.x;
      const moveX = lockedAgainstPush ? 0 : input.x;
      const speedMult = player.overdrive > 0 ? OVERDRIVE_RUN_MULT : 1;
      const target = moveX * MOVE_SPEED * speedMult;
      const turning = moveX !== 0 && Math.abs(player.vx) > 24 && Math.sign(player.vx) !== Math.sign(target);
      const accelMult = player.overdrive > 0 ? 1.12 : 1;
      const accel = (turning ? TURN_ACCEL : player.wasGrounded ? ACCEL : AIR_ACCEL) * accelMult;
      player.vx = approach(player.vx, target, accel * dt);
      if (moveX !== 0 && Math.abs(player.vx - target) < 3) {
        player.vx = target;
      }
      if (moveX === 0 && player.wasGrounded) {
        player.vx = approach(player.vx, 0, FRICTION * dt);
      }
    }

    if (player.wallDir !== 0 && !player.wasGrounded && player.vy > 190) {
      player.vy = 190;
      return true;
    }
    return false;
  }

  function climb(player, input, dt) {
    const grabbing = input.grab && player.wallDir !== 0 && player.stamina > 0 && !player.wasGrounded;
    if (!grabbing || player.dashTimer > 0) return false;

    player.vx = player.wallDir * 16;
    const climbTarget = input.y < 0 ? -96 : input.y > 0 ? 145 : 34;
    player.vy = approach(player.vy, climbTarget, 1200 * dt);
    player.stamina = Math.max(0, player.stamina - (input.y < 0 ? 0.52 : 0.28) * dt);
    return true;
  }

  function currentGravity(player, input, held) {
    if (!player.wasGrounded && Math.abs(player.vy) < APEX_WINDOW_SPEED && held) return GRAVITY * APEX_GRAVITY_MULT;
    if (player.vy < -40 && held) return GRAVITY * 0.82;
    if (input.y > 0 && player.vy > 40) return GRAVITY * FAST_FALL_GRAVITY_MULT;
    if (player.vy > 60) return GRAVITY * 1.08;
    return GRAVITY;
  }

  function applyGravity(player, input, held, dt) {
    const maxFall = input.y > 0 ? FAST_FALL_MAX : MAX_FALL;
    player.vy = Math.min(maxFall, player.vy + currentGravity(player, input, held) * dt);
  }

  function crumbleTilesUnderPlayer(room, player) {
    if (player.deadTimer > 0 || !player.onGround) return [];
    const footY = Math.floor((player.y + player.h + 2) / TILE);
    if (footY < 0 || footY >= room.tiles.length) return [];
    const minX = Math.max(0, Math.floor((player.x + 3) / TILE));
    const maxX = Math.min(room.cols - 1, Math.floor((player.x + player.w - 4) / TILE));
    const keys = [];
    for (let x = minX; x <= maxX; x += 1) {
      if (room.tiles[footY]?.[x] === "C") keys.push(`${x}:${footY}`);
    }
    return keys;
  }

  function wallDirection(room, box) {
    const probe = { x: box.x - 2, y: box.y, w: box.w, h: box.h };
    if (collidesSolid(room, probe)) return -1;
    probe.x = box.x + 2;
    if (collidesSolid(room, probe)) return 1;
    return 0;
  }

  function collidesSolid(room, box) {
    const minX = Math.max(0, Math.floor(box.x / TILE));
    const maxX = Math.min(room.cols - 1, Math.floor((box.x + box.w - 1) / TILE));
    const minY = Math.max(0, Math.floor(box.y / TILE));
    const maxY = Math.min(room.tiles.length - 1, Math.floor((box.y + box.h - 1) / TILE));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (SOLID.has(room.tiles[y]?.[x])) return true;
      }
    }
    for (const gate of room.entities.dashGates) {
      if (!gate.broken && aabb(box, gate)) return true;
    }
    for (const block of room.entities.phaseBlocks) {
      if (block.active && aabb(box, block)) return true;
    }
    return false;
  }

  function breakDashGates(room, box, onGateBreak) {
    const gates = room.entities.dashGates;
    if (!gates.length) return;
    let hitColumns;
    for (const gate of gates) {
      if (gate.broken || !aabb(box, gate)) continue;
      (hitColumns ??= new Set()).add(gate.x);
    }
    if (!hitColumns) return;
    const broken = [];
    for (const gate of gates) {
      if (gate.broken || !hitColumns.has(gate.x)) continue;
      gate.broken = true;
      broken.push(gate);
    }
    onGateBreak(broken);
  }

  function intersectsSpikeTiles(room, chapter, box) {
    const minX = Math.max(0, Math.floor(box.x / TILE));
    const maxX = Math.min(room.cols - 1, Math.ceil((box.x + box.w) / TILE) - 1);
    const minY = Math.max(0, Math.floor(box.y / TILE));
    const maxY = Math.min(room.tiles.length - 1, Math.ceil((box.y + box.h) / TILE) - 1);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const tile = room.tiles[y][x];
        if (!isSpike(tile)) continue;
        const left = box.x - x * TILE, top = box.y - y * TILE;
        if (spikeIntersectsBox(tile, chapter, spikeVariantAt(x, y), left, top, left + box.w, top + box.h)) return true;
      }
    }
    return false;
  }

  function touchingHazard(room, chapter, box) {
    const inset = { x: box.x + 4, y: box.y + 3, w: box.w - 8, h: box.h - 6 };
    if (intersectsSpikeTiles(room, chapter, inset)) return true;
    const shardBox = { w: 18, h: 18 };
    for (const shard of room.entities.driftShards) {
      if (aabb(inset, { ...shardBox, x: shard.x - shardBox.w / 2, y: shard.y - shardBox.h / 2 })) return true;
    }
    return false;
  }

  function nearHazard(room, chapter, box, padding) {
    const inset = {
      x: box.x - padding,
      y: box.y - padding,
      w: box.w + padding * 2,
      h: box.h + padding * 2
    };
    if (intersectsSpikeTiles(room, chapter, inset)) return true;
    for (const shard of room.entities.driftShards) {
      if (distRectPoint(inset, shard.x, shard.y) < 15) return true;
    }
    return false;
  }

  function moveAxis(room, player, axis, amount, onGateBreak) {
    let remaining = amount;
    const step = Math.sign(remaining);
    while (Math.abs(remaining) > 0.0001) {
      const move = Math.abs(remaining) > 1 ? step : remaining;
      player[axis] += move;

      if (player.dashTimer > 0) breakDashGates(room, player, onGateBreak);
      const shelf = room.lightStep;
      const feet = player.y + player.h;
      const onLightStep = axis === "y" && step > 0 && shelf?.ring.awakened
        && feet - move <= shelf.y && feet >= shelf.y
        && player.x + player.w > shelf.x && player.x < shelf.x + shelf.w;
      if (onLightStep || collidesSolid(room, player)) {
        if (axis === "x") {
          if (player.dashTimer > 0 && correctCorner(room, player, "y", Math.sign(player.vy) || -1, DASH_CORNER_CORRECTION)) {
            remaining -= move;
            continue;
          }
          player.x -= move;
          player.vx = 0;
        } else {
          if (step < 0 && correctCorner(room, player, "x", Math.sign(player.vx) || player.facing || 1, CORNER_CORRECTION)) {
            remaining -= move;
            continue;
          }
          player.y = onLightStep ? shelf.y - player.h : player.y - move;
          player.vy = 0;
          if (step > 0) {
            player.onGround = true;
            player.stamina = MAX_STAMINA;
            if (onLightStep) return "lightStep";
            // Only a downward crossing of an active top face counts as a phase landing.
            if (!player.wasGrounded && room.entities.phaseBlocks.some(block =>
              block.active && feet > block.y && feet - move <= block.y
              && player.x + player.w > block.x && player.x < block.x + block.w)) return "phase";
            return "floor";
          }
        }
        return null;
      }
      remaining -= move;
    }
    return null;
  }

  function correctCorner(room, player, axis, preferred, limit) {
    for (let i = 1; i <= limit; i++) {
      for (const offset of [preferred * i, -preferred * i]) {
        player[axis] += offset;
        if (!collidesSolid(room, player)) return true;
        player[axis] -= offset;
      }
    }
    return false;
  }

  return {
    runGroundAir, climb, applyGravity, moveAxis, wallDirection, collidesSolid,
    crumbleTilesUnderPlayer, touchingHazard, nearHazard
  };
}
