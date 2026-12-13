import {
  ROOM_CHAPTER_INDEXES, CHAPTER_EXPERIENCE, maps
} from "../game/room-data.mjs?v=20261213-p345";
import {
  ROOM_INTRO_TIME
} from "./tuning.mjs?v=20261213-p345";

export const DEATH_REASON_KEYS = ["spike", "fall", "crumble", "retry", "room"];
export const DEATH_REASON_LABELS = {
  spike: "尖刺",
  fall: "坠落",
  crumble: "碎冰",
  retry: "重开",
  room: "换房"
};

export function chapterIndexForRoom(index) {
  const chapter = ROOM_CHAPTER_INDEXES[index];
  return Number.isInteger(chapter) && chapter >= 0 && chapter < CHAPTER_EXPERIENCE.length ? chapter : 0;
}

export function createDeathReasons() {
  return DEATH_REASON_KEYS.reduce((counts, key) => {
    counts[key] = 0;
    return counts;
  }, {});
}

export function normalizeDeathReason(reason) {
  return DEATH_REASON_LABELS[reason] ? reason : "fall";
}

export function deathReasonLabel(reason) {
  return DEATH_REASON_LABELS[normalizeDeathReason(reason)] || "坠落";
}

export function createRoomCounters() {
  return Array.from({ length: maps.length }, () => 0);
}

export function createRoomTech() {
  return {
    spark: false,
    wallSpark: false,
    prismSpark: false,
    relay: false,
    relayLanding: false,
    relayChain: false,
    spring: false,
    springApex: false,
    updraft: false,
    prism: false,
    echo: false,
    recall: false,
    crumble: false,
    gate: false,
    gatePhaseLanding: false,
    phase: false,
    drift: false
  };
}

// Session data (settings, saved records and training selection) survives a new run.
export function createRunState() {
  return {
    roomIndex: 0,
    room: null,
    cameraX: 0,
    cameraTargetX: 0,
    started: false,
    won: false,
    summitRevealTimer: 0,
    pendingSummitResult: null,
    summitChapterResult: null,
    deathCount: 0,
    deathReasons: createDeathReasons(),
    roomMistakes: createRoomCounters(),
    runRoomTimes: createRoomCounters(),
    roomAttemptClean: true,
    roomStartedAtEntry: true,
    runUsedAssist: false,
    runStartedAsFullRoute: true,
    lastDeathReason: "none",
    runTime: 0,
    roomTime: 0,
    collected: new Set(),
    hitStopTimer: 0,
    respawnRecoveryTimer: 0,
    relayChain: 0,
    relayChainTimer: 0,
    relayChainPath: [],
    bestRelayChain: 0,
    flowScore: 0,
    flowPeak: 0,
    flowTimer: 0,
    nearMissCooldown: 0,
    echoAnchor: null,
    recallCooldown: 0,
    recallPulseTimer: 0,
    echoLessonTimer: 0,
    echoLessonShown: false,
    roomIntroTimer: ROOM_INTRO_TIME,
    openingGuideActive: false,
    chapterTransitionTicks: 0,
    chapterTransitionLength: 0,
    chapterTransitionChapter: 0,
    chapterTransitionFromChapter: -1,
    chapterTransitionFromResult: null,
    timingArmed: false,
    timingInputReady: false,
    roomTech: createRoomTech()
  };
}

// Keep the shared object identity. Only the session's initial Echo tutorial
// and whether the player has left the menu survive a new route.
export function resetRun(game, { fullRoute, assisted }) {
  Object.assign(game, createRunState(), {
    started: game.started,
    echoLessonShown: game.echoLessonShown,
    runStartedAsFullRoute: fullRoute,
    runUsedAssist: assisted
  });
}
