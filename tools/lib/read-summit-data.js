"use strict";

const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..", "..");
const rooms = require("../../public/modules/game/room-data.mjs");
const defaultSnapshotPath = path.join(root, "data", "rooms.generated.json");

function buildRoomDataSnapshot() {
  const { maps } = rooms;
  return {
    generatedFrom: "public/modules/game/room-data.mjs",
    generatedBy: "tools/export-room-data.js",
    note: "Generated validation snapshot; rooms and training fixtures share room-data.mjs.",
    roomCount: maps.length,
    roomTargets: rooms.ROOM_TARGETS,
    roomNames: rooms.ROOM_NAMES,
    roomTiers: rooms.ROOM_TIERS,
    chapterSurfaceKinds: rooms.CHAPTER_SURFACE_KINDS,
    roomLandmarks: rooms.ROOM_LANDMARKS,
    roomSkills: rooms.ROOM_SKILLS,
    skillLabels: rooms.SKILL_LABELS,
    mechanicFirstTouchCues: rooms.MECHANIC_FIRST_TOUCH_CUES,
    roomLightSteps: rooms.ROOM_LIGHT_STEPS,
    roomGuides: rooms.ROOM_GUIDES,
    roomPurposes: rooms.ROOM_PURPOSES,
    roomRouteLines: rooms.ROOM_ROUTE_LINES,
    roomStyleTrials: rooms.ROOM_STYLE_TRIALS,
    expertRequirements: rooms.EXPERT_REQUIREMENTS,
    expertRequirementLabels: rooms.EXPERT_REQUIREMENT_LABELS,
    routeContracts: rooms.ROUTE_CONTRACTS,
    feelReplayFixtures: rooms.FEEL_REPLAY_FIXTURES,
    maps
  };
}

function loadRoomDataSnapshot() {
  return JSON.parse(fs.readFileSync(defaultSnapshotPath, "utf8"));
}

function normalizeSnapshot(value) {
  return JSON.stringify(value, null, 2) + "\n";
}

module.exports = {
  root,
  defaultSnapshotPath,
  buildRoomDataSnapshot,
  loadRoomDataSnapshot,
  normalizeSnapshot
};
