import assert from "node:assert/strict";
import { createRunState, resetRun } from "../public/modules/runtime/run-state.mjs";
import { createInteractions } from "../public/modules/gameplay/interactions.mjs";
import { createScoring } from "../public/modules/runtime/scoring.mjs";
import { MAX_STAMINA } from "../public/modules/game/player-physics.mjs";
import { FLOW_CHALLENGE_TARGET } from "../public/modules/runtime/tuning.mjs";

const noop = () => {};

{
  const game = createRunState();
  const other = createRunState();
  Object.assign(game, { started: true, echoLessonShown: true, roomIndex: 3, won: true, room: {}, runTime: 20 });
  game.collected.add("r3");
  game.roomMistakes[3]++;
  game.roomTech.spark = true;
  game.relayChainPath.push({});
  assert.deepEqual(other, createRunState(), "new runs must not share mutable fields");
  resetRun(game, { fullRoute: false, assisted: true });
  assert.deepEqual(game, { ...other, started: true, echoLessonShown: true, runStartedAsFullRoute: false, runUsedAssist: true });
  resetRun(game, { fullRoute: true, assisted: false });
  assert.deepEqual(game, { ...other, started: true, echoLessonShown: true });
}

{
  const game = createRunState();
  const point = { x: 8, y: 8, bob: 0, pulse: 0 };
  const entities = {
    lumens: [{ ...point, id: "a" }], updrafts: [], refills: [{ ...point, ready: true }],
    relays: [], prisms: [], checkpoints: [], waypoints: [{ ...point }], anchors: [], springs: []
  };
  game.room = { entities };
  const player = { x: 0, y: 0, w: 16, h: 16, vx: 0, vy: 0, dashes: 1, stamina: MAX_STAMINA };
  const paths = { roomPath: [{ t: 1 }, { t: 2 }], roomPathSampleInterval: 0.05 };
  const events = [];
  let hazard = false;
  let samples = 0;
  const contacts = createInteractions({
    game, player, paths, totalLumens: 12, assistActive: () => false,
    getPlayerBox: () => { samples++; return { ...player }; },
    notices: { showGameTip: noop, setGameStatus: noop }, effects: { burst: noop, glow: noop },
    playSound: noop, movement: { restoreDashCharge: () => { player.dashes = 2; } },
    scoring: { addFlow: (_, reason) => events.push(reason), completeRun: () => ({ drillResult: null }) },
    attempts: { currentRoomLumenSnapshot: () => [...game.collected], die: reason => events.push(reason) },
    physics: { touchingHazard: () => hazard }, beginSummitReveal: () => events.push("finish")
  });
  const tick = () => contacts.updateEntities(1 / 120, { x: 0, y: 0 });
  game.roomTime = 2;
  tick();
  assert.equal(samples, 1);
  assert.equal(player.dashes, 2);
  assert.equal(entities.refills[0].ready, true, "pickup replenishes before a refill can be spent");
  assert.deepEqual(player.respawnLumens, ["a"]);
  assert.deepEqual(paths.campReplay.points, [{ t: 1 }]);
  game.roomTime = 3;
  player.dashes--;
  tick();
  tick();
  assert.equal(player.respawnRoomTime, 2, "standing on a camp must not advance the rollback point");
  assert.deepEqual(paths.campReplay.points, [{ t: 1 }]);
  assert.equal(entities.refills[0].ready, false);
  assert.deepEqual(events, ["lumen", "refill"]);
  hazard = true;
  tick();
  entities.goal = point;
  tick();
  assert.deepEqual(events.slice(2), ["spike", "finish"], "a finish and death cannot settle on the same tick");
}

// Challenge reconciliation must see the final pickup and summit Flow before persistence.
for (const fullRoute of [true, false]) {
  const game = createRunState();
  game.runStartedAsFullRoute = fullRoute;
  game.runRoomTimes.fill(5);
  game.roomIndex = game.runRoomTimes.length - 1;
  game.roomTime = 5;
  game.runTime = 50;
  game.flowScore = FLOW_CHALLENGE_TARGET - 1;
  game.collected = new Set(Array.from({ length: 12 }, (_, i) => i));
  const profile = { summitClears: 0, bestDeathCount: null, bestRelayChain: 0, bestFlowPeak: 0, bestLumenCount: 0, challengeWins: {} };
  const writes = [];
  const records = { bestTime: 0, bestRoomTimes: game.runRoomTimes.slice(), bestFlow: 999, profile };
  const scoring = createScoring({
    game, practice: {}, recordsEligible: () => true, markRoomClear: noop,
    training: { completeDrill: () => null }, notices: { showSplitPopup: noop },
    coach: {
      roomMasteryScore: () => 0, showMasteryPopup: noop,
      challengeBoardItems: () => [
        { id: "flow", done: profile.bestFlowPeak >= FLOW_CHALLENGE_TARGET },
        { id: "lumens", done: profile.bestLumenCount === 12 }
      ]
    },
    progress: { records, refreshProgress: noop, writeBestTime: noop, writeProfile: () => writes.push({ ...profile.challengeWins }) }
  });
  assert.equal(scoring.completeRun().isBest, fullRoute);
  assert.deepEqual(writes, fullRoute ? [{ flow: true, lumens: true }] : []);
  assert.equal(records.bestTime, fullRoute ? 50 : 0);
}

console.log("Gameplay check passed: isolated runs, contact order, camp snapshot, terminal events and record eligibility.");
