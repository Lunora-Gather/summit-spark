import assert from "node:assert/strict";
import { aabb, approach, distRectPoint, fixedStepFrameData } from "../public/modules/core/math.mjs";
import { driftShardPositionData, phaseBlockActiveData } from "../public/modules/game/world-model.mjs";
import { createPlayerPhysics, TILE } from "../public/modules/game/player-physics.mjs";
import { createCrumbleBlock, createObstacleSystem } from "../public/modules/game/obstacles.mjs";

const { crumbleTilesUnderPlayer } = createPlayerPhysics({ aabb, approach, distRectPoint });
const { advance, createDriftShard, createPhaseBlock } = createObstacleSystem({
  aabb, distRectPoint, phaseBlockActiveData, driftShardPositionData, crumbleTilesUnderPlayer, TILE
});

function makeRoom(row) {
  const tiles = [".".repeat(row.length), row].map(line => [...line]);
  const crumble = new Map();
  tiles[1].forEach((tile, x) => {
    if (tile === "C") crumble.set(`${x}:1`, createCrumbleBlock(x, 1));
  });
  return {
    cols: row.length, tiles, dynamicTime: 0, crumbleSlipTimer: 0,
    entities: { crumble, phaseBlocks: [], driftShards: [] }
  };
}

const standing = Object.freeze({ x: 5, y: 7, w: 19, h: 25, onGround: true, deadTimer: 0 });
const safe = Object.freeze({ ...standing, x: 3 * TILE + 5 });
const step = 1 / 120;

function fractureSteps(hz) {
  const room = makeRoom("CCC#C");
  let tick = 0, accumulator = 0;
  const breaks = [];
  for (let frame = 0; frame < hz; frame++) {
    const budget = fixedStepFrameData({ elapsed: 1 / hz, accumulator, step });
    accumulator = budget.remainder;
    for (let i = 0; i < budget.steps; i++) {
      const events = advance(room, ++tick === 1 ? standing : safe, 2, step);
      if (tick === 1) assert.equal(events.cracked.length, 1);
      else assert.equal(events.cracked, undefined);
      if (events.broken) {
        for (const block of events.broken) breaks.push([block.x, tick]);
        assert.equal(room.crumbleSlipTimer, 0, "a remote fracture cannot change the recorded fall cause");
      }
    }
  }
  assert.equal(room.tiles[1].join(""), "...#C", "solid rock must stop the ripple");
  return breaks;
}

// 420 ms of warning, followed at 65 ms intervals, rounded up to simulation ticks.
for (const hz of [30, 60, 120, 144]) {
  assert.deepEqual(fractureSteps(hz), [[0, 51], [1, 59], [2, 66]], `fracture timing at ${hz} Hz`);
}

{
  const room = makeRoom("CCC#");
  const before = structuredClone(room);
  assert.deepEqual(advance(room, standing, 2, 0), {});
  assert.deepEqual(room, before, "paused time cannot arm ice");
  advance(room, standing, 2, 0.06);
  advance(room, safe, 2, 0.02);
  assert.ok(Math.abs(room.entities.crumble.get("1:1").timer - 0.405) < 1e-9,
    "when a ripple arrives 5 ms into a step, only the remaining 15 ms consume the warning");
  advance(room, safe, 2, 0.404);
  assert.equal(room.tiles[1][1], "C");
  advance(room, safe, 2, 0.001);
  assert.equal(room.tiles[1][1], ".");
}

{
  const room = makeRoom("CCC#");
  advance(room, standing, 3, step);
  assert.ok(room.crumbleSlipTimer > 0);
  advance(room, { ...standing, onGround: false }, 3, 0.5);
  assert.equal(room.tiles[1].join(""), ".CC#", "the summit must keep independent tiles");
  assert.ok(room.crumbleSlipTimer > 0);
  advance(room, safe, 3, step);
  assert.equal(room.crumbleSlipTimer, 0);
}

{
  const room = makeRoom("....");
  const block = createPhaseBlock(0, 0);
  block.active = false;
  const shard = createDriftShard(0, 0);
  const distant = createDriftShard(35, 3);
  assert.ok(distant.baseY - distant.y > 43.9, "R7 must render at the initial phase before its first tick");
  const next = driftShardPositionData({ ...distant, elapsed: step });
  assert.ok(Math.hypot(next.x - distant.x, next.y - distant.y) < 0.6);
  assert.ok(createPhaseBlock(0, 4).warning, "offset rails must show their warning from the first frame");
  room.entities.phaseBlocks.push(block);
  room.entities.driftShards.push(shard);
  assert.deepEqual(advance(room, standing, 0, step), { phase: true, drift: true });
  assert.equal(block.active, false, "a block must not materialize inside the player");
  assert.ok(shard.x > shard.baseX && shard.y === shard.baseY);
  advance(room, safe, 0, step);
  assert.equal(block.active, true);
  advance(room, safe, 0, 1.2);
  assert.ok(block.warning && block.warningProgress > 0);
}
console.log("Obstacle checks passed: ice timing at four refresh rates, attribution, phase safety and shard motion.");
