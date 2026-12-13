import {
  GAME_TIP_TIME, GAME_TIP_CLASSES, SPLIT_POPUP_TIME, palette, FEEL_CUE_TIME
} from "../runtime/tuning.mjs?v=20261213-p344";
import {
  splitGrade, formatDelta, formatTime
} from "../core/format.mjs?v=20261213-p344";
import {
  ROOM_TARGETS, mechanicFirstTouchCueData
} from "../game/room-data.mjs?v=20261213-p344";

// Status messages, transient cues and accessible HUD writes.
export function createNotices({
  cues, records
}) {
  const gameTip = document.getElementById("gameTip");
  const gameTipTitle = document.getElementById("gameTipTitle");
  const gameTipDetail = document.getElementById("gameTipDetail");
  const gameStatus = document.getElementById("gameStatus");
  const mechanicFirstTouchSeen = Object.create(null);
  let lastGameStatus = "";

  function showGameTip(title, detail = "", kind = "storage", duration = GAME_TIP_TIME, priority = 1) {
    if (!gameTip || !gameTipTitle || !gameTipDetail) return;
    if (!GAME_TIP_CLASSES.includes(kind)) return;
    if (cues.gameTipTimer > 0 && cues.gameTipPriority > priority) return;
    const resolvedKind = kind;
    cues.gameTipKind = resolvedKind;
    cues.gameTipPriority = priority;
    cues.gameTipMax = Math.max(0.8, duration);
    cues.gameTipTimer = cues.gameTipMax;
    gameTipTitle.textContent = title;
    gameTipDetail.textContent = detail;
    gameTip.classList.remove("hidden", ...GAME_TIP_CLASSES);
    gameTip.classList.add(resolvedKind);
    gameTip.style.setProperty("--tip-progress", "100%");
    return true;
  }

  function clearGameTip(kind = "") {
    if (kind && cues.gameTipKind !== kind) return;
    cues.gameTipTimer = 0;
    cues.gameTipMax = GAME_TIP_TIME;
    cues.gameTipKind = "";
    cues.gameTipPriority = 0;
    if (gameTip) {
      gameTip.classList.add("hidden");
      gameTip.classList.remove(...GAME_TIP_CLASSES);
      gameTip.style.setProperty("--tip-progress", "0%");
    }
  }

  function gameTipVisible(kind = "") {
    return cues.gameTipTimer > 0 && (!kind || cues.gameTipKind === kind);
  }

  function updateGameTip(dt) {
    if (cues.gameTipTimer <= 0) return;
    cues.gameTipTimer = Math.max(0, cues.gameTipTimer - dt);
    if (!gameTip || cues.gameTipTimer <= 0) {
      clearGameTip();
      return;
    }
    const progress = `${Math.max(0, Math.min(100, (cues.gameTipTimer / cues.gameTipMax) * 100)).toFixed(1)}%`;
    gameTip.style.setProperty("--tip-progress", progress);
  }

  function showSplitPopup(index, result) {
    const grade = splitGrade(result.elapsed, ROOM_TARGETS[index]);
    const suffix = grade ? ` · ${grade}` : "";
    if (result.kind === "first") {
      const comparison = result.referenceKind === "target" ? ` · 目标 ${formatDelta(result.delta)}` : "";
      cues.splitPopupText = `首通 ${formatTime(result.elapsed)}${comparison}${suffix}`;
    } else if (result.kind === "pb") {
      cues.splitPopupText = `PB ${formatTime(result.elapsed)} · ${formatDelta(result.delta)}${suffix}`;
    } else {
      const comparison = result.referenceKind === "pb" ? ` · PB ${formatDelta(result.delta)}` : "";
      cues.splitPopupText = `本房 ${formatTime(result.elapsed)}${comparison}${suffix}`;
    }
    cues.splitPopupAhead = result.kind === "first" || result.ahead;
    cues.splitPopupTimer = SPLIT_POPUP_TIME;
  }

  function clearSplitPopup() {
    cues.entryBestGain = 0;
    cues.splitPopupTimer = 0;
    cues.splitPopupText = "";
  }

  function clearFocusPopup() {
    cues.focusPopupTimer = 0;
    cues.focusPopupText = "";
    cues.focusPopupDetail = "";
  }

  function clearMasteryPopup() {
    cues.masteryPopupTimer = 0;
    cues.masteryPopupText = "";
    cues.masteryPopupDetail = "";
  }

  function showFeelCue(text, detail = "", color = palette.cyan, duration = FEEL_CUE_TIME) {
    cues.feelCueText = text;
    cues.feelCueDetail = detail;
    cues.feelCueColor = color;
    cues.feelCueMax = duration;
    cues.feelCueTimer = duration;
  }

  function showMechanicFirstTouchCue(key) {
    if (mechanicFirstTouchSeen[key]) return false;
    const cue = mechanicFirstTouchCueData(key, {
      seen: mechanicFirstTouchSeen,
      roomFocus: records.roomFocus,
      bestRoomTimes: records.bestRoomTimes
    });
    mechanicFirstTouchSeen[key] = true;
    if (!cue) return false;
    const color = key === "prism" ? palette.gold : key === "crumble" ? palette.hot : palette.cyan;
    showFeelCue(cue.title, cue.detail, color, FEEL_CUE_TIME * 1.65);
    setGameStatus(`${cue.title}：${cue.detail}`);
    return true;
  }

  function clearFeelCue() {
    cues.feelCueTimer = 0;
    cues.feelCueText = "";
    cues.feelCueDetail = "";
    cues.feelCueColor = palette.cyan;
    cues.feelCueMax = FEEL_CUE_TIME;
  }

  function setGameStatus(text) {
    if (!gameStatus || !text || text === lastGameStatus) return;
    lastGameStatus = text;
    gameStatus.textContent = text;
  }

  function setElementText(element, value) {
    if (element && element.textContent !== value) element.textContent = value;
  }

  function setElementTitle(element, value) {
    if (element && element.title !== value) element.title = value;
  }

  function setElementAttribute(element, name, value) {
    if (element && element.getAttribute(name) !== value) element.setAttribute(name, value);
  }

  function setElementTransform(element, value) {
    if (element && element.style.transform !== value) element.style.transform = value;
  }

  return {
    setGameStatus, showGameTip, clearGameTip, gameTipVisible, setElementAttribute, setElementText,
    clearFocusPopup, clearMasteryPopup, clearSplitPopup, updateGameTip, showFeelCue,
    showMechanicFirstTouchCue, showSplitPopup, clearFeelCue, mechanicFirstTouchSeen, setElementTitle,
    setElementTransform
  };
}
