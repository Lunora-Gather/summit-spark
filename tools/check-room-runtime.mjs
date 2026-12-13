import assert from "node:assert/strict";
import { maps, ROOM_LIGHT_STEPS } from "../public/modules/game/room-data.mjs";
import { aabb, approach, distRectPoint } from "../public/modules/core/math.mjs";
import { createPlayerPhysics, isSpike, TILE, MAX_STAMINA } from "../public/modules/game/player-physics.mjs";
import { roomWorldData, roomEntrySpawnData, roomExitLandingsData, phaseBlockActiveData, driftShardPositionData } from "../public/modules/game/world-model.mjs";
import { createObstacleSystem, createCrumbleBlock } from "../public/modules/game/obstacles.mjs";
import { rockRuns, terrainAbutments } from "../public/modules/game/terrain-art.mjs";
import { createRoomRuntime, validRoomState, startRoomPlayer, resetPlayerMotion } from "../public/modules/game/room-runtime.mjs";

const { crumbleTilesUnderPlayer } = createPlayerPhysics({ aabb, approach, distRectPoint });
const obstacles = createObstacleSystem({ TILE, aabb, distRectPoint, phaseBlockActiveData, driftShardPositionData, crumbleTilesUnderPlayer });
const config = {
  maps, ROOM_LIGHT_STEPS, ROWS: 17, VIEW_COLS: 30, TILE, playerWidth: 19, playerHeight: 25,
  roomWorldData, roomEntrySpawnData, roomExitLandingsData, obstacles, createCrumbleBlock, isSpike, rockRuns, terrainAbutments
};
const rooms = createRoomRuntime(config);
assert.throws(() => createRoomRuntime({ ...config, maps: [maps[0].slice(1)] }), /dimensions/);
assert.throws(() => createRoomRuntime({ ...config, maps: [maps[0].map(row => row.replace(/[SP]/g, "."))] }), /start/);

for (const [index, rows] of maps.entries()) {
  const create = (saved = [], known = []) => rooms.create(index, new Set(saved), new Set(known));
  const room = create();
  assert.ok(validRoomState(room, 17, 30));
  assert.equal(room.worldWidth, rows[0].length * TILE);
  assert.deepEqual(room.entities.start, rooms.entry(index));
  assert.equal(room.entities.crumble.size, rows.join("").split("C").length - 1);
  assert.equal(room.entities.lumens.length, rows.join("").split("L").length - 1);
  for (const gate of room.visualGroups.dashGateColumns.flat()) assert.ok(room.entities.dashGates.includes(gate));
  for (const block of room.visualGroups.phaseRuns.flat()) assert.ok(room.entities.phaseBlocks.includes(block));
  if (room.lightStep) {
    assert.ok(room.entities.relays.includes(room.lightStep.ring));
    room.lightStep.ring.awakened = true;
  }
  const id = room.entities.lumens[0].id;
  room.entities.lumens[0].taken = true;
  room.tiles[0][0] = "!";
  room.dynamicTime = 100;
  const reset = create();
  assert.notEqual(reset.tiles[0][0], "!");
  assert.equal(reset.dynamicTime, 0);
  assert.ok(reset.entities.relays.every(relay => !relay.awakened));
  assert.ok(reset.entities.lumens.every(item => !item.taken));
  assert.equal(create([id]).entities.lumens[0].taken, true);
  assert.equal(create([], [id]).entities.lumens[0].taken, true);
  room.visualGroups.phaseRuns = null;
  assert.equal(validRoomState(room, 17, 30), false);
}

const player = { w: 19, h: 25, respawnX: 300, respawnRoomTime: 7, respawnLumens: ["4:10:7"],
  inUpdraft: true, dashTimer: 0.1, springLaunchTimer: 0.1, wallJumpLock: 1, lumenReserve: true, dashBuffer: 0.2 };
resetPlayerMotion(player, MAX_STAMINA, false, { facing: -1, jumpBuffer: 0.1 });
assert.equal(player.respawnX, 300);
assert.equal(player.respawnRoomTime, 7);
assert.deepEqual(player.respawnLumens, ["4:10:7"]);
assert.equal(player.jumpBuffer, 0.1);
assert.equal(player.dashBuffer, 0);
assert.equal(player.facing, -1);
assert.equal(player.dashDirX, -1);
assert.equal(player.inUpdraft, false);
assert.equal(player.dashes, 1);
for (const key of ["dashTimer", "springLaunchTimer", "wallJumpLock"]) assert.equal(player[key], 0);
startRoomPlayer(player, 4, rooms.entry(4), MAX_STAMINA, true);
assert.equal(player.respawnX, rooms.entry(4).x);
assert.equal(player.respawnRoomTime, 0);
assert.deepEqual(player.respawnLumens, []);
assert.equal(player.jumpBuffer, 0);
assert.equal(player.facing, 1);
assert.equal(player.dashes, 2);
assert.equal(player.lumenReserve, true);
console.log("Room runtime check passed: isolated attempts, canonical entries, checkpoint and restart state.");
