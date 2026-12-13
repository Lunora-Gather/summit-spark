import {
  splitGrade, formatDelta, formatTime
} from "../core/format.mjs?v=20261213-p344";
import {
  ROOM_TARGETS, maps, ROOM_NAMES, CHAPTER_EXPERIENCE, ROOM_CHAPTER_LABELS
} from "../game/room-data.mjs?v=20261213-p344";
import {
  deathReasonLabel, chapterIndexForRoom
} from "../runtime/run-state.mjs?v=20261213-p344";
import {
  postRunReviewData, runChapterSplitsData, runChapterReviewData, practiceProgressSummaryData,
  chapterGrade
} from "./presentation.mjs?v=20261213-p344";

// Read-only summaries shared by the review, practice and feedback panels.
export function createSummary({
  records, game, coach, createRoomFocusEntry, leadingRoomReason, training
}) {
  function masterySummary() {
    const counts = { S: 0, A: 0, B: 0, C: 0 };
    records.bestRoomTimes.forEach((best, index) => {
      const grade = splitGrade(best, ROOM_TARGETS[index]);
      if (counts[grade] !== undefined) counts[grade] += 1;
    });
    const cleanRooms = records.roomFocus.filter((entry) => entry && entry.clean > 0).length;
    const cleanTotal = records.roomFocus.reduce((sum, entry) => sum + (entry?.clean || 0), 0);
    const mistakes = game.deathCount > 0 ? ` / 失误 ${coach.deathReasonSummary()}` : "";
    return `S ${counts.S}/${maps.length} / A ${counts.A} / 无失误 ${cleanRooms}/${maps.length} (${cleanTotal}) / ${drillSummary()} / Flow Best ${Math.floor(records.bestFlow)}${mistakes}${coach.focusSummary()}`;
  }

  function largestSplitLossRoom() {
    let best = { index: -1, loss: -Infinity };
    maps.forEach((_, index) => {
      const loss = coach.roomSplitLoss(index);
      if (loss === null) return;
      if (loss > best.loss) best = { index, loss };
    });
    return best.index >= 0 ? best : null;
  }

  function weakestRoomSummary() {
    const focus = coach.strongestFocusRoom();
    if (focus) {
      return `薄弱 R${focus.index + 1} ${deathReasonLabel(focus.reason)} ${focus.score}`;
    }
    const loss = largestSplitLossRoom();
    if (loss && loss.loss > 0) return `薄弱 R${loss.index + 1} 慢 ${formatDelta(loss.loss)}`;
    return "薄弱 无";
  }

  function splitLossSummary() {
    const loss = largestSplitLossRoom();
    if (!loss) return "分段损失 无";
    if (loss.loss <= 0) return "全部达标";
    return `分段损失 R${loss.index + 1} ${formatDelta(loss.loss)}：${coach.roomPurposeLabel(loss.index)}`;
  }

  function currentRunReviewData() {
    return postRunReviewData({
      roomTimes: game.runRoomTimes,
      roomMistakes: game.roomMistakes,
      targets: ROOM_TARGETS
    });
  }

  function postRunTrainingAdvice(plan) {
    const recommendation = plan?.recommendation;
    if (!recommendation) {
      const fallback = coach.recommendedPracticeRoom();
      return coach.roomTrainingAdvice(fallback);
    }
    const index = recommendation.index;
    if (recommendation.reason === "mistakes") {
      const entry = records.roomFocus[index] || createRoomFocusEntry();
      return `R${index + 1} ${ROOM_NAMES[index] || "Summit"}：本轮失误 ${recommendation.mistakes}；${coach.roomCoachHint(index, leadingRoomReason(entry))}`;
    }
    return `R${index + 1} ${ROOM_NAMES[index] || "Summit"}：本轮慢 ${formatDelta(recommendation.loss)}；${coach.roomRouteLine(index, 1)}`;
  }

  function runChapterSplits() {
    return runChapterSplitsData({
      chapterTitles: CHAPTER_EXPERIENCE.map((chapter) => chapter.title),
      chapterIndexes: maps.map((_, index) => chapterIndexForRoom(index)),
      roomLabels: ROOM_CHAPTER_LABELS,
      roomTimes: game.runRoomTimes,
      roomMistakes: game.roomMistakes
    });
  }

  function runChapterReview() {
    const review = runChapterReviewData({
      chapters: runChapterSplits(),
      totalRooms: maps.length
    });
    if (!review.chapters.length) {
      return {
        value: "等待完整路线",
        detail: "从 R1 开始后，这里会比较四幕用时与失误。",
        summary: "本轮分幕 无"
      };
    }
    const detail = review.chapters
      .map((chapter) => `${chapter.label} ${formatTime(chapter.seconds)} / 失 ${chapter.mistakes}`)
      .join(" · ");
    return {
      value: review.complete ? `最慢 ${review.slowest.label} · ${formatTime(review.slowest.seconds)}` : `已记录 ${review.visitedRooms}/${review.totalRooms} 房`,
      detail,
      summary: review.complete ? `本轮最慢 ${review.slowest.label} ${formatTime(review.slowest.seconds)}` : `本轮分幕 ${review.visitedRooms}/${review.totalRooms} 房`
    };
  }

  function practiceReportText() {
    const progress = practiceProgressSummary();
    const next = coach.recommendedPracticeRoom();
    return `无失误 ${progress.cleanRooms}/${progress.roomTotal} / ${progress.chapter} / ${progress.challenge} / ${progress.drill} / ${progress.contract} / ${training.routeContractSummaryText()} / 路线图 ${coach.masteryRoadmapSummary()} / ${practiceRouteSummary()} / 优先 ${coach.practiceLedgerSummary()} / ${weakestRoomSummary()} / ${splitLossSummary()} / 建议 ${coach.roomTrainingAdvice(next)}`;
  }

  function practiceProgressSummary() {
    const data = coach.chapterCompletionData();
    return practiceProgressSummaryData({
      roomFocus: records.roomFocus,
      roomTotal: maps.length,
      chapterPercent: data.percent,
      chapterGrade: chapterGrade(data.percent),
      challenges: coach.challengeBoardItems()
    });
  }

  function drillSummary() {
    return practiceProgressSummaryData({ roomFocus: records.roomFocus, roomTotal: maps.length }).drill;
  }

  function practiceRouteSummary() {
    return coach.practiceQueueItems()
      .map((item) => `${item.label[0]} R${item.index + 1}`)
      .join(" → ");
  }

  return {
    practiceReportText, runChapterSplits, currentRunReviewData, runChapterReview, postRunTrainingAdvice,
    practiceRouteSummary, masterySummary
  };
}
