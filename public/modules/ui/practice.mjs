import {
  drillModeLabel, chapterGrade, challengeProgressSummaryData
} from "./presentation.mjs?v=20261213-p344";
import {
  escapeHtml
} from "../core/format.mjs?v=20261213-p344";
import {
  maps, ROOM_NAMES, ROUTE_CONTRACTS
} from "../game/room-data.mjs?v=20261213-p344";
import {
  feelFixturePresentationData
} from "../training/state.mjs?v=20261213-p344";
import {
  deathReasonLabel
} from "../runtime/run-state.mjs?v=20261213-p344";

// Practice panel updates and cached markup.
export function createPracticePanel({
  roomSelect, notices, updateRoomBrief, closeSettings, startSummitChallenge,
  practice, dialogs, focusRoomButton, coach, practiceLaunchTarget, updateFocusResetButton, summary,
  nextPracticeLabel, training, records, saveState, createRoomFocusEntry, leadingRoomReason
}) {
  const roomSteps = document.querySelectorAll("[data-room-step]");
  const chapterOverview = document.getElementById("chapterOverview");
  const practicePlan = document.getElementById("practicePlan");
  const routeContracts = document.getElementById("routeContracts");
  const feelLab = document.getElementById("feelLab");
  const practiceReport = document.getElementById("practiceReport");
  const practiceQueue = document.getElementById("practiceQueue");
  const challengeBoard = document.getElementById("challengeBoard");
  const profileSummary = document.getElementById("profileSummary");
  const practiceLedger = document.getElementById("practiceLedger");
  const drillCleanButton = document.getElementById("drillCleanButton");
  const drillPaceButton = document.getElementById("drillPaceButton");
  const drillStyleButton = document.getElementById("drillStyleButton");
  const drillExpertButton = document.getElementById("drillExpertButton");
  let lastChapterOverviewHtml = "";
  let lastPracticePlanHtml = "";
  let lastRouteContractsHtml = "";
  let lastFeelLabHtml = "";
  let lastPracticeQueueHtml = "";
  let lastChallengeBoardHtml = "";
  let lastProfileSummaryHtml = "";
  let lastPracticeLedgerHtml = "";

  function clearTransientTrainingResults() {
    practice.lastRouteContractResult = null;
    practice.lastFeelFixtureResult = null;
    lastRouteContractsHtml = "";
    lastFeelLabHtml = "";
  }

  function updatePracticeCoach() {
    if (dialogs.mode !== "practice") return;
    const selected = Number(roomSelect.value);
    for (const button of roomSteps) {
      const index = selected + Number(button.dataset.roomStep);
      button.disabled = index < 0 || index >= maps.length;
      button.title = button.disabled ? "" : `R${index + 1} · ${ROOM_NAMES[index]}`;
    }
    if (focusRoomButton) {
      const target = coach.practiceTargetRoom();
      const mode = coach.resolveDrillMode(target);
      const label = `开始 R${target + 1} ${drillModeLabel(mode)}`;
      if (focusRoomButton.textContent !== label) focusRoomButton.textContent = label;
      const presentation = coach.drillPresentation(target, mode);
      focusRoomButton.title = presentation.brief;
      if (practiceLaunchTarget.textContent !== presentation.target) practiceLaunchTarget.textContent = presentation.target;
    }
    updatePracticePlan();
    updateRouteContracts();
    updateFeelLab();
    updateDrillVariantButtons();
    updateFocusResetButton();
    if (practiceReport) {
      practiceReport.textContent = summary.practiceReportText();
    }
    updateChapterOverview();
    updatePracticeQueue();
    updateChallengeBoard();
    updateProfileSummary();
    updatePracticeLedger();
  }

  function updateChapterOverview() {
    if (!chapterOverview || !dialogs.visible) return;
    const data = coach.chapterCompletionData();
    const grade = chapterGrade(data.percent);
    const html = `<div class="chapter-head"><span>章节完成度</span><strong>${escapeHtml(grade)} · ${data.percent}%</strong></div>`
      + `<div class="chapter-meter" style="--chapter-progress: ${data.percent}%" aria-hidden="true"></div>`
      + `<div class="chapter-stats">`
      + `<span><b>${data.clear}</b><em>通关房</em></span>`
      + `<span><b>${data.clean}</b><em>Clean</em></span>`
      + `<span><b>${data.pace}</b><em>S</em></span>`
      + `<span><b>${data.style}</b><em>Style</em></span>`
      + `<span><b>${data.expert}</b><em>Expert</em></span>`
      + `</div>`;
    if (html === lastChapterOverviewHtml) return;
    lastChapterOverviewHtml = html;
    chapterOverview.innerHTML = html;
  }

  function updatePracticePlan() {
    if (!practicePlan || !dialogs.visible) return;
    const steps = coach.practicePlanSteps();
    const next = steps[0];
    const nextLabel = `下一项 · R${next.index + 1} ${drillModeLabel(next.mode)}`;
    if (nextPracticeLabel && nextPracticeLabel.textContent !== nextLabel) nextPracticeLabel.textContent = nextLabel;
    const html = `<div class="plan-head"><span>训练计划</span><em>短板 → 迁移 → 跨房</em></div>`
      + steps.map((step, index) => {
        const stats = coach.drillContractStats(step.index, step.mode);
        const progress = coach.drillContractProgress(stats);
        const title = `R${step.index + 1} ${ROOM_NAMES[step.index] || "Summit"}`;
        return `<button class="plan-step ${escapeHtml(step.mode)}" type="button" data-plan-room="${step.index}" data-plan-mode="${escapeHtml(step.mode)}" aria-label="${escapeHtml(step.label)} ${escapeHtml(title)} ${escapeHtml(step.objective)}" style="--plan-progress: ${progress}%">`
          + `<span class="plan-index">${String(index + 1).padStart(2, "0")}</span>`
          + `<span class="plan-main"><b>${escapeHtml(step.label)} · ${escapeHtml(coach.contractPlanLabel(step.mode))} ${escapeHtml(drillModeLabel(step.mode))}</b><strong>${escapeHtml(title)}</strong><em>${escapeHtml(step.title)} · ${escapeHtml(step.reason)}</em><small>${escapeHtml(step.objective)}</small></span>`
          + `<i class="plan-meter" aria-hidden="true"></i>`
          + `</button>`;
      }).join("");
    if (html === lastPracticePlanHtml) return;
    lastPracticePlanHtml = html;
    practicePlan.innerHTML = html;
  }

  function updateRouteContracts() {
    if (!routeContracts || !dialogs.visible) return;
    const html = `<div class="route-contract-head"><span>航线合同</span><em>三步连练 · 自动推进</em></div>`
      + ROUTE_CONTRACTS.map((contract) => {
        const progress = training.routeContractProgress(contract);
        const steps = contract.steps.map(training.routeContractStepLabel).join(" → ");
        const active = practice.activeRouteContract && practice.activeRouteContract.id === contract.id;
        const resumeStep = training.routeContractResumeStep(contract);
        const resumable = resumeStep >= 0;
        const done = progress >= 100;
        return `<button class="route-contract-card ${active ? "active" : ""} ${done ? "done" : ""} ${resumable ? "interrupted" : ""}" type="button" data-route-contract="${escapeHtml(contract.id)}"${resumable ? ` data-route-resume="${escapeHtml(contract.id)}"` : ""} aria-label="${escapeHtml(contract.label)} ${escapeHtml(resumable ? `继续上次 ${resumeStep + 1}/${contract.steps.length}` : contract.goal)}">`
          + `${resumable ? `<span class="route-resume-badge">继续上次 ${resumeStep + 1}/${contract.steps.length}</span>` : ""}`
          + `<strong>${escapeHtml(contract.label)} · ${resumable ? "继续" : done ? "完成" : `${progress}%`}</strong>`
          + `<em>${escapeHtml(steps)}</em>`
          + `<small>${escapeHtml(resumable ? practice.lastRouteContractResult.detail : contract.goal)}</small>`
          + `</button>`;
      }).join("");
    if (html === lastRouteContractsHtml) return;
    lastRouteContractsHtml = html;
    routeContracts.innerHTML = html;
  }

  function updateFeelLab() {
    if (!feelLab || !dialogs.visible) return;
    const recent = practice.activeFeelFixture || practice.lastFeelFixtureResult;
    const recentLabel = recent ? training.findFeelFixtureById(recent.id).label : "";
    const status = practice.activeFeelFixture ? "进行中" : practice.lastFeelFixtureResult?.done ? "刚完成" : "已中断";
    const heading = recent ? `${status} · ${recentLabel}` : "选一项练习";
    const html = `<div class="feel-lab-head"><span>手感校准</span><em>${escapeHtml(heading)}</em></div>`
      + training.feelLabItems().map(fixture => {
        const card = feelFixturePresentationData(fixture, practice.activeFeelFixture, practice.lastFeelFixtureResult, "");
        const title = card.status ? `${fixture.label} · ${card.status}` : fixture.label;
        const target = `${training.feelFixtureLabel(fixture)} · ${Math.round(fixture.maxDelay * 1000)} 毫秒内`;
        const detail = card.detail || fixture.note;
        return `<button class="feel-card ${card.className}" type="button" data-feel-fixture="${escapeHtml(fixture.id)}">`
          + `<strong>${escapeHtml(title)}</strong><em>${escapeHtml(target)}</em>`
          + `<small>${escapeHtml(detail)}</small></button>`;
      }).join("");
    if (html === lastFeelLabHtml) return;
    lastFeelLabHtml = html;
    feelLab.innerHTML = html;
  }

  function updateDrillVariantButtons() {
    const target = coach.practiceTargetRoom();
    if (drillCleanButton) {
      drillCleanButton.textContent = "无失误 · Clean";
      drillCleanButton.title = coach.drillPresentation(target, "clean").brief;
    }
    if (drillPaceButton) {
      drillPaceButton.textContent = "节奏 · Pace";
      drillPaceButton.title = coach.drillPresentation(target, "pace").brief;
    }
    if (drillStyleButton) {
      drillStyleButton.textContent = "类型 · Style";
      drillStyleButton.title = coach.drillPresentation(target, "style").brief;
      drillStyleButton.classList.add("style");
    }
    if (drillExpertButton) {
      drillExpertButton.textContent = "高手 · Expert";
      drillExpertButton.title = coach.drillPresentation(target, "expert").brief;
      drillExpertButton.classList.add("expert");
    }
  }

  function updatePracticeQueue() {
    if (!practiceQueue || !dialogs.visible) return;
    const html = coach.practiceQueueItems().map((item) => {
      const title = `R${item.index + 1} ${ROOM_NAMES[item.index] || "Summit"}`;
      const objective = coach.drillPresentation(item.index, item.mode).objective;
      const progress = coach.drillContractProgress(item.stats);
      const status = coach.drillContractStatus(item.stats);
      return `<button class="queue-card ${item.mode}" type="button" data-queue-room="${item.index}" data-queue-mode="${item.mode}" aria-label="${escapeHtml(item.label)} ${escapeHtml(title)} ${escapeHtml(objective)}">`
        + `<span class="queue-meta"><b>${escapeHtml(item.label)}</b><i>${escapeHtml(status)}</i></span>`
        + `<strong>${escapeHtml(title)}</strong>`
        + `<em>${escapeHtml(item.reason)} · ${escapeHtml(item.detail)}</em>`
        + `<i class="queue-meter" style="--queue-progress: ${progress}%" aria-hidden="true"></i>`
        + `<small>${escapeHtml(objective)}</small>`
        + `<span class="queue-cta" aria-hidden="true">开练</span>`
        + `</button>`;
    }).join("");
    if (html === lastPracticeQueueHtml) return;
    lastPracticeQueueHtml = html;
    practiceQueue.innerHTML = html;
  }

  function updateChallengeBoard() {
    if (!challengeBoard || !dialogs.visible) return;
    const items = coach.challengeBoardItems();
    const html = `<div class="challenge-head"><span>长期挑战</span><em>每张卡都是入口</em></div>`
      + items.map((item) => {
        const fullRun = coach.challengeStartsRun(item);
        const title = fullRun ? "完整路线" : `R${item.index + 1} ${drillModeLabel(item.mode)}`;
        const attrs = fullRun
          ? `data-challenge-run="${escapeHtml(item.id)}"`
          : `data-challenge-room="${item.index}" data-challenge-mode="${escapeHtml(item.mode)}"`;
        return `<button class="challenge-card ${item.done ? "done" : "todo"} ${escapeHtml(item.kind)}" type="button" ${attrs} style="--challenge-progress: ${item.progress}%" aria-label="${escapeHtml(item.label)} ${escapeHtml(item.detail)}">`
          + `<span class="challenge-meta"><b>${escapeHtml(item.label)}</b><i>${item.done ? "完成" : `${item.progress}%`}</i></span>`
          + `<strong>${escapeHtml(item.detail)}</strong>`
          + `<em>${escapeHtml(item.goal)}</em>`
          + `<small>${escapeHtml(item.done ? "继续维护 PB / Flow" : title)}</small>`
          + `<u aria-hidden="true"></u>`
          + `</button>`;
      }).join("");
    if (html === lastChallengeBoardHtml) return;
    lastChallengeBoardHtml = html;
    challengeBoard.innerHTML = html;
  }

  function updateProfileSummary() {
    if (!profileSummary || !dialogs.visible) return;
    const data = coach.chapterCompletionData();
    const challengeSummary = challengeProgressSummaryData(coach.challengeBoardItems());
    const bestDeath = records.profile.bestDeathCount === null ? "未记录" : `失 ${records.profile.bestDeathCount}`;
    const html = `<div class="profile-head"><span>长期档案</span><strong>${escapeHtml(chapterGrade(data.percent))} · ${data.percent}%</strong></div>`
      + `<div class="profile-grid">`
      + `<span><b>${records.profile.summitClears}</b><em>登顶</em></span>`
      + `<span><b>${escapeHtml(bestDeath)}</b><em>最佳失误</em></span>`
      + `<span><b>${Math.floor(records.profile.bestFlowPeak || 0)}</b><em>整局 Flow</em></span>`
      + `<span><b>${coach.contractWinCount()}</b><em>合约完成</em></span>`
      + `<span><b>${challengeSummary.wins}/${challengeSummary.total}</b><em>挑战</em></span>`
      + `<span><b>${records.profile.bestRelayChain}</b><em>Relay</em></span>`
      + `</div>`
      + `<small class="profile-reward-note">完成长期挑战会永久点亮星顶星图，不增加第二套货币。</small>`
      + `${saveState.storageHealthMessage ? `<small class="storage-note">${escapeHtml(saveState.storageHealthMessage)}</small>` : ""}`;
    if (html === lastProfileSummaryHtml) return;
    lastProfileSummaryHtml = html;
    profileSummary.innerHTML = html;
  }

  function updatePracticeLedger() {
    if (!practiceLedger || !dialogs.visible) return;
    const rows = coach.practiceLedgerRows();
    const html = `<div class="ledger-head"><span>房间掌握表</span><em>按优先级排序 · 点一行开练</em></div>`
      + rows.map((row, rank) => {
        const entry = records.roomFocus[row.index] || createRoomFocusEntry();
        const title = `R${row.index + 1} ${ROOM_NAMES[row.index] || "Summit"}`;
        const reason = `${coach.roomPracticeReason(row.index)} · ${coach.routePracticeLine(row.index)}`;
        const progress = coach.roomProgressSummary(row.index);
        const contract = progress.contract;
        const stats = `${progress.medal} / ${progress.pace} / ${progress.clean}`;
        const className = row.score >= 66 ? "strong" : row.score >= 30 ? "warming" : "weak";
        const focus = coach.roomFocusScore(row.index) > 0 ? ` · 重点 ${deathReasonLabel(leadingRoomReason(entry))}` : "";
        return `<button class="ledger-row ${className}" type="button" data-ledger-room="${row.index}" data-ledger-mode="${row.mode}" title="${escapeHtml(row.action)}">`
          + `<span class="ledger-rank">#${rank + 1}</span>`
          + `<span class="ledger-main"><strong>${escapeHtml(title)}</strong><em>${escapeHtml(reason)}</em></span>`
          + `<span class="ledger-stats"><strong>${escapeHtml(row.level)} ${row.score}</strong><em>${escapeHtml(stats)}${escapeHtml(focus)}</em>${coach.masteryContractPillsHtml(row.index, row.mode)}<small>${escapeHtml(contract)}</small></span>`
          + `<span class="ledger-meter" style="--ledger-score: ${row.score}%" aria-hidden="true"></span>`
          + `<span class="ledger-action">${escapeHtml(row.action)}</span>`
          + `</button>`;
      }).join("");
    if (html === lastPracticeLedgerHtml) return;
    lastPracticeLedgerHtml = html;
    practiceLedger.innerHTML = html;
  }

  for (const button of roomSteps) {
    button.addEventListener("click", () => {
      const next = Number(roomSelect.value) + Number(button.dataset.roomStep);
      if (next < 0 || next >= maps.length) return;
      const focused = document.activeElement === button;
      roomSelect.value = String(next);
      roomSelect.dispatchEvent(new Event("change", { bubbles: true }));
      if (focused && button.disabled) roomSelect.focus({ preventScroll: true });
    });
  }

  roomSelect?.addEventListener("change", () => {
    const target = Number(roomSelect.value);
    if (Number.isInteger(target) && target >= 0 && target < maps.length) {
      updateRoomBrief();
      updatePracticeCoach();
      notices.setGameStatus(`已选择 R${target + 1} ${ROOM_NAMES[target]} · 可选择练习方式或按开始`);
    }
  });
  focusRoomButton?.addEventListener("click", () => {
    const target = coach.practiceTargetRoom();
    const mode = coach.resolveDrillMode(target);
    launchDrill(target, mode);
  });

  function launchDrill(index, mode) {
    if (!Number.isInteger(index) || index < 0 || index >= maps.length || !training.canStartTraining()) return;
    closeSettings();
    training.startRoomDrill(index, mode);
  }

  for (const [button, mode] of [
    [drillCleanButton, "clean"], [drillPaceButton, "pace"],
    [drillStyleButton, "style"], [drillExpertButton, "expert"]
  ]) {
    button?.addEventListener("click", () => launchDrill(coach.practiceTargetRoom(), mode));
  }

  for (const [list, key] of [
    [practicePlan, "plan"], [practiceQueue, "queue"],
    [practiceLedger, "ledger"], [challengeBoard, "challenge"]
  ]) {
    list?.addEventListener("click", (event) => {
      const button = event.target instanceof Element ? event.target.closest(`[data-${key}-room]`) : null;
      if (button) launchDrill(Number(button.getAttribute(`data-${key}-room`)), button.getAttribute(`data-${key}-mode`) || "auto");
    });
  }

  challengeBoard?.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-challenge-run]") : null;
    if (!button || !training.canStartTraining()) return;
    closeSettings();
    startSummitChallenge(button.getAttribute("data-challenge-run") || "clear");
  });
  routeContracts?.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-route-contract]") : null;
    if (!button || !training.canStartTraining()) return;
    closeSettings();
    const id = button.getAttribute("data-route-contract") || "";
    if (button.hasAttribute("data-route-resume")) training.resumeRouteContract(id);
    else training.startRouteContract(id);
  });
  feelLab?.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-feel-fixture]") : null;
    if (!button || !training.canStartTraining()) return;
    closeSettings();
    training.startFeelFixture(button.getAttribute("data-feel-fixture") || "");
  });

  return { updatePracticeCoach, clearTransientTrainingResults, updateDrillVariantButtons };
}
