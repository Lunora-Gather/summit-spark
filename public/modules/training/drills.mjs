import {
  trainingTransitionOptionsData, createDrillData, drillSucceededData, createRouteInterruptionResultData, activeRouteContractDataFor,
  routeContractMatchesDrillData, routeContractSummaryTextData, routeContractResumeStepData,
  createRouteContractStateData, advanceRouteContractData, createRouteCompletionResultData,
  feelFixtureModeData, feelFixtureMatchesDrillData, createFeelInterruptionResultData, matchesFeelAction,
  createFeelCompletionResultData
} from "./state.mjs?v=20261213-p345";
import {
  ROOM_TARGETS, ROUTE_CONTRACTS, FEEL_REPLAY_FIXTURES, maps
} from "../game/room-data.mjs?v=20261213-p345";
import {
  routeSlotForMode, drillModeLabel
} from "../ui/presentation.mjs?v=20261213-p345";
import {
  ROUTE_CUE_TIME, FOCUS_POPUP_TIME, GAME_TIP_TIME
} from "../runtime/tuning.mjs?v=20261213-p345";
import {
  formatDelta, formatTime
} from "../core/format.mjs?v=20261213-p345";

export function createPracticeState() {
  return {
    practiceKnownLumens: new Set(),
    activeDrill: null,
    activeChallenge: null,
    activeRouteContract: null,
    lastRouteContractResult: null,
    activeFeelFixture: null,
    lastFeelFixtureResult: null
  };
}

// Drill attempts, route handoffs and feel calibration.
export function createTraining({
  lifecycle, notices, coach, practice, jumpToRoom, trackDrillStart, recordsEligible, cues, game,
  trackDrillClear, playSound, focusGame, updatePracticeCoach
}) {
  function clearTrainingTransitionState(options = {}) {
    if (!options.keepDrill) practice.activeDrill = null;
    if (!options.keepChallenge) practice.activeChallenge = null;
    if (!options.keepRoute) cancelActiveRouteContract(options.routeReason || "路线中断");
    if (!options.keepFeel) cancelActiveFeelFixture(options.feelReason || "校准中断");
  }

  function applyTrainingTransition(name, overrides = {}) {
    clearTrainingTransitionState(trainingTransitionOptionsData(name, overrides));
  }

  function canStartTraining() {
    if (!lifecycle.unavailable) return true;
    notices.setGameStatus("画面正在恢复 · 请稍候");
    return false;
  }

  function startRoomDrill(index, mode = "auto", options = {}) {
    if (!canStartTraining() || !Number.isInteger(index) || index < 0 || index >= maps.length) return false;
    const resolvedMode = coach.resolveDrillMode(index, mode);
    const objective = coach.drillPresentation(index, resolvedMode).objective;
    if (!options.keepRoute) cancelActiveRouteContract("改练中断");
    if (options.feelFixture && practice.activeFeelFixture && practice.activeFeelFixture.id !== options.feelFixture) cancelActiveFeelFixture("改练中断");
    if (!options.keepFeel && !options.feelFixture) cancelActiveFeelFixture("改练中断");
    jumpToRoom(index, {
      keepDrill: true,
      keepRoute: Boolean(options.keepRoute),
      keepFeel: Boolean(options.keepFeel || options.feelFixture),
      chapterEntry: true
    });
    practice.activeDrill = createDrillData(index, resolvedMode, objective, ROOM_TARGETS[index] || 0);
    if (options.feelFixture) practice.activeFeelFixture = { id: options.feelFixture, room: index, mode: resolvedMode };
    coach.armRouteCue("Drill", routeSlotForMode(resolvedMode), ROUTE_CUE_TIME + 1.2);
    trackDrillStart(index, resolvedMode);
    notices.clearFocusPopup();
    notices.setGameStatus(`${drillModeLabel(resolvedMode)} Drill R${index + 1}：${objective}`);
    updatePracticeCoach();
    return true;
  }

  function completeDrill(index, clean) {
    if (!practice.activeDrill || practice.activeDrill.room !== index) return null;
    if (!recordsEligible()) {
      practice.activeDrill = null;
      cancelActiveRouteContract("辅助练习不计合同");
      cancelActiveFeelFixture("辅助练习不计校准");
      cues.focusPopupText = `辅助练习完成 R${index + 1}`;
      cues.focusPopupDetail = "本次不计 PB、挑战或训练合同";
      cues.focusPopupTimer = FOCUS_POPUP_TIME;
      notices.setGameStatus("辅助练习完成 · 未计入训练档案");
      updatePracticeCoach();
      return true;
    }
    if (feelFixtureMatchesDrill(practice.activeDrill) && practice.activeFeelFixture.delay === undefined) {
      const fixture = findFeelFixtureById(practice.activeFeelFixture.id);
      retryFailedDrill({ ...practice.activeDrill }, `动作未命中 · ${fixture.note}`);
      return false;
    }
    const success = drillSucceeded(practice.activeDrill, clean, game.roomTime);
    if (success) {
      const mode = practice.activeDrill.mode;
      trackDrillClear(index, clean, mode);
      const stats = coach.drillContractStats(index, mode);
      cues.focusPopupText = `${clean ? "DRILL 无失误" : "DRILL 通过"} R${index + 1}`;
      cues.focusPopupDetail = `${coach.drillContractStatus(stats)} / ${coach.roomMasteryLevel(coach.roomMasteryScore(index))} ${coach.roomMasteryScore(index)} / ${coach.nextMasteryStepText(index)}`;
      cues.focusPopupTimer = FOCUS_POPUP_TIME;
      coach.armRouteCue("完成", routeSlotForMode(mode), ROUTE_CUE_TIME * 0.72);
      const routeAdvanced = advanceRouteContract(index, mode);
      completeActiveFeelFixture(index, mode, clean, game.roomTime);
      practice.activeDrill = null;
      notices.setGameStatus(`Drill R${index + 1} 完成`);
      updatePracticeCoach();
      if (routeAdvanced) return false;
      return true;
    }
    retryFailedDrill({ ...practice.activeDrill }, drillFailureText(practice.activeDrill, clean, game.roomTime));
    return false;
  }

  function retryFailedDrill(drill, reason) {
    const keepRoute = routeContractMatchesDrill(drill);
    const keepFeel = feelFixtureMatchesDrill(drill);
    if (practice.activeRouteContract && !keepRoute) cancelActiveRouteContract("状态不匹配");
    if (practice.activeFeelFixture && !keepFeel) cancelActiveFeelFixture("状态不匹配");
    jumpToRoom(drill.room, { keepDrill: true, keepRoute, keepFeel });
    practice.activeDrill = { ...drill, retryReason: reason };
    if (keepFeel) delete practice.activeFeelFixture.delay;
    trackDrillStart(drill.room, drill.mode);
    cues.focusPopupText = `${drillModeLabel(drill.mode)} 重练 R${drill.room + 1}`;
    cues.focusPopupDetail = reason;
    cues.focusPopupTimer = FOCUS_POPUP_TIME;
    playSound("ui", 0.8);
    notices.setGameStatus(`${drillModeLabel(drill.mode)} Drill 重练：${reason}`);
    updatePracticeCoach();
  }

  function drillSucceeded(drill, clean, elapsed) {
    return drillSucceededData(drill, {
      clean,
      elapsed,
      styleSucceeded: drill.mode === "style" && styleTrialSucceeded(drill.room, clean, elapsed),
      expertRequirementsMet: drill.mode === "expert" && coach.expertRequirementsMet(drill.room)
    });
  }

  function styleTrialSucceeded(index, clean, elapsed) {
    return !coach.styleAttemptRetryReason(index, clean, elapsed) && !coach.missingStyleRequirements(index).length;
  }

  function drillFailureText(drill, clean, elapsed) {
    const next = `下一次：${coach.routeLineCore(drill.room, drill.mode === "expert" ? 2 : drill.mode === "clean" ? 0 : 1)}`;
    if (drill.mode === "clean") return `本轮有失误 / ${next}`;
    if (drill.mode === "pace") return `慢 ${formatDelta(elapsed - drill.target)} / ${next}`;
    if (drill.mode === "style") {
      const trial = coach.styleTrialForRoom(drill.room);
      const missing = coach.missingStyleRequirements(drill.room);
      const limit = coach.styleTrialTimeLimit(drill.room);
      if (trial.clean && !clean) return `${coach.styleTrialLabel(drill.room)} 要求无失误 / ${next}`;
      if (missing.length) {
        const remaining = missing.map(key => coach.styleRequirementProgress(drill.room, key)).join("、");
        return trial.distinct ? `未完成：${remaining}` : `缺类型动作：${remaining} / ${next}`;
      }
      if (limit > 0 && elapsed > limit) return `慢 ${formatDelta(elapsed - limit)} / ${next}`;
      return coach.styleTrialObjective(drill.room);
    }
    if (drill.mode === "expert") {
      const missing = coach.missingExpertRequirements(drill.room);
      if (!clean) return `Expert 要求无失误 / ${next}`;
      if (drill.target > 0 && elapsed > drill.target) return `慢 ${formatDelta(elapsed - drill.target)} / ${next}`;
      if (missing.length) return `缺高手动作：${missing.map(coach.expertRequirementLabel).join("+")} / ${next}`;
      return clean ? `用时 ${formatTime(elapsed)} / S ${formatTime(drill.target)}` : "Expert 要求 S + 无失误";
    }
    return drill.objective;
  }

  function findRouteContractById(id) {
    return ROUTE_CONTRACTS.find((contract) => contract.id === id) || null;
  }

  function rejectTrainingEntry(label) {
    notices.setGameStatus(`${label} 入口失效，请刷新页面后重试`);
    notices.showGameTip("训练入口失效", "请刷新页面后重新打开设置面板", "death", GAME_TIP_TIME, 3);
    focusGame();
  }

  function routeContractStepLabel(step) {
    return `R${step.index + 1} ${drillModeLabel(step.mode)}`;
  }

  function routeContractProgress(contract) {
    const wins = contract.steps.filter((step) => coach.drillContractStats(step.index, step.mode).wins > 0).length;
    return Math.round((wins / Math.max(1, contract.steps.length)) * 100);
  }

  function cancelActiveRouteContract(reason = "已中断") {
    if (!practice.activeRouteContract) return false;
    const result = createRouteInterruptionResultData(
      practice.activeRouteContract,
      ROUTE_CONTRACTS,
      reason,
      routeContractStepLabel
    );
    practice.lastRouteContractResult = result;
    practice.activeRouteContract = null;
    return true;
  }

  function activeRouteContractData() {
    return activeRouteContractDataFor(practice.activeRouteContract, ROUTE_CONTRACTS);
  }

  function routeContractMatchesDrill(drill) {
    return routeContractMatchesDrillData(practice.activeRouteContract, ROUTE_CONTRACTS, drill);
  }

  function routeContractSummaryText() {
    const active = activeRouteContractData();
    const next = ROUTE_CONTRACTS.find((contract) => routeContractProgress(contract) < 100) || ROUTE_CONTRACTS[0];
    return routeContractSummaryTextData({
      active,
      lastResult: practice.lastRouteContractResult,
      nextContract: next,
      nextProgress: routeContractProgress(next),
      stepLabel: routeContractStepLabel
    });
  }

  function routeContractResumeStep(contract) {
    return routeContractResumeStepData(practice.lastRouteContractResult, contract);
  }

  function startRouteContract(id, stepIndex = 0) {
    if (!canStartTraining()) return false;
    const contract = findRouteContractById(id);
    const next = createRouteContractStateData(contract, stepIndex);
    if (!next) {
      rejectTrainingEntry("航线合同");
      return false;
    }
    if (practice.activeRouteContract) cancelActiveRouteContract("切换航线");
    practice.activeRouteContract = next;
    practice.lastRouteContractResult = null;
    return startRouteContractStep();
  }

  function resumeRouteContract(id) {
    const contract = findRouteContractById(id);
    if (!contract) {
      rejectTrainingEntry("航线合同");
      return false;
    }
    const step = routeContractResumeStep(contract);
    return startRouteContract(contract.id, step >= 0 ? step : 0);
  }

  function startRouteContractStep() {
    if (!practice.activeRouteContract) return false;
    const data = activeRouteContractData();
    if (!data) {
      practice.activeRouteContract = null;
      return false;
    }
    const { contract, step } = data;
    if (!startRoomDrill(step.index, step.mode, { keepRoute: true })) return false;
    cues.focusPopupText = `${contract.label} ${practice.activeRouteContract.step + 1}/${contract.steps.length}`;
    cues.focusPopupDetail = `${routeContractStepLabel(step)} / ${coach.drillPresentation(step.index, step.mode).objective}`;
    cues.focusPopupTimer = FOCUS_POPUP_TIME;
    notices.setGameStatus(`${contract.label}：${routeContractStepLabel(step)}`);
    return true;
  }

  function advanceRouteContract(index, mode) {
    if (!practice.activeRouteContract) return false;
    const data = activeRouteContractData();
    if (!data) {
      practice.activeRouteContract = null;
      return false;
    }
    const { contract } = data;
    const advancement = advanceRouteContractData(practice.activeRouteContract, contract, index, mode);
    if (!advancement.matched) return false;
    practice.activeRouteContract = advancement.state;
    if (advancement.done) {
      cues.focusPopupText = `${contract.label} 完成`;
      cues.focusPopupDetail = contract.goal;
      cues.focusPopupTimer = FOCUS_POPUP_TIME;
      practice.lastRouteContractResult = createRouteCompletionResultData(contract);
      practice.activeRouteContract = null;
      updatePracticeCoach();
      return false;
    }
    return true;
  }

  function findFeelFixtureById(id) {
    return FEEL_REPLAY_FIXTURES.find((fixture) => fixture.id === id) || null;
  }

  function feelFixtureMode(fixture) {
    return feelFixtureModeData(fixture);
  }

  function feelFixtureStats(fixture) {
    const index = Math.max(0, Math.min(maps.length - 1, Number(fixture.room) - 1));
    return coach.drillContractStats(index, feelFixtureMode(fixture));
  }

  function trainingModeName(mode) {
    return { clean: "无失误", pace: "限时", style: "技巧", expert: "高手" }[mode] || drillModeLabel(mode);
  }

  function feelFixtureLabel(fixture) {
    const index = Math.max(0, Math.min(maps.length - 1, Number(fixture.room) - 1));
    return `R${index + 1} · ${trainingModeName(feelFixtureMode(fixture))}`;
  }

  function feelFixtureMatchesDrill(drill) {
    return feelFixtureMatchesDrillData(practice.activeFeelFixture, drill);
  }

  function cancelActiveFeelFixture(reason = "已中断") {
    if (!practice.activeFeelFixture) return false;
    const result = createFeelInterruptionResultData(practice.activeFeelFixture, FEEL_REPLAY_FIXTURES, reason);
    practice.lastFeelFixtureResult = result;
    practice.activeFeelFixture = null;
    return true;
  }

  function recordFeelAction(windowName, action, delay) {
    if (!practice.activeFeelFixture || practice.activeFeelFixture.delay !== undefined) return;
    const fixture = findFeelFixtureById(practice.activeFeelFixture.id);
    if (!matchesFeelAction(fixture, windowName, action, delay)) return;
    practice.activeFeelFixture.delay = delay;
    notices.setGameStatus(`手感命中 · ${Math.round(delay * 1000)} 毫秒 · 继续完成本房`);
  }

  function completeActiveFeelFixture(index, mode, clean, elapsed) {
    const result = createFeelCompletionResultData(practice.activeFeelFixture, FEEL_REPLAY_FIXTURES, {
      room: index,
      mode,
      clean,
      elapsed,
      formatTime
    });
    if (!result) return false;
    practice.lastFeelFixtureResult = result;
    practice.activeFeelFixture = null;
    return true;
  }

  function feelLabItems() {
    return [...FEEL_REPLAY_FIXTURES].sort((a, b) => {
      const aActive = practice.activeFeelFixture && practice.activeFeelFixture.id === a.id ? -3 : practice.lastFeelFixtureResult && practice.lastFeelFixtureResult.id === a.id ? -2 : 0;
      const bActive = practice.activeFeelFixture && practice.activeFeelFixture.id === b.id ? -3 : practice.lastFeelFixtureResult && practice.lastFeelFixtureResult.id === b.id ? -2 : 0;
      if (aActive !== bActive) return aActive - bActive;
      const aStats = feelFixtureStats(a);
      const bStats = feelFixtureStats(b);
      const aScore = (aStats.wins > 0 ? 2 : aStats.starts > 0 ? 1 : 0);
      const bScore = (bStats.wins > 0 ? 2 : bStats.starts > 0 ? 1 : 0);
      return aScore - bScore || a.room - b.room;
    });
  }

  function startFeelFixture(id) {
    const fixture = findFeelFixtureById(id);
    if (!fixture) {
      rejectTrainingEntry("手感校准");
      return false;
    }
    const index = Math.max(0, Math.min(maps.length - 1, Number(fixture.room) - 1));
    const mode = feelFixtureMode(fixture);
    if (!startRoomDrill(index, mode, { feelFixture: fixture.id })) return false;
    cues.focusPopupText = `手感校准 · ${fixture.label}`;
    cues.focusPopupDetail = `${fixture.note} · ${Math.round(fixture.maxDelay * 1000)} 毫秒内`;
    cues.focusPopupTimer = FOCUS_POPUP_TIME;
    notices.setGameStatus(`手感校准 ${fixture.label}：${fixture.note}`);
    return true;
  }

  return {
    canStartTraining, applyTrainingTransition, startRoomDrill, resumeRouteContract, startRouteContract, startFeelFixture, cancelActiveRouteContract,
    cancelActiveFeelFixture, startRouteContractStep, recordFeelAction, completeDrill,
    routeContractMatchesDrill, feelFixtureMatchesDrill, routeContractProgress, routeContractStepLabel,
    routeContractResumeStep, findFeelFixtureById, feelLabItems, feelFixtureLabel,
    activeRouteContractData, routeContractSummaryText, trainingModeName
  };
}
