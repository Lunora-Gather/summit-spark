import {
  DEATH_REASON_KEYS, deathReasonLabel, normalizeDeathReason
} from "../runtime/run-state.mjs?v=20261213-p344";
import {
  FOCUS_POPUP_TIME, palette, ROUTE_CUE_TIME, MASTERY_POPUP_TIME, LONG_TERM_CHALLENGES,
  FLOW_CHALLENGE_TARGET
} from "../runtime/tuning.mjs?v=20261213-p344";
import {
  ROOM_SKILLS, SKILL_LABELS, ROOM_PURPOSES, ROOM_GUIDES, ROOM_STYLE_TRIALS, ROOM_TARGETS,
  ROOM_ROUTE_LINES, ROOM_TIERS, ROOM_NAMES, maps, EXPERT_REQUIREMENTS, EXPERT_REQUIREMENT_LABELS
} from "../game/room-data.mjs?v=20261213-p344";
import {
  formatTime, splitGrade, formatDelta, escapeHtml
} from "../core/format.mjs?v=20261213-p344";
import {
  routeSlotForMode, drillModeLabel, routeSlotLabel, roomProgressSummaryData,
  roomTrainingRecommendationData, drillPresentationData,
  chapterCompletionData as chapterCompletionModelData, drillModeShort, roomReviewPriorityData,
  rankPracticeLedgerRowsData
} from "../ui/presentation.mjs?v=20261213-p344";
import {
  TILE
} from "../game/player-physics.mjs?v=20261213-p344";
import {
  roomFocusScoreData, practiceRoomRecommendationsData, practicePlanTargetsData, drillContractStatsData,
  drillContractProgressData, createActiveChallengeData, activeChallengeStateData,
  activeChallengeReviewData, challengeProgressData, roomMasteryScoreData, roomMasteryLevelData,
  roomReviewModeData
} from "./state.mjs?v=20261213-p344";

// Course objectives, mastery and recommendations based on current progress.
export function createCoach({
  game, cues, practice, records, createRoomFocusEntry, player, roomWorldWidth, playSound, notices,
  leadingRoomReason, roomSelect, totalLumens, settings
}) {
  function deathReasonSummary() {
    const parts = DEATH_REASON_KEYS
      .filter((key) => game.deathReasons[key] > 0)
      .map((key) => `${deathReasonLabel(key)} ${game.deathReasons[key]}`);
    return parts.length ? parts.join(" / ") : "clean";
  }

  function showFocusPopup(index, reason) {
    const count = game.roomMistakes[index] || 0;
    cues.focusPopupText = `重点 R${index + 1} ${deathReasonLabel(reason)} · 失误 ${count}`;
    cues.focusPopupDetail = roomCoachHint(index, reason);
    cues.focusPopupTimer = FOCUS_POPUP_TIME;
  }

  function roomSkillLabel(index) {
    const skills = ROOM_SKILLS[index] || [];
    return skills.length ? skills.map(skillLabel).join("+") : "路线";
  }

  function skillLabel(skill) {
    return SKILL_LABELS[skill] || skill;
  }

  function roomPurposeLabel(index) {
    return ROOM_PURPOSES[index] || ROOM_GUIDES[index] || "route practice";
  }

  function styleTrialForRoom(index) {
    return ROOM_STYLE_TRIALS[index] || {
      kind: "route",
      label: "路线判断",
      goal: roomPurposeLabel(index),
      clean: true,
      tech: [],
      timeScale: 1.5
    };
  }

  function styleTrialLabel(index) {
    return styleTrialForRoom(index).label || "类型挑战";
  }

  function styleTrialTimeLimit(index) {
    const trial = styleTrialForRoom(index);
    const target = ROOM_TARGETS[index] || 0;
    const scale = Number(trial.timeScale) || 0;
    return target > 0 && scale > 0 ? target * scale : 0;
  }

  function styleTrialTech(index) {
    const trial = styleTrialForRoom(index);
    return Array.isArray(trial.tech) ? trial.tech : [];
  }

  function distinctStyleCount(key) {
    if (key === "relay") return game.room.entities.relays.filter(relay => relay.awakened).length;
    if (key === "spring") return game.room.entities.springs.filter(spring => spring.used).length;
    return 0;
  }

  function styleRequirementProgress(index, key) {
    const required = styleTrialForRoom(index).distinct?.[key];
    if (required) return `${expertRequirementLabel(key)} ${distinctStyleCount(key)}/${required}`;
    if (key === "springApex") return "顶点冲刺";
    if (key === "gatePhaseLanding") return game.roomTech.gate ? "落上相位台" : "破门后落上相位台";
    return expertRequirementLabel(key);
  }

  function missingStyleRequirements(index) {
    const counts = styleTrialForRoom(index).distinct;
    return styleTrialTech(index).filter(key => !game.roomTech[key] || (counts?.[key] && distinctStyleCount(key) < counts[key]));
  }

  function styleAttemptRetryReason(index, clean, elapsed) {
    if (styleTrialForRoom(index).clean && !clean) return "本轮有失误";
    const limit = styleTrialTimeLimit(index);
    return limit <= 0 || elapsed <= limit ? "" : "本轮已超时";
  }

  function activeStyleProgress() {
    const counts = styleTrialForRoom(game.roomIndex).distinct;
    if (practice.activeDrill?.mode !== "style" || !counts) return "";
    const reason = styleAttemptRetryReason(game.roomIndex, game.roomAttemptClean, game.roomTime);
    if (reason) return `${reason} · 可继续练习，过房重练`;
    const parts = Object.keys(counts).map(key => styleRequirementProgress(game.roomIndex, key));
    const missing = missingStyleRequirements(game.roomIndex);
    const move = missing.find(key => !counts[key]);
    if (move) parts.push(styleRequirementProgress(game.roomIndex, move));
    else if (!missing.length) parts.push("前往出口");
    return parts.join(" · ");
  }

  function styleTrialObjective(index) {
    const trial = styleTrialForRoom(index);
    const parts = [`${styleTrialLabel(index)}：${trial.goal || roomPurposeLabel(index)}`];
    if (trial.clean) parts.push("无失误");
    const tech = styleTrialTech(index);
    if (tech.length) parts.push(tech.map(expertRequirementLabel).join("+"));
    const limit = styleTrialTimeLimit(index);
    if (limit > 0) parts.push(`≤${formatTime(limit)}`);
    return parts.join(" / ");
  }

  function styleTrialText(index) {
    return `类型 ${styleTrialObjective(index)}`;
  }

  function styleTrialReviewText(index) {
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    const status = entry.styleWins > 0 ? `已完成 ${entry.styleWins}/${entry.styleDrills}` : entry.styleDrills > 0 ? `尝试 ${entry.styleWins}/${entry.styleDrills}` : "未开练";
    return `${status} / ${styleTrialObjective(index)}`;
  }

  function roomRouteLine(index, slot) {
    const lines = ROOM_ROUTE_LINES[index] || [];
    return lines[slot] || lines[0] || roomPurposeLabel(index);
  }

  function routeLineCore(index, slot) {
    return roomRouteLine(index, slot).replace(/^(安全线|进阶线|高手线)：/, "");
  }

  function routeSlotColor(slot) {
    if (slot === 0) return palette.green;
    if (slot === 2) return palette.cyan;
    return palette.gold;
  }

  function recommendedRouteSlot(index) {
    if (practice.activeDrill && practice.activeDrill.room === index) return routeSlotForMode(practice.activeDrill.mode);
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    const grade = splitGrade(records.bestRoomTimes[index] || 0, ROOM_TARGETS[index]);
    if (entry.clean <= 0) return 0;
    if (grade !== "S") return 1;
    return 2;
  }

  function routeFocusReason(index, slot) {
    if (practice.activeDrill && practice.activeDrill.room === index) return `${drillModeLabel(practice.activeDrill.mode)} 合同`;
    const score = roomMasteryScore(index);
    if (slot === 0) return "先稳无失误";
    if (slot === 1) return "追目标时间";
    return score >= 86 ? "冲 PB 线" : "补高手线";
  }

  function routeFocusData(index = game.roomIndex) {
    const active = practice.activeDrill && practice.activeDrill.room === index;
    const slot = active ? routeSlotForMode(practice.activeDrill.mode) : cues.routeCueTimer > 0 ? cues.routeCueSlot : recommendedRouteSlot(index);
    const score = roomMasteryScore(index);
    const mode = active ? practice.activeDrill.mode : resolveDrillMode(index);
    return {
      slot,
      color: routeSlotColor(slot),
      title: `R${index + 1} ${routeSlotLabel(slot)}`,
      line: roomRouteLine(index, slot),
      core: routeLineCore(index, slot),
      reason: cues.routeCueReason || "路线",
      detail: `${routeFocusReason(index, slot)} / ${roomMasteryLevel(score)} ${score} / ${roomProgressSummary(index).pace}`,
      objective: active ? practice.activeDrill.objective : drillPresentation(index, mode).objective
    };
  }

  function routeCueActive() {
    return game.chapterTransitionTicks === 0 && (cues.routeCueTimer > 0 || Boolean(practice.activeDrill && practice.activeDrill.room === game.roomIndex));
  }

  function armRouteCue(reason = "路线", slot = null, duration = ROUTE_CUE_TIME) {
    const resolved = Number.isInteger(slot) ? Math.max(0, Math.min(2, slot)) : recommendedRouteSlot(game.roomIndex);
    cues.routeCueSlot = resolved;
    cues.routeCueReason = reason;
    cues.routeCueTimer = Math.max(cues.routeCueTimer, duration);
  }

  function routeCompassTarget() {
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    const points = [];
    if (practice.activeDrill?.mode === "style" && styleTrialForRoom(game.roomIndex).distinct) {
      if (styleAttemptRetryReason(game.roomIndex, game.roomAttemptClean, game.roomTime)) return null;
      const missing = missingStyleRequirements(game.roomIndex);
      if (!missing.length) return { x: roomWorldWidth() + 4, y: game.room.exits[0].y * TILE, label: "出口" };
      const targets = missing.flatMap(key => requirementBeaconPoints(key));
      if (!targets.length) return null;
      return targets.reduce((nearest, point) => Math.hypot(point.x - cx, point.y - cy)
        < Math.hypot(nearest.x - cx, nearest.y - cy) ? point : nearest);
    }
    const add = (x, y, label, weight = 0) => {
      if (Number.isFinite(x) && Number.isFinite(y)) points.push({ x, y, label, weight });
    };
    game.room.entities.relays.forEach((relay, index) => {
      if (relay.ready) add(relay.x, relay.y, `光继 ${index + 1}`, 8);
    });
    game.room.entities.prisms.forEach((prism) => {
      if (prism.ready) add(prism.x, prism.y, "棱镜", 7);
    });
    game.room.entities.refills.forEach((refill) => {
      if (refill.ready) add(refill.x, refill.y, "补给", 6);
    });
    game.room.entities.springs.forEach((spring) => add(spring.x + spring.w / 2, spring.y, "弹簧", 5));
    game.room.entities.anchors.forEach((anchor) => add(anchor.x, anchor.y, "回声", 4));
    game.room.entities.updrafts.forEach((updraft) => add(updraft.x + updraft.w / 2, updraft.y + updraft.h * 0.2, "风", 3));
    if (game.room.entities.goal) add(game.room.entities.goal.x, game.room.entities.goal.y, "终点", 2);
    else for (const shelf of game.room.exits) add(roomWorldWidth() + 4, shelf.y * TILE - player.h / 2, "出口", 1);
    const ahead = points.filter((point) => point.x > cx + 12);
    const pool = ahead.length ? ahead : points;
    return pool.sort((a, b) => {
      const da = Math.hypot(a.x - cx, a.y - cy) - a.weight * 10;
      const db = Math.hypot(b.x - cx, b.y - cy) - b.weight * 10;
      return da - db;
    })[0] || null;
  }

  function showMasteryPopup(index, beforeScore, clean, drillMode = "", roomResult = null) {
    if (roomResult && !roomResult.eligible) {
      cues.masteryPopupText = `R${index + 1} 辅助通过`;
      cues.masteryPopupDetail = `${formatTime(roomResult.elapsed)} · 本次不计 PB、Clean 或训练记录`;
      cues.masteryPopupTimer = MASTERY_POPUP_TIME;
      playSound("clear", 0.72);
      notices.setGameStatus(`${cues.masteryPopupText}：${cues.masteryPopupDetail}`);
      return;
    }
    const afterScore = roomMasteryScore(index);
    const delta = Math.max(0, afterScore - beforeScore);
    const level = roomMasteryLevel(afterScore);
    const grade = splitGrade(records.bestRoomTimes[index] || 0, ROOM_TARGETS[index]);
    const nextStep = nextMasteryStepText(index);
    const wins = [];
    if (roomResult?.isNewBest) wins.push("PB");
    if (clean) wins.push("CLEAN");
    if (drillMode) wins.push(`${drillModeLabel(drillMode)} Drill`);
    if (!wins.length) wins.push("CLEAR");
    cues.masteryPopupText = delta > 0 ? `R${index + 1} 掌握 +${delta}` : `R${index + 1} ${level} ${afterScore}`;
    cues.masteryPopupDetail = `${level} ${afterScore}/100 · ${wins.join(" · ")}${grade ? ` · ${grade}` : ""} · ${nextStep}`;
    cues.masteryPopupTimer = MASTERY_POPUP_TIME;
    playSound("clear", clean ? 1 : 0.75);
    notices.setGameStatus(`${cues.masteryPopupText}：${cues.masteryPopupDetail}`);
  }

  function roomProgressSummary(index) {
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    const best = records.bestRoomTimes[index] || 0;
    const target = ROOM_TARGETS[index] || 0;
    const grade = splitGrade(best, target);
    return roomProgressSummaryData({
      entry,
      best,
      target,
      grade,
      tier: ROOM_TIERS[index] || "route",
      formatTime,
      formatDelta
    });
  }

  function roomCoachHint(index, reason = "fall") {
    const normalized = normalizeDeathReason(reason);
    const guide = ROOM_GUIDES[index] || "把路线提前一个输入重建。";
    if (normalized === "spike") return `先读危险线；${guide}`;
    if (normalized === "crumble") return `踩上后立刻离开；${guide}`;
    if (normalized === "retry" || normalized === "room") return `重建开局节奏；${guide}`;
    return `稳定落点；${guide}`;
  }

  function roomSplitLoss(index) {
    const best = records.bestRoomTimes[index] || 0;
    const target = ROOM_TARGETS[index] || 0;
    if (!best || !target) return null;
    return best - target;
  }

  function roomTrainingRecommendation(index) {
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    const current = game.roomMistakes[index] || 0;
    const lead = leadingRoomReason(entry);
    const grade = splitGrade(records.bestRoomTimes[index] || 0, ROOM_TARGETS[index]);
    return roomTrainingRecommendationData({
      entry,
      currentMistakes: current,
      best: records.bestRoomTimes[index] || 0,
      target: ROOM_TARGETS[index] || 0,
      grade,
      leadReason: lead
    });
  }

  function routePracticeLine(index, recommendation = roomTrainingRecommendation(index)) {
    if (recommendation.lineKind === "coach") return roomCoachHint(index, recommendation.coachReason);
    return roomRouteLine(index, recommendation.routeSlot);
  }

  function roomPracticeReason(index, recommendation = roomTrainingRecommendation(index)) {
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    if (recommendation.reasonKind === "current") return `本轮失误 ${recommendation.reasonCount}`;
    if (recommendation.reasonKind === "archive") return `${deathReasonLabel(recommendation.coachReason || leadingRoomReason(entry))} ${recommendation.reasonCount}/${entry.faults}`;
    if (recommendation.reasonKind === "unplayed") return "未通关";
    if (recommendation.reasonKind === "pace") return `慢 ${formatDelta(recommendation.loss)}`;
    return "冲高手线";
  }

  function roomTrainingAdvice(index) {
    const recommendation = roomTrainingRecommendation(index);
    const room = `R${index + 1} ${ROOM_NAMES[index] || "Summit"}`;
    const route = routePracticeLine(index, recommendation);
    if (recommendation.reasonKind === "expert") return `${room} · ${route}`;
    return `${room} · ${roomPracticeReason(index, recommendation)}。${route}`;
  }

  function roomFocusScore(index) {
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    const current = game.roomMistakes[index] || 0;
    return roomFocusScoreData(entry, current);
  }
  function roomSelectFocusLabel(index) {
    const current = game.roomMistakes[index] || 0;
    if (current > 0) return ` / 失误 ${current}`;
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    const pressure = entry.faults - entry.clean * 2;
    if (entry.faults >= 3 && pressure > 0) {
      return ` / 关注 ${deathReasonLabel(leadingRoomReason(entry))}`;
    }
    return "";
  }

  function roomFocusDetails(index) {
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    const progress = roomProgressSummary(index);
    const current = game.roomMistakes[index] || 0;
    const lead = leadingRoomReason(entry);
    const run = current > 0 ? `本轮失误 ${current}` : "本轮无失误";
    const saved = entry.faults > 0 ? `档案${deathReasonLabel(lead)} ${entry[lead] || 0}/${entry.faults}` : "档案无失误";
    const clears = entry.clears > 0 ? `无失误 ${entry.clean}/${entry.clears}` : "无失误 0/0";
    return `${run} / ${saved} / ${clears} / ${progress.drill} / ${progress.contract} / ${progress.pace} / ${progress.tier} / ${styleTrialText(index)} / ${roomSkillLabel(index)} / ${roomPurposeLabel(index)} / ${roomRouteLine(index, 0)} / ${roomRouteLine(index, 1)} / ${roomRouteLine(index, 2)} / ${ROOM_GUIDES[index] || ""}`;
  }

  function strongestFocusRoom() {
    let best = { index: -1, score: 0, reason: "fall" };
    maps.forEach((_, index) => {
      const entry = records.roomFocus[index] || createRoomFocusEntry();
      const score = roomFocusScore(index);
      if (score > best.score) {
        best = { index, score, reason: leadingRoomReason(entry) };
      }
    });
    return best.index >= 0 && best.score >= 2 ? best : null;
  }

  function focusSummary() {
    const focus = strongestFocusRoom();
    if (!focus) return "";
    const current = game.roomMistakes[focus.index] || 0;
    const detail = current > 0 ? `失误 ${current}` : `压力 ${focus.score}`;
    return ` / 重点 R${focus.index + 1} ${deathReasonLabel(focus.reason)} ${detail}`;
  }

  function practiceRoomRecommendations() {
    return practiceRoomRecommendationsData(maps.map((_, index) => ({
      index,
      entry: records.roomFocus[index] || createRoomFocusEntry(),
      best: records.bestRoomTimes[index] || 0,
      target: ROOM_TARGETS[index] || 0,
      grade: splitGrade(records.bestRoomTimes[index] || 0, ROOM_TARGETS[index]),
      focusScore: roomFocusScore(index),
      loss: roomSplitLoss(index)
    })));
  }

  function recommendedPracticeRoom() {
    return practiceRoomRecommendations().recommended;
  }

  function practiceTargetRoom() {
    const selected = Number(roomSelect?.value);
    if (Number.isInteger(selected) && selected >= 0 && selected < maps.length) return selected;
    return recommendedPracticeRoom();
  }

  function resolveDrillMode(index, mode = "auto") {
    if (mode === "clean" || mode === "pace" || mode === "style" || mode === "expert") return mode;
    return roomReviewMode(index);
  }

  function expertRequirementsForRoom(index) {
    return Array.isArray(EXPERT_REQUIREMENTS[index]) ? EXPERT_REQUIREMENTS[index] : [];
  }

  function expertRequirementLabel(key) {
    return EXPERT_REQUIREMENT_LABELS[key] || key;
  }

  function missingExpertRequirements(index) {
    return expertRequirementsForRoom(index).filter((key) => !game.roomTech[key]);
  }

  function expertRequirementsMet(index) {
    return missingExpertRequirements(index).length === 0;
  }

  function expertRequirementText(index) {
    const requirements = expertRequirementsForRoom(index);
    return requirements.length ? `高手动作：${requirements.map(expertRequirementLabel).join("+")}` : "高手动作：自由路线";
  }

  function automaticDrillObjective(index) {
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    const lead = leadingRoomReason(entry);
    const grade = splitGrade(records.bestRoomTimes[index] || 0, ROOM_TARGETS[index]);
    const current = game.roomMistakes[index] || 0;
    const pressure = entry.faults - entry.clean * 2;
    if (current > 0) return `稳定 ${deathReasonLabel(lead)} 后的恢复`;
    if (entry.faults >= 3 && pressure > 0) return `减少 ${deathReasonLabel(lead)} 失误`;
    if (entry.clean <= 0) return roomRouteLine(index, 0);
    if (grade !== "S") return roomRouteLine(index, 1);
    return roomRouteLine(index, 2);
  }

  function drillPresentation(index, mode = "auto") {
    const resolvedMode = resolveDrillMode(index, mode);
    const input = { mode: resolvedMode, routeCores: [] };
    if (resolvedMode === "clean") input.routeCores[0] = routeLineCore(index, 0);
    else if (resolvedMode === "pace") {
      input.formattedTarget = formatTime(ROOM_TARGETS[index] || 0);
      input.routeCores[1] = routeLineCore(index, 1);
    } else if (resolvedMode === "style") {
      input.styleLabel = styleTrialLabel(index);
      input.styleObjective = styleTrialObjective(index);
    } else if (resolvedMode === "expert") {
      input.routeCores[2] = routeLineCore(index, 2);
      input.expertRequirementText = expertRequirementText(index);
    } else input.autoObjective = automaticDrillObjective(index);
    return drillPresentationData(input);
  }

  function practiceCoachText() {
    if (practice.activeDrill && practice.activeDrill.room === game.roomIndex) {
      return `${drillModeLabel(practice.activeDrill.mode)} R${practice.activeDrill.room + 1} · ${practice.activeDrill.objective}${game.roomMistakes[practice.activeDrill.room] ? ` · 失误 ${game.roomMistakes[practice.activeDrill.room]}` : ""}`;
    }
    const target = practiceTargetRoom();
    const entry = records.roomFocus[target] || createRoomFocusEntry();
    const reason = entry.faults > 0 ? leadingRoomReason(entry) : "fall";
    const score = roomFocusScore(target);
    const mode = resolveDrillMode(target);
    const marker = score > 0 ? `复盘 ${deathReasonLabel(reason)} ${score}` : `${drillModeLabel(mode)} 合同`;
    return `${marker} / ${roomTrainingAdvice(target)}`;
  }

  function countRoomsWhere(predicate) {
    return maps.reduce((sum, _, index) => sum + (predicate(index) ? 1 : 0), 0);
  }

  function cleanRoomCount() {
    return countRoomsWhere((index) => (records.roomFocus[index]?.clean || 0) > 0);
  }

  function sRankRoomCount() {
    return countRoomsWhere((index) => splitGrade(records.bestRoomTimes[index] || 0, ROOM_TARGETS[index]) === "S");
  }

  function styleWinRoomCount() {
    return countRoomsWhere((index) => (records.roomFocus[index]?.styleWins || 0) > 0);
  }

  function expertWinRoomCount() {
    return countRoomsWhere((index) => (records.roomFocus[index]?.expertWins || 0) > 0);
  }

  function clearedRoomCount() {
    return countRoomsWhere((index) => (records.roomFocus[index]?.clears || 0) > 0 || (records.bestRoomTimes[index] || 0) > 0);
  }

  function contractWinCount() {
    return records.roomFocus.reduce((sum, entry) => {
      return sum + (entry?.cleanWins || 0) + (entry?.paceWins || 0) + (entry?.styleWins || 0) + (entry?.expertWins || 0);
    }, 0);
  }

  function chapterCompletionData() {
    const roomTotal = maps.length;
    const clear = clearedRoomCount();
    const clean = cleanRoomCount();
    const pace = sRankRoomCount();
    const style = styleWinRoomCount();
    const expert = expertWinRoomCount();
    const mastery = maps.reduce((sum, _, index) => sum + roomMasteryScore(index), 0) / Math.max(1, roomTotal);
    return chapterCompletionModelData({
      roomTotal,
      clear,
      clean,
      pace,
      style,
      expert,
      mastery
    });
  }

  function contractPlanLabel(mode) {
    if (mode === "clean") return "稳";
    if (mode === "pace") return "快";
    if (mode === "style") return "变";
    if (mode === "expert") return "极";
    return "练";
  }

  function practicePlanStepTitle(mode, index) {
    if (index === 0) return "修最短板";
    if (index === 1) return "换一种能力";
    if (mode === "clean") return "补稳定";
    if (mode === "pace") return "补节奏";
    if (mode === "style") return "补变化";
    return "补高手线";
  }

  function practicePlanSteps() {
    const recommendations = practiceRoomRecommendations();
    const firstIndex = recommendations.recommended;
    const firstMode = resolveDrillMode(firstIndex);
    const first = {
      index: firstIndex,
      mode: firstMode,
      score: roomMasteryScore(firstIndex),
      level: roomMasteryLevel(roomMasteryScore(firstIndex))
    };
    const targets = practicePlanTargetsData({
      first,
      entry: records.roomFocus[firstIndex] || createRoomFocusEntry(),
      best: records.bestRoomTimes[firstIndex] || 0,
      grade: splitGrade(records.bestRoomTimes[firstIndex] || 0, ROOM_TARGETS[firstIndex]),
      recommendations,
      ledgerRows: practiceLedgerRows()
    });
    const second = targets.second;
    const thirdRow = targets.third;
    return [
      {
        label: "现在",
        index: firstIndex,
        mode: firstMode,
        reason: roomPracticeReason(firstIndex),
        title: practicePlanStepTitle(firstMode, 0),
        objective: drillPresentation(firstIndex, firstMode).objective
      },
      {
        label: "接着",
        index: second.index,
        mode: second.mode,
        reason: drillContractStatus(drillContractStats(second.index, second.mode)),
        title: practicePlanStepTitle(second.mode, 1),
        objective: drillPresentation(second.index, second.mode).objective
      },
      {
        label: "然后",
        index: thirdRow.index,
        mode: thirdRow.mode,
        reason: `${thirdRow.level || roomMasteryLevel(roomMasteryScore(thirdRow.index))} ${thirdRow.score ?? roomMasteryScore(thirdRow.index)}`,
        title: practicePlanStepTitle(thirdRow.mode, 2),
        objective: drillPresentation(thirdRow.index, thirdRow.mode).objective
      }
    ];
  }

  function practiceQueueItems() {
    const recommendations = practiceRoomRecommendations();
    const cleanIndex = recommendations.clean;
    const paceIndex = recommendations.pace;
    const styleIndex = recommendations.style;
    const expertIndex = recommendations.expert;
    return [
      {
        mode: "clean",
        index: cleanIndex,
        label: "Clean",
        reason: "补无失误",
        detail: roomPracticeReason(cleanIndex),
        stats: drillContractStats(cleanIndex, "clean")
      },
      {
        mode: "pace",
        index: paceIndex,
        label: "Pace",
        reason: "追目标时间",
        detail: roomPracticeReason(paceIndex),
        stats: drillContractStats(paceIndex, "pace")
      },
      {
        mode: "style",
        index: styleIndex,
        label: "Style",
        reason: "练类型",
        detail: styleTrialLabel(styleIndex),
        stats: drillContractStats(styleIndex, "style")
      },
      {
        mode: "expert",
        index: expertIndex,
        label: "Expert",
        reason: "冲高手线",
        detail: roomPracticeReason(expertIndex),
        stats: drillContractStats(expertIndex, "expert")
      }
    ];
  }

  function drillContractStats(index, mode) {
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    return drillContractStatsData(entry, mode);
  }

  function drillContractStatus(stats) {
    if (stats.wins > 0) return `完成 ${stats.wins}/${stats.starts}`;
    if (stats.starts > 0) return `尝试 ${stats.wins}/${stats.starts}`;
    return "未开练";
  }

  function drillContractProgress(stats) {
    return drillContractProgressData(stats);
  }

  function contractGapText(index, mode) {
    const stats = drillContractStats(index, mode);
    if (stats.wins > 0) return `${drillModeLabel(mode)} 已完成`;
    if (stats.starts > 0) return `${drillModeLabel(mode)} 重试 ${stats.wins}/${stats.starts}`;
    return `${drillModeLabel(mode)} 未开练`;
  }

  function nextMasteryStepText(index) {
    const mode = roomReviewMode(index);
    const stats = drillContractStats(index, mode);
    if (roomMasteryScore(index) >= 86 && stats.wins > 0) return "维护 PB / Flow";
    return `下一 ${drillModeLabel(mode)} Drill`;
  }

  function masteryContractPillsHtml(index, activeMode = roomReviewMode(index)) {
    const modes = ["clean", "pace", "style", "expert"];
    return `<span class="contract-pills" aria-hidden="true">` + modes.map((mode) => {
      const stats = drillContractStats(index, mode);
      const state = stats.wins > 0 ? "done" : mode === activeMode ? "active" : stats.starts > 0 ? "tried" : "todo";
      return `<i class="contract-pill ${state} ${escapeHtml(mode)}">${escapeHtml(drillModeShort(mode))}</i>`;
    }).join("") + `</span>`;
  }

  function cleanPracticeRoom() {
    return practiceRoomRecommendations().clean;
  }

  function pacePracticeRoom() {
    return practiceRoomRecommendations().pace;
  }

  function expertPracticeRoom() {
    return practiceRoomRecommendations().expert;
  }

  function stylePracticeRoom() {
    return practiceRoomRecommendations().style;
  }

  function challengeById(id) {
    return LONG_TERM_CHALLENGES.find((challenge) => challenge.id === id) || LONG_TERM_CHALLENGES[0];
  }

  function challengeStartsRun(challenge) {
    return Boolean(challenge && (challenge.kind === "run" || challenge.kind === "nodeath" || challenge.kind === "flow" || challenge.kind === "lumens"));
  }

  function createActiveChallenge(id = "clear") {
    const challenge = challengeById(id);
    return createActiveChallengeData(challenge, records.profile.bestFlowPeak || 0);
  }

  function activeChallengeState() {
    if (!practice.activeChallenge) return null;
    const challenge = challengeById(practice.activeChallenge.id);
    return activeChallengeStateData(practice.activeChallenge, challenge, {
      won: game.won,
      roomIndex: game.roomIndex,
      roomTotal: maps.length,
      deathCount: game.deathCount,
      flowPeak: game.flowPeak,
      flowTarget: FLOW_CHALLENGE_TARGET,
      bestFlow: records.profile.bestFlowPeak || 0,
      collectedLumens: game.collected.size,
      totalLumens
    });
  }

  function activeChallengeReview() {
    return activeChallengeReviewData(activeChallengeState());
  }

  function challengeTargetRoom(challenge) {
    if (challenge.kind === "clean" || challenge.kind === "nodeath") return cleanPracticeRoom();
    if (challenge.kind === "pace" || challenge.kind === "flow") return pacePracticeRoom();
    if (challenge.kind === "style") return stylePracticeRoom();
    if (challenge.kind === "expert") return expertPracticeRoom();
    return recommendedPracticeRoom();
  }

  function challengeProgress(challenge) {
    const progress = challengeProgressData(challenge, {
      roomTotal: maps.length,
      summitClears: records.profile.summitClears,
      bestTime: records.bestTime,
      cleanRooms: cleanRoomCount(),
      sRooms: sRankRoomCount(),
      styleRooms: styleWinRoomCount(),
      expertRooms: expertWinRoomCount(),
      bestDeathCount: records.profile.bestDeathCount,
      bestFlow: records.profile.bestFlowPeak || 0,
      flowTarget: FLOW_CHALLENGE_TARGET,
      bestLumens: records.profile.bestLumenCount || 0,
      totalLumens
    });
    return {
      ...progress,
      index: challengeTargetRoom(challenge),
      mode: challenge.mode || "auto"
    };
  }

  function challengeBoardItems() {
    return LONG_TERM_CHALLENGES.map((challenge) => ({
      ...challenge,
      ...challengeProgress(challenge)
    }));
  }

  function roomMasteryScore(index) {
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    const best = records.bestRoomTimes[index] || 0;
    const target = ROOM_TARGETS[index] || 0;
    const grade = splitGrade(best, target);
    return roomMasteryScoreData({
      entry,
      best,
      grade,
      focusScore: roomFocusScore(index)
    });
  }

  function roomMasteryLevel(score) {
    return roomMasteryLevelData(score);
  }

  function roomReviewMode(index) {
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    const loss = roomSplitLoss(index);
    const pressure = roomFocusScore(index);
    const grade = splitGrade(records.bestRoomTimes[index] || 0, ROOM_TARGETS[index]);
    return roomReviewModeData({ entry, loss, pressure, grade });
  }

  function roomReviewPriority(index) {
    const entry = records.roomFocus[index] || createRoomFocusEntry();
    const loss = roomSplitLoss(index);
    return roomReviewPriorityData({
      roomCount: maps.length,
      index,
      entry,
      best: records.bestRoomTimes[index],
      loss,
      pressure: roomFocusScore(index)
    });
  }

  function practiceLedgerRows() {
    return rankPracticeLedgerRowsData(maps.map((_, index) => {
      const mode = roomReviewMode(index);
      const score = roomMasteryScore(index);
      return {
        index,
        mode,
        score,
        priority: roomReviewPriority(index),
        action: `${drillModeLabel(mode)} Drill`,
        level: roomMasteryLevel(score)
      };
    }));
  }

  function masteryRoadmapRows(limit = 4) {
    return practiceLedgerRows().slice(0, limit).map((row) => ({
      ...row,
      title: `R${row.index + 1} ${ROOM_NAMES[row.index] || "Summit"}`,
      objective: drillPresentation(row.index, row.mode).objective,
      gap: contractGapText(row.index, row.mode),
      next: nextMasteryStepText(row.index)
    }));
  }

  function masteryRoadmapSummary() {
    return masteryRoadmapRows(3)
      .map((row) => `R${row.index + 1} ${drillModeShort(row.mode)}`)
      .join(" → ");
  }

  function practiceLedgerSummary() {
    return practiceLedgerRows()
      .slice(0, 3)
      .map((row) => `R${row.index + 1} ${drillModeLabel(row.mode)}`)
      .join(" · ");
  }

  function practiceVisualsActive() {
    return settings.practiceLines && Boolean(practice.activeDrill || practice.activeRouteContract || practice.activeFeelFixture);
  }

  function activeRequirementKeys() {
    if (!practice.activeDrill || practice.activeDrill.room !== game.roomIndex || game.won) return [];
    if (practice.activeDrill.mode === "style") {
      if (styleTrialForRoom(game.roomIndex).distinct && styleAttemptRetryReason(game.roomIndex, game.roomAttemptClean, game.roomTime)) return [];
      return missingStyleRequirements(game.roomIndex);
    }
    if (practice.activeDrill.mode === "expert") return missingExpertRequirements(game.roomIndex);
    return [];
  }

  function requirementBeaconColor(key) {
    if (key === "prism" || key === "prismSpark" || key === "relayChain") return palette.gold;
    if (key === "spring" || key === "echo" || key === "recall") return palette.green;
    if (key === "crumble") return palette.hot;
    return palette.cyan;
  }

  function requirementBeaconPoints(key) {
    if (key === "spark" || key === "wallSpark") {
      return [{ x: player.x + player.w / 2, y: Math.max(36, player.y - 32), label: expertRequirementLabel(key) }];
    }
    if (key === "prismSpark") {
      const prisms = game.room.entities.prisms.length ? game.room.entities.prisms : [{ x: player.x + player.w / 2, y: player.y }];
      return prisms.map((prism) => ({
        x: prism.x,
        y: prism.y - 44,
        label: expertRequirementLabel(key)
      }));
    }
    if (key === "relay" || key === "relayChain") {
      const relays = practice.activeDrill?.mode === "style" && styleTrialForRoom(game.roomIndex).distinct?.relay
        ? game.room.entities.relays.filter(relay => !relay.awakened) : game.room.entities.relays;
      return relays.map((relay, index) => ({
        x: relay.x,
        y: relay.y - 28,
        label: key === "relayChain" ? `x${index + 1}` : expertRequirementLabel(key)
      }));
    }
    if (key === "gatePhaseLanding") {
      const groups = game.roomTech.gate ? game.room.visualGroups.phaseRuns : game.room.visualGroups.dashGateColumns;
      return groups.map(blocks => {
        const middle = blocks[Math.floor(blocks.length / 2)];
        return { x: middle.x + TILE / 2, y: middle.y - 12, label: game.roomTech.gate ? "相位落点" : "冲刺破门" };
      });
    }
    if (key === "spring" || key === "springApex") {
      const required = practice.activeDrill?.mode === "style" && styleTrialForRoom(game.roomIndex).distinct?.spring;
      // Unused springs already carry a beacon. Show the apex reminder there once the count is complete.
      if (key === "springApex" && (!required || distinctStyleCount("spring") < required)) return [];
      const springs = key === "spring" && required ? game.room.entities.springs.filter(spring => !spring.used) : game.room.entities.springs;
      return springs.map((spring) => ({
        x: spring.x + spring.w / 2,
        y: spring.y - 14,
        label: expertRequirementLabel(key)
      }));
    }
    if (key === "updraft") {
      return game.room.entities.updrafts.map((updraft) => ({
        x: updraft.x + updraft.w / 2,
        y: Math.max(32, updraft.y - 28),
        label: expertRequirementLabel(key)
      }));
    }
    if (key === "prism") {
      return game.room.entities.prisms.map((prism) => ({
        x: prism.x,
        y: prism.y - 30,
        label: expertRequirementLabel(key)
      }));
    }
    if (key === "echo") {
      return game.room.entities.anchors.map((anchor) => ({
        x: anchor.x,
        y: anchor.y - 30,
        label: expertRequirementLabel(key)
      }));
    }
    if (key === "recall") {
      if (game.echoAnchor && game.echoAnchor.room === game.roomIndex) {
        return [{ x: game.echoAnchor.x + player.w / 2, y: game.echoAnchor.y - 18, label: expertRequirementLabel(key) }];
      }
      return game.room.entities.anchors.map((anchor) => ({ x: anchor.x, y: anchor.y - 30, label: "先锚点" }));
    }
    if (key === "crumble") {
      const blocks = [...game.room.entities.crumble.values()];
      if (!blocks.length) return [];
      const center = blocks.reduce((sum, block) => {
        sum.x += block.x * TILE + TILE / 2;
        sum.y += block.y * TILE + TILE / 2;
        return sum;
      }, { x: 0, y: 0 });
      return [{ x: center.x / blocks.length, y: center.y / blocks.length - 20, label: expertRequirementLabel(key) }];
    }
    return [];
  }

  return {
    practiceTargetRoom, resolveDrillMode, challengeById, createActiveChallenge, recommendedPracticeRoom,
    roomMasteryScore, showMasteryPopup, armRouteCue, showFocusPopup, drillPresentation,
    drillContractStats, drillContractStatus, roomMasteryLevel, nextMasteryStepText,
    expertRequirementsMet, styleAttemptRetryReason, missingStyleRequirements, routeLineCore,
    styleTrialForRoom, styleTrialTimeLimit, styleTrialLabel, styleRequirementProgress,
    styleTrialObjective, missingExpertRequirements, expertRequirementLabel, chapterCompletionData,
    practicePlanSteps, drillContractProgress, contractPlanLabel, practiceQueueItems, challengeBoardItems,
    challengeStartsRun, contractWinCount, practiceLedgerRows, roomPracticeReason, routePracticeLine,
    roomProgressSummary, roomFocusScore, masteryContractPillsHtml, roomSelectFocusLabel,
    roomFocusDetails, roomPurposeLabel, styleTrialText, roomSkillLabel, activeChallengeState,
    practiceVisualsActive, routeCueActive, routeCompassTarget, routeFocusData, routeSlotColor,
    deathReasonSummary, focusSummary, roomSplitLoss, strongestFocusRoom, roomTrainingAdvice,
    roomCoachHint, roomRouteLine, masteryRoadmapSummary, practiceLedgerSummary, masteryRoadmapRows,
    stylePracticeRoom, activeChallengeReview, styleTrialReviewText, activeStyleProgress,
    activeRequirementKeys, requirementBeaconColor, requirementBeaconPoints, practiceCoachText
  };
}
