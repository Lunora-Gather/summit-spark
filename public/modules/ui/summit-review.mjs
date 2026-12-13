import {
  lumenRunSummaryData, runReportTextData, chapterGrade, challengeProgressSummaryData
} from "./presentation.mjs?v=20261213-p345";
import {
  CHAPTER_EXPERIENCE, maps, ROOM_NAMES
} from "../game/room-data.mjs?v=20261213-p345";
import {
  missedRoomLumensData, roomLumenCheckpointData
} from "../game/lumen-progress.mjs?v=20261213-p345";
import {
  escapeHtml, formatTime, formatDelta
} from "../core/format.mjs?v=20261213-p345";
import {
  deathReasonLabel
} from "../runtime/run-state.mjs?v=20261213-p345";

// Summit results, training shortcuts and shareable reports.
export function createSummitReview({
  game, totalLumens, practice, overlay, syncGameplayAccessibility, summary, copyTextWithDownloadFallback,
  notices, playSound, coach, training, lifecycle, practicePanel, jumpToRoom
}) {
  function showFinishOverlay(isBest, assisted = game.runUsedAssist, partial = false) {
    const recordNote = partial
      ? assisted ? " · 练习登顶 · 辅助开启，不计总纪录" : " · 练习登顶，不计总纪录"
      : assisted ? " · 辅助完成，不计纪录" : "";
    const lumens = lumenRunSummaryData({
      found: game.collected.size,
      total: totalLumens,
      fullRoute: !partial,
      completeWhisper: CHAPTER_EXPERIENCE.at(-1)?.resolve
    });
    const availableProgress = new Set([...practice.practiceKnownLumens, ...game.collected]);
    const missedRooms = missedRoomLumensData(maps, availableProgress, game.runRoomTimes, game.roomIndex);
    const firstMiss = missedRooms[0];
    const lumenReview = missedRooms.length
      ? "已走房间漏收：" + missedRooms.map(item => `R${item.index + 1}（${item.locations.length} 枚）`).join("、")
      : "已走房间的微光全部收齐";
    const returnButton = firstMiss
      ? `<button class="finish-lumen-return" type="button" data-find-lumens aria-label="R${firstMiss.index + 1} 寻光练习 · 缺 ${firstMiss.locations.length} 枚，前往${escapeHtml(ROOM_NAMES[firstMiss.index])}自由寻找微光"><span>R${firstMiss.index + 1} 寻光练习</span> <small>缺 ${firstMiss.locations.length} 枚</small><span aria-hidden="true">→</span></button>`
      : "";
    const review = summitReviewCardsHtml(lumenReview);
    const finishStatus = recordNote
      ? recordNote.replace(/^ · /, "")
      : isBest ? "新的山径纪录" : "完整路线";
    overlay.innerHTML = `<section class="finish-sheet"><div class="finish-top"><header class="finish-hero"><span class="finish-eyebrow">山巅微光 · 旅程完成</span><h1 class="finish-title" id="finishTitle" tabindex="-1">登顶</h1><p class="finish-whisper">${escapeHtml(lumens.whisper)}</p>${returnButton}</header><div class="finish-summary"><div class="finish-stats" aria-label="本轮概览"><span><em>用时</em><strong>${formatTime(game.runTime)}</strong></span><span><em>失误</em><strong>${game.deathCount}</strong></span><span><em>微光</em><strong>${escapeHtml(lumens.label)}</strong></span><span><em>最长连锁</em><strong>${game.bestRelayChain} 环</strong></span></div><p class="finish-line">${escapeHtml(finishStatus)}${lumens.rewardLabel ? ` · ${escapeHtml(lumens.rewardLabel)}` : ""}</p>${review.lead}</div></div>${review.details}<div class="finish-actions"><button id="finishMenu" type="button">返回主菜单</button><button class="primary" id="restartButton" type="button">再来一次</button></div></section>`;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "finishTitle");
    overlay.classList.add("finish-overlay");
    overlay.classList.remove("hidden");
    syncGameplayAccessibility();
    overlay.scrollTop = 0;
    bindFinishReviewActions(firstMiss, lumenReview, availableProgress);
    document.getElementById("finishTitle")?.focus({ preventScroll: true });
  }

  function buildRunReport(lumenReview) {
    const build = document.querySelector('meta[name="build-version"]')?.content || "dev";
    const chapters = summary.runChapterSplits();
    const visitedRooms = game.runRoomTimes.filter((seconds) => seconds > 0).length;
    const complete = game.won && game.runStartedAsFullRoute && visitedRooms === maps.length;
    const text = runReportTextData({
      build,
      complete,
      visitedRooms,
      totalRooms: maps.length,
      totalTime: formatTime(game.runTime),
      mistakes: game.deathCount,
      foundLumens: game.collected.size,
      lumenReview,
      totalLumens,
      flow: game.flowPeak,
      relayChain: game.bestRelayChain,
      assistUsed: game.runUsedAssist,
      chapters: chapters.map((chapter) => ({
        ...chapter,
        time: chapter.visited ? formatTime(chapter.seconds) : "—"
      })),
      rooms: maps.map((_, index) => ({
        index,
        label: ROOM_NAMES[index] || "",
        seconds: game.runRoomTimes[index],
        time: game.runRoomTimes[index] > 0 ? formatTime(game.runRoomTimes[index]) : "—",
        mistakes: game.roomMistakes[index] || 0,
        visited: game.runRoomTimes[index] > 0
      }))
    });
    window.__summitLastRunReport = text;
    return text;
  }

  async function copyRunReport(button, lumenReview) {
    const text = buildRunReport(lumenReview);
    const build = document.querySelector('meta[name="build-version"]')?.content || "dev";
    const copied = await copyTextWithDownloadFallback(text, `summit-spark-run-${build}.txt`);
    const verb = copied ? "已复制" : "已下载";
    if (button) {
      const original = button.dataset.originalLabel || button.textContent || "复制本轮";
      button.dataset.originalLabel = original;
      button.textContent = `本轮${verb}`;
      window.setTimeout(() => {
        if (button.isConnected) button.textContent = original;
      }, 1800);
    }
    notices.setGameStatus(`本轮报告${verb}，可直接贴到试玩反馈`);
    playSound("ui", 0.68);
  }

  function reviewCardHtml(label, value, detail, priority = "secondary") {
    const resolved = priority === "primary" ? "primary" : "secondary";
    return `<article class="review-card ${resolved}"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong><p>${escapeHtml(detail)}</p></article>`;
  }

  function reviewRoadmapHtml() {
    const rows = coach.masteryRoadmapRows(4);
    return `<div class="review-roadmap">`
      + `<div class="roadmap-head"><span>掌握路线图</span><em>按缺口排序 · 点一行开练</em></div>`
      + rows.map((row, rank) => `<button class="roadmap-row ${escapeHtml(row.mode)}" type="button" data-finish-drill="${row.index}" data-finish-mode="${escapeHtml(row.mode)}" aria-label="${escapeHtml(row.next)} ${escapeHtml(row.title)}">`
        + `<span class="roadmap-rank">${String(rank + 1).padStart(2, "0")}</span>`
        + `<span class="roadmap-main"><strong>${escapeHtml(row.title)}</strong><em>${escapeHtml(row.objective)}</em></span>`
        + `<span class="roadmap-state"><b>${escapeHtml(row.level)} ${row.score}</b><em>${escapeHtml(row.gap)}</em>${coach.masteryContractPillsHtml(row.index, row.mode)}</span>`
        + `<span class="roadmap-action">${escapeHtml(row.next)}</span>`
        + `</button>`).join("")
      + `</div>`;
  }

  function summitReviewCardsHtml(lumenReview) {
    const runPlan = summary.currentRunReviewData();
    const next = runPlan?.recommendation?.index ?? coach.recommendedPracticeRoom();
    const nextMode = runPlan?.recommendation?.mode || coach.resolveDrillMode(next);
    const styleIndex = coach.stylePracticeRoom();
    const loss = runPlan?.largestLoss || null;
    const focus = coach.strongestFocusRoom();
    const chapter = coach.chapterCompletionData();
    const chapterText = `${chapterGrade(chapter.percent)} · ${chapter.percent}%`;
    const challengeSummary = challengeProgressSummaryData(coach.challengeBoardItems());
    const nextChallenge = challengeSummary.review;
    const challengeReview = coach.activeChallengeReview();
    const runReview = summary.runChapterReview();
    const challengeReviewCard = challengeReview ? reviewCardHtml("本轮挑战", challengeReview.value, challengeReview.detail) : "";
    const routeContractCard = reviewCardHtml("航线合同", training.routeContractSummaryText(), practice.lastRouteContractResult?.detail || "每完成一项，就会自动进入下一项。", practice.lastRouteContractResult ? "primary" : "secondary");
    const splitValue = loss && loss.loss > 0 ? `R${loss.index + 1} ${formatDelta(loss.loss)}` : "全部达标";
    const splitDetail = loss && loss.loss > 0
      ? `${formatTime(loss.seconds)} / 目标 ${formatTime(loss.target)} · ${coach.roomRouteLine(loss.index, 1)}`
      : "本轮已达到所有已访问房间的目标时间。";
    const focusValue = focus ? `R${focus.index + 1} ${deathReasonLabel(focus.reason)} ${focus.score}` : "暂无高压点";
    const focusDetail = focus ? coach.roomCoachHint(focus.index, focus.reason) : "稳定通过后，试着缩短最慢一房的用时。";
    const lossButton = loss && loss.loss > 0
      ? `<button class="review-button" type="button" data-finish-drill="${loss.index}" data-finish-mode="pace">限时练习 R${loss.index + 1}</button>`
      : "";
    const styleButton = `<button class="review-button" type="button" data-finish-drill="${styleIndex}" data-finish-mode="style">技巧练习 R${styleIndex + 1}</button>`;
    const advice = summary.postRunTrainingAdvice(runPlan);
    const primaryCard = `<article class="review-card primary"><div><span>建议练习</span><strong>R${next + 1} ${escapeHtml(training.trainingModeName(nextMode))}</strong><p class="review-advice">${escapeHtml(advice)}</p></div>`
      + `<button class="review-button primary-review" type="button" data-finish-drill="${next}" data-finish-mode="${nextMode}">练习 R${next + 1}</button></article>`;
    const chapterDetail = `Clean ${chapter.clean}/${maps.length} · S ${chapter.pace}/${maps.length} · X ${chapter.expert}/${maps.length}`;
    const challengeDetail = nextChallenge ? `${nextChallenge.label}：${nextChallenge.detail}` : "挑战已全部完成";
    const extraCards = reviewCardHtml("章节完成度", chapterText, chapterDetail)
      + (challengeReviewCard || reviewCardHtml("长期挑战", `${challengeSummary.wins}/${challengeSummary.total}`, challengeDetail))
      + reviewCardHtml("本轮分幕", runReview.value, runReview.detail)
      + reviewCardHtml("本轮最大损失", splitValue, splitDetail)
      + reviewCardHtml("薄弱原因", focusValue, focusDetail)
      + reviewCardHtml("类型挑战", `R${styleIndex + 1} ${coach.styleTrialLabel(styleIndex)}`, coach.styleTrialReviewText(styleIndex))
      + reviewCardHtml("训练航线", summary.practiceRouteSummary(), "先稳无失误，再追目标时间，最后冲高手线。")
      + (practice.lastRouteContractResult ? routeContractCard : "");
    const lead = `<div class="review-grid review-grid-primary">${primaryCard}</div>`
      + `<div class="finish-progress" aria-label="长期进度"><span><em>章节掌握</em><strong>${escapeHtml(chapterText)}</strong></span><span><em>长期挑战</em><strong>${challengeSummary.wins}/${challengeSummary.total}</strong></span></div>`;
    const details = `<div class="finish-disclosures"><details class="review-more"><summary aria-expanded="false"><span>完整复盘</span><span class="review-more-chevron" aria-hidden="true">›</span></summary><p class="finish-mastery">本轮 Flow 峰值 ${Math.floor(game.flowPeak)} · ${escapeHtml(summary.masterySummary())}</p><p class="finish-lumen-review">${escapeHtml(lumenReview)}</p><div class="review-grid review-grid-extra">${extraCards}</div><div class="review-actions review-actions-secondary">${styleButton}${lossButton}</div><div class="review-run-export"><button class="review-button" type="button" data-copy-run-report>复制本轮</button><small>复制本轮分段、失误、微光、最长连锁与 Flow。</small></div></details>`
      + `<details class="review-more review-roadmap-panel"><summary aria-expanded="false"><span>训练路线</span><span class="review-more-chevron" aria-hidden="true">›</span></summary>${reviewRoadmapHtml()}</details></div>`;
    return { lead, details };
  }

  function bindFinishReviewActions(firstMiss, lumenReview, availableProgress) {
    overlay.querySelector("[data-find-lumens]")?.addEventListener("click", () => {
      if (lifecycle.contextLost) {
        notices.setGameStatus("画面正在恢复 · 请稍候");
        return;
      }
      practicePanel.clearTransientTrainingResults();
      const knownLumens = roomLumenCheckpointData(availableProgress, firstMiss.index, maps[firstMiss.index]);
      jumpToRoom(firstMiss.index, { knownLumens });
      const title = `R${firstMiss.index + 1} · 自由寻光`;
      const detail = `上次漏收 ${firstMiss.locations.length} 枚 · ${[...new Set(firstMiss.locations)].join("、")}`;
      notices.setGameStatus(`${title} · ${detail}`);
      notices.showGameTip(title, detail, "lumen", 4, 2);
    });
    overlay.querySelectorAll("[data-finish-drill]").forEach((button) => {
      button.addEventListener("click", () => {
        const target = Number(button.getAttribute("data-finish-drill"));
        const mode = button.getAttribute("data-finish-mode") || "auto";
        if (Number.isInteger(target) && target >= 0 && target < maps.length) {
          training.startRoomDrill(target, mode);
        }
      });
    });
    const copyButton = overlay.querySelector("[data-copy-run-report]");
    copyButton?.addEventListener("click", () => {
      copyRunReport(copyButton, lumenReview).catch(() => {
        notices.setGameStatus("本轮报告复制失败，请重试");
      });
    });
  }

  return {
    showFinishOverlay
  };
}
