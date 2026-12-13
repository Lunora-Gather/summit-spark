import {
  GAME_TIP_TIME, VIEW_COLS
} from "../runtime/tuning.mjs?v=20261213-p346";
import {
  ROUTE_CONTRACTS, maps
} from "../game/room-data.mjs?v=20261213-p346";
import {
  challengeProgressSummaryData, feedbackDiagnosticsData, feedbackTemplateTextData, drillModeLabel
} from "./presentation.mjs?v=20261213-p346";
import {
  SETTINGS_KEY, PROFILE_KEY, ROOM_FOCUS_KEY, ROOM_BESTS_KEY, ROOM_PATHS_KEY
} from "../systems/save-schema.mjs?v=20261213-p346";
import {
  chapterIndexForRoom
} from "../runtime/run-state.mjs?v=20261213-p346";

// Build opt-in local diagnostic and feedback exports.
export function createDiagnostics({
  notices, training, practice, coach, settings, game, roomWorldWidth, view, lifecycle, summary,
  recordsEligible, records, devices, copyTextWithDownloadFallback, playSound
}) {
  const feedbackTypeSelect = document.getElementById("feedbackType");
  const feedbackNoteInput = document.getElementById("feedbackNote");
  const diagnosticsButton = document.getElementById("diagnosticsButton");
  const feedbackTemplateButton = document.getElementById("feedbackTemplateButton");
  diagnosticsButton?.addEventListener("click", () => {
    copyDiagnosticsSnapshot().catch(() => {
      notices.setGameStatus("诊断导出失败，可继续游玩");
      notices.showGameTip("诊断导出失败", "不影响训练数据，请稍后重试", "death", GAME_TIP_TIME, 3);
    });
  });
  feedbackTemplateButton?.addEventListener("click", () => {
    copyFeedbackTemplate().catch(() => {
      notices.setGameStatus("反馈模板导出失败，可继续游玩");
      notices.showGameTip("反馈模板导出失败", "可先复制诊断 JSON，再补充复现步骤", "death", GAME_TIP_TIME, 3);
    });
  });

  function storagePresence(key) {
    try {
      return localStorage.getItem(key) === null ? "empty" : "present";
    } catch {
      return "blocked";
    }
  }

  function activeRouteDiagnostics() {
    const data = training.activeRouteContractData();
    if (!data) return null;
    return {
      id: data.contract.id,
      label: data.contract.label,
      step: data.stepIndex + 1,
      total: data.total,
      room: data.step.index + 1,
      mode: data.step.mode
    };
  }

  function lastRouteDiagnostics() {
    if (!practice.lastRouteContractResult) return null;
    return {
      id: practice.lastRouteContractResult.id,
      done: Boolean(practice.lastRouteContractResult.done),
      step: Number.isInteger(practice.lastRouteContractResult.step) ? practice.lastRouteContractResult.step + 1 : null,
      detail: practice.lastRouteContractResult.detail || ""
    };
  }

  function buildDiagnosticsSnapshot() {
    const challenge = coach.activeChallengeState();
    const chapter = coach.chapterCompletionData();
    const routes = ROUTE_CONTRACTS.map((contract) => ({
      id: contract.id,
      progress: training.routeContractProgress(contract)
    }));
    const challengeSummary = challengeProgressSummaryData(coach.challengeBoardItems());
    const snapshot = {
      schemaVersion: 1,
      build: document.querySelector('meta[name="build-version"]')?.content || "dev",
      capturedAt: new Date().toISOString(),
      privacy: "No user identity, user agent, raw input history, replay path, or secrets.",
      feedback: feedbackDiagnostics(),
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight,
        dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100,
        coarsePointer: window.matchMedia?.("(pointer: coarse)")?.matches || false,
        touchPoints: navigator.maxTouchPoints || 0
      },
      settings: {
        schemaVersion: settings.schemaVersion,
        controlsPreset: settings.controlsPreset,
        grabMode: settings.grabMode,
        gamepadDeadzone: settings.gamepadDeadzone,
        touchSize: settings.touchSize,
        lowPerformance: settings.lowPerformance,
        calmEffects: settings.calmEffects,
        practiceLines: settings.practiceLines,
        assistMode: settings.assistMode,
        audioEnabled: settings.audioEnabled,
        audioVolume: settings.audioVolume
      },
      storage: {
        settings: storagePresence(SETTINGS_KEY),
        profile: storagePresence(PROFILE_KEY),
        roomFocus: storagePresence(ROOM_FOCUS_KEY),
        roomBests: storagePresence(ROOM_BESTS_KEY),
        roomPaths: storagePresence(ROOM_PATHS_KEY)
      },
      gamepad: gamepadDiagnostics(),
      run: {
        started: game.started,
        won: game.won,
        room: game.roomIndex + 1,
        roomColumns: game.room?.cols || VIEW_COLS,
        worldWidth: roomWorldWidth(),
        cameraX: Math.round(game.cameraX * 10) / 10,
        chapter: chapterIndexForRoom(game.roomIndex) + 1,
        chapterTransition: game.chapterTransitionTicks > 0,
        summitReveal: game.summitRevealTimer > 0,
        deaths: game.deathCount,
        runtimeRecoveries: view.runtimeRecoveryCount,
        frameFaults: lifecycle.faultCount,
        canvasContextLost: lifecycle.contextLost,
        runTime: Math.round(game.runTime * 100) / 100,
        roomTime: Math.round(game.roomTime * 100) / 100,
        roomTimes: game.runRoomTimes.map((seconds) => Math.round(seconds * 100) / 100),
        roomMistakes: game.roomMistakes.slice(),
        chapterSplits: summary.runChapterSplits().map((chapter) => ({
          chapter: chapter.index + 1,
          seconds: Math.round(chapter.seconds * 100) / 100,
          mistakes: chapter.mistakes,
          visited: chapter.visited,
          rooms: chapter.rooms
        })),
        flowPeak: Math.floor(game.flowPeak),
        recordsEligible: recordsEligible(),
        activeDrill: practice.activeDrill ? { room: practice.activeDrill.room + 1, mode: practice.activeDrill.mode } : null,
        activeChallenge: challenge ? { id: challenge.id, status: challenge.status, progress: challenge.progress } : null,
        activeRoute: activeRouteDiagnostics(),
        activeFeel: practice.activeFeelFixture ? { id: practice.activeFeelFixture.id, room: practice.activeFeelFixture.room + 1, mode: practice.activeFeelFixture.mode } : null,
        lastRoute: lastRouteDiagnostics(),
        lastFeel: practice.lastFeelFixtureResult ? { id: practice.lastFeelFixtureResult.id, done: Boolean(practice.lastFeelFixtureResult.done), detail: practice.lastFeelFixtureResult.detail || "" } : null
      },
      progress: {
        chapterPercent: chapter.percent,
        clearedRooms: chapter.clear,
        cleanRooms: chapter.clean,
        sRooms: chapter.pace,
        styleRooms: chapter.style,
        expertRooms: chapter.expert,
        contractWins: coach.contractWinCount(),
        challengeWins: challengeSummary.wins,
        summitClears: records.profile.summitClears || 0,
        bestDeathCount: records.profile.bestDeathCount,
        bestFlow: Math.floor(Math.max(records.bestFlow, records.profile.bestFlowPeak || 0)),
        routeContracts: routes
      }
    };
    window.__summitLastDiagnostics = snapshot;
    return snapshot;
  }

  function feedbackDiagnostics() {
    return feedbackDiagnosticsData({
      type: feedbackTypeSelect?.value,
      note: feedbackNoteInput?.value
    });
  }

  function gamepadDiagnostics() {
    return {
      supported: devices.status.supported,
      connected: devices.status.connected,
      count: devices.status.count,
      standardMapping: devices.status.standardMapping,
      deadzone: settings.gamepadDeadzone,
      axisX: devices.status.axisX,
      axisY: devices.status.axisY,
      axisMagnitude: devices.status.axisMagnitude,
      driftRisk: devices.status.driftRisk,
      activeActions: devices.status.activeActions.slice(0, 4)
    };
  }

  function buildFeedbackTemplate(snapshot = buildDiagnosticsSnapshot()) {
    return feedbackTemplateTextData({
      snapshot,
      roomTotal: maps.length,
      activeDrillModeLabel: snapshot.run?.activeDrill ? drillModeLabel(snapshot.run.activeDrill.mode) : ""
    });
  }

  async function copyDiagnosticsSnapshot() {
    const snapshot = buildDiagnosticsSnapshot();
    const text = JSON.stringify(snapshot, null, 2);
    const filename = `summit-spark-diagnostics-${snapshot.build || "dev"}.json`;
    const copied = await copyTextWithDownloadFallback(text, filename, "application/json");
    const verb = copied ? "已复制" : "已下载";
    notices.setGameStatus(`诊断${verb}，可贴到反馈`);
    playSound("ui", 0.72);
  }

  async function copyFeedbackTemplate() {
    const snapshot = buildDiagnosticsSnapshot();
    const text = buildFeedbackTemplate(snapshot);
    window.__summitLastFeedbackTemplate = text;
    const copied = await copyTextWithDownloadFallback(text, `summit-spark-feedback-${snapshot.build || "dev"}.txt`);
    const verb = copied ? "已复制" : "已下载";
    notices.setGameStatus(`反馈模板${verb}`);
    playSound("ui", 0.68);
  }

}
