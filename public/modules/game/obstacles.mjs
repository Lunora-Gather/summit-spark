export const CRUMBLE_BREAK_TIME = 0.42;
export const CRUMBLE_RIPPLE_DELAY = 0.065;
const CRUMBLE_DEATH_MEMORY = 1.4;
const PHASE_PERIOD = 2.4;
const PHASE_ACTIVE_TIME = 1.42;
const PHASE_WARNING_TIME = 0.24;
export const DRIFT_SHARD_AMPLITUDE = 44;
const DRIFT_SHARD_SPEED = 1.55;

export function driftAxis(row) {
  return row % 2 === 0 ? "x" : "y";
}

export function createCrumbleBlock(x, y) {
  return { x, y, timer: 0, rippleDelay: 0, rippleDelayMax: 0, rippleOrder: 0, rippleDirection: 0 };
}

function activeCrumbleStrip(room, chapter, origin) {
  if (chapter !== 2) return [origin];
  const strip = [origin];
  for (const direction of [-1, 1]) {
    for (let x = origin.x + direction; x >= 0 && x < room.cols; x += direction) {
      const block = room.entities.crumble.get(`${x}:${origin.y}`);
      if (!block || room.tiles[origin.y]?.[x] !== "C") break;
      strip.push(block);
    }
  }
  return strip.sort((a, b) => Math.abs(a.x - origin.x) - Math.abs(b.x - origin.x) || a.x - b.x);
}

function armCrumbleStrip(room, chapter, origin) {
  const strip = activeCrumbleStrip(room, chapter, origin);
  for (const block of strip) {
    if (block.timer > 0 || block.rippleDelay > 0 || room.tiles[block.y]?.[block.x] !== "C") continue;
    const order = Math.abs(block.x - origin.x);
    block.timer = CRUMBLE_BREAK_TIME;
    block.rippleDelay = order * CRUMBLE_RIPPLE_DELAY;
    block.rippleDelayMax = block.rippleDelay;
    block.rippleOrder = order;
    block.rippleDirection = Math.sign(block.x - origin.x);
  }
}

// Advance from the same fixed simulation step as player movement. The caller
// owns all audio, coaching, scoring and particle effects.
export function createObstacleSystem({
  TILE, aabb, distRectPoint, phaseBlockActiveData, driftShardPositionData, crumbleTilesUnderPlayer
}) {
  // Spawn at the same phase used by the simulation, including frames during
  // which a chapter transition holds the game clock at zero.
  function updatePhaseBlock(block, elapsed, overlapping) {
    const state = phaseBlockActiveData({
      elapsed: elapsed + block.phaseOffset,
      period: PHASE_PERIOD,
      activeTime: PHASE_ACTIVE_TIME,
      warningTime: PHASE_WARNING_TIME,
      wasActive: block.active,
      overlapping
    });
    block.active = state.active;
    block.warning = state.warning;
    block.warningProgress = state.warningProgress;
  }

  function createPhaseBlock(x, y) {
    const block = {
      x: x * TILE, y: y * TILE, w: TILE, h: TILE,
      phaseOffset: (Math.floor(y / 4) % 2) * PHASE_PERIOD * 0.5
    };
    updatePhaseBlock(block, 0, false);
    return block;
  }

  function positionShard(shard, elapsed) {
    const { x, y } = driftShardPositionData({
      baseX: shard.baseX, baseY: shard.baseY, axis: shard.axis, phase: shard.phase,
      elapsed, amplitude: DRIFT_SHARD_AMPLITUDE, speed: DRIFT_SHARD_SPEED
    });
    shard.x = x;
    shard.y = y;
  }

  function createDriftShard(x, y) {
    const shard = {
      baseX: (x + 0.5) * TILE, baseY: (y + 0.5) * TILE, axis: driftAxis(y),
      phase: (x * 0.47 + y * 0.29) % (Math.PI * 2)
    };
    positionShard(shard, 0);
    return shard;
  }

  function advanceIce(room, player, chapter, dt, events) {
    const ice = room.entities.crumble;
    if (!ice.size) return;
    const contacts = crumbleTilesUnderPlayer(room, player);
    // A distant ripple must not relabel a later fall from a safe platform.
    if (player.onGround) room.crumbleSlipTimer = contacts.length ? CRUMBLE_DEATH_MEMORY : 0;
    else room.crumbleSlipTimer = Math.max(0, room.crumbleSlipTimer - dt);
    for (const key of contacts) {
      const block = ice.get(key);
      if (!block || block.timer > 0 || block.rippleDelay > 0) continue;
      armCrumbleStrip(room, chapter, block);
      (events.cracked ??= []).push(block);
    }

    for (const block of ice.values()) {
      if (block.timer <= 0 || room.tiles[block.y][block.x] !== "C") continue;
      // Only the remainder after the ripple arrives may consume the warning.
      const waiting = Math.min(dt, block.rippleDelay);
      block.rippleDelay -= waiting;
      block.timer = Math.max(0, block.timer - (dt - waiting));
      if (block.timer > 1e-9) continue;
      block.timer = 0;
      room.tiles[block.y][block.x] = ".";
      (events.broken ??= []).push(block);
    }
  }

  function advance(room, player, chapter, dt) {
    const events = {};
    if (dt <= 0) return events;
    room.dynamicTime += dt;
    advanceIce(room, player, chapter, dt, events);

    for (const block of room.entities.phaseBlocks) {
      updatePhaseBlock(block, room.dynamicTime, aabb(player, block));
      if (distRectPoint(player, block.x + TILE / 2, block.y + TILE / 2) < 58) events.phase = true;
    }
    for (const shard of room.entities.driftShards) {
      positionShard(shard, room.dynamicTime);
      if (distRectPoint(player, shard.x, shard.y) < 72) events.drift = true;
    }
    return events;
  }

  return { advance, createPhaseBlock, createDriftShard };
}
