import {
  chapterIndexForRoom, deathReasonLabel
} from "./run-state.mjs?v=20261213-p345";
import {
  startRoomPlayer, resetPlayerMotion
} from "../game/room-runtime.mjs?v=20261213-p345";
import {
  MAX_STAMINA, TILE
} from "../game/player-physics.mjs?v=20261213-p345";
import {
  nearestSafePositionData
} from "../game/world-model.mjs?v=20261213-p345";
import {
  CHAPTER_TRANSITION_TIME, FIXED_PHYSICS_STEP, ROUTE_CUE_TIME, palette, RESPAWN_SAFE_RADIUS, W,
  DEATH_RETRY_TIME, DEATH_HITSTOP, JUMP_BUFFER_TIME, DASH_BUFFER_TIME, RESPAWN_RECOVERY_TIME
} from "./tuning.mjs?v=20261213-p345";
import {
  chapterEntryCueData
} from "../game/audio-cues.mjs?v=20261213-p345";
import {
  maps
} from "../game/room-data.mjs?v=20261213-p345";
import {
  chapterTransitionResultData
} from "../ui/presentation.mjs?v=20261213-p345";
import {
  hasInputBuffer
} from "../systems/input.mjs?v=20261213-p345";
import {
  resetRoomLumenProgressData, roomLumenCheckpointData, restoreRoomLumenCheckpointData
} from "../game/lumen-progress.mjs?v=20261213-p345";

// Room crossings, checkpoint recovery and explicit retries.
export function createAttempts({
  controlState, player, clearGrabToggle, game, parseRoom, scoring, rooms, assistActive,
  snapCameraToPlayer, resetActionVisuals, triggerActionVisual, roomIntroDuration, cues, physics, view,
  audio, notices, effects, roomWorldWidth, clampCamera, cameraSideCrop, coach, pathRecorder, practice,
  training, practicePanel, playSound, paths, restorePlayableFocus, restartControlHint,
  gameplayInputSource, hud, settings
}) {
  function resetSpawnControls() {
    controlState.lastAimX = player.facing;
    controlState.lastAimY = 0;
    controlState.lastAimTimer = 0;
    clearGrabToggle();
  }

  function resetToStart(index) {
    game.roomStartedAtEntry = true;
    game.chapterTransitionChapter = chapterIndexForRoom(index);
    game.roomIndex = index;
    game.room = parseRoom(game.roomIndex);
    scoring.resetRoomTech();
    startRoomPlayer(player, index, rooms.entry(index), MAX_STAMINA, assistActive());
    snapCameraToPlayer();
    resetSpawnControls();
    game.timingInputReady = false;
    game.respawnRecoveryTimer = 0;
    resetActionVisuals();
    triggerActionVisual("spawn", 0.32);
    game.openingGuideActive = false;
    game.roomIntroTimer = roomIntroDuration(index);
    cues.routeCueTimer = 0;
    cues.routeCueReason = "";
  }

  function unstuckFromSolids(maxRadius = TILE * 2, options = {}) {
    const avoidHazards = options.avoidHazards === true;
    const recovery = nearestSafePositionData({
      x: player.x,
      y: player.y,
      maxRadius,
      isBlocked: (x, y) => {
        const box = { x, y, w: player.w, h: player.h };
        return physics.collidesSolid(game.room, box) || (avoidHazards && physics.touchingHazard(game.room, chapterIndexForRoom(game.roomIndex), box));
      }
    });
    if (!recovery) return null;
    player.x = recovery.x;
    player.y = recovery.y;
    if (recovery.recovered) {
      player.vx = 0;
      player.vy = 0;
    }
    return recovery;
  }

  function beginChapterEntry(room, fromChapter = -1) {
    game.chapterTransitionChapter = chapterIndexForRoom(room);
    game.chapterTransitionFromChapter = Number.isInteger(fromChapter) && fromChapter !== game.chapterTransitionChapter
      ? fromChapter
      : -1;
    game.chapterTransitionFromResult = game.chapterTransitionFromChapter >= 0
      ? chapterResultForTransition(game.chapterTransitionFromChapter)
      : null;
    const duration = view.prefersReducedMotion
      ? game.chapterTransitionFromChapter >= 0 ? 1.2 : 0.9
      : CHAPTER_TRANSITION_TIME;
    game.chapterTransitionLength = Math.round(duration / FIXED_PHYSICS_STEP);
    game.chapterTransitionTicks = game.chapterTransitionLength;
    audio.resetAmbient(duration * 0.58);
    audio.playScheduledCue(chapterEntryCueData(game.chapterTransitionChapter, game.chapterTransitionFromChapter), 0.82);
  }

  function beginChapterTransition(fromRoom, toRoom) {
    const fromChapter = chapterIndexForRoom(fromRoom);
    const toChapter = chapterIndexForRoom(toRoom);
    if (toChapter === fromChapter) return;
    // This climb has already introduced the country on the other side of the pass.
    if (toChapter <= game.chapterTransitionChapter) {
      audio.resetAmbient();
      return;
    }
    beginChapterEntry(toRoom, fromChapter);
  }

  function chapterResultForTransition(chapterIndex) {
    const roomIndexes = maps
      .map((_, index) => index)
      .filter((index) => chapterIndexForRoom(index) === chapterIndex);
    return chapterTransitionResultData({
      roomIndexes,
      roomTimes: game.runRoomTimes,
      roomMistakes: game.roomMistakes
    });
  }

  function resetCrossingEffects() {
    notices.clearGameTip("lumen");
    effects.particles.length = 0;
    effects.ghosts.length = 0;
    effects.lightTrails.length = 0;
    effects.shards.length = 0;
  }

  function resolveRoomTransition() {
    if (player.x > roomWorldWidth() + 3 && game.roomIndex < maps.length - 1) {
      const clearedRoom = game.roomIndex;
      cues.entryBestGain = 0;
      if (game.roomStartedAtEntry) {
        const { drillResult, roomResult } = scoring.settleRoom();
        if (drillResult === false) return true;
        if (roomResult?.kind === "pb") cues.entryBestGain = -roomResult.delta;
        scoring.addFlow(26, "split");
      }
      game.roomStartedAtEntry = true;
      game.roomIndex += 1;
      beginChapterTransition(clearedRoom, game.roomIndex);
      game.roomAttemptClean = true;
      game.room = parseRoom(game.roomIndex);
      scoring.resetRoomTech();
      const entrySpawn = rooms.entry(game.roomIndex);
      player.x = -player.w + 4;
      player.y = entrySpawn.y;
      resetCrossingEffects();
      game.cameraX = clampCamera(-cameraSideCrop());
      game.cameraTargetX = game.cameraX;
      game.roomTime = 0;
      game.timingArmed = true;
      game.timingInputReady = true;
      game.roomIntroTimer = roomIntroDuration(game.roomIndex);
      coach.armRouteCue("下一房", null, ROUTE_CUE_TIME);
      player.respawnRoom = game.roomIndex;
      player.respawnX = entrySpawn.x;
      player.respawnY = entrySpawn.y;
      player.respawnRoomTime = 0;
      player.respawnLumens = [];
      game.echoAnchor = null;
      game.recallPulseTimer = 0;
      player.springLaunchTimer = 0;
      pathRecorder.clearRecentPath();
      pathRecorder.clearRoomPath();
      effects.burst(28, player.y + player.h / 2, palette.cyan, 10, 170);
    }
    if (player.x < -player.w - 3 && game.roomIndex > 0) {
      const returnedFromRoom = game.roomIndex;
      cues.entryBestGain = 0;
      const backtrackedDrill = practice.activeDrill && practice.activeDrill.room === returnedFromRoom
        ? { ...practice.activeDrill }
        : null;
      if (backtrackedDrill) {
        if (training.routeContractMatchesDrill(backtrackedDrill)) {
          training.cancelActiveRouteContract("回退离开房间");
        }
        if (training.feelFixtureMatchesDrill(backtrackedDrill)) {
          training.cancelActiveFeelFixture("回退离开房间");
        }
        practice.activeDrill = null;
        notices.clearFocusPopup();
        practicePanel.updatePracticeCoach();
        notices.setGameStatus("已回退 · 本房 Drill 已暂停");
      }
      game.roomIndex -= 1;
      beginChapterTransition(returnedFromRoom, game.roomIndex);
      game.room = parseRoom(game.roomIndex);
      scoring.resetRoomTech();
      const incomingFeet = player.y + player.h;
      const landing = game.room.exits.reduce((best, shelf) =>
        !best || Math.abs(incomingFeet - shelf.y * TILE) < Math.abs(incomingFeet - best.y * TILE) ? shelf : best, null);
      const returnSpawn = landing
        ? { x: (landing.x + 1) * TILE - player.w / 2, y: landing.y * TILE - player.h }
        : rooms.entry(game.roomIndex);
      player.x = returnSpawn.x;
      player.y = returnSpawn.y;
      unstuckFromSolids(RESPAWN_SAFE_RADIUS, { avoidHazards: true });
      resetCrossingEffects();
      game.cameraX = clampCamera(roomWorldWidth() - W + cameraSideCrop());
      game.cameraTargetX = game.cameraX;
      game.roomTime = 0;
      game.timingArmed = true;
      game.timingInputReady = true;
      game.roomIntroTimer = roomIntroDuration(game.roomIndex);
      coach.armRouteCue("回看", null, ROUTE_CUE_TIME);
      // Returning to the exit shelf preserves banked rewards. A scored split
      // starts at the entrance, including an explicit whole-room restart.
      game.roomStartedAtEntry = false;
      if (!backtrackedDrill) notices.setGameStatus(`回看 R${game.roomIndex + 1} · 从房间起点重开可重新计分`);
      game.roomAttemptClean = true;
      player.respawnRoom = game.roomIndex;
      player.respawnX = player.x;
      player.respawnY = player.y;
      player.respawnRoomTime = 0;
      // The room's Lumens were already carried across the forward boundary.
      // Re-entering from the right must keep that validated snapshot so a
      // later death cannot erase rewards that were already banked.
      player.respawnLumens = currentRoomLumenSnapshot();
      game.echoAnchor = null;
      game.recallPulseTimer = 0;
      player.springLaunchTimer = 0;
      pathRecorder.clearRecentPath();
      pathRecorder.clearRoomPath();
      effects.burst(roomWorldWidth() - 28, player.y + player.h / 2, palette.cyan, 10, 170);
    }
  }

  function die(reason = "fall") {
    if (player.deadTimer > 0 || game.won) return;
    const deathReason = scoring.registerDeath(reason);
    notices.setGameStatus(`${deathReasonLabel(deathReason)} · R${game.roomIndex + 1}，自动复位`);
    pathRecorder.clearRecentPath();
    notices.clearFocusPopup();
    scoring.resetRelayChain();
    scoring.breakFlow();
    notices.clearSplitPopup();
    player.deadTimer = DEATH_RETRY_TIME;
    game.hitStopTimer = Math.max(game.hitStopTimer, DEATH_HITSTOP);
    triggerActionVisual("death", 0.28);
    playSound(reason === "crumble" ? "crumble" : "death");
    effects.shake(0.2, 6.4);
    effects.burst(player.x + player.w / 2, player.y + player.h / 2, palette.hot, 16, 310);
    player.vx = 0;
    player.vy = 0;
    player.springLaunchTimer = 0;
  }

  function respawn(options = {}) {
    game.roomIndex = player.respawnRoom;
    resetCurrentRoomLumenAttempt();
    restoreRespawnLumenSnapshot();
    game.room = parseRoom(game.roomIndex);
    scoring.resetRoomTech();
    player.x = player.respawnX;
    player.y = player.respawnY;
    let spawnRecovery = unstuckFromSolids(RESPAWN_SAFE_RADIUS, { avoidHazards: true });
    if (!spawnRecovery) {
      const entrySpawn = rooms.entry(game.roomIndex);
      player.x = entrySpawn.x;
      player.y = entrySpawn.y;
      spawnRecovery = unstuckFromSolids(RESPAWN_SAFE_RADIUS, { avoidHazards: true });
    }
    player.respawnX = player.x;
    player.respawnY = player.y;
    resetPlayerMotion(player, MAX_STAMINA, assistActive(), {
      facing: player.facing,
      jumpBuffer: options.preserveInputBuffers && hasInputBuffer(player, "jump") ? JUMP_BUFFER_TIME : 0,
      dashBuffer: options.preserveInputBuffers && hasInputBuffer(player, "dash") ? DASH_BUFFER_TIME : 0
    });
    resetSpawnControls();
    snapCameraToPlayer();
    notices.clearSplitPopup();
    notices.clearMasteryPopup();
    game.roomTime = Math.max(0, Number(player.respawnRoomTime) || 0);
    game.timingArmed = false;
    effects.ghosts.length = 0;
    effects.lightTrails.length = 0;
    effects.shards.length = 0;
    pathRecorder.clearRecentPath();
    if (paths.campReplay && game.roomTime > 0) {
      paths.roomPath.splice(0, paths.roomPath.length, ...paths.campReplay.points, pathRecorder.playerPathPoint());
      paths.roomPathSampleInterval = paths.campReplay.interval;
    } else {
      pathRecorder.clearRoomPath();
    }
    scoring.resetRelayChain();
    resetActionVisuals();
    triggerActionVisual("spawn", 0.28);
    cues.routeCueTimer = 0;
    cues.routeCueReason = "";
    game.respawnRecoveryTimer = RESPAWN_RECOVERY_TIME;
    restorePlayableFocus();
    if (options.preserveInputBuffers) {
      notices.setGameStatus(`已恢复 · R${game.roomIndex + 1} · ${restartControlHint(gameplayInputSource())}`);
    }
    effects.burst(player.x + player.w / 2, player.y + player.h / 2, "#f8fbff", 7, 190);
  }

  function resetCurrentRoomLumenAttempt() {
    const reset = resetRoomLumenProgressData(game.collected, game.roomIndex);
    game.collected = reset.collected;
  }

  function currentRoomLumenSnapshot() {
    return roomLumenCheckpointData(game.collected, game.roomIndex, maps[game.roomIndex]);
  }

  function restoreRespawnLumenSnapshot() {
    const saved = Array.isArray(player.respawnLumens) ? player.respawnLumens : [];
    const restored = restoreRoomLumenCheckpointData(game.collected, saved, game.roomIndex, maps[game.roomIndex]);
    game.collected = restored.collected;
    player.respawnLumens = restored.snapshot;
  }

  function quickRetry() {
    if (practice.activeRouteContract?.transitionTime > 0) return;
    if (player.deadTimer <= 0) scoring.registerDeath("retry");
    notices.setGameStatus(`快速重开 · R${game.roomIndex + 1}`);
    notices.clearFocusPopup();
    scoring.resetRelayChain();
    scoring.breakFlow();
    game.hitStopTimer = 0;
    effects.shake(0.08, 3.4);
    respawn();
    hud.updateHud();
  }

  function restartCurrentRoom() {
    if (practice.activeRouteContract?.transitionTime > 0) return;
    game.roomStartedAtEntry = true;
    if (player.deadTimer <= 0) scoring.registerDeath("room");
    game.echoAnchor = null;
    game.recallCooldown = 0;
    game.recallPulseTimer = 0;
    notices.setGameStatus(`房间重开 · R${game.roomIndex + 1}`);
    notices.clearFocusPopup();
    scoring.resetRelayChain();
    scoring.breakFlow();
    resetCurrentRoomLumenAttempt();
    game.room = parseRoom(game.roomIndex);
    scoring.resetRoomTech();
    startRoomPlayer(player, game.roomIndex, rooms.entry(game.roomIndex), MAX_STAMINA, assistActive());
    resetSpawnControls();
    snapCameraToPlayer();
    notices.clearSplitPopup();
    notices.clearMasteryPopup();
    game.roomTime = 0;
    game.timingArmed = false;
    game.hitStopTimer = 0;
    effects.ghosts.length = 0;
    effects.lightTrails.length = 0;
    effects.particles.length = 0;
    effects.shards.length = 0;
    pathRecorder.clearRecentPath();
    pathRecorder.clearRoomPath();
    resetActionVisuals();
    triggerActionVisual("spawn", 0.24);
    cues.routeCueTimer = 0;
    cues.routeCueReason = "";
    game.respawnRecoveryTimer = 0;
    restorePlayableFocus();
    const restartBurstCount = settings.calmEffects ? 7 : 12;
    effects.burst(player.x + player.w / 2, player.y + player.h / 2, "#f8fbff", restartBurstCount, 210);
    hud.updateHud();
  }

  return {
    resetToStart, quickRetry, restartCurrentRoom, beginChapterEntry, respawn, unstuckFromSolids,
    resolveRoomTransition, currentRoomLumenSnapshot, die, chapterResultForTransition
  };
}
