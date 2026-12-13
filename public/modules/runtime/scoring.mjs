import {
  fullRunRecordEligibilityData, roomSplitFeedbackData
} from "../ui/presentation.mjs?v=20261213-p346";
import {
  maps, ROOM_TARGETS
} from "../game/room-data.mjs?v=20261213-p346";
import {
  PROFILE_KEY, BEST_TIME_KEY, ROOM_BESTS_KEY
} from "../systems/save-schema.mjs?v=20261213-p346";
import {
  RELAY_CHAIN_TIME, FLOW_DECAY_TIME, FLOW_DECAY_RATE, palette, MAX_ROOM_PATH_POINTS,
  LONG_TERM_CHALLENGES
} from "./tuning.mjs?v=20261213-p346";
import {
  normalizeDeathReason, createRoomTech
} from "./run-state.mjs?v=20261213-p346";
import {
  reconcileChallengeWinsData
} from "../training/state.mjs?v=20261213-p346";

// Room settlement, personal records, combo and run scoring.
export function createScoring({
  game, coach, markRoomClear, practice, training, recordsEligible, progress, notices,
  refreshRoomSelectOptions, effects, player, paths, pathRecorder,
  trackRoomFault, controlState
}) {
  const { records, writeBestTime, refreshProgress, writeProfile, readBestFlow, writeBestFlow, writeRoomBest } = progress;

  function settleRoom() {
    const clearedClean = game.roomAttemptClean;
    const masteryBefore = coach.roomMasteryScore(game.roomIndex);
    const roomResult = recordRoomBest(game.roomIndex);
    markRoomClear(game.roomIndex);
    const drillMode = practice.activeDrill && practice.activeDrill.room === game.roomIndex ? practice.activeDrill.mode : "";
    const drillResult = training.completeDrill(game.roomIndex, clearedClean);
    if (drillResult !== false) {
      coach.showMasteryPopup(game.roomIndex, masteryBefore, clearedClean, drillResult === true ? drillMode : "", roomResult);
    }
    return { drillResult, roomResult };
  }

  function completeRun() {
    const { drillResult } = settleRoom();
    if (drillResult === false) return { isBest: false, drillResult };
    addFlow(120, "summit");
    const fullRunResult = fullRunRecordEligibilityData({
      roomTimes: game.runRoomTimes,
      roomCount: maps.length,
      routeOriginEligible: game.runStartedAsFullRoute,
      recordsEligible: recordsEligible()
    });
    if (fullRunResult.eligible) recordSummitProfile();
    if (fullRunResult.eligible && (records.bestTime <= 0 || game.runTime < records.bestTime)) {
      records.bestTime = game.runTime;
      writeBestTime(records.bestTime);
      return { isBest: true, drillResult, assisted: false, partial: false };
    }
    return {
      isBest: false,
      drillResult,
      assisted: !recordsEligible(),
      partial: !fullRunResult.complete
    };
  }

  function recordSummitProfile() {
    refreshProgress(PROFILE_KEY);
    refreshProgress(BEST_TIME_KEY);
    records.profile.summitClears += 1;
    records.profile.lastClearTime = game.runTime;
    records.profile.lastClearAt = new Date().toISOString();
    if (records.profile.bestDeathCount === null || game.deathCount < records.profile.bestDeathCount) {
      records.profile.bestDeathCount = game.deathCount;
    }
    records.profile.bestRelayChain = Math.max(records.profile.bestRelayChain, game.bestRelayChain);
    records.profile.bestFlowPeak = Math.max(records.profile.bestFlowPeak, Math.floor(game.flowPeak));
    records.profile.bestLumenCount = Math.max(records.profile.bestLumenCount, game.collected.size);
    // Reconcile after the current run best Flow/Lumen values are in place.
    // Previously doing this before the assignments made a newly completed long-term
    // challenge appear one refresh late (especially Flow and full-Lumen runs).
    syncChallengeWins({ persist: false });
    writeProfile(true);
  }

  function scoreRelayChain(relay) {
    if (game.relayChainTimer <= 0) game.relayChainPath.length = 0;
    game.relayChain = game.relayChainTimer > 0 ? game.relayChain + 1 : 1;
    game.relayChainTimer = RELAY_CHAIN_TIME;
    if (relay && Number.isFinite(relay.x) && Number.isFinite(relay.y)) {
      game.relayChainPath.push({ x: relay.x, y: relay.y });
      if (game.relayChainPath.length > 4) game.relayChainPath.splice(0, game.relayChainPath.length - 4);
    }
    game.bestRelayChain = Math.max(game.bestRelayChain, game.relayChain);
    return game.relayChain;
  }

  function updateRelayChain(dt) {
    game.relayChainTimer = Math.max(0, game.relayChainTimer - dt);
    if (game.relayChainTimer <= 0) {
      game.relayChain = 0;
      game.relayChainPath.length = 0;
    }
  }

  function resetRelayChain() {
    game.relayChain = 0;
    game.relayChainTimer = 0;
    game.relayChainPath.length = 0;
  }

  function addFlow(amount) {
    const chainBonus = game.flowTimer > 0 ? 1.18 : 1;
    game.flowScore = Math.min(999, game.flowScore + amount * chainBonus);
    game.flowPeak = Math.max(game.flowPeak, game.flowScore);
    if (recordsEligible() && game.flowPeak > records.bestFlow) records.bestFlow = Math.max(records.bestFlow, readBestFlow());
    if (recordsEligible() && game.flowPeak > records.bestFlow) {
      records.bestFlow = game.flowPeak;
      writeBestFlow(records.bestFlow);
      syncChallengeWins();
    }
    game.flowTimer = FLOW_DECAY_TIME;
  }

  function updateFlow(dt) {
    game.flowTimer = Math.max(0, game.flowTimer - dt);
    if (game.flowTimer <= 0 && game.flowScore > 0) {
      game.flowScore = Math.max(0, game.flowScore - FLOW_DECAY_RATE * dt);
    }
  }

  function breakFlow() {
    game.flowScore = 0;
    game.flowTimer = 0;
  }

  function recordRoomBest(index) {
    refreshProgress(ROOM_BESTS_KEY);
    const current = records.bestRoomTimes[index] || 0;
    const target = ROOM_TARGETS[index] || 0;
    const result = roomSplitFeedbackData({
      elapsed: game.roomTime,
      previousBest: current,
      target,
      eligible: recordsEligible()
    });
    if (!result) return null;
    if (!result.eligible) return result;
    notices.showSplitPopup(index, result);
    if (!result.isNewBest) return result;
    records.bestRoomTimes[index] = game.roomTime;
    saveRoomPath(index);
    writeRoomBest(index, game.roomTime, records.bestRoomPaths[index]);
    refreshRoomSelectOptions();
    addFlow(42, "pb");
    effects.burst(player.x + player.w / 2, player.y + player.h / 2, palette.gold, 14, 210);
    return result;
  }

  function saveRoomPath(index) {
    const path = paths.roomPath.filter((point) => point.room === index);
    const finish = pathRecorder.playerPathPoint();
    if (path.length && path[path.length - 1].t === finish.t) path.pop();
    path.push(finish);
    const samples = path.length >= 2 ? pathRecorder.downsamplePath(path, MAX_ROOM_PATH_POINTS) : [];
    records.bestRoomPaths[index] = samples.map((point) => ({
      x: Math.round(point.x * 10) / 10,
      y: Math.round(point.y * 10) / 10,
      dash: Boolean(point.dash),
      spark: Boolean(point.spark),
      over: Boolean(point.over),
      t: Math.round((Number(point.t) || 0) * 1000) / 1000
    }));
  }

  function registerDeath(reason) {
    const normalized = normalizeDeathReason(reason);
    if (practice.activeFeelFixture) delete practice.activeFeelFixture.delay;
    game.deathCount += 1;
    game.deathReasons[normalized] = (game.deathReasons[normalized] || 0) + 1;
    game.lastDeathReason = normalized;
    trackRoomFault(normalized);
    return normalized;
  }

  function resetRoomTech() {
    if (practice.activeFeelFixture) controlState.lastAimTimer = 0;
    game.roomTech = createRoomTech();
  }

  function markRoomTech(key) {
    if (game.roomTech[key] !== undefined) game.roomTech[key] = true;
  }

  function syncChallengeWins({ persist = true } = {}) {
    const reconciled = reconcileChallengeWinsData(
      records.profile.challengeWins,
      coach.challengeBoardItems(),
      LONG_TERM_CHALLENGES.map((challenge) => challenge.id)
    );
    if (!reconciled.changed) return false;
    records.profile.challengeWins = reconciled.challengeWins;
    if (persist) writeProfile();
    return true;
  }

  return {
    syncChallengeWins, resetRoomTech, resetRelayChain, updateRelayChain, markRoomTech,
    addFlow, scoreRelayChain, completeRun, settleRoom, registerDeath, breakFlow, updateFlow
  };
}
