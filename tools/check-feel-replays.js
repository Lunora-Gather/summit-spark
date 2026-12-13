#!/usr/bin/env node
"use strict";

const tuning = require("../public/modules/runtime/tuning.mjs");
const errors = [];

const { FEEL_REPLAY_FIXTURES: fixtures, ROUTE_CONTRACTS: routeContracts } = require("../public/modules/game/room-data.mjs");
const { SOUND_PRESETS } = require("../public/modules/game/audio-cues.mjs");
const { matchesFeelAction } = require("../public/modules/training/state.mjs");

const requiredIds = ["jump-buffer", "coyote-jump", "wall-grace", "aim-memory-dash", "spark-hop", "wall-spark", "prism-spark"];
const allowedExpected = new Set(["jump", "wall", "dash", "spark", "wallSpark", "prismSpark"]);
const requiredWindows = {
  JUMP_BUFFER_TIME: [0.09, 0.14],
  COYOTE_TIME: [0.08, 0.13],
  WALL_COYOTE_TIME: [0.08, 0.13],
  DASH_AIM_MEMORY: [0.06, 0.11],
  SPARK_HOP_WINDOW: [0.085, 0.13]
};

for (const id of requiredIds) {
  if (!fixtures.some((fixture) => fixture.id === id)) errors.push("missing feel replay fixture " + id);
}

for (const [name, [min, max]] of Object.entries(requiredWindows)) {
  const value = tuning[name];
  if (!Number.isFinite(value)) errors.push("missing feel constant " + name);
  else if (value < min || value > max) errors.push(name + " should stay within " + min + "-" + max + ", found " + value);
}

fixtures.forEach((fixture) => {
  if (!fixture || typeof fixture !== "object") {
    errors.push("feel fixture must be an object");
    return;
  }
  if (typeof fixture.id !== "string" || fixture.id.length < 3) errors.push("feel fixture needs id");
  if (!Number.isInteger(fixture.room) || fixture.room < 1 || fixture.room > 10) errors.push("feel fixture " + fixture.id + " has invalid room");
  if (!requiredWindows[fixture.window]) errors.push("feel fixture " + fixture.id + " has unknown window " + fixture.window);
  if (!(Number(fixture.maxDelay) > 0)) errors.push("feel fixture " + fixture.id + " needs maxDelay");
  if (!Array.isArray(fixture.expected) || fixture.expected.length === 0) errors.push("feel fixture " + fixture.id + " needs expected actions");
  for (const action of Array.isArray(fixture.expected) ? fixture.expected : []) {
    const matches = (delay) => matchesFeelAction(fixture, fixture.window, action, delay);
    if (!matches(fixture.maxDelay) || matches(fixture.maxDelay + 0.001) || matches(-0.001)
      || matchesFeelAction(fixture, fixture.window, "wrong", 0)) {
      errors.push("feel action deadline failed for " + fixture.id);
    }
    if (!allowedExpected.has(action)) errors.push("feel fixture " + fixture.id + " has unknown expected action " + action);
  }
});

for (const name of ["WALL_SPARK_X_MULT", "PRISM_SPARK_MULT"]) {
  if (!(tuning[name] > 1)) errors.push(name + " must boost the basic Spark hop");
}
for (const action of new Set(fixtures.flatMap(fixture => fixture.expected))) {
  if (!SOUND_PRESETS[action]?.length) errors.push("missing action sound for " + action);
}

if (routeContracts.length < 3) errors.push("route contracts should include at least three training routes");
routeContracts.forEach((contract) => {
  if (!contract.id || !contract.label || !contract.goal) errors.push("route contract missing id/label/goal");
  if (!Array.isArray(contract.steps) || contract.steps.length !== 3) errors.push("route contract " + contract.id + " should have exactly three steps");
  (contract.steps || []).forEach((step) => {
    if (!Number.isInteger(step.index) || step.index < 0 || step.index >= 10) errors.push("route contract " + contract.id + " has invalid room index");
    if (!["clean", "pace", "style", "expert"].includes(step.mode)) errors.push("route contract " + contract.id + " has invalid mode " + step.mode);
  });
});

if (errors.length > 0) {
  console.error("Feel replay check failed:");
  for (const error of errors) console.error("- " + error);
  process.exit(1);
}

console.log("Feel replay check passed: " + fixtures.length + " fixtures, " + routeContracts.length + " route contracts.");
