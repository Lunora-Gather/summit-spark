import {
  ROOM_CHAPTER_LABELS, ROOM_NAMES, ROOM_PURPOSES, ROOM_TARGETS, maps
} from "../game/room-data.mjs?v=20261213-p344";
import {
  drillModeLabel, routeSlotShort
} from "./presentation.mjs?v=20261213-p344";
import {
  splitGrade, formatTime, formatDelta
} from "../core/format.mjs?v=20261213-p344";
import {
  LUMEN_NAMES, FIXED_PHYSICS_STEP
} from "../runtime/tuning.mjs?v=20261213-p344";
import {
  chapterIndexForRoom, deathReasonLabel
} from "../runtime/run-state.mjs?v=20261213-p344";
import {
  MAX_STAMINA
} from "../game/player-physics.mjs?v=20261213-p344";

// Live HUD, portrait prompts and debug telemetry.
export function createHud({
  game, portraitRoomGoal, hasTrainingProgress, coach, shell, notices, campaignRoomIntro, roomIntroTitle,
  gameplayInputSource, roomActionHint, syncPlayModeClass, records, totalLumens, overlayArt, player,
  stage, practice, syncRoomSelect, view, debugPanel, lifecycle, dialogs, physics, visualRatio, cues,
  actionPulse, controlState, effects, gateLandmarkProgress, relayLandmarkProgress, paths, settings,
  replayArt, touchRecallButton, devices
}) {
  const lumenCount = document.getElementById("lumenCount");
  const roomCount = document.getElementById("roomCount");
  const portraitChapter = document.getElementById("portraitChapter");
  const portraitRoomTitle = document.getElementById("portraitRoomTitle");
  const splitTimeText = document.getElementById("splitTime");
  const splitDeltaText = document.getElementById("splitDelta");
  const flowCountText = document.getElementById("flowCount");
  const runTimeText = document.getElementById("runTime");
  const deathCountText = document.getElementById("deathCount");
  const dashMeter = document.querySelector(".dash-meter");
  const touchDash = document.querySelector('[data-touch="dash"]');
  const touchGrab = document.querySelector('[data-touch="grab"]');
  const dashFill = document.querySelector(".dash-meter span");
  const staminaMeter = document.querySelector(".stamina-meter");
  const staminaFill = document.querySelector(".stamina-meter span");
  const paceMeter = document.querySelector(".pace-meter");
  const paceFill = document.querySelector(".pace-meter span");

  function crumbleCount() {
    if (!game.room.entities.crumble) return { active: 0, total: 0, queued: 0, armed: 0 };
    let active = 0;
    let queued = 0;
    let armed = 0;
    for (const block of game.room.entities.crumble.values()) {
      if (game.room.tiles[block.y]?.[block.x] !== "C") continue;
      active += 1;
      if (block.rippleDelay > 0) queued += 1;
      else if (block.timer > 0) armed += 1;
    }
    return { active, total: game.room.entities.crumble.size, queued, armed };
  }

  function updatePortraitBrief() {
    if (!portraitChapter || !portraitRoomTitle || !portraitRoomGoal) return;
    const startContext = !game.started;
    const hasProgress = startContext && hasTrainingProgress();
    const target = hasProgress ? coach.recommendedPracticeRoom() : game.roomIndex;
    const chapter = ROOM_CHAPTER_LABELS[target] || "山巅";
    const chapterTone = target < 3 ? "gate" : target < 6 ? "old-peak" : target < 8 ? "wind" : "summit";
    if (shell && shell.dataset.portraitChapter !== chapterTone) shell.dataset.portraitChapter = chapterTone;
    notices.setElementText(portraitChapter, startContext
      ? `${hasProgress ? "上次训练" : "攀登起点"} · ${chapter}`
      : chapter);
    notices.setElementText(portraitRoomTitle, game.started && !game.won && campaignRoomIntro()
      ? roomIntroTitle()
      : `R${target + 1} · ${ROOM_NAMES[target] || "Summit"}`);
    const firstTouchClimb = game.openingGuideActive && !startContext && target === 0
      && gameplayInputSource() === "touch";
    let goal = startContext ? ROOM_PURPOSES[target] : roomActionHint();
    if (firstTouchClimb) goal = "向右走，到第一道山隙按「跳」";
    notices.setElementText(portraitRoomGoal, `${hasProgress ? `${drillModeLabel(coach.resolveDrillMode(target))} · ` : ""}${goal}`);
  }

  function updateHud() {
    syncPlayModeClass();
    const found = game.collected instanceof Set ? game.collected.size : 0;
    const roomBest = records.bestRoomTimes[game.roomIndex] || 0;
    const grade = splitGrade(roomBest, ROOM_TARGETS[game.roomIndex]);
    const lumenName = LUMEN_NAMES[chapterIndexForRoom(game.roomIndex)];
    notices.setElementText(lumenCount, `${found}/${totalLumens}`);
    notices.setElementAttribute(lumenCount, "aria-label", `微光 ${found}/${totalLumens}`);
    notices.setElementTitle(lumenCount, `${lumenName} · 微光会恢复冲刺，满冲刺拾取可储备第二次冲刺`);
    notices.setElementText(roomCount, `R${game.roomIndex + 1}/${maps.length}${grade ? ` ${grade}` : ""}`);
    syncTouchRecallButton();
    updatePortraitBrief();
    notices.setElementText(splitTimeText, formatTime(game.roomTime));
    const roomLimit = overlayArt.activeRoomTimeLimit(game.roomIndex);
    const splitReference = roomBest || roomLimit;
    const hasSplit = game.timingArmed && splitReference > 0;
    const splitDelta = game.roomTime - splitReference;
    if (splitDeltaText) {
      notices.setElementText(splitDeltaText, hasSplit ? formatDelta(splitDelta) : "—");
      notices.setElementTitle(splitDeltaText, roomBest > 0 ? "房间最佳差值" : roomLimit > 0 ? "目标时间差值" : "取得分房纪录后显示差值");
    }
    notices.setElementText(flowCountText, `F ${Math.floor(game.flowPeak || game.flowScore)}`);
    notices.setElementTitle(flowCountText, `${overlayArt.flowTierLabel(game.flowPeak || game.flowScore)} flow`);
    notices.setElementText(runTimeText, formatTime(game.runTime));
    notices.setElementText(deathCountText, `失 ${game.deathCount}`);
    splitTimeText.classList.toggle("best", roomBest > 0 && game.roomTime > 0 && game.roomTime <= roomBest);
    splitDeltaText?.classList.toggle("best", hasSplit && splitDelta <= 0);
    splitDeltaText?.classList.toggle("behind", hasSplit && splitDelta > 0);
    flowCountText?.classList.toggle("best", records.bestFlow > 0 && Math.floor(game.flowPeak) >= Math.floor(records.bestFlow));
    runTimeText.classList.toggle("best", records.bestTime > 0 && game.runTime > 0 && game.runTime <= records.bestTime);
    const dashCharges = Math.max(0, Math.min(2, Math.round(player.dashes)));
    notices.setElementTransform(dashFill, `scaleX(${dashCharges / 2})`);
    notices.setElementAttribute(dashMeter, "aria-valuenow", String(dashCharges));
    notices.setElementAttribute(touchDash, "data-charges", String(dashCharges));
    notices.setElementAttribute(touchDash, "aria-label", dashCharges ? `冲刺，剩余 ${dashCharges} 次` : "冲刺，等待恢复");
    if (settings.grabMode === "toggle") {
      notices.setElementAttribute(touchGrab, "aria-pressed", String(controlState.grabLatched));
    } else if (touchGrab.hasAttribute("aria-pressed")) {
      touchGrab.removeAttribute("aria-pressed");
    }
    notices.setElementAttribute(dashMeter, "aria-valuetext", dashCharges > 0 ? `${dashCharges} 次冲刺可用` : "冲刺已耗尽");
    stage.classList.toggle("lumen-reserve", player.lumenReserve || player.dashes > 1);
    const staminaRatio = Math.max(0, Math.min(1, player.stamina / MAX_STAMINA));
    const staminaPercent = Math.round(staminaRatio * 100);
    notices.setElementTransform(staminaFill, `scaleX(${staminaRatio})`);
    notices.setElementAttribute(staminaMeter, "aria-valuenow", String(staminaPercent));
    notices.setElementAttribute(staminaMeter, "aria-valuetext", `体力 ${staminaPercent}%`);
    const paceLimit = roomLimit || (practice.activeDrill ? 0 : roomBest);
    const paceProgress = paceLimit > 0 && game.timingArmed ? Math.max(0, Math.min(1, game.roomTime / paceLimit)) : 0;
    notices.setElementTransform(paceFill, `scaleX(${paceProgress})`);
    if (paceMeter) {
      paceMeter.classList.toggle("ahead", paceLimit > 0 && game.roomTime <= paceLimit);
      paceMeter.classList.toggle("behind", paceLimit > 0 && game.roomTime > paceLimit);
      notices.setElementTitle(paceMeter, paceLimit > 0 ? `房间目标 ${formatTime(paceLimit)} / ${formatDelta(game.roomTime - paceLimit)}` : "房间目标节奏");
    }
    syncRoomSelect();
    updateDebug();
  }

  function updateDebug() {
    if (!view.debugVisible) return;
    const crumble = crumbleCount();
    debugPanel.textContent = [
      `fps ${Math.round(view.fps)}  room ${game.roomIndex + 1}/${maps.length}  ${ROOM_NAMES[game.roomIndex] || ""}`,
      `time ${formatTime(game.runTime)}  split ${formatTime(game.roomTime)} best ${formatTime(records.bestRoomTimes[game.roomIndex] || 0)} target ${formatTime(ROOM_TARGETS[game.roomIndex] || 0)}`,
      `pos ${player.x.toFixed(1)}, ${player.y.toFixed(1)}`,
      `vel ${player.vx.toFixed(1)}, ${player.vy.toFixed(1)}`,
      `ground ${player.onGround ? 1 : 0}  wall ${player.wallDir}  wc ${player.wallCoyote.toFixed(3)}`,
      `coyote ${player.coyote.toFixed(3)}  jbuf ${player.jumpBuffer.toFixed(3)}`,
      `dash ${player.dashes}  dbuf ${player.dashBuffer.toFixed(3)}  dt ${player.dashTimer.toFixed(3)}  dead ${player.deadTimer.toFixed(3)}  act ${(game.chapterTransitionTicks * FIXED_PHYSICS_STEP).toFixed(3)}`,
      `pause focus ${lifecycle.focusPaused ? 1 : 0}  settings ${dialogs.visible ? 1 : 0}  hidden ${document.hidden ? 1 : 0}  canvas ${lifecycle.contextLost ? 0 : 1}`,
      `respawn ${player.respawnX.toFixed(1)}, ${player.respawnY.toFixed(1)}  overlap ${physics.collidesSolid(game.room, player) ? 1 : 0}  recover ${view.runtimeRecoveryCount}  faults ${lifecycle.faultCount}`,
      `spark ${player.sparkHopTimer.toFixed(3)}  spring apex ${player.springLaunchTimer.toFixed(3)} hit ${visualRatio("springApex", 0.34).toFixed(3)}  lock ${player.wallJumpLock.toFixed(3)}  over ${player.overdrive.toFixed(3)}  recharge ${visualRatio("recharge", 0.26).toFixed(3)}`,
      `feel ${cues.feelCueText || "none"}  apex ${actionPulse.apex.toFixed(3)}  aim ${controlState.lastAimTimer.toFixed(3)}`,
      `route ${routeSlotShort(coach.routeFocusData(game.roomIndex).slot)} ${cues.routeCueReason || "none"} ${cues.routeCueTimer.toFixed(2)}  mastery ${cues.masteryPopupText || coach.roomMasteryLevel(coach.roomMasteryScore(game.roomIndex))}`,
      `tip ${cues.gameTipKind || "none"} ${cues.gameTipTimer.toFixed(2)}`,
      `drill ${practice.activeDrill ? practice.activeDrill.room + 1 : 0}  challenge ${practice.activeChallenge ? practice.activeChallenge.id : "none"}`,
      `relay chain ${game.relayChain}  path ${game.relayChainPath.length}  best ${game.bestRelayChain}`,
      `flow ${Math.floor(game.flowScore)} peak ${Math.floor(game.flowPeak)} best ${Math.floor(records.bestFlow)}  deaths ${game.deathCount}`,
      `last death ${game.lastDeathReason === "none" ? "none" : deathReasonLabel(game.lastDeathReason)}  reasons ${coach.deathReasonSummary()}`,
      `attempt clean ${game.roomAttemptClean ? 1 : 0}  carry ${player.respawnLumens.length}`,
      `room focus ${coach.roomFocusDetails(game.roomIndex)}`,
      `coach ${coach.practiceCoachText()}`,
      `stamina ${(player.stamina * 100).toFixed(0)}  anchor ${game.echoAnchor && game.echoAnchor.room === game.roomIndex ? 1 : 0}  recall ${game.echoAnchor && game.echoAnchor.room === game.roomIndex && game.recallCooldown <= 0 && player.deadTimer <= 0 ? 1 : 0}  wind ${player.inUpdraft ? 1 : 0}`,
      `hitstop ${game.hitStopTimer.toFixed(3)}  ghosts ${effects.ghosts.length}/${effects.currentEffectLimit("ghosts")}`,
      `effects p ${effects.particles.length}/${effects.currentEffectLimit("particles")}  s ${effects.shards.length}/${effects.currentEffectLimit("shards")}  t ${effects.lightTrails.length}/${effects.currentEffectLimit("lightTrails")}`,
      `relays ${game.room.entities.relays.length}  gate ${gateLandmarkProgress().toFixed(2)}  relic ${relayLandmarkProgress().toFixed(2)}  mid ${game.room.entities.waypoints.length}/${player.respawnLumens.length}  cam ${game.cameraX.toFixed(1)}/${game.cameraTargetX.toFixed(1)}  prisms ${game.room.entities.prisms.length}  up ${game.room.entities.updrafts.length}  crumble ${crumble.active}/${crumble.total} q${crumble.queued} a${crumble.armed}  lumen ${game.collected.size}/${totalLumens}  sky ${game.roomIndex >= 8 && totalLumens > 0 ? (game.collected.size / totalLumens).toFixed(2) : "0.00"}  surface ${effects.surfaceFeedbackForRoom().kind}`,
      `paths room ${paths.roomPath.length}  best ${Array.isArray(records.bestRoomPaths[game.roomIndex]) ? records.bestRoomPaths[game.roomIndex].length : 0}  lines ${settings.practiceLines ? 1 : 0}  ghost ${settings.ghostOpacity.toFixed(2)}`,
      `replay actions ${replayArt.replayActionMarkersFor(records.bestRoomPaths[game.roomIndex]).length}  active ${coach.practiceVisualsActive() ? 1 : 0}`,
      `shake ${settings.shake.toFixed(2)}  keys ${settings.controlsPreset}  grab ${settings.grabMode}${controlState.grabLatched ? " latched" : ""}  pad dz ${settings.gamepadDeadzone.toFixed(2)}`,
      `audio ${settings.audioEnabled ? settings.audioVolume.toFixed(2) : "off"}  route ${practice.activeRouteContract ? `${practice.activeRouteContract.id}:${practice.activeRouteContract.step + 1}` : "none"}`
    ].join("\n");
  }

  function syncTouchRecallButton() {
    if (!touchRecallButton) return;
    const roomHasAnchor = Boolean(game.room?.entities?.anchors?.length);
    const anchorActive = Boolean(game.echoAnchor && game.echoAnchor.room === game.roomIndex);
    const available = roomHasAnchor && anchorActive && game.recallCooldown <= 0 && player.deadTimer <= 0 && !game.won;
    if (touchRecallButton.hidden === roomHasAnchor) touchRecallButton.hidden = !roomHasAnchor;
    if (touchRecallButton.disabled === available) touchRecallButton.disabled = !available;
    touchRecallButton.classList.toggle("available", available);
    if (!available) {
      devices.setTouch("recall", false);
      if (touchRecallButton.classList.contains("active")) touchRecallButton.classList.remove("active");
    }
    notices.setElementAttribute(touchRecallButton, "aria-label",
      available ? "召回到回声锚点" : anchorActive ? "召回冷却中" : "先激活回声锚点"
    );
  }

  return {
    updateHud, updateDebug
  };
}
