import assert from "node:assert/strict";
import * as math from "../public/modules/core/math.mjs";
import { createPlayerPhysics, MAX_STAMINA, MOVE_SPEED } from "../public/modules/game/player-physics.mjs";

const physics = createPlayerPhysics(math);
const dt = 1 / 120;
function room(...tiles) {
  return { tiles, cols: tiles[0].length, entities: { dashGates: [], phaseBlocks: [], driftShards: [] } };
}
function body(overrides = {}) {
  return {
    x: 0, y: 0, w: 19, h: 25, vx: 0, vy: 0, facing: 1, dashTimer: 0,
    onGround: false, wasGrounded: false, wallDir: 0, wallJumpLock: 0,
    stamina: 0.5, overdrive: 0, deadTimer: 0, ...overrides
  };
}

{
  const ground = body({ wasGrounded: true });
  const air = body();
  physics.runGroundAir(ground, { x: 1 }, dt);
  physics.runGroundAir(air, { x: 1 }, dt);
  assert.equal(ground.vx, 5200 * dt);
  assert.equal(air.vx, 3700 * dt);
  for (let i = 0; i < 12; i++) physics.runGroundAir(ground, { x: 1 }, dt);
  assert.equal(ground.vx, MOVE_SPEED);
  const wall = body({ wallJumpLock: 0.03, vx: 330, vy: 280, wallDir: -1 });
  assert.equal(physics.runGroundAir(wall, { x: -1 }, dt), true);
  assert.equal(wall.vx, 330, "the wall launch must survive opposing input");
  assert.equal(wall.vy, 190);
  assert.equal(physics.climb(wall, { grab: true, y: -1 }, dt), true);
  assert.equal(wall.stamina, 0.5 - 0.52 * dt);
  wall.dashTimer = 0.1;
  assert.equal(physics.climb(wall, { grab: true, y: -1 }, dt), false);
  physics.applyGravity(air, { y: 0 }, true, dt);
  assert.equal(air.vy, 1700 * 0.68 * dt);
  air.vy = 895;
  physics.applyGravity(air, { y: 1 }, false, dt);
  assert.equal(air.vy, 900);
}

{
  const ledge = room("...", ".C.");
  const p = body({ x: 24, y: 6, vy: 310 });
  assert.equal(physics.moveAxis(ledge, p, "y", 4), "floor");
  assert.equal(p.y, 7);
  assert.equal(p.stamina, MAX_STAMINA);
  assert.deepEqual(physics.crumbleTilesUnderPlayer(ledge, p), ["1:1"]);
  assert.equal(physics.wallDirection(ledge, body({ x: 13, y: 32 })), 1);
  assert.equal(physics.wallDirection(room("...", "..."), body({ x: 13, y: 32 })), 0);

  const shelf = room("...", "...");
  shelf.lightStep = { ring: { awakened: true }, x: 0, y: 32, w: 32 };
  const descending = body({ y: 6.5 });
  assert.equal(physics.moveAxis(shelf, descending, "y", 1), "lightStep");
  assert.equal(descending.y, 7);
  assert.equal(physics.moveAxis(shelf, body({ y: 9 }), "y", -4), null);
  shelf.lightStep.ring.awakened = false;
  assert.equal(physics.moveAxis(shelf, body({ y: 6 }), "y", 4), null);

  const phase = { x: 0, y: 32, w: 32, h: 32, active: true };
  shelf.entities.phaseBlocks.push(phase);
  assert.equal(physics.moveAxis(shelf, body({ y: 6 }), "y", 4), "phase");
  assert.equal(physics.moveAxis(shelf, body({ y: 7, wasGrounded: true }), "y", 2), "floor");
  phase.active = false;
  assert.equal(physics.moveAxis(shelf, body({ y: 7 }), "y", 2), null);
}

{
  const corner = room(".#.", "...");
  for (const offset of [5, 6]) {
    const dash = body({ x: 13, y: 32 - offset, dashTimer: 0.1, vx: 585 });
    physics.moveAxis(corner, dash, "x", 3);
    assert.equal(dash.x, offset === 5 ? 16 : 13, "dash corner assist stops at five pixels");
    assert.equal(dash.y, offset === 5 ? 32 : 26);
  }
  for (const offset of [6, 7]) {
    const jump = body({ x: 13 + offset, y: 32, vy: -300 });
    physics.moveAxis(corner, jump, "y", -3);
    assert.equal(jump.y, offset === 6 ? 29 : 32, "jump corner assist stops at six pixels");
    assert.equal(jump.x, offset === 6 ? 13 : 20);
  }

  const gates = room("...", "...");
  const gate = (x, y) => ({ x, y, w: 32, h: 32, broken: false });
  gates.entities.dashGates.push(gate(32, 0), gate(32, 32), gate(64, 0));
  const groups = [];
  const runner = body({ x: 13, vx: 240 });
  physics.moveAxis(gates, runner, "x", 4);
  assert.equal(runner.x, 13);
  runner.dashTimer = 0.1;
  physics.moveAxis(gates, runner, "x", 4, broken => groups.push(broken.length));
  assert.deepEqual(groups, [2], "one break event per crossed column");
  assert.deepEqual(gates.entities.dashGates.map(g => g.broken), [true, true, false]);
}

{
  const danger = room("...", ".^.");
  assert.equal(physics.touchingHazard(danger, 0, body({ x: 38, y: 41 })), true);
  assert.equal(physics.touchingHazard(danger, 0, body({ x: 38, y: 7 })), false);
  danger.entities.driftShards.push({ x: 26, y: 10 });
  assert.equal(physics.nearHazard(danger, 0, body(), 10), true);
  assert.equal(physics.touchingHazard(danger, 0, body()), false);
  assert.equal(physics.touchingHazard(danger, 0, body({ x: 5 })), true);
}
console.log("Player physics passed: movement, wall grip, gravity, landings, corner correction, gates and hazards.");
