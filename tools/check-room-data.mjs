#!/usr/bin/env node
"use strict";

import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { spikeIntersectsBox } from "../public/modules/game/player-physics.mjs";
import { rockMaterials, rockRuns, terrainAbutments } from "../public/modules/game/terrain-art.mjs";
import {
  CHAPTER_EXPERIENCE,
  CHAPTER_START_ROOMS,
  CHAPTER_SURFACE_FEEDBACK,
  CHAPTER_SURFACE_KINDS,
  EXPERT_REQUIREMENTS,
  EXPERT_REQUIREMENT_LABELS,
  MECHANIC_FIRST_TOUCH_CUES,
  maps,
  ROOM_ATMOSPHERES,
  ROOM_LIGHT_STEPS,
  ROOM_CHAPTER_INDEXES,
  ROOM_CHAPTER_LABELS,
  ROOM_GUIDES,
  ROOM_LANDMARKS,
  ROOM_NAMES,
  ROOM_PURPOSES,
  ROOM_ROUTE_LINES,
  ROOM_SKILLS,
  ROOM_STYLE_TRIALS,
  ROOM_TARGETS,
  ROOM_TIERS,
  ROOM_WHISPERS,
  SKILL_LABELS,
  mechanicFirstTouchCueData
} from "../public/modules/game/room-data.mjs";

const roomCollections = [
  ROOM_TARGETS,
  ROOM_NAMES,
  ROOM_TIERS,
  ROOM_CHAPTER_INDEXES,
  ROOM_CHAPTER_LABELS,
  ROOM_WHISPERS,
  ROOM_SKILLS,
  ROOM_GUIDES,
  ROOM_PURPOSES,
  ROOM_ROUTE_LINES,
  ROOM_STYLE_TRIALS,
  EXPERT_REQUIREMENTS,
  ROOM_ATMOSPHERES,
  ROOM_LANDMARKS
];

function assertDeepFrozen(value, label) {
  if (!value || typeof value !== "object") return;
  assert.ok(Object.isFrozen(value), `${label} should be recursively read-only`);
  Object.values(value).forEach((child, index) => assertDeepFrozen(child, `${label}.${index}`));
}

assert.equal(maps.length, 10, "canonical room module should expose ten rooms");
roomCollections.forEach((collection) => {
  assert.equal(collection.length, maps.length, "every room collection should align with the map count");
  assertDeepFrozen(collection, "room collection");
});
maps.forEach((room) => {
  assert.equal(room.length, 17, "every room should have 17 rows");
  assert.ok(Object.isFrozen(room), "nested room rows should be read-only");
  const width = room[0].length;
  assert.ok(width >= 30, "every room should be at least one screen wide");
  room.forEach((row) => assert.equal(row.length, width, "rows within a room should share one world width"));
});
assert.deepEqual(maps.map((room) => room[0].length), [30, 30, 30, 45, 45, 45, 45, 45, 45, 45], "R4-R10 should extend to one-and-a-half-screen worlds");
maps.forEach((room, index) => {
  const entryAnchors = [];
  room.forEach((row, y) => {
    [...row].forEach((tile, x) => {
      if (tile === "S" || tile === "P") entryAnchors.push({ x, y });
    });
  });
  assert.equal(entryAnchors.length, 1, `room ${index + 1} should own exactly one entry anchor`);
  assert.ok(entryAnchors[0].x <= 2, `room ${index + 1} entry should stay within the left three columns`);
  assert.equal(room[entryAnchors[0].y + 1]?.[entryAnchors[0].x], "#", `room ${index + 1} entry should have stable support`);
  const waypoints = [];
  room.forEach((row, y) => [...row].forEach((tile, x) => {
    if (tile === "J") waypoints.push({ x, y });
  }));
  assert.equal(waypoints.length, index >= 3 ? 1 : 0, `room ${index + 1} should expose the intended long-room midpoint count`);
  if (waypoints[0]) {
    assert.ok(waypoints[0].x >= 30, `room ${index + 1} midpoint should begin in the second screen`);
    assert.ok("#CT".includes(room[waypoints[0].y + 1]?.[waypoints[0].x]), `room ${index + 1} midpoint should have stable support`);
    assert.ok(room[waypoints[0].y].slice(waypoints[0].x + 1, waypoints[0].x + 3).includes("R"), `room ${index + 1} midpoint should lead directly into a recovery refill`);
  }
});
assert.equal(CHAPTER_EXPERIENCE.length, 4, "chapter copy should cover four acts");
assert.deepEqual(ROOM_CHAPTER_INDEXES, [0, 0, 0, 1, 1, 1, 2, 2, 3, 3], "each room should own one canonical chapter index");
assert.deepEqual(CHAPTER_START_ROOMS, [0, 3, 6, 8], "four acts should expose their canonical opening rooms");
assert.equal(CHAPTER_START_ROOMS.length, CHAPTER_EXPERIENCE.length, "every act should own one opening room");
CHAPTER_START_ROOMS.forEach((room, chapter) => {
  assert.equal(ROOM_CHAPTER_INDEXES[room], chapter, `chapter ${chapter + 1} should begin at its declared room`);
  assert.match(ROOM_CHAPTER_LABELS[room], new RegExp(`^${["I", "II", "III", "IV"][chapter]} · `), `chapter ${chapter + 1} opening label should stay aligned`);
});
assert.deepEqual(CHAPTER_SURFACE_KINDS, ["gate-slate", "old-peak", "wind-cut", "star-etched"], "four acts should own distinct platform materials");
assert.equal(new Set(CHAPTER_SURFACE_KINDS).size, CHAPTER_EXPERIENCE.length, "chapter platform materials should remain distinct");
for (const kind of CHAPTER_SURFACE_KINDS) {
  await access(new URL(`../public/assets/terrain/${rockMaterials[kind].file}.jpg`, import.meta.url));
}
const landmarkFrames = new Set();
const supportFrames = new Set();
assert.equal(maps[7][10].slice(33,42), "CCCCCC###", "the final R8 ice must feed straight onto three stable cells");
assert.match(maps[7][9].slice(39,42), /^\.{3}$/, "the recovery shoulder needs standing headroom");
for (const [roomIndex, rows] of maps.entries()) {
  const coverage = rows.map(row => Array(row.length).fill(0));
  const runs = rockRuns(rows, roomIndex);
  const supports = terrainAbutments(rows, roomIndex);
  assert.ok(supports.length >= 3, "each room should have multiple anchored landforms");
  assert.ok(supports.some(s => s.left < 30) && (rows[0].length <= 30 || supports.some(s => s.left + s.width > 30)),
    "the composed terrain should continue across the scrolling room");
  for (const support of supports) {
    assert.ok(support.height > 0 && support.width > 0);
    supportFrames.add(support.frame);
  }
  const landmarks = runs.filter(run => run.frame !== undefined);
  assert.ok(landmarks.length >= 2, `R${roomIndex + 1} should retain painted landmarks along the route`);
  for (const run of landmarks) {
    assert.ok(run.top && run.bottom && run.left && run.right);
    assert.ok(run.length >= 4 && run.frame >= 0 && run.frame < 8);
    landmarkFrames.add(run.frame);
  }
  for (const run of runs) {
    for (let x = run.x; x < run.x + run.length; x++) {
      coverage[run.y][x] += 1;
      assert.equal(run.top, rows[run.y - 1]?.[x] !== "#");
      assert.equal(run.bottom, rows[run.y + 1]?.[x] !== "#");
    }
  }
  assert.deepEqual(coverage, rows.map(row => [...row].map(cell => Number(cell === "#"))), "painted runs must cover every solid cell exactly once");
}
assert.equal(supportFrames.size, 8, "all eight abutment paintings should reach actual shelves");
assert.equal(landmarkFrames.size, 8, "all eight terrain silhouettes should appear on walkable ledges");
const relayOutcrops = rockRuns(maps[1], 1).filter(run => run.relayFace !== undefined);
assert.deepEqual(new Set(relayOutcrops.map(run => run.relayFace)), new Set([0, 1, 2]));
for (const run of relayOutcrops) {
  assert.ok(terrainAbutments(maps[1], 1).some(wall => Math.floor(wall.top) === run.y &&
    wall.left < run.x + run.length && wall.left + wall.width > run.x),
  "each special R2 rock face should meet a painted wall on its own row");
}

for (const [room, rows] of maps.entries()) {
  rows.forEach((row, y) => [...row].forEach((cell, x) => {
    const where = `R${room + 1} (${x},${y})`;
    if (cell === "^" || cell === "T") assert.equal(rows[y + 1]?.[x], "#", where + " needs a rock footing");
    if (cell === "v") assert.equal(rows[y - 1]?.[x], "#", where + " needs an overhead anchor");
    if (cell === "T") {
      for (let above = 1; above <= 4; above++) assert.doesNotMatch(rows[y - above][x], /[#C<>^vD]/, where + " needs launch headroom");
    }
  }));
}

// Check empty space alongside the tip, solid footing, and rotated cells at every site style.
for (let chapter = 0; chapter < 4; chapter++) {
  for (let variant = 0; variant < 3; variant++) {
    const hit = (direction, ...bounds) => spikeIntersectsBox(direction, chapter, variant, ...bounds);
    for (const [direction, empty, base, outside] of [
      ["^", [0,0,2,3], [1,30,3,32], [1,32,3,34]],
      ["v", [30,29,32,32], [29,0,31,2], [29,-2,31,0]],
      [">", [29,0,32,2], [0,1,2,3], [-2,1,0,3]],
      ["<", [0,30,3,32], [30,29,32,31], [32,29,34,31]]
    ]) {
      assert.equal(hit(direction, ...empty), false);
      assert.equal(hit(direction, ...base), true);
      assert.equal(hit(direction, ...outside), false);
    }
    assert.equal(hit("^", 0, 1.1, 32, 2), true, "the tallest visible tip should register");
    assert.equal(hit("^", 0, -2, 32, 1), false, "air above the tallest tip should remain clear");
  }
}
assert.deepEqual(
  CHAPTER_SURFACE_FEEDBACK.map((feedback) => feedback.kind),
  ["slate-chip", "warm-dust", "ice-flake", "star-spark"],
  "four acts should carry distinct landing feedback silhouettes"
);
assert.equal(CHAPTER_SURFACE_FEEDBACK.length, CHAPTER_EXPERIENCE.length, "every act should own landing feedback");
assert.equal(new Set(CHAPTER_SURFACE_FEEDBACK.map((feedback) => feedback.primary)).size, CHAPTER_EXPERIENCE.length, "landing feedback primary colors should remain distinct");
CHAPTER_SURFACE_FEEDBACK.forEach((feedback, index) => {
  assert.match(feedback.primary, /^#[0-9a-f]{6}$/i, `chapter ${index + 1} landing primary should be a hex color`);
  assert.match(feedback.accent, /^#[0-9a-f]{6}$/i, `chapter ${index + 1} landing accent should be a hex color`);
});
CHAPTER_EXPERIENCE.forEach((chapter, index) => {
  for (const field of ["title", "vow", "focus", "resolve"]) {
    assert.equal(typeof chapter[field], "string", `chapter ${index + 1} should include ${field}`);
    assert.ok(chapter[field].length > 0, `chapter ${index + 1} ${field} should be non-empty`);
  }
});
assert.ok(Object.isFrozen(CHAPTER_EXPERIENCE[0]), "nested chapter records should be read-only");
assert.ok(Object.isFrozen(ROOM_STYLE_TRIALS[0].tech), "nested trial requirements should be read-only");
assert.ok(Object.isFrozen(SKILL_LABELS), "skill labels should be read-only");
assert.ok(Object.isFrozen(EXPERT_REQUIREMENT_LABELS), "expert labels should be read-only");
assert.deepEqual(Object.keys(MECHANIC_FIRST_TOUCH_CUES).sort(), ["crumble", "drift", "gate", "phase", "prism", "relay", "spring", "updraft"], "first-touch cues should cover every introduced route mechanic");
for (const [key, cue] of Object.entries(MECHANIC_FIRST_TOUCH_CUES)) {
  assert.ok(Number.isInteger(cue.room) && cue.room >= 0 && cue.room < maps.length, `${key} cue should reference a valid teaching room`);
  assert.equal(typeof cue.title, "string", `${key} cue should have a title`);
  assert.equal(typeof cue.detail, "string", `${key} cue should have detail`);
  assert.ok(cue.title.length > 0 && cue.detail.length > 0, `${key} cue copy should be non-empty`);
}
assert.equal(new Set(ROOM_LANDMARKS.map((landmark) => landmark.kind)).size, maps.length, "every room should have a distinct landmark kind");
ROOM_LANDMARKS.forEach((landmark, index) => {
  assert.equal(typeof landmark.kind, "string", `room ${index + 1} landmark should have a kind`);
  assert.ok(landmark.x > 0 && landmark.x < 1, `room ${index + 1} landmark x should be normalized`);
  assert.ok(landmark.y > 0 && landmark.y < 1, `room ${index + 1} landmark y should be normalized`);
  assert.ok(landmark.scale > 0.5 && landmark.scale < 1.5, `room ${index + 1} landmark scale should stay restrained`);
});
assertDeepFrozen(CHAPTER_EXPERIENCE, "chapter experience");
assertDeepFrozen(CHAPTER_START_ROOMS, "chapter start rooms");
assertDeepFrozen(CHAPTER_SURFACE_KINDS, "chapter surface kinds");
assertDeepFrozen(CHAPTER_SURFACE_FEEDBACK, "chapter surface feedback");
assertDeepFrozen(SKILL_LABELS, "skill labels");
assertDeepFrozen(EXPERT_REQUIREMENT_LABELS, "expert labels");
assertDeepFrozen(MECHANIC_FIRST_TOUCH_CUES, "mechanic first-touch cues");
assert.equal(mechanicFirstTouchCueData("relay")?.title, "光继", "new players should receive the first relay cue");
assert.equal(mechanicFirstTouchCueData("spring")?.title, "弹簧", "new players should receive the first spring cue");
assert.equal(mechanicFirstTouchCueData("updraft")?.title, "风升", "new players should receive the first updraft cue");
assert.equal(mechanicFirstTouchCueData("crumble", { seen: { crumble: true } }), null, "a cue should appear at most once per session");
assert.equal(mechanicFirstTouchCueData("prism", { roomFocus: Array.from({ length: 8 }, (_, index) => index === 7 ? { clears: 1 } : null) }), null, "cleared teaching rooms should suppress first-touch cues");
assert.equal(mechanicFirstTouchCueData("prism", { bestRoomTimes: Array.from({ length: 8 }, (_, index) => index === 7 ? 18.4 : 0) }), null, "recorded teaching-room times should suppress first-touch cues");
assert.equal(mechanicFirstTouchCueData("unknown"), null, "unknown mechanic cues should fail closed");
assert.equal(mechanicFirstTouchCueData("__proto__"), null, "prototype-named mechanic cues should fail closed");
for (const [index, crossing] of Object.entries(ROOM_LIGHT_STEPS)) {
  const { ringX, ringY, x, y, width } = crossing;
  const rows = maps[index];
  assert.equal(rows[ringY][ringX], "A", "every light step must be paired with a playable relay");
  assert.equal(rows[y].slice(x, x + width), ".".repeat(width), "light steps need clear space at the landing");
  assert.ok(width >= 2 && rows[y - 1].slice(x, x + width).split("").every(tile => ".L".includes(tile)), "the full light step needs headroom");
}
assert.equal(ROOM_NAMES[0], "起势山门");
assert.equal(ROOM_NAMES.at(-1), "星顶终线");
assert.deepEqual(
  ROOM_TARGETS,
  [8.8, 10, 12.4, 20, 22, 25, 27, 31, 33, 38],
  "teaching rooms should stay readable while long R4-R10 receive honest mastery targets"
);
const lumenCoordinates = maps.map((room) => {
  const coordinates = [];
  room.forEach((row, y) => [...row].forEach((tile, x) => {
    if (tile === "L") coordinates.push([x, y]);
  }));
  return coordinates;
});
assert.deepEqual(lumenCoordinates, [
  [[25, 3]],
  [[17, 2], [15, 7]],
  [[20, 2], [25, 10]],
  [[6, 11]],
  [[36, 10]],
  [[21, 11]],
  [[36, 7]],
  [[26, 13]],
  [[6, 12]],
  [[7, 5]]
], "Lumens should retain distinct mechanic detours and give long-room second screens real optional rewards");
assert.equal(maps[2][5][2], "P", "Gate capstone Practice should begin from the full left-side route");
assert.equal(maps[2][6].slice(0, 6), "######", "Gate capstone entry should keep broad stable support");
assert.equal(maps[2][8][13], ".", "Gate capstone should not retain a mid-room Practice shortcut");
assert.equal((maps[5].join("").match(/A/g) || []).length, 6, "Old Peak long-room capstone should retain six relay beats");
assert.equal((maps[5].join("").match(/T/g) || []).length, 3, "Old Peak long-room capstone should retain its three-stage spring exit");
assert.match(ROOM_GUIDES[5], /六枚光继.*三级弹簧/, "Old Peak guide should name the authored relay and spring counts");
assert.match(ROOM_PURPOSES[5], /六枚光继.*三级弹簧/, "Old Peak purpose should match the authored mechanic counts");
assert.match(ROOM_ROUTE_LINES[5][0], /六枚光继.*三级弹簧/, "Old Peak safe line should match the authored mechanic counts");
assert.match(ROOM_STYLE_TRIALS[5].goal, /六枚光继.*三级弹簧/, "Old Peak style goal should match the authored mechanic counts");
assert.ok(ROOM_STYLE_TRIALS[2].tech.includes("springApex"), "Gate capstone Style should recognize the taught spring-apex dash");
assert.deepEqual(ROOM_STYLE_TRIALS[5].distinct, { relay: 6, spring: 3 }, "Old Peak Style should count distinct devices");
assert.ok(ROOM_STYLE_TRIALS[5].tech.includes("gatePhaseLanding"), "Old Peak Style should require a landing after breaking the gate");
assert.ok(ROOM_STYLE_TRIALS[5].tech.includes("springApex"), "Old Peak capstone Style should recover the spring-apex dash");
assert.ok(ROOM_STYLE_TRIALS[9].tech.includes("springApex"), "Summit finale Style should synthesize the spring-apex dash");
assert.equal(EXPERT_REQUIREMENT_LABELS.springApex, "弹簧顶点", "spring-apex mastery should have one canonical label");
assert.equal(maps[6][15][2], "P", "Wind Gorge should start from a grounded checkpoint");
assert.equal(maps[6][16].slice(0, 5), "#####", "Wind Gorge checkpoint should keep broad stable support");
assert.equal(maps[8][10].slice(9, 16), "#######", "Echo Rockfield should recover on stable ground after its first wind");
assert.equal(maps[8][10].slice(24, 26), "CC", "Echo Rockfield should restart crumble pressure without blocking the recovery shelf");
assert.equal(maps[8][10].slice(35, 40), "CCCCC", "Echo Rockfield should move its longest crumble commitment into the second screen");
assert.equal((maps[9].join("").match(/C/g) || []).length, 18, "Summit finale should use separated crumble decisions instead of a 25-tile carpet");
assert.equal((maps[9].join("").match(/B/g) || []).length, 3, "Summit finale should keep prism synthesis without stacking redundant opening pickups");
assert.match(ROOM_GUIDES[8], /落稳中层/, "Echo Rockfield guide should explain its recovery beat");
assert.match(ROOM_ROUTE_LINES[8][0], /落稳中层/, "Echo Rockfield safe route should name its recovery beat");
assert.ok(maps.at(-1).some((row) => row.includes("H")), "the summit goal should remain in the final room");
assert.throws(() => {
  maps[0][0] = "";
}, TypeError, "room maps should reject mutation at runtime");

console.log("Room data module check passed: 10 immutable rooms, one grounded left entry per room, 4 chapters and aligned contracts.");
