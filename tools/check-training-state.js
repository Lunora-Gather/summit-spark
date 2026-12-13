#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const { createPracticeState, createTraining } = require("../public/modules/training/drills.mjs");
const { TRAINING_TRANSITIONS, createDrillData } = require("../public/modules/training/state.mjs");
const { ROOM_TARGETS, maps } = require("../public/modules/game/room-data.mjs");
const schema = require("../public/modules/systems/save-schema.mjs");

assert.deepEqual([schema.SETTINGS_SCHEMA_VERSION, schema.PROFILE_SCHEMA_VERSION, schema.ROOM_FOCUS_SCHEMA_VERSION], [4, 3, 2]);
assert.ok(Object.isFrozen(TRAINING_TRANSITIONS));
const noop = () => {};

function session() {
  const practice = createPracticeState();
  const lifecycle = { unavailable: false };
  const starts = [];
  const cues = {};
  const training = createTraining({
    lifecycle, practice, cues, game: { roomTime: 1 },
    coach: {
      resolveDrillMode: (_, mode) => mode,
      drillPresentation: () => ({ objective: "target" }),
      routeLineCore: () => "next", armRouteCue: noop
    },
    notices: { clearFocusPopup: noop, setGameStatus: noop, showGameTip: noop },
    jumpToRoom(index, options) {
      training.applyTrainingTransition("jumpRoom", options);
      starts.push(index);
    },
    recordsEligible: () => true, trackDrillStart: noop, playSound: noop,
    focusGame: noop, updatePracticeCoach: noop
  });
  return { training, practice, lifecycle, starts, cues };
}

for (const name of ["hardReset", "jumpRoom"]) {
  assert.ok(Object.isFrozen(TRAINING_TRANSITIONS[name]));
  const reason = name === "hardReset" ? ["重开路线", "重开中断"] : ["跳房中断", "跳房中断"];
  for (const keep of [false, true]) {
    const { training, practice } = session();
    assert.equal(training.startRouteContract("stable"), true);
    practice.activeChallenge = { id: "flow" };
    const before = structuredClone(practice);
    training.applyTrainingTransition(name, { keepRoute: keep, keepChallenge: keep, keepDrill: keep });
    if (keep) assert.deepEqual(practice, before);
    else {
      assert.equal(practice.activeChallenge, null);
      assert.equal(practice.activeDrill, null);
      assert.equal(practice.activeRouteContract, null);
      assert.ok(practice.lastRouteContractResult.detail.startsWith(reason[0]));
    }
    assert.equal(training.startFeelFixture("aim-memory-dash"), true);
    training.applyTrainingTransition(name, { keepFeel: keep });
    assert.equal(practice.activeDrill, null);
    if (keep) assert.equal(practice.activeFeelFixture.id, "aim-memory-dash");
    else {
      assert.equal(practice.activeFeelFixture, null);
      assert.ok(practice.lastFeelFixtureResult.detail.startsWith(reason[1]));
    }
  }
}

{
  const { training, practice, lifecycle, starts, cues } = session();
  assert.equal(training.startRouteContract("stable", 1), true);
  const before = structuredClone({ practice, starts, cues });
  for (const index of [-1, 1.5, maps.length, NaN]) assert.equal(training.startRoomDrill(index), false);
  assert.equal(training.startRouteContract("missing"), false);
  assert.equal(training.startFeelFixture("missing"), false);
  lifecycle.unavailable = true;
  assert.equal(training.startRoomDrill(0), false);
  assert.equal(training.startRouteContract("tempo"), false);
  assert.equal(training.resumeRouteContract("summit"), false);
  assert.equal(training.startFeelFixture("aim-memory-dash"), false);
  assert.deepEqual({ practice, starts, cues }, before, "rejected launches must leave current training intact");
  lifecycle.unavailable = false;
  assert.equal(training.completeDrill(4, false), false);
  assert.deepEqual(starts, [4, 4]);
  assert.equal(practice.activeRouteContract.step, 1);
  assert.equal(training.startFeelFixture("aim-memory-dash"), true);
  assert.match(practice.lastRouteContractResult.detail, /^改练中断/);
  assert.deepEqual(practice.activeDrill, createDrillData(1, "pace", "target", ROOM_TARGETS[1]));
  assert.equal(training.completeDrill(1, true), false);
  assert.equal(practice.activeFeelFixture.id, "aim-memory-dash");
  assert.match(practice.activeDrill.retryReason, /动作未命中/);
  assert.equal(training.resumeRouteContract("stable"), true);
  assert.match(practice.lastFeelFixtureResult.detail, /^改练中断/);
  assert.equal(practice.activeRouteContract.step, 1);
  assert.deepEqual(starts, [4, 4, 1, 1, 4]);
}

// Keep the small set of cross-module wiring checks separate from state behavior.
const fs = require("node:fs");
const read = file => fs.readFileSync(require.resolve("../public/" + file), "utf8");
const entry = read("summit-spark.js");
for (const name of ["hardReset", "jumpRoom"]) assert.ok(entry.includes(`training.applyTrainingTransition("${name}"`));
assert.match(entry, /function resumeRecommendedTraining\(\)[\s\S]*?clearTransientTrainingResults\(\);\s+training\.startRoomDrill/);
assert.match(entry, /function markRoomClear\(index\)[^]*?recordRoomClearData\(entry, clean\)[^]*?scoring\.syncChallengeWins\(\)/);
assert.match(entry, /function trackDrillClear\([^]*?recordDrillClearData\(entry, clean, mode\)[^]*?scoring\.syncChallengeWins\(\)/);
assert.doesNotMatch(read("modules/ui/practice.mjs"), /writeProfile\(/);
assert.doesNotMatch(read("modules/training/coaching.mjs"), /writeProfile\(|profile\.challengeWins\s*=/);
console.log("Training state check passed: transitions, blocked starts, route resume, retry, Feel and schema versions.");
