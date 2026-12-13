(async () => {
  "use strict";

  if (window.self !== window.top) {
    const notice = document.createElement("main");
    notice.className = "embedding-blocked";
    notice.setAttribute("role", "alert");
    const title = document.createElement("h1");
    title.textContent = "请直接打开山巅微光";
    const detail = document.createElement("p");
    detail.textContent = "为保护账号与云存档操作，本页面不在嵌入式窗口中运行。";
    notice.append(title, detail);
    document.body.replaceChildren(notice);
    return;
  }

  if (["127.0.0.1", "localhost"].includes(window.location.hostname)
    && new URLSearchParams(window.location.search).has("boot-fault")) {
    throw new Error("summit smoke boot fault");
  }

  const [
    { formatTime, escapeHtml },
    { aabb, approach, distRectPoint, fixedStepFrameData },
    {
      maps, ROOM_LIGHT_STEPS, ROOM_ATMOSPHERES, ROOM_LANDMARKS, ROOM_TARGETS, CHAPTER_EXPERIENCE,
      ROOM_CHAPTER_INDEXES, CHAPTER_START_ROOMS, ROOM_NAMES, mechanicFirstTouchCueData, ROOM_WHISPERS
    },
    {
      phaseBlockActiveData, driftShardPositionData, roomWorldData, roomEntrySpawnData,
      roomExitLandingsData, cameraFollowData
    },
    { createPlayerPhysics, TILE, isSpike, MOVE_SPEED, MAX_STAMINA, APEX_WINDOW_SPEED },
    { createObstacleSystem, createCrumbleBlock },
    { createSceneryRenderer },
    { createRoomRuntime, validRoomState },
    { createPlayerRenderer },
    { rockRuns, terrainAbutments, paintAbutments },
    {
      mountainGateLandmarkProgress: mountainGateLandmarkProgressData,
      oldPeakRelayLandmarkProgress: oldPeakRelayLandmarkProgressData
    },
    audioCues,
    { bindControls },
    { createLifecycle },
    { createAudioEngine },
    { createDialogs },
    { clampGamepadDeadzoneData, clampTouchSizeData, normalizeSettingsData },
    {
      createInputDevices, isStartCodeData, setInputBuffer, clearInputBuffers,
      shouldResumeGameplayInputData, hasInputBuffer, shouldBlockKeyData, defaultBindingsForLayoutData,
      effectiveBindingsData, validBindingCodeData, keyCodeLabelData, rebindActionData
    },
    {
      createDrillData, leadingRoomReasonData, recordRoomFaultData,
      recordRoomClearData, recordDrillStartData, recordDrillClearData
    },
    {
      chapterTransitionResultTextData: chapterTransitionResultTextModelData,
      summitChapterResultTextData: summitChapterResultTextModelData, gamepadStatusTextData
    },
    { createAccounts },
    { createSaveArchive },
    { createDiagnostics },
    { createHud },
    { createSummitReview },
    { createMapPreview },
    { createEffects },
    { createTerrainArt },
    { createEntityArt },
    { createOverlayArt },
    { createReplayArt },
    { createInteractions },
    { createMovement },
    { createAttempts },
    { createScoring },
    { createCoach },
    { createPracticeState, createTraining },
    { createPracticePanel },
    { createSummary },
    { createPathRecorder },
    { createNotices },
    {
      chapterIndexForRoom, DEATH_REASON_KEYS, normalizeDeathReason, createRunState, resetRun
    },
    {
      FEEL_CUE_TIME, palette, GAME_TIP_TIME, ROOM_INTRO_TIME, ROWS, VIEW_COLS, W, H, DASH_TIME,
      JUMP_BUFFER_TIME, DASH_BUFFER_TIME, CHAPTER_RAMP_ROOMS, CHAPTER_RAMP_INTRO_TIME, MAX_PHYSICS_FRAME,
      FIXED_PHYSICS_STEP, MAX_PHYSICS_STEPS, ASSIST_SPEED, WALL_COYOTE_TIME, COYOTE_TIME,
      SUMMIT_REVEAL_TIME, LONG_TERM_CHALLENGES, ACTION_PULSE_TIME,
      FOCUS_RESET_CONFIRM_MS, FIRST_GAP_LANDING_X
    },
    { SETTINGS_SCHEMA_VERSION },
    { createProgress }
  ] = await Promise.all([
    import("./modules/core/format.mjs?v=20261213-p346"),
    import("./modules/core/math.mjs?v=20261213-p346"),
    import("./modules/game/room-data.mjs?v=20261213-p346"),
    import("./modules/game/world-model.mjs?v=20261213-p346"),
    import("./modules/game/player-physics.mjs?v=20261213-p346"),
    import("./modules/game/obstacles.mjs?v=20261213-p346"),
    import("./modules/game/scenery.mjs?v=20261213-p346"),
    import("./modules/game/room-runtime.mjs?v=20261213-p346"),
    import("./modules/game/player-art.mjs?v=20261213-p346"),
    import("./modules/game/terrain-art.mjs?v=20261213-p346"),
    import("./modules/game/landmark-progress.mjs?v=20261213-p346"),
    import("./modules/game/audio-cues.mjs?v=20261213-p346"),
    import("./modules/systems/controls.mjs?v=20261213-p346"),
    import("./modules/systems/lifecycle.mjs?v=20261213-p346"),
    import("./modules/systems/audio.mjs?v=20261213-p346"),
    import("./modules/ui/dialogs.mjs?v=20261213-p346"),
    import("./modules/systems/storage.mjs?v=20261213-p346"),
    import("./modules/systems/input.mjs?v=20261213-p346"),
    import("./modules/training/state.mjs?v=20261213-p346"),
    import("./modules/ui/presentation.mjs?v=20261213-p346"),
    import("./modules/account/account.mjs?v=20261213-p346"),
    import("./modules/systems/archive.mjs?v=20261213-p346"),
    import("./modules/ui/diagnostics.mjs?v=20261213-p346"),
    import("./modules/ui/hud.mjs?v=20261213-p346"),
    import("./modules/ui/summit-review.mjs?v=20261213-p346"),
    import("./modules/ui/terrain-map.mjs?v=20261213-p346"),
    import("./modules/rendering/effects.mjs?v=20261213-p346"),
    import("./modules/rendering/terrain.mjs?v=20261213-p346"),
    import("./modules/rendering/entities.mjs?v=20261213-p346"),
    import("./modules/rendering/overlays.mjs?v=20261213-p346"),
    import("./modules/rendering/replay.mjs?v=20261213-p346"),
    import("./modules/gameplay/interactions.mjs?v=20261213-p346"),
    import("./modules/gameplay/actions.mjs?v=20261213-p346"),
    import("./modules/runtime/attempt.mjs?v=20261213-p346"),
    import("./modules/runtime/scoring.mjs?v=20261213-p346"),
    import("./modules/training/coaching.mjs?v=20261213-p346"),
    import("./modules/training/drills.mjs?v=20261213-p346"),
    import("./modules/ui/practice.mjs?v=20261213-p346"),
    import("./modules/ui/summary.mjs?v=20261213-p346"),
    import("./modules/runtime/paths.mjs?v=20261213-p346"),
    import("./modules/ui/feedback.mjs?v=20261213-p346"),
    import("./modules/runtime/run-state.mjs?v=20261213-p346"),
    import("./modules/runtime/tuning.mjs?v=20261213-p346"),
    import("./modules/systems/save-schema.mjs?v=20261213-p346"),
    import("./modules/systems/progress.mjs?v=20261213-p346")
  ]);

  const physics = createPlayerPhysics({ aabb, approach, distRectPoint });
  const obstacles = createObstacleSystem({
    TILE, aabb, distRectPoint, phaseBlockActiveData, driftShardPositionData,
    crumbleTilesUnderPlayer: physics.crumbleTilesUnderPlayer
  });
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const stage = canvas.closest(".stage");
  const shell = stage.closest(".shell");
  const reducedMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)") || null;

  const view = {
    prefersReducedMotion: Boolean(reducedMotionQuery?.matches),
    debugVisible: false,
    fps: 60,
    runtimeRecoveryCount: 0
  };
  const gameHud = document.getElementById("gameHud");
  const touchControls = document.getElementById("touchControls");
  const touchRecallButton = document.querySelector('[data-touch="recall"]');
  const startButton = document.getElementById("startButton");
  const startPanel = document.getElementById("startPanel");
  const entryGate = document.getElementById("entryGate");
  const guestEntryButton = document.getElementById("guestEntryButton");
  const accountEntryButton = document.getElementById("accountEntryButton");
  const openTrainingButton = document.getElementById("openTrainingButton");
  const startSettingsButton = document.getElementById("startSettingsButton");
  const startAccountButton = document.getElementById("startAccountButton");
  const resumeTrainingButton = document.getElementById("resumeTrainingButton");
  const startReadiness = document.getElementById("startReadiness");
  const loadStatus = document.getElementById("loadStatus");
  const bootFallback = document.getElementById("bootFallback");
  const overlay = document.getElementById("overlay");
  const portraitRoomGoal = document.getElementById("portraitRoomGoal");
  const debugPanel = document.getElementById("debugPanel");
  const openingGuide = document.getElementById("openingGuide");
  const portraitViewport = window.matchMedia("(max-width: 760px) and (orientation: portrait)");
  const guideDock = document.getElementById("portraitGuideDock");
  function positionOpeningGuide() {
    if (portraitViewport.matches) guideDock.append(openingGuide);
    else stage.insertBefore(openingGuide, document.getElementById("debugPanel"));
  }
  positionOpeningGuide();
  portraitViewport.addEventListener("change", positionOpeningGuide);
  const openingGuideKeys = document.querySelectorAll("#openingGuideControls kbd");
  const pauseTerrain = document.getElementById("pauseTerrain");
  const pauseRetries = document.getElementById("pauseRetries");
  const coarsePointerQuery = window.matchMedia?.("(pointer: coarse)");
  const settingsButton = document.getElementById("settingsButton");
  const practiceButton = document.getElementById("practiceButton");
  const settingsBackdrop = document.getElementById("settingsBackdrop");
  const settingsPanel = document.getElementById("settingsPanel");
  const settingsCloseButton = document.getElementById("settingsClose");
  const panelTitle = document.getElementById("panelTitle");
  const shakeSlider = document.getElementById("shakeSlider");
  const debugToggle = document.getElementById("debugToggle");
  const calmEffectsToggle = document.getElementById("calmEffectsToggle");
  const lowPerformanceToggle = document.getElementById("lowPerformanceToggle");
  const practiceLinesToggle = document.getElementById("practiceLinesToggle");
  const ghostOpacitySlider = document.getElementById("ghostOpacitySlider");
  const assistNote = document.getElementById("assistNote");
  const assistModeSelect = document.getElementById("assistMode");
  const audioToggle = document.getElementById("audioToggle");
  const audioVolumeSlider = document.getElementById("audioVolumeSlider");
  const audioTestStatus = document.getElementById("audioTestStatus");
  const audioTestButton = document.getElementById("audioTestButton");
  const controlPresetSelect = document.getElementById("controlPreset");
  const keyboardLayoutSelect = document.getElementById("keyboardLayout");
  const controlProfileNote = document.getElementById("controlProfileNote");
  const keyBindingEditor = document.getElementById("keyBindingEditor");
  const keyBindingStatus = document.getElementById("keyBindingStatus");
  const resetKeyBindingsButton = document.getElementById("resetKeyBindings");
  const grabModeSelect = document.getElementById("grabMode");
  const gamepadDeadzoneSlider = document.getElementById("gamepadDeadzoneSlider");
  const gamepadStatusOutput = document.getElementById("gamepadStatus");
  const touchSizeSlider = document.getElementById("touchSizeSlider");
  const roomSelect = document.getElementById("roomSelect");
  const roomBrief = document.getElementById("roomBrief");
  const roomTerrain = document.getElementById("roomTerrain");
  const terrainMap = document.getElementById("roomTerrainMap");
  const selectedRoomLabel = document.getElementById("selectedRoomLabel");
  const nextPracticeLabel = document.getElementById("nextPracticeLabel");
  const practiceLaunchTarget = document.getElementById("practiceLaunchTarget");
  const focusRoomButton = document.getElementById("focusRoomButton");
  const focusResetButton = document.getElementById("focusResetButton");
  const GAMEPAD_DEADZONE_DEFAULT = 0.28;
  const GAMEPAD_DEADZONE_MIN = 0.12;
  const GAMEPAD_DEADZONE_MAX = 0.45;
  const TOUCH_SIZE_DEFAULT = 48;
  const TOUCH_SIZE_MIN = 44;
  const TOUCH_SIZE_MAX = 64;
  const CANVAS_BUFFER_SCALE_MAX = 2.6;
  const PANEL_PAINT_INTERVAL_MS = 50;
  const CANVAS_BUFFER_SCALE_STEP = 0.05;

  const CONTROL_PRESETS = Object.freeze({
    comfort: Object.freeze({
      pc: Object.freeze({
        left: "KeyA", right: "KeyD", up: "KeyW", down: "KeyS",
        jump: "Space", dash: "KeyK", grab: "KeyJ",
        recall: "KeyQ", retry: "KeyR", roomRestart: "KeyT"
      }),
      mac: Object.freeze({
        left: "KeyA", right: "KeyD", up: "KeyW", down: "KeyS",
        jump: "Space", dash: "KeyK", grab: "KeyJ",
        recall: "KeyQ", retry: "KeyR", roomRestart: "KeyT"
      })
    }),
    classic: Object.freeze({
      pc: Object.freeze({
        left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown",
        jump: "KeyC", dash: "KeyX", grab: "KeyZ",
        recall: "KeyQ", retry: "KeyR", roomRestart: "KeyT"
      }),
      mac: Object.freeze({
        left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown",
        jump: "KeyC", dash: "KeyX", grab: "KeyZ",
        recall: "KeyQ", retry: "KeyR", roomRestart: "KeyT"
      })
    })
  });
  const KEYBOARD_LAYOUT_DEFAULTS = Object.freeze({
    pc: Object.freeze({
      left: "KeyA",
      right: "KeyD",
      up: "KeyW",
      down: "KeyS",
      jump: "Space",
      dash: "ShiftLeft",
      grab: "KeyZ",
      recall: "KeyQ",
      retry: "KeyR",
      roomRestart: "KeyT"
    }),
    mac: Object.freeze({
      left: "ArrowLeft",
      right: "ArrowRight",
      up: "ArrowUp",
      down: "ArrowDown",
      jump: "Space",
      dash: "ShiftLeft",
      grab: "KeyC",
      recall: "KeyQ",
      retry: "KeyR",
      roomRestart: "KeyT"
    })
  });
  const BINDING_ACTIONS = Object.freeze(["left", "right", "up", "down", "jump", "dash", "grab", "recall", "retry", "roomRestart"]);
  const BINDING_LABELS = Object.freeze({
    left: "向左",
    right: "向右",
    up: "向上",
    down: "向下",
    jump: "跳跃",
    dash: "冲刺",
    grab: "抓墙",
    recall: "召回",
    retry: "快速重开",
    roomRestart: "重开房间"
  });
  const RESERVED_BINDING_CODES = new Set(["Escape", "Tab", "Enter", "KeyO", "KeyP", "F3"]);
  const ALL_ACTION_CODES = new Set(Object.values(CONTROL_PRESETS).flatMap((preset) =>
    Object.values(preset).flatMap((bindings) => [bindings.jump, bindings.dash, bindings.grab])
  ));
  const BLOCKED_CODES = new Set([
    ...ALL_ACTION_CODES,
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Enter",
    "KeyR",
    "KeyT",
    "KeyQ",
    "Backspace",
    "KeyO",
    "F3"
  ]);
  let menuScenePainted = false;
  let lastPanelPaintSlot = -1;

  const devices = createInputDevices(effectiveBindings);

  const controlState = {
    lastGameplayInput: "",
    grabLatched: false,
    lastGrabHeld: false,
    lastAimX: 1,
    lastAimY: 0,
    lastAimTimer: 0
  };
  let lastGamepadStatusText = "";

  const paths = {
    recentPath: [],
    roomPath: [],
    roomPathSampleInterval: 0,
    campReplay: null,
    pathSampleTimer: 0
  };

  const game = createRunState();
  let lastTime = performance.now();
  let physicsAccumulator = 0;

  const progress = await createProgress({
    getStorage: () => window.localStorage,
    normalizeSettings, defaultSettings,
    onCommit: () => accounts.scheduleCloudSave(),
    onStorageIssue() {
      if (document.documentElement.classList.contains("app-ready")) maybeShowStorageRepairToast();
    },
    onSettingsChanged() {
      syncAudioSettings();
      if (game.started && assistActive()) game.runUsedAssist = true;
      releaseAllInputs();
      syncComfortSettings();
    }
  });
  const { saveState, records, settings, createRoomFocusEntry, changeRoomFocus, writeSettings } = progress;

  const practice = createPracticeState();

  const cues = {
    splitPopupTimer: 0,
    splitPopupText: "",
    splitPopupAhead: true,
    entryBestGain: 0,
    feelCueTimer: 0,
    feelCueMax: FEEL_CUE_TIME,
    feelCueText: "",
    feelCueDetail: "",
    feelCueColor: palette.cyan,
    routeCueTimer: 0,
    routeCueSlot: 0,
    routeCueReason: "入场",
    masteryPopupTimer: 0,
    masteryPopupText: "",
    masteryPopupDetail: "",
    focusPopupTimer: 0,
    focusPopupText: "",
    focusPopupDetail: "",
    gameTipTimer: 0,
    gameTipKind: "",
    gameTipMax: GAME_TIP_TIME,
    gameTipPriority: 0
  };
  let focusResetConfirmUntil = 0;
  let focusResetExpiryTimer = 0;
  let lastRoomBriefHtml = "";
  const audio = createAudioEngine(settings, audioCues, window);
  const dialogs = createDialogs({
    stage, canvas, overlay, startButton, settingsButton, practiceButton,
    settingsPanel, settingsBackdrop, settingsCloseButton, panelTitle, pauseRetries, pauseTerrain
  });
  const { focusGame } = dialogs;
  window.addEventListener("storage", event => {
    if (saveState.replacingSave || !progress.handlesKey(event.key)) return;
    progress.refreshProgress(event.key);
    if (dialogs.visible) syncSettingsPanel();
    if (!game.started) refreshStartOverlay();
  });
  let pendingBindingAction = "";
  let bindingCaptureSnapshot = null;
  const actionPulse = {
    jump: 0,
    dash: 0,
    grab: 0,
    fall: 0,
    wall: 0,
    apex: 0
  };
  const actionVisual = {
    land: 0,
    jump: 0,
    dash: 0,
    spark: 0,
    wall: 0,
    relay: 0,
    prism: 0,
    spring: 0,
    springApex: 0,
    recharge: 0,
    recall: 0,
    spawn: 0,
    death: 0
  };
  const PLAYER_RUNTIME_NUMBER_FIELDS = Object.freeze([
    "x", "y", "vx", "vy", "facing", "wallDir", "wallCoyote", "wallCoyoteDir",
    "overdrive", "stamina", "dashes", "dashTimer", "dashCooldown", "dashDirX", "dashDirY",
    "ghostTimer", "coyote", "jumpBuffer", "dashBuffer", "sparkHopTimer", "sparkHopDirX",
    "sparkHopDirY", "springLaunchTimer", "wallJumpLock", "deadTimer", "respawnRoom",
    "respawnX", "respawnY", "respawnRoomTime"
  ]);
  const totalLumens = maps.reduce((total, rows) => {
    return total + rows.join("").split("").filter((tile) => tile === "L").length;
  }, 0);

  const player = { w: 19, h: 25 };
  const rooms = createRoomRuntime({
    maps, ROOM_LIGHT_STEPS, ROWS, VIEW_COLS, TILE, playerWidth: player.w, playerHeight: player.h,
    roomWorldData, roomEntrySpawnData, roomExitLandingsData,
    obstacles, createCrumbleBlock, isSpike, rockRuns, terrainAbutments
  });

  const scenery = createSceneryRenderer(ctx, {
    W, H, settings, palette, ROOM_ATMOSPHERES, ROOM_LANDMARKS, performanceShadowBlur
  });
  const lifecycle = createLifecycle({
    window, document, canvas, frame, resetFrameClock, recoverFrame, displayStatus,
    suspend() {
      audio.silence();
      releaseAllInputs({ suspend: true });
    },
    flush: () => accounts.flushPendingCloudSave(),
    configureDisplay: () => configureCanvasBuffer({ allowContextLost: true })
  });

  const notices = createNotices({
    cues, records
  });
  const effects = createEffects({
    settings, player, ctx, performanceShadowBlur, view, game
  });
  const pathRecorder = createPathRecorder({
    game, player, paths
  });
  const saveArchive = createSaveArchive({
    progress, notices, playSound, downloadTextFile, normalizeSettings, defaultSettings,
    stopPendingSync: () => accounts.stopPendingSync()
  });
  const accounts = createAccounts({
    openPanel, dialogs, coarsePointerQuery, overlay, entryGate, startPanel, hasTrainingProgress,
    guestEntryButton, game, begin, startButton, startAccountButton, syncSettingsVisibility, saveArchive,
    defaultSettings, normalizeSettings, progress, closeSettings
  });
  const coach = createCoach({
    game, cues, practice, records, createRoomFocusEntry, player, roomWorldWidth, playSound, notices,
    leadingRoomReason, roomSelect, totalLumens, settings
  });
  const training = createTraining({
    lifecycle, notices, coach, practice, jumpToRoom, trackDrillStart, recordsEligible, cues, game,
    trackDrillClear, playSound, focusGame,
    updatePracticeCoach: (...args) => practicePanel.updatePracticeCoach(...args)
  });
  const summary = createSummary({
    records, game, coach, createRoomFocusEntry, leadingRoomReason, training
  });
  const practicePanel = createPracticePanel({
    roomSelect, notices, updateRoomBrief, closeSettings, startSummitChallenge,
    practice, dialogs, focusRoomButton, coach, practiceLaunchTarget, updateFocusResetButton, summary,
    nextPracticeLabel, training, records, saveState, createRoomFocusEntry, leadingRoomReason
  });
  const scoring = createScoring({
    game, coach, markRoomClear, practice, training, recordsEligible, progress, notices,
    refreshRoomSelectOptions, effects, player, paths, pathRecorder,
    trackRoomFault, controlState
  });
  const movement = createMovement({
    player, devices, game, controlState, training, scoring, triggerActionVisual, notices, playSound,
    effects, triggerSparkVariantVisual, physics, settings, assistActive, pathRecorder, jumpHeld,
    isGamePaused
  });
  const replayArt = createReplayArt({
    coach, paths, player, game, settings, ctx, records, performanceShadowBlur, roundRect, practice,
    fitText
  });
  const overlayArt = createOverlayArt({
    player, ctx, performanceShadowBlur, settings, coach, getInput, controlState, actionPulse, cues, game,
    fitText, roundRect, practice, campaignRoomIntro, notices, canvas, view, chapterTransitionResultText,
    summitChapterResultText, overlay, portraitViewport, roomIntroDuration, trainingSessionActive,
    roomIntroTitle, roomActionHint, cameraViewportWidth, training, visualRatio, gameplayInputSource,
    keyCodeLabel, effectiveBindings
  });
  const hud = createHud({
    game, portraitRoomGoal, hasTrainingProgress, coach, shell, notices, campaignRoomIntro,
    roomIntroTitle, gameplayInputSource, roomActionHint, syncPlayModeClass, records, totalLumens,
    overlayArt, player, stage, practice, syncRoomSelect, view, debugPanel, lifecycle, dialogs, physics,
    visualRatio, cues, actionPulse, controlState, effects, gateLandmarkProgress, relayLandmarkProgress,
    paths, settings, replayArt, touchRecallButton, devices
  });
  const attempts = createAttempts({
    controlState, player, clearGrabToggle, game, parseRoom, scoring, rooms, assistActive,
    snapCameraToPlayer, resetActionVisuals, triggerActionVisual, roomIntroDuration, cues, physics, view,
    audio, notices, effects, roomWorldWidth, clampCamera, cameraSideCrop, coach, pathRecorder, practice,
    training, practicePanel, playSound, paths, restorePlayableFocus, restartControlHint,
    gameplayInputSource, hud, settings
  });
  const interactions = createInteractions({
    assistActive, player, getPlayerBox, game, scoring, playSound, totalLumens, notices, effects,
    settings, movement, triggerActionVisual, controlState, attempts, paths, beginSummitReveal, physics,
    obstacles
  });
  const entityArt = createEntityArt({
    coach, game, player, roomWorldWidth, ctx, performanceShadowBlur, settings, replayArt, interactions,
    roundRect, view, terrainMap, getPlayerBox, overlayArt,
    drawRoomTerrainPreview: (...args) => mapPreview.drawRoomTerrainPreview(...args)
  });
  const terrainArt = createTerrainArt({
    game, view, settings, ctx, entityArt, canvas, roundRect
  });
  const mapPreview = createMapPreview({
    pauseTerrain, openPanel, roomSelect, game, roomTerrain, dialogs, updateRoomBrief, practicePanel,
    terrainMap, entityArt, notices
  });
  createDiagnostics({
    notices, training, practice, coach, settings, game, roomWorldWidth, view, lifecycle, summary,
    recordsEligible, records, devices, copyTextWithDownloadFallback, playSound
  });
  const summitReview = createSummitReview({
    game, totalLumens, practice, overlay, syncGameplayAccessibility, summary,
    copyTextWithDownloadFallback, notices, playSound, coach, training, lifecycle, practicePanel,
    jumpToRoom
  });

  const { drawPlayerAura, drawGhosts, drawPlayer } = createPlayerRenderer(ctx, {
    player, ghosts: effects.ghosts, palette, settings, MOVE_SPEED, DASH_TIME,
    visualRatio, roundRect, performanceShadowBlur, isPortraitViewport,
    reducedMotion: () => view.prefersReducedMotion
  });

  attempts.resetToStart(0);
  syncComfortSettings();
  hud.updateHud();
  refreshStartOverlay();

  const controls = bindControls({
    window, document, settingsPanel, dialogs, devices, captureKeyBinding, shouldBlockKey,
    openSettingsPanel, closeSettings, cutJump: movement.cutJump, resumeGameplayFromInput,
    playing: () => game.started && !game.won,
    unavailable: () => lifecycle.unavailable || saveState.replacingSave,
    capturing: () => Boolean(pendingBindingAction),
    customModifiers: () => game.started && !game.won && !dialogs.visible && settings.controlsPreset === "custom"
      ? Object.values(effectiveBindings()) : [],
    jumpKey: code => effectiveBindings().jump === code,
    onKey: handleKey,
    onTouch(action) {
      controlState.lastGameplayInput = "touch";
      if (action === "left" || action === "right") return;
      queueAction(action);
      if (canStartFromMenu()) begin();
    }
  });

  function handleKey(code) {
    const bindings = effectiveBindings();
    const action = BINDING_ACTIONS.find(name => bindings[name] === code);
    if (action) {
      resumeGameplayFromInput();
      controlState.lastGameplayInput = "keyboard";
      queueAction(action);
    }
    if (code === "F3") toggleDebug();
    if (code === "KeyO") toggleSettings();
    if (code === "KeyP") togglePracticePanel();
    if (canStartFromMenu() && isStartCodeData(code, bindings)) begin();
    if (action === "retry" && game.started) {
      if (game.won) hardReset();
      else attempts.quickRetry();
    }
    if (action === "roomRestart" && game.started && !game.won) attempts.restartCurrentRoom();
    if (action === "recall" && game.started && !game.won) movement.recallToAnchor();
    if (view.debugVisible && code.startsWith("Digit")) {
      const digit = Number(code.slice(5));
      const target = digit === 0 ? 9 : digit - 1;
      if (target >= 0 && target < maps.length) jumpToRoom(target);
    }
    if (view.debugVisible && code === "KeyH" && game.started && !game.won && game.roomIndex === maps.length - 1) {
      beginSummitReveal({ isBest: false, assisted: game.runUsedAssist, partial: true, drillResult: null });
    }
  }

  if (["127.0.0.1", "localhost"].includes(window.location.hostname)) {
    window.addEventListener("summit-spark:test-action", (event) => {
      const action = event instanceof CustomEvent ? event.detail : "";
      if (action === "jump") setInputBuffer(player, "jump", JUMP_BUFFER_TIME);
      if (action === "dash") {
        setInputBuffer(player, "dash", DASH_BUFFER_TIME);
        if (game.started && !game.won && player.deadTimer <= 0 && player.dashes > 0 && player.dashCooldown <= 0) {
          movement.startDash(getInput());
        }
      }
      if (action === "springApexDash" && game.started && !game.won && player.deadTimer <= 0) {
        // Local-only physics probe: keep the test deterministic without changing
        // the normal keyboard/gamepad delivery path used by players.
        player.dashes = Math.max(1, Number.isFinite(player.dashes) ? player.dashes : 1);
        player.dashCooldown = 0;
        // Aim into the open upper lane so a slow CI frame cannot turn the
        // instrumentation probe into an authored hazard collision before the
        // apex cue is observable.
        movement.startDash({ x: 0, y: -1, grab: false });
        window.__summitSmokeSpringApexSpeed = Math.hypot(player.vx, player.vy);
      }
      if (action === "corruptMotion") {
        player.x = Number.NaN;
        player.vx = Number.POSITIVE_INFINITY;
        game.cameraX = Number.NaN;
      }
      if (action === "corruptStructure") {
        // Local-only resilience probe: simulate a damaged transient object
        // before the next update touches room/entity collections.
        player.respawnLumens = null;
        game.room.entities = null;
        game.collected = null;
      }
      if (action === "prepareBackwardTransition" && game.started && !game.won && game.roomIndex > 0) {
        // Local-only transition probe: model a room that was entered with a
        // previous fault and a Lumen already banked in the room to the left.
        // The next update crosses the real boundary code path; no production
        // input or save path can invoke this action.
        game.roomAttemptClean = false;
        game.roomMistakes[game.roomIndex] = Math.max(1, game.roomMistakes[game.roomIndex] || 0);
        practice.activeDrill = createDrillData(game.roomIndex, "clean", "回退探针", ROOM_TARGETS[game.roomIndex] || 0);
        const previousRoom = game.roomIndex - 1;
        const previousRows = maps[previousRoom] || [];
        const lumenRow = previousRows.findIndex((row) => typeof row === "string" && row.includes("L"));
        if (lumenRow >= 0) {
          const lumenColumn = previousRows[lumenRow].indexOf("L");
          if (lumenColumn >= 0) game.collected.add(`${previousRoom}:${lumenColumn}:${lumenRow}`);
        }
        player.x = -player.w - 6;
      }
      if (action === "throwFrame") {
        // Local-only loop-boundary probe: prove a thrown render/update frame
        // cannot permanently orphan the requestAnimationFrame chain.
        window.__summitSmokeThrowFrame = true;
      }
    });
  }

  function canvasBufferScale() {
    if (settings.lowPerformance) return 1;
    const rect = canvas.getBoundingClientRect();
    const cssScale = Math.max(rect.width / W, rect.height / H);
    const desired = cssScale * Math.max(1, window.devicePixelRatio || 1);
    const roundedUp = Math.ceil(desired / CANVAS_BUFFER_SCALE_STEP) * CANVAS_BUFFER_SCALE_STEP;
    return Math.max(1, Math.min(CANVAS_BUFFER_SCALE_MAX, roundedUp));
  }

  function configureCanvasBuffer({ allowContextLost = false } = {}) {
    if (lifecycle.contextLost && !allowContextLost) return;
    menuScenePainted = false;
    lastPanelPaintSlot = -1;
    const scale = canvasBufferScale();
    const width = Math.round(W * scale);
    const height = Math.round(H * scale);
    if (canvas.width !== width || canvas.height !== height) {
      terrainArt.clearSprites();
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function markAppReady() {
    document.documentElement.classList.add("app-ready");
    if (bootFallback) bootFallback.setAttribute("aria-hidden", "true");
    maybeShowStorageRepairToast();
  }

  function maybeShowStorageRepairToast() {
    if (saveState.storageHealthToastShown || !saveState.storageHealthMessage) return;
    saveState.storageHealthToastShown = true;
    notices.setGameStatus(saveState.storageHealthMessage);
    const repaired = saveState.storageHealthMessage.includes("修复");
    notices.showGameTip(saveState.storageHealthMessage, repaired ? "已忽略损坏字段，训练档案可继续使用" : "本次游玩可继续，但进度可能无法写入", "storage", GAME_TIP_TIME, 4);
  }

  function releaseAllInputs(options) {
    controls.release(options);
    clearGrabToggle();
    clearInputBuffers(player);
    resetActionPulses();
  }

  function restorePlayableFocus() {
    lifecycle.resumeInput();
    game.timingInputReady = true;
    devices.clearEdges();
  }

  function resumeGameplayFromInput() {
    const shouldResume = shouldResumeGameplayInputData({
      started: game.started,
      won: game.won,
      documentHidden: lifecycle.unavailable,
      settingsVisible: dialogs.visible,
      focusPaused: lifecycle.focusPaused
    });
    if (!shouldResume) return false;
    lifecycle.resumeInput();
    return true;
  }

  canvas.addEventListener("pointerdown", focusGame);
  function displayStatus(status) {
    if (status === "restored") {
      notices.clearGameTip("display");
      notices.setGameStatus(game.started && !game.won ? "画面已恢复 · 可继续前进" : "画面已恢复");
    } else if (status === "lost") {
      notices.setGameStatus("画面暂时失去绘制上下文 · 正在恢复");
    } else {
      notices.setGameStatus("画面恢复失败 · 请刷新页面重新载入游戏");
      notices.showGameTip("画面恢复失败", "请刷新页面重新载入游戏", "display", GAME_TIP_TIME, 5);
    }
  }

  const syncReducedMotionPreference = (event = reducedMotionQuery) => {
    view.prefersReducedMotion = Boolean(event?.matches);
    stage?.classList.toggle("reduced-motion", view.prefersReducedMotion);
  };
  reducedMotionQuery?.addEventListener?.("change", syncReducedMotionPreference);
  syncReducedMotionPreference();
  configureCanvasBuffer();
  window.addEventListener("resize", configureCanvasBuffer);
  const canvasLayoutObserver = new ResizeObserver(() => configureCanvasBuffer());
  canvasLayoutObserver.observe(canvas);
  startButton.addEventListener("click", begin);
  guestEntryButton?.addEventListener("click", accounts.startGuestClimb);
  window.addEventListener("keydown", () => {
    entryGate?.classList.remove("entry-initial-focus");
  }, { capture: true, once: true });
  accountEntryButton?.addEventListener("click", accounts.openAccountPanel);
  openTrainingButton?.addEventListener("click", openStartTrainingPanel);
  startSettingsButton?.addEventListener("click", openSettingsPanel);
  startAccountButton?.addEventListener("click", accounts.openAccountPanel);
  resumeTrainingButton?.addEventListener("click", resumeRecommendedTraining);
  if (new URLSearchParams(window.location.search).has("play")) {
    requestAnimationFrame(begin);
  }
  settingsButton?.addEventListener("click", toggleSettings);
  practiceButton?.addEventListener("click", togglePracticePanel);
  overlay.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("#finishMenu")) {
      returnToMenu();
      return;
    }
    const restart = event.target instanceof Element ? event.target.closest("#restartButton") : null;
    if (restart && overlay.contains(restart)) hardReset();
  });
  document.getElementById("confirmLeave").addEventListener("click", returnToMenu);
  document.addEventListener("pointerdown", closeSettingsFromOutside, true);
  settingsBackdrop?.addEventListener("click", closeSettingsFromBackdrop);
  settingsCloseButton?.addEventListener("click", closeSettings);
  shakeSlider?.addEventListener("input", () => {
    settings.shake = Number(shakeSlider.value);
    writeSettings();
  });
  debugToggle?.addEventListener("change", () => setDebugVisible(debugToggle.checked));
  calmEffectsToggle?.addEventListener("change", () => {
    settings.calmEffects = calmEffectsToggle.checked;
    writeSettings();
  });
  lowPerformanceToggle?.addEventListener("change", () => {
    settings.lowPerformance = lowPerformanceToggle.checked;
    syncComfortSettings();
    configureCanvasBuffer();
    writeSettings();
    notices.setGameStatus(settings.lowPerformance ? "低性能模式已开启" : "低性能模式已关闭");
  });
  practiceLinesToggle?.addEventListener("change", () => {
    settings.practiceLines = practiceLinesToggle.checked;
    writeSettings();
  });
  ghostOpacitySlider?.addEventListener("input", () => {
    settings.ghostOpacity = Number(ghostOpacitySlider.value);
    writeSettings();
  });
  assistModeSelect?.addEventListener("change", () => {
    settings.assistMode = assistModeSelect.value === "gentle" ? "gentle" : "off";
    if (game.started && assistActive()) {
      game.runUsedAssist = true;
      player.stamina = MAX_STAMINA;
      movement.restoreDashCharge();
      practice.activeChallenge = null;
    }
    syncComfortSettings();
    writeSettings();
    notices.setGameStatus(assistActive() || (game.started && game.runUsedAssist) ? assistNote.textContent : "辅助已关闭");
  });
  function syncAudioSettings() {
    audio.syncVolume();
    audioTestStatus.textContent = !settings.audioEnabled ? "已静音" : settings.audioVolume <= 0 ? "音量为零" : "试听";
  }

  audioToggle?.addEventListener("change", () => {
    settings.audioEnabled = audioToggle.checked;
    writeSettings();
    syncAudioSettings();
    if (settings.audioEnabled) playSound("ui");
    notices.setGameStatus(!settings.audioEnabled ? "声音已关闭" : settings.audioVolume > 0 ? "声音已开启" : "音量为零，请调高音量");
  });
  audioVolumeSlider?.addEventListener("input", () => {
    settings.audioVolume = Number(audioVolumeSlider.value);
    writeSettings();
    syncAudioSettings();
    playSound("ui");
  });
  for (const slider of [shakeSlider, ghostOpacitySlider, audioVolumeSlider, gamepadDeadzoneSlider, touchSizeSlider]) {
    slider?.addEventListener("input", () => syncRangeValue(slider));
  }
  audioTestButton?.addEventListener("click", async () => {
    const session = dialogs.session;
    const result = await audio.playAudioTestPattern();
    if (!result || session !== dialogs.session || !audioTestButton.closest("details").open) return;
    const status = {
      muted: "音效已关闭，请先开启音效",
      zero: "音量为零，请调高音量",
      playing: "声音试听：输入、Spark、清房",
      unavailable: "声音暂不可用 · 请检查浏览器声音权限"
    };
    if (result === "unavailable") audioTestStatus.textContent = "暂不可用";
    if (result === "playing") audioTestStatus.textContent = "试听";
    notices.setGameStatus(status[result]);
  });
  settingsPanel.addEventListener("input", () => dialogs.updatePreviews(settings));
  settingsPanel.addEventListener("change", () => dialogs.updatePreviews(settings));
  settingsPanel.querySelector(".settings-group-account").addEventListener("toggle", event => {
    if (!event.target.open) accounts.maskPassword();
  });
  settingsPanel.querySelector(".settings-group-audio").addEventListener("toggle", event => {
    if (!event.target.open) audio.cancelPreview();
  });
  controlPresetSelect?.addEventListener("change", () => {
    const nextPreset = controlPresetSelect.value;
    settings.controlsPreset = nextPreset === "custom" || CONTROL_PRESETS[nextPreset] ? nextPreset : "comfort";
    releaseAllInputs();
    syncKeyBindingEditor();
    writeSettings();
    notices.setGameStatus(settings.controlsPreset === "custom" ? "已启用自定义键位" : `键位方案：${settings.controlsPreset === "classic" ? "经典" : "舒适"}`);
  });
  keyboardLayoutSelect?.addEventListener("change", () => {
    settings.keyboardLayout = keyboardLayoutSelect.value === "mac" ? "mac" : "pc";
    releaseAllInputs();
    syncKeyBindingEditor();
    writeSettings();
    const preserved = settings.controlsPreset === "custom" ? "，自定义键位保持不变" : "";
    notices.setGameStatus(`${settings.keyboardLayout === "mac" ? "已切换 Mac 键盘标识" : "已切换 Windows / Linux 键盘标识"}${preserved}`);
  });
  document.querySelectorAll("[data-layout-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!keyboardLayoutSelect) return;
      keyboardLayoutSelect.value = button.dataset.layoutChoice === "mac" ? "mac" : "pc";
      keyboardLayoutSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
  });
  document.querySelectorAll("[data-preset-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!controlPresetSelect) return;
      controlPresetSelect.value = button.dataset.presetChoice || "comfort";
      controlPresetSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
  });
  document.querySelectorAll("[data-grab-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!grabModeSelect) return;
      grabModeSelect.value = button.dataset.grabChoice === "toggle" ? "toggle" : "hold";
      grabModeSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
  });
  keyBindingEditor?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-binding-action]");
    if (!(button instanceof HTMLButtonElement)) return;
    beginKeyBindingCapture(button.dataset.bindingAction || "");
  });
  resetKeyBindingsButton?.addEventListener("click", () => {
    settings.customBindings = defaultBindingsForLayout(settings.keyboardLayout);
    settings.controlsPreset = "custom";
    pendingBindingAction = "";
    bindingCaptureSnapshot = null;
    releaseAllInputs();
    syncKeyBindingEditor();
    writeSettings();
    notices.setGameStatus("已恢复当前键盘布局");
  });
  grabModeSelect?.addEventListener("change", () => {
    settings.grabMode = grabModeSelect.value === "toggle" ? "toggle" : "hold";
    clearGrabToggle();
    syncKeyBindingEditor();
    writeSettings();
    notices.setGameStatus(settings.grabMode === "toggle" ? "抓墙模式：切换" : "抓墙模式：按住");
    focusGame();
  });
  gamepadDeadzoneSlider?.addEventListener("input", () => {
    settings.gamepadDeadzone = clampGamepadDeadzone(Number(gamepadDeadzoneSlider.value));
    writeSettings();
    notices.setGameStatus(`手柄死区 ${settings.gamepadDeadzone.toFixed(2)}`);
    focusGame();
  });
  touchSizeSlider?.addEventListener("input", () => {
    settings.touchSize = clampTouchSize(Number(touchSizeSlider.value));
    syncComfortSettings();
    writeSettings();
    notices.setGameStatus(`触控偏好 ${settings.touchSize}px`);
    focusGame();
  });
  focusResetButton?.addEventListener("click", () => {
    if (!confirmFocusReset()) return;
    resetFocusStats();
    notices.setGameStatus("专注训练统计已清空");
    focusGame();
  });
  populateRoomSelect();
  accounts.initEntryMode();
  syncSettingsPanel();
  scoring.syncChallengeWins();
  accounts.initCloudAccount();

  document.querySelectorAll("[data-touch-command], [data-pause-retry]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      if (!game.started) {
        begin();
        return;
      }
      if (pauseRetries.contains(button)) {
        if (!dialogs.visible || game.won) return;
        closeSettings();
      } else {
        controlState.lastGameplayInput = "touch";
      }
      const command = button.dataset.touchCommand || button.dataset.pauseRetry;
      if (command === "retry") {
        if (game.won) hardReset();
        else attempts.quickRetry();
      } else if (command === "roomRestart" && !game.won) {
        attempts.restartCurrentRoom();
      }
    });
  });

  markAppReady();
  scenery.requestRoomPainting(0);
  terrainArt.requestTerrainMaterial(0);
  entityArt.requestLumenSheet();
  lifecycle.scheduleFrame();

  function parseRoom(index) {
    return rooms.create(index, game.collected, practice.practiceKnownLumens);
  }

  function roomWorldWidth() {
    return game.room?.worldWidth || W;
  }

  function cameraSideCrop() {
    return portraitViewport.matches ? (W - 640) / 2 : 0;
  }

  function cameraViewportWidth() {
    return W - cameraSideCrop() * 2;
  }

  function clampCamera(value) {
    const crop = cameraSideCrop();
    const minCamera = -crop;
    const maxCamera = Math.max(minCamera, roomWorldWidth() - W + crop);
    return Math.max(minCamera, Math.min(maxCamera, value));
  }

  function snapCameraToPlayer() {
    const crop = cameraSideCrop();
    game.cameraTargetX = clampCamera(player.x + player.w / 2 - crop - cameraViewportWidth() * 0.42);
    game.cameraX = game.cameraTargetX;
  }

  function updateCamera(dt) {
    const crop = cameraSideCrop();
    const next = cameraFollowData({
      cameraX: game.cameraX + crop,
      targetX: game.cameraTargetX + crop,
      playerCenter: player.x + player.w / 2,
      velocityX: player.vx,
      worldWidth: roomWorldWidth(),
      viewportWidth: cameraViewportWidth(),
      dt
    });
    game.cameraX = next.cameraX - crop;
    game.cameraTargetX = next.targetX - crop;
  }

  function isGamePaused() {
    return (dialogs.visible || lifecycle.unavailable || lifecycle.focusPaused || saveState.replacingSave) && game.started && !game.won;
  }

  function openingActStatus(prefix = "游戏开始") {
    const opening = CHAPTER_EXPERIENCE[ROOM_CHAPTER_INDEXES[CHAPTER_START_ROOMS[0]] || 0];
    return `${prefix} · ${opening?.title || "第一幕"}：${opening?.vow || "继续向上。"}`;
  }

  function needsOpeningControlsHint() {
    const hasRoomResult = records.bestRoomTimes.some((seconds) => Number(seconds) > 0)
      || records.roomFocus.some((entry) => entry && (entry.clears > 0 || entry.drills > 0));
    return !hasRoomResult && (records.profile.summitClears || 0) === 0;
  }

  function roomIntroDuration(index = game.roomIndex) {
    return CHAPTER_RAMP_ROOMS.has(index) ? CHAPTER_RAMP_INTRO_TIME : ROOM_INTRO_TIME;
  }

  function gameplayInputSource() {
    if (controlState.lastGameplayInput && (controlState.lastGameplayInput !== "gamepad" || devices.status.connected)) {
      return controlState.lastGameplayInput;
    }
    return coarsePointerQuery?.matches ? "touch" : "keyboard";
  }

  function restartControlHint(source, bindings = effectiveBindings()) {
    if (source === "gamepad") return "View 回到检查点 · 双摇杆按下 重开本房";
    if (source === "touch") return "暂停可回到检查点或重开本房";
    return `${keyCodeLabel(bindings.retry)} 回到检查点 · ${keyCodeLabel(bindings.roomRestart)} 重开本房`;
  }

  function startOpeningGuide() {
    if (practice.activeDrill || practice.activeChallenge || practice.activeRouteContract || practice.activeFeelFixture || !needsOpeningControlsHint()) return;
    game.openingGuideActive = true;
    game.roomIntroTimer = 0;
  }

  function syncOpeningGuide() {
    const hidden = !game.started || game.won || game.roomIndex !== 0 || !game.openingGuideActive
      || dialogs.visible || notices.gameTipVisible();
    const source = hidden ? "" : gameplayInputSource();
    const useRoomBrief = source === "touch" && portraitViewport.matches;
    const show = Boolean(source) && !useRoomBrief;
    if (openingGuide.hidden === show) openingGuide.hidden = !show;
    if (source) notices.setElementAttribute(canvas, "aria-describedby", useRoomBrief ? portraitRoomGoal.id : openingGuide.id);
    else if (canvas.hasAttribute("aria-describedby")) canvas.removeAttribute("aria-describedby");
    if (!show) return;

    const bindings = effectiveBindings();
    const labels = source === "gamepad" ? ["左摇杆", "A"] : source === "touch" ? ["›", "跳"]
      : [keyCodeLabel(bindings.right), keyCodeLabel(bindings.jump)];
    openingGuideKeys.forEach((cap, index) => notices.setElementText(cap, labels[index]));
  }

  function canStartFromMenu() {
    return !game.started && !dialogs.visible && !startPanel.classList.contains("entry-pending");
  }

  function begin() {
    if (lifecycle.contextLost) {
      notices.setGameStatus("画面正在恢复 · 请稍候");
      return;
    }
    // A menu preview of assist must not disqualify a later unassisted start.
    game.runUsedAssist = assistActive();
    player.lumenReserve = game.runUsedAssist;
    movement.restoreDashCharge();
    // The confirmation button can share a binding with jump or dash.
    devices.clearEdges();
    clearInputBuffers(player);
    resetActionPulses();
    game.started = true;
    lifecycle.resumeInput();
    game.roomIntroTimer = roomIntroDuration(0);
    startOpeningGuide();
    practicePanel.clearTransientTrainingResults();
    audio.unlockAudio();
    overlay.classList.add("hidden");
    dialogs.hide();
    // Populate the first touch hint before the canvas receives focus.
    hud.updateHud();
    syncSettingsVisibility();
    notices.setGameStatus(openingActStatus());
    focusGame();
  }

  function startSummitChallenge(challengeId = "clear") {
    if (lifecycle.contextLost) {
      notices.setGameStatus("画面正在恢复 · 请稍候");
      return;
    }
    const challenge = coach.challengeById(challengeId);
    practice.activeDrill = null;
    practice.activeChallenge = coach.createActiveChallenge(challenge.id);
    game.started = true;
    dialogs.hide();
    syncSettingsVisibility();
    hardReset({ keepChallenge: true });
    practicePanel.clearTransientTrainingResults();
    overlay.classList.add("hidden");
    syncGameplayAccessibility();
    notices.setGameStatus(`挑战路线开始：${challenge.label} · ${challenge.goal}`);
    focusGame();
  }

  function hasTrainingProgress() {
    return records.bestTime > 0
      || records.bestRoomTimes.some((time) => time > 0)
      || records.roomFocus.some((entry) => {
        return entry.faults > 0 || entry.clears > 0 || entry.drills > 0 || entry.cleanWins > 0 || entry.paceWins > 0 || entry.styleWins > 0 || entry.expertWins > 0;
      });
  }

  function refreshStartOverlay() {
    const target = coach.recommendedPracticeRoom();
    const mode = coach.resolveDrillMode(target);
    const progress = hasTrainingProgress();
    const canResume = progress && Number.isInteger(target) && target >= 0 && target < maps.length;
    overlay.classList.add("ready");
    if (startReadiness) startReadiness.textContent = progress ? "已读取" : "准备";
    if (loadStatus) {
      loadStatus.textContent = progress
        ? `建议 R${target + 1} ${training.trainingModeName(mode)}`
        : "准备就绪";
    }
    if (startButton) startButton.textContent = progress ? "自由攀登" : "开始攀登";
    if (resumeTrainingButton) {
      resumeTrainingButton.classList.toggle("hidden", !canResume);
      resumeTrainingButton.textContent = canResume ? `继续训练 · R${target + 1} ${training.trainingModeName(mode)}` : "继续训练";
      resumeTrainingButton.setAttribute("aria-hidden", String(!canResume));
    }
    syncGameplayAccessibility();
  }

  function syncGameplayAccessibility() {
    const overlayVisible = !overlay.classList.contains("hidden");
    const overlayOwnsInteraction = !game.started || overlayVisible;
    const available = !overlayOwnsInteraction && !dialogs.visible;
    overlay.hidden = !overlayVisible;
    overlay.setAttribute("aria-hidden", String(!overlayVisible || dialogs.visible));
    if (overlayVisible && !dialogs.visible) overlay.removeAttribute("inert");
    else overlay.setAttribute("inert", "");
    for (const surface of [gameHud, touchControls]) {
      if (!surface) continue;
      surface.hidden = overlayOwnsInteraction;
      if (available) surface.removeAttribute("inert");
      else surface.setAttribute("inert", "");
      surface.setAttribute("aria-hidden", String(!available));
    }
    if (available) canvas.removeAttribute("inert");
    else canvas.setAttribute("inert", "");
    canvas.setAttribute("aria-hidden", String(!available));
    canvas.tabIndex = available ? 0 : -1;
    syncOpeningGuide();
  }

  function resumeRecommendedTraining() {
    if (!training.canStartTraining()) return;
    const target = coach.recommendedPracticeRoom();
    const mode = coach.resolveDrillMode(target);
    if (!Number.isInteger(target) || target < 0 || target >= maps.length) {
      openStartTrainingPanel();
      return;
    }
    practicePanel.clearTransientTrainingResults();
    training.startRoomDrill(target, mode);
  }

  function openStartTrainingPanel(event) {
    openPanel("practice", event?.currentTarget);
  }

  function openSettingsPanel(event) {
    openPanel("settings", event?.currentTarget);
  }

  function openPanel(mode, trigger) {
    accounts.maskPassword();
    audio.silence();
    dialogs.open(mode, trigger);
    if (mode === "practice" && roomSelect) roomSelect.value = String(game.roomIndex);
    releaseAllInputs();
    syncSettingsPanel();
    if (mode === "practice") refreshRoomSelectOptions();
    else accounts.flushDeferredAccountUi();
    notices.setGameStatus(mode === "practice" ? "练习面板已打开" : mode === "account" ? "账号已打开"
      : game.started && !game.won ? "设置已打开，游戏暂停" : "设置已打开");
    dialogs.focusPanel();
  }

  function resetRunState(fullRoute) {
    resetRun(game, { fullRoute, assisted: assistActive() });
    notices.clearFocusPopup();
    notices.clearMasteryPopup();
    notices.clearSplitPopup();
    audio.resetAmbient();
    effects.resetEffects();
    pathRecorder.clearRecentPath();
    pathRecorder.clearRoomPath();
    notices.clearGameTip();
    resetActionPulses();
    closeRunOverlay();
  }

  function hardReset(options = {}) {
    practice.practiceKnownLumens.clear();
    resetRunState(true);
    training.applyTrainingTransition("hardReset", {
      keepChallenge: Boolean(options.keepChallenge) && !assistActive(),
      keepRoute: Boolean(options.keepRoute),
      keepFeel: Boolean(options.keepFeel)
    });
    syncGameplayAccessibility();
    attempts.resetToStart(0);
    startOpeningGuide();
    syncOpeningGuide();
    refreshRoomSelectOptions();
    hud.updateHud();
    notices.setGameStatus(openingActStatus("游戏重开"));
    focusGame();
  }

  function returnToMenu() {
    if (!game.started || saveState.replacingSave) return;
    audio.silence();
    cancelKeyBindingCapture({ announce: false });
    releaseAllInputs();
    dialogs.hide();
    game.started = false;
    practice.practiceKnownLumens.clear();
    resetRunState(true);
    training.applyTrainingTransition("hardReset");
    practicePanel.clearTransientTrainingResults();
    attempts.resetToStart(0);
    resetFrameClock();
    menuScenePainted = false;
    // Summit review replaces the launch markup. Reuse the original bound controls.
    overlay.replaceChildren(entryGate, startPanel);
    entryGate.classList.add("hidden");
    startPanel.classList.remove("entry-pending");
    overlay.classList.remove("hidden");
    syncSettingsVisibility();
    refreshStartOverlay();
    startButton.focus({ preventScroll: true });
    notices.setGameStatus("已返回主菜单");
  }

  function closeRunOverlay() {
    overlay.classList.remove("finish-overlay");
    overlay.classList.add("hidden");
    overlay.removeAttribute("role");
    overlay.removeAttribute("aria-modal");
    overlay.removeAttribute("aria-labelledby");
    overlay.scrollTop = 0;
  }

  function jumpToRoom(index, options = {}) {
    if (lifecycle.contextLost) {
      notices.setGameStatus("画面正在恢复 · 请稍候");
      return;
    }
    practice.practiceKnownLumens = new Set(options.knownLumens);
    resetRunState(false);
    training.applyTrainingTransition("jumpRoom", {
      keepDrill: Boolean(options.keepDrill),
      keepChallenge: Boolean(options.keepChallenge),
      keepRoute: Boolean(options.keepRoute),
      keepFeel: Boolean(options.keepFeel)
    });
    game.started = true;
    syncGameplayAccessibility();
    attempts.resetToStart(index);
    if (options.chapterEntry && [3, 6, 8].includes(index)) attempts.beginChapterEntry(index);
    refreshRoomSelectOptions();
    hud.updateHud();
    focusGame();
  }

  function resetFrameClock() {
    lastTime = performance.now();
    physicsAccumulator = 0;
  }

  function runtimeCriticalStateFinite() {
    const playerNumbersFinite = PLAYER_RUNTIME_NUMBER_FIELDS.every((field) => Number.isFinite(player[field]));
    const worldNumbersFinite = [game.cameraX, game.cameraTargetX, game.runTime, game.roomTime, game.flowScore, game.flowPeak, game.hitStopTimer, game.room?.dynamicTime]
      .every(Number.isFinite);
    const roomStructureValid = validRoomState(game.room, ROWS, VIEW_COLS)
      && Array.isArray(player.respawnLumens)
      && player.respawnLumens.every((id) => typeof id === "string")
      && game.collected instanceof Set;
    return playerNumbersFinite
      && worldNumbersFinite
      && roomStructureValid
      && Number.isInteger(game.roomIndex)
      && game.roomIndex >= 0
      && game.roomIndex < maps.length
      && Number.isInteger(player.respawnRoom)
      && player.respawnRoom >= 0
      && player.respawnRoom < maps.length
      && (player.facing === -1 || player.facing === 1)
      && Array.isArray(game.runRoomTimes)
      && game.runRoomTimes.every(Number.isFinite);
  }

  function recoverInvalidRuntimeState() {
    if (runtimeCriticalStateFinite()) return false;
    const roomCandidate = Number.isInteger(player.respawnRoom)
      && player.respawnRoom >= 0
      && player.respawnRoom < maps.length
      ? player.respawnRoom
      : Number.isInteger(game.roomIndex) && game.roomIndex >= 0 && game.roomIndex < maps.length
        ? game.roomIndex
        : 0;
    game.roomIndex = roomCandidate;
    player.respawnRoom = roomCandidate;
    if (!(game.collected instanceof Set)) game.collected = new Set();
    if (!Array.isArray(player.respawnLumens)) player.respawnLumens = [];
    const entrySpawn = rooms.entry(roomCandidate);
    if (!Number.isFinite(player.respawnX) || !Number.isFinite(player.respawnY)) {
      player.respawnX = entrySpawn.x;
      player.respawnY = entrySpawn.y;
      player.respawnLumens = [];
    }
    player.respawnRoomTime = Number.isFinite(player.respawnRoomTime)
      ? Math.max(0, player.respawnRoomTime)
      : 0;
    player.facing = player.facing === -1 ? -1 : 1;
    game.runRoomTimes = maps.map((_, index) => Number.isFinite(game.runRoomTimes?.[index])
      ? Math.max(0, game.runRoomTimes[index])
      : 0);
    game.runTime = game.runRoomTimes.reduce((total, seconds) => total + seconds, 0);
    game.roomTime = player.respawnRoomTime;
    game.flowScore = Number.isFinite(game.flowScore) ? Math.max(0, game.flowScore) : 0;
    game.flowPeak = Number.isFinite(game.flowPeak) ? Math.max(game.flowScore, game.flowPeak) : game.flowScore;
    game.hitStopTimer = 0;
    view.runtimeRecoveryCount += 1;
    attempts.respawn();
    notices.setGameStatus(`运行状态已恢复 · R${game.roomIndex + 1} · 可继续前进`);
    return true;
  }

  function frame(now) {
    if (["127.0.0.1", "localhost"].includes(window.location.hostname)
      && window.__summitSmokeThrowFrame) {
      window.__summitSmokeThrowFrame = false;
      throw new Error("summit smoke frame fault");
    }
    if (lifecycle.contextLost) return;
    const elapsed = Math.max(0, (now - lastTime) / 1000);
    lastTime = now;
    if (elapsed > 0 && elapsed < 1) view.fps = view.fps * 0.9 + (1 / elapsed) * 0.1;
    const menuFrame = !game.started;
    let inputEdgesConsumed = menuFrame;
    if (menuFrame) {
      updateGamepad();
      if (canStartFromMenu() && (devices.padPressed("jump") || devices.padPressed("dash"))) {
        begin();
      } else if (!dialogs.visible && devices.padPressed("jump") && entryGate && !entryGate.classList.contains("hidden")) {
        accounts.startGuestClimb();
      }
      if (!game.started) {
        // The illustrated menu only needs input, transient notices and its cached fallback.
        notices.updateGameTip(Math.min(elapsed, MAX_PHYSICS_FRAME));
        render(0);
        devices.clearEdges();
        return;
      }
    }
    const fixedFrame = fixedStepFrameData({
      elapsed,
      accumulator: physicsAccumulator,
      step: FIXED_PHYSICS_STEP,
      maxFrame: MAX_PHYSICS_FRAME,
      maxSteps: MAX_PHYSICS_STEPS
    });
    physicsAccumulator = fixedFrame.remainder;
    // Guard the frame boundary as well as the physics step. This keeps a
    // damaged transient collection from reaching pause/HUD/render branches
    // that intentionally run outside update().
    if (recoverInvalidRuntimeState()) {
      hud.updateHud();
      render(now / 1000);
      return;
    }
    // A display frame owns one physical sample, even if it advances multiple physics steps.
    if (!menuFrame) updateGamepad();
    const paused = isGamePaused();
    if (paused || game.won) inputEdgesConsumed = true;
    updateGlobalEffects(paused ? 0 : fixedFrame.frameDt);
    audio.updateAmbientMusic(game.started && !game.won && !paused, chapterIndexForRoom(game.roomIndex), game.flowScore);

    if (game.started && !game.won && !paused) {
      for (let stepIndex = 0; stepIndex < fixedFrame.steps; stepIndex += 1) {
        if (game.chapterTransitionTicks > 0) {
          game.chapterTransitionTicks -= 1;
          movement.updateBuffers(fixedFrame.step);
          effects.updateParticles(fixedFrame.step * 0.22);
        } else {
          update(assistActive() ? fixedFrame.step * ASSIST_SPEED : fixedFrame.step, fixedFrame.stepClockDt);
        }
        if (stepIndex === 0) {
          devices.clearEdges();
          inputEdgesConsumed = true;
        }
        if (game.won) break;
      }
      hud.updateHud();
    } else {
      physicsAccumulator = 0;
      effects.updateParticles(paused ? fixedFrame.frameDt * 0.25 : fixedFrame.frameDt);
      effects.updateGhosts(paused ? 0 : fixedFrame.frameDt);
      scoring.updateRelayChain(paused ? 0 : fixedFrame.frameDt);
      if (paused) hud.updateHud();
    }

    syncOpeningGuide();
    // Keep inputs at display cadence while the pause sheet covers the moving scenery.
    const panelPaintSlot = dialogs.visible ? Math.floor(now / PANEL_PAINT_INTERVAL_MS) : -1;
    if (!dialogs.visible || panelPaintSlot !== lastPanelPaintSlot) render(now / 1000);
    lastPanelPaintSlot = panelPaintSlot;
    if (inputEdgesConsumed) devices.clearEdges();
  }

  function recoverFrame() {
    try {
      if (recoverInvalidRuntimeState()) {
        notices.setGameStatus("运行状态已恢复 · 可继续前进");
        return true;
      }
    } catch (error) {
      console.error("[summit-spark] state recovery failed", error);
    }
    if (game.started && !game.won) {
      notices.setGameStatus(`运行状态异常 · 已暂停 · ${restartControlHint(gameplayInputSource())}`);
      return false;
    }
    return true;
  }

  function update(dt, clockDt = dt) {
    if (assistActive()) game.runUsedAssist = true;
    if (recoverInvalidRuntimeState()) {
      return;
    }

    // Advancing a route owns these ticks. The previous room has already settled.
    if (practice.activeRouteContract?.transitionTime > 0) {
      practice.activeRouteContract.transitionTime = Math.max(0, practice.activeRouteContract.transitionTime - dt);
      if (!practice.activeRouteContract.transitionTime) training.startRouteContractStep();
      return;
    }
    scoring.updateRelayChain(dt);
    updateActionVisuals(dt);

    if (game.hitStopTimer > 0) {
      // Device edges last one physics step. Keep a tapped move until the freeze lifts,
      // just as the keyboard and touch handlers do when the input reaches them.
      if (devices.padPressed("jump")) setInputBuffer(player, "jump", JUMP_BUFFER_TIME);
      if (devices.padPressed("dash")) setInputBuffer(player, "dash", DASH_BUFFER_TIME);
      game.hitStopTimer = Math.max(0, game.hitStopTimer - dt);
      effects.updateParticles(dt * 0.3);
      effects.updateGhosts(dt);
      return;
    }

    movement.updateBuffers(dt);
    updateGrabModeState();
    if (player.deadTimer > 0) {
      player.deadTimer -= dt;
      effects.updateParticles(dt);
      effects.updateGhosts(dt);
      if (player.deadTimer <= 0) {
        attempts.respawn({ preserveInputBuffers: true });
      }
      return;
    }

    const input = getInput();
    interactions.updateDynamicObstacles(dt);
    const timingIntent = hasTimingIntent(input);
    if (!timingIntent) game.timingInputReady = true;
    if (!game.timingArmed && timingIntent && game.timingInputReady) {
      game.timingArmed = true;
      notices.setGameStatus(`R${game.roomIndex + 1} 计时开始`);
    }
    if (game.timingArmed) {
      game.runTime += clockDt;
      game.roomTime += clockDt;
      game.runRoomTimes[game.roomIndex] = (game.runRoomTimes[game.roomIndex] || 0) + clockDt;
    }
    movement.updateLastAim(input, dt);
    if (input.x !== 0) {
      player.facing = input.x;
    }

    player.wasGrounded = player.onGround;
    player.onGround = false;
    player.wallDir = physics.wallDirection(game.room, player);
    if (player.wallDir !== 0 && !player.wasGrounded) {
      player.wallCoyote = WALL_COYOTE_TIME;
      player.wallCoyoteDir = player.wallDir;
    } else {
      player.wallCoyote = Math.max(0, player.wallCoyote - dt);
      if (player.wallCoyote <= 0) player.wallCoyoteDir = 0;
    }
    player.coyote = player.wasGrounded ? COYOTE_TIME : Math.max(0, player.coyote - dt);
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    player.sparkHopTimer = Math.max(0, player.sparkHopTimer - dt);
    player.springLaunchTimer = Math.max(0, player.springLaunchTimer - dt);
    player.wallJumpLock = Math.max(0, player.wallJumpLock - dt);
    player.overdrive = Math.max(0, player.overdrive - dt);
    updateInputCues(input);

    if (player.onGround || player.wasGrounded) {
      player.stamina = MAX_STAMINA;
      movement.restoreGroundDashCharge();
      player.sparkHopTimer = 0;
      player.springLaunchTimer = 0;
      player.wallCoyote = 0;
      player.wallCoyoteDir = 0;
    }

    const wantsDash = hasInputBuffer(player, "dash") && player.dashes > 0 && player.dashCooldown <= 0;
    if (wantsDash) {
      movement.startDash(input);
    }

    if (player.dashTimer > 0) {
      player.dashTimer = Math.max(0, player.dashTimer - dt);
      const ghostTimerArmed = player.ghostTimer > 0;
      player.ghostTimer -= dt;
      if (player.ghostTimer <= 0) {
        if (ghostTimerArmed) effects.addGhost(settings.calmEffects ? 0.28 : 0.34);
        player.ghostTimer = settings.lowPerformance ? 0.08 : settings.calmEffects ? 0.055 : 0.04;
      }
      if (player.dashTimer <= 0) {
        player.vx *= 0.78;
        player.vy *= 0.62;
        movement.armSparkHop();
      }
    } else {
      if (physics.runGroundAir(player, input, dt)) {
        effects.emitSurfaceWallContact(player.x + (player.wallDir > 0 ? player.w : 0),
          player.y + player.h * 0.45, 2, player.wallDir, "slide");
      }
      if (assistActive()) player.stamina = MAX_STAMINA;
      if (physics.climb(player, input, dt)) {
        effects.emitSurfaceWallContact(player.x + (player.wallDir > 0 ? player.w : 0),
          player.y + player.h * 0.35, 1, player.wallDir, "climb");
      }
      if (assistActive()) player.stamina = MAX_STAMINA;
      movement.jump(input);
      physics.applyGravity(player, input, jumpHeld(), dt);
    }

    const fallSpeed = player.vy;
    physics.moveAxis(game.room, player, "x", player.vx * dt, movement.onGateBreak);
    const landing = physics.moveAxis(game.room, player, "y", player.vy * dt, movement.onGateBreak);
    if (landing) {
      if (landing === "lightStep" && !game.room.lightStep.landed) {
        game.room.lightStep.landed = true;
        playSound("lightStep", 0.65);
        effects.burst(player.x + player.w / 2, game.room.lightStep.y, "#ccefd6", 4, 58);
      }
      if (landing === "phase" && game.roomTech.gate && !game.roomTech.gatePhaseLanding) {
        scoring.markRoomTech("gatePhaseLanding");
      }
      movement.restoreGroundDashCharge();
    }
    const solidRecovery = attempts.unstuckFromSolids();
    if (solidRecovery?.recovered) {
      // A stale checkpoint or a dynamic phase toggle can leave a valid-looking
      // spawn one pixel inside a solid. Recover without consuming the attempt.
      player.onGround = false;
      player.wasGrounded = false;
      player.wallDir = 0;
      player.wallCoyote = 0;
      player.wallCoyoteDir = 0;
      player.coyote = 0;
      game.respawnRecoveryTimer = Math.max(game.respawnRecoveryTimer, 0.12);
      notices.setGameStatus("落点已校正 · 继续前进");
    }
    if (game.roomIndex === 1 && !player.wasGrounded && player.onGround) {
      for (const relay of game.room.entities.relays) {
        if (relay.awakened) relay.followedByLanding = true;
      }
    }
    if (!player.wasGrounded && player.onGround && fallSpeed > 420) {
      triggerActionVisual("land", 0.18);
      playSound("land", 1);
      effects.shake(0.055, Math.min(2.4, fallSpeed / 320));
      effects.emitSurfaceLandingFeedback(fallSpeed, true);
    } else if (!player.wasGrounded && player.onGround && fallSpeed > 180) {
      triggerActionVisual("land", 0.12);
      playSound("land", 0.65);
      effects.emitSurfaceLandingFeedback(fallSpeed, false);
    }
    if (attempts.resolveRoomTransition()) return;
    interactions.updateEntities(dt, input);
    updateCamera(dt);
    effects.updateParticles(dt);
    effects.updateGhosts(dt);
    effects.updateLightTrails(dt);
    pathRecorder.samplePlayerPath(dt);
  }

  function beginSummitReveal(result) {
    game.won = true;
    game.summitChapterResult = attempts.chapterResultForTransition(chapterIndexForRoom(game.roomIndex));
    game.summitRevealTimer = view.prefersReducedMotion ? 1.35 : SUMMIT_REVEAL_TIME;
    game.pendingSummitResult = result;
    const expectedResult = result;
    const fallbackDelay = game.summitRevealTimer * 1000 + 120;
    window.setTimeout(() => {
      if (!game.won || game.pendingSummitResult !== expectedResult) return;
      finishSummitReveal();
    }, fallbackDelay);
    overlay.classList.add("hidden");
    notices.clearSplitPopup();
    notices.clearMasteryPopup();
    notices.clearFocusPopup();
    notices.setGameStatus(`星顶回应 · ${summitChapterResultText(game.summitChapterResult)}`);
    scoring.resetRelayChain();
    player.vx = 0;
    player.vy = 0;
    audio.resetAmbient();
    audio.playScheduledCue(audioCues.summitCueData());
    const goal = game.room.entities.goal;
    if (goal) {
      effects.burst(goal.x, goal.y, palette.gold, 30, 300);
      effects.burst(goal.x, goal.y, palette.cyan, settings.lowPerformance ? 10 : 20, 220);
    }
  }

  function updateSummitReveal(dt) {
    if (game.summitRevealTimer <= 0) return;
    game.summitRevealTimer = Math.max(0, game.summitRevealTimer - dt);
    if (game.summitRevealTimer > 0 || !game.pendingSummitResult) return;
    finishSummitReveal();
  }

  function finishSummitReveal() {
    if (!game.pendingSummitResult) return;
    const result = game.pendingSummitResult;
    game.pendingSummitResult = null;
    game.summitRevealTimer = 0;
    summitReview.showFinishOverlay(result.isBest, result.assisted, result.partial);
  }

  function chapterTransitionResultText(result) {
    return chapterTransitionResultTextModelData({
      result,
      assistUsed: game.runUsedAssist,
      formattedTime: result ? formatTime(result.seconds) : ""
    });
  }

  function summitChapterResultText(result) {
    const chapter = CHAPTER_EXPERIENCE[chapterIndexForRoom(game.roomIndex)]?.title || "第四幕 · 星顶";
    return summitChapterResultTextModelData({
      chapterTitle: chapter,
      result,
      assistUsed: game.runUsedAssist,
      formattedTime: result ? formatTime(result.seconds) : ""
    });
  }

  function leadingRoomReason(entry) {
    return leadingRoomReasonData(entry, DEATH_REASON_KEYS, normalizeDeathReason);
  }

  function trackRoomFault(reason) {
    const normalized = normalizeDeathReason(reason);
    game.roomMistakes[game.roomIndex] = (game.roomMistakes[game.roomIndex] || 0) + 1;
    game.roomAttemptClean = false;
    if (!recordsEligible()) {
      coach.showFocusPopup(game.roomIndex, normalized);
      return;
    }
    changeRoomFocus(game.roomIndex, entry => recordRoomFaultData(entry, normalized));
    coach.showFocusPopup(game.roomIndex, normalized);
    practicePanel.updatePracticeCoach();
    refreshRoomSelectOptions();
  }

  function markRoomClear(index) {
    if (!recordsEligible()) {
      game.roomAttemptClean = true;
      return;
    }
    const clean = game.roomAttemptClean;
    changeRoomFocus(index, entry => recordRoomClearData(entry, clean));
    game.roomAttemptClean = true;
    practicePanel.updatePracticeCoach();
    scoring.syncChallengeWins();
    refreshRoomSelectOptions();
  }

  function trackDrillStart(index, mode = "auto") {
    if (!recordsEligible()) return;
    changeRoomFocus(index, entry => recordDrillStartData(entry, mode));
    refreshRoomSelectOptions();
  }

  function trackDrillClear(index, clean, mode = "auto") {
    changeRoomFocus(index, entry => recordDrillClearData(entry, clean, mode));
    scoring.syncChallengeWins();
    refreshRoomSelectOptions();
  }

  function resetFocusStats() {
    changeRoomFocus(null, null);
    if (practice.activeDrill && recordsEligible()) trackDrillStart(practice.activeDrill.room, practice.activeDrill.mode);
    clearFocusResetConfirm();
    notices.clearFocusPopup();
    refreshRoomSelectOptions();
    practicePanel.updatePracticeCoach();
  }

  function getInput() {
    return devices.movement(settings.grabMode === "toggle" ? controlState.grabLatched : devices.held("grab"));
  }

  function clearGrabToggle() {
    controlState.grabLatched = false;
    controlState.lastGrabHeld = false;
  }

  function updateGrabModeState() {
    const held = devices.held("grab");
    if (settings.grabMode !== "toggle") {
      if (controlState.grabLatched) controlState.grabLatched = false;
      controlState.lastGrabHeld = held;
      return;
    }
    if (!game.started || game.won || player.deadTimer > 0) {
      clearGrabToggle();
      return;
    }
    // A quick tap can begin and end between two physics steps.
    if ((held || devices.justPressed("grab")) && !controlState.lastGrabHeld) {
      controlState.grabLatched = !controlState.grabLatched;
      actionPulse.grab = ACTION_PULSE_TIME;
      notices.setGameStatus(controlState.grabLatched ? "抓墙切换：已保持" : "抓墙切换：已松开");
    }
    controlState.lastGrabHeld = held;
  }

  function hasTimingIntent(input) {
    return input.x !== 0 || input.y !== 0 || input.grab || player.jumpBuffer > 0 || player.dashBuffer > 0;
  }

  function queueAction(action) {
    if (action === "jump") setInputBuffer(player, "jump", JUMP_BUFFER_TIME);
    if (action === "dash") setInputBuffer(player, "dash", DASH_BUFFER_TIME);
    if (actionPulse[action] !== undefined) actionPulse[action] = ACTION_PULSE_TIME;
  }

  function updateGamepad() {
    const blocked = saveState.replacingSave || (lifecycle.focusPaused && !document.hasFocus());
    const sample = devices.pollGamepad(navigator, settings.gamepadDeadzone, blocked);
    updateGamepadStatusOutput();
    if (!sample) return;
    if (!dialogs.visible && sample.active) {
      controlState.lastGameplayInput = "gamepad";
      resumeGameplayFromInput();
    }
    if (sample.releasedJump) movement.cutJump();
    for (const action of sample.actions) {
      if (actionPulse[action] !== undefined) actionPulse[action] = ACTION_PULSE_TIME;
    }
    handleGamepadCommands(sample.actions);
  }

  function handleGamepadCommands(actions) {
    if (actions.includes("pause")) {
      toggleSettings();
      return;
    }
    if (dialogs.visible) return;
    if (actions.includes("retry") && game.started) {
      if (game.won) hardReset();
      else attempts.quickRetry();
      return;
    }
    if (actions.includes("roomRestart") && game.started && !game.won) attempts.restartCurrentRoom();
  }

  function updateGamepadStatusOutput() {
    if (!gamepadStatusOutput) return;
    const text = gamepadStatusLabel();
    if (text === lastGamepadStatusText) return;
    lastGamepadStatusText = text;
    gamepadStatusOutput.textContent = text;
  }

  function gamepadStatusLabel() {
    return gamepadStatusTextData(devices.status);
  }

  function shouldBlockKey(code) {
    return shouldBlockKeyData(code, {
      blockedCodes: BLOCKED_CODES,
      controlsPreset: settings.controlsPreset,
      bindingActions: BINDING_ACTIONS,
      customBindings: settings.customBindings
    });
  }

  function defaultBindingsForLayout(layout) {
    return defaultBindingsForLayoutData(layout, KEYBOARD_LAYOUT_DEFAULTS);
  }

  function effectiveBindings() {
    return effectiveBindingsData(settings, CONTROL_PRESETS);
  }

  function validBindingCode(code) {
    return validBindingCodeData(code, RESERVED_BINDING_CODES);
  }

  function keyCodeLabel(code, layout = settings.keyboardLayout) {
    return keyCodeLabelData(code, layout);
  }

  function beginKeyBindingCapture(action) {
    if (!BINDING_ACTIONS.includes(action)) return;
    if (!pendingBindingAction) {
      bindingCaptureSnapshot = {
        controlsPreset: settings.controlsPreset,
        customBindings: { ...settings.customBindings }
      };
    }
    if (settings.controlsPreset !== "custom") {
      settings.customBindings = { ...effectiveBindings() };
    }
    pendingBindingAction = action;
    settings.controlsPreset = "custom";
    syncKeyBindingEditor();
    if (keyBindingStatus) keyBindingStatus.textContent = `请按下“${BINDING_LABELS[action]}”的新按键；Esc 取消`;
  }

  function cancelKeyBindingCapture({ announce = true } = {}) {
    if (!pendingBindingAction && !bindingCaptureSnapshot) return;
    if (bindingCaptureSnapshot) {
      settings.controlsPreset = bindingCaptureSnapshot.controlsPreset;
      settings.customBindings = { ...bindingCaptureSnapshot.customBindings };
    }
    pendingBindingAction = "";
    bindingCaptureSnapshot = null;
    syncKeyBindingEditor();
    if (announce && keyBindingStatus) keyBindingStatus.textContent = "已取消改键，原方案保持不变";
  }

  function captureKeyBinding(code) {
    const action = pendingBindingAction;
    if (!action) return;
    if (code === "Escape") {
      cancelKeyBindingCapture();
      return;
    }
    if (!validBindingCode(code)) {
      if (keyBindingStatus) keyBindingStatus.textContent = "该按键保留给界面操作，请选择其他按键";
      return;
    }
    const rebound = rebindActionData(settings.customBindings, BINDING_ACTIONS, action, code);
    settings.customBindings = rebound.bindings;
    settings.controlsPreset = "custom";
    pendingBindingAction = "";
    bindingCaptureSnapshot = null;
    releaseAllInputs();
    syncKeyBindingEditor();
    writeSettings();
    const swapped = rebound.occupiedAction ? `，已与“${BINDING_LABELS[rebound.occupiedAction]}”交换` : "";
    if (keyBindingStatus) keyBindingStatus.textContent = `${BINDING_LABELS[action]}：${keyCodeLabel(code)}${swapped}`;
    notices.setGameStatus(`键位已更新：${BINDING_LABELS[action]} ${keyCodeLabel(code)}`);
  }

  function syncKeyBindingEditor() {
    if (keyboardLayoutSelect) keyboardLayoutSelect.value = settings.keyboardLayout;
    if (controlPresetSelect) controlPresetSelect.value = settings.controlsPreset;
    if (grabModeSelect) grabModeSelect.value = settings.grabMode;
    document.querySelectorAll("[data-layout-choice]").forEach((button) => {
      const active = button.dataset.layoutChoice === settings.keyboardLayout;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-preset-choice]").forEach((button) => {
      const active = button.dataset.presetChoice === settings.controlsPreset;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-grab-choice]").forEach((button) => {
      const active = button.dataset.grabChoice === settings.grabMode;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-layout-choice], [data-preset-choice], [data-grab-choice]").forEach((button) => {
      button.toggleAttribute("disabled", Boolean(pendingBindingAction));
    });
    const visibleBindings = effectiveBindings();
    if (controlProfileNote) {
      const title = controlProfileNote.querySelector("strong");
      const detail = controlProfileNote.querySelector("span");
      const isMac = settings.keyboardLayout === "mac";
      if (settings.controlsPreset === "classic") {
        if (title) title.textContent = "经典 · 蔚蓝键位";
        if (detail) detail.textContent = "方向键移动，C 跳跃，X 冲刺，Z 抓墙；左右手职责清晰。";
      } else if (settings.controlsPreset === "comfort") {
        if (title) title.textContent = "舒适 · 双手分区";
        if (detail) detail.textContent = isMac
          ? "WASD 移动，Space 跳跃，J / K 操作；避开 ⌘ 与 ⌥ 系统快捷键。"
          : "WASD 移动，Space 跳跃，J / K 分担抓墙与冲刺。";
      } else {
        if (title) title.textContent = "自定义 · 点击改键";
        if (detail) detail.textContent = isMac
          ? "点击任一键位后直接按新键；会显示 ⌘、⌥、⌃ 等 Mac 标识。"
          : "点击任一键位后直接按新键；重复按键会自动交换。";
      }
    }
    keyBindingEditor?.querySelectorAll("[data-binding-action]").forEach((button) => {
      const action = button.dataset.bindingAction || "";
      const code = visibleBindings?.[action] || "";
      const key = button.querySelector("kbd");
      if (key) key.textContent = pendingBindingAction === action ? "按键…" : keyCodeLabel(code);
      button.classList.toggle("capturing", pendingBindingAction === action);
      button.setAttribute("aria-pressed", String(pendingBindingAction === action));
      button.setAttribute("aria-label", `${BINDING_LABELS[action] || action}，当前 ${keyCodeLabel(code)}，点击后重新绑定`);
    });
    resetKeyBindingsButton?.toggleAttribute("disabled", Boolean(pendingBindingAction));
    if (!pendingBindingAction && keyBindingStatus && !keyBindingStatus.textContent.trim()) {
      keyBindingStatus.textContent = "点击键位后按下新按键";
    }
  }

  function updateInputCues(input) {
    if (input.grab && player.wallDir !== 0 && !player.wasGrounded) {
      actionPulse.grab = Math.max(actionPulse.grab, 0.08);
    }
    if (!player.wasGrounded && Math.abs(player.vy) < APEX_WINDOW_SPEED && jumpHeld()) {
      actionPulse.apex = Math.max(actionPulse.apex, 0.08);
    }
    if (input.y > 0 && player.vy > 120) {
      actionPulse.fall = Math.max(actionPulse.fall, 0.09);
    }
    if (player.wallCoyote > 0 && player.wallDir === 0) {
      actionPulse.wall = Math.max(actionPulse.wall, 0.07);
    }
  }

  function resetActionPulses() {
    for (const key of Object.keys(actionPulse)) {
      actionPulse[key] = 0;
    }
  }

  function triggerActionVisual(name, duration) {
    if (actionVisual[name] === undefined) return;
    actionVisual[name] = Math.max(actionVisual[name], duration);
  }

  function triggerSparkVariantVisual(variant) {
    triggerActionVisual("spark", variant === "spark" ? 0.28 : 0.38);
    if (variant === "wallSpark") triggerActionVisual("wall", 0.34);
    if (variant === "prismSpark") triggerActionVisual("prism", 0.48);
  }

  function updateActionVisuals(dt) {
    for (const key of Object.keys(actionVisual)) {
      actionVisual[key] = Math.max(0, actionVisual[key] - dt);
    }
  }

  function resetActionVisuals() {
    for (const key of Object.keys(actionVisual)) {
      actionVisual[key] = 0;
    }
    notices.clearFeelCue();
  }

  function visualRatio(name, duration) {
    return Math.max(0, Math.min(1, actionVisual[name] / duration));
  }

  function performanceShadowBlur(value) {
    return settings.lowPerformance ? 0 : value;
  }

  function roomSelectLabel(index) {
    return `R${index + 1} · ${ROOM_NAMES[index] || "Summit"}${coach.roomSelectFocusLabel(index).replace(" / ", " · ")}`;
  }

  function refreshRoomSelectOptions() {
    if (!roomSelect || dialogs.mode !== "practice") return;
    for (const option of roomSelect.options) {
      const index = Number(option.value);
      option.textContent = roomSelectLabel(index);
      option.title = coach.roomFocusDetails(index);
    }
    updateRoomBrief();
  }

  function populateRoomSelect() {
    if (!roomSelect) return;
    roomSelect.innerHTML = "";
    maps.forEach((_, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = roomSelectLabel(index);
      option.title = coach.roomFocusDetails(index);
      roomSelect.appendChild(option);
    });
    updateRoomBrief();
  }

  function syncRoomSelect() {
    if (!roomSelect || document.activeElement === roomSelect) return;
    if (dialogs.mode === "practice") return;
    const value = String(game.roomIndex);
    if (roomSelect.value === value) return;
    roomSelect.value = value;
    updateRoomBrief();
  }

  function roomBriefHtml(index) {
    const progress = coach.roomProgressSummary(index);
    const record = progress.paceDelta === null
      ? `节奏 ${formatTime(ROOM_TARGETS[index])}`
      : `${progress.medal} · ${progress.pace}`;
    const route = (tone, label, slot) => `<span class="room-route ${tone}"><b>${label}</b><em>${escapeHtml(coach.routeLineCore(index, slot))}</em></span>`;
    return `<span class="room-brief-head"><strong>过关提示</strong><em>${escapeHtml(record)}</em></span>`
      + `<span class="room-brief-focus"><em>${escapeHtml(coach.roomPurposeLabel(index))}</em></span>`
      + `<span class="room-route-grid">${route("safe", "稳健", 0)}${route("fast", "快速", 1)}${route("expert", "高手", 2)}</span>`
      + `<details class="room-history"><summary>训练记录与技巧</summary>`
      + `<span class="room-brief-stats"><b>R${index + 1} ${escapeHtml(ROOM_NAMES[index])} · ${escapeHtml(coach.roomSkillLabel(index))}</b>`
      + `<span>${escapeHtml(progress.clean)} · ${escapeHtml(progress.drill)}</span><span>合同 ${escapeHtml(progress.contract)}</span>`
      + `<span>${escapeHtml(coach.styleTrialText(index))}</span></span></details>`;
  }

  function updateRoomBrief() {
    if (!roomBrief || !roomSelect || dialogs.mode !== "practice") return;
    const index = Number(roomSelect.value);
    const target = Number.isInteger(index) && index >= 0 && index < maps.length ? index : game.roomIndex;
    notices.setElementText(selectedRoomLabel, `R${target + 1} · ${ROOM_NAMES[target]}`);
    mapPreview.drawRoomTerrainPreview();
    const html = roomBriefHtml(target);
    if (html === lastRoomBriefHtml) return;
    const history = roomBrief.querySelector(".room-history");
    const keepFocus = history?.contains(document.activeElement);
    lastRoomBriefHtml = html;
    roomBrief.innerHTML = html;
    if (history?.open) roomBrief.querySelector(".room-history").open = true;
    if (keepFocus) roomBrief.querySelector(".room-history summary").focus({ preventScroll: true });
  }

  function downloadTextFile(text, filename, type = "text/plain") {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function copyTextWithDownloadFallback(text, filename, type = "text/plain") {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) downloadTextFile(text, filename, type);
    return copied;
  }

  function setDebugVisible(value) {
    view.debugVisible = value;
    debugPanel.classList.toggle("hidden", !view.debugVisible);
    debugPanel.setAttribute("aria-hidden", String(!view.debugVisible));
    if (debugToggle) debugToggle.checked = view.debugVisible;
    hud.updateDebug();
  }

  function toggleSettings() {
    if (dialogs.visible && dialogs.mode !== "practice") {
      closeSettings();
      return;
    }
    openSettingsPanel();
  }

  function togglePracticePanel() {
    if (dialogs.mode === "practice") {
      closeSettings();
      return;
    }
    openStartTrainingPanel();
  }

  function closeSettings({ deferFocus = false } = {}) {
    if (!dialogs.visible) return;
    const closingMode = dialogs.mode;
    accounts.maskPassword();
    cancelKeyBindingCapture({ announce: false });
    audio.cancelPreview();
    const previous = dialogs.hide();
    releaseAllInputs();
    clearFocusResetConfirm();
    syncSettingsVisibility();
    resumeGameplayFromInput();
    notices.setGameStatus(closingMode === "practice" ? "练习面板已关闭" : closingMode === "account" ? "账号已关闭" : "设置已关闭");
    dialogs.restoreFocus(previous, deferFocus);
  }

  function pointHitsVisibleElement(element, x, y) {
    if (!(element instanceof HTMLElement) || element.getClientRects().length === 0
      || getComputedStyle(element).visibility !== "visible") return false;
    const rect = element.getBoundingClientRect();
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  }

  function closeSettingsFromBackdrop(event) {
    if (!dialogs.visible || dialogs.cancelLeave()) return;
    const x = Number(event.clientX);
    const y = Number(event.clientY);
    const practiceTrigger = [practiceButton, openTrainingButton]
      .find((element) => pointHitsVisibleElement(element, x, y));
    if (practiceTrigger) {
      openPanel("practice", practiceTrigger);
      return;
    }
    if (pointHitsVisibleElement(startAccountButton, x, y)) {
      accounts.openAccountPanel({ currentTarget: startAccountButton, pointerType: event.pointerType, detail: event.detail });
      return;
    }
    closeSettings();
  }

  function closeSettingsFromOutside(event) {
    if (!dialogs.visible || !settingsPanel || settingsPanel.contains(event.target)) return;
    if (event.target === settingsBackdrop || dialogs.cancelLeave()) return;
    if (event.target instanceof Element && event.target.closest("#settingsButton")) return;
    closeSettings({ deferFocus: true });
  }

  function syncSettingsVisibility() {
    dialogs.sync({
      running: game.started && !game.won,
      recovery: accounts.recovering,
      roomLabel: `R${game.roomIndex + 1} · ${ROOM_NAMES[game.roomIndex]}　${formatTime(game.roomTime)}`,
      mistakes: game.roomMistakes[game.roomIndex]
    });
    syncGameplayAccessibility();
    syncPlayModeClass();
  }

  function syncSettingsPanel() {
    dialogs.updatePreviews(settings);
    syncSettingsVisibility();
    syncRoomSelect();
    if (shakeSlider) shakeSlider.value = String(settings.shake);
    if (debugToggle) debugToggle.checked = view.debugVisible;
    if (calmEffectsToggle) calmEffectsToggle.checked = settings.calmEffects;
    if (lowPerformanceToggle) lowPerformanceToggle.checked = settings.lowPerformance;
    if (practiceLinesToggle) practiceLinesToggle.checked = settings.practiceLines;
    if (ghostOpacitySlider) ghostOpacitySlider.value = String(settings.ghostOpacity);
    if (assistModeSelect) assistModeSelect.value = settings.assistMode;
    syncAudioSettings();
    if (audioToggle) audioToggle.checked = settings.audioEnabled;
    if (audioVolumeSlider) audioVolumeSlider.value = String(settings.audioVolume);
    if (grabModeSelect) grabModeSelect.value = settings.grabMode;
    if (gamepadDeadzoneSlider) gamepadDeadzoneSlider.value = String(settings.gamepadDeadzone);
    if (touchSizeSlider) touchSizeSlider.value = String(settings.touchSize);
    for (const slider of [shakeSlider, ghostOpacitySlider, audioVolumeSlider, gamepadDeadzoneSlider, touchSizeSlider]) {
      syncRangeValue(slider);
    }
    syncKeyBindingEditor();
    syncComfortSettings();
    saveArchive.updateSaveBackupStatus();
    updateGamepadStatusOutput();
    practicePanel.updatePracticeCoach();
  }

  function syncRangeValue(slider) {
    if (!slider) return;
    const value = Number(slider.value);
    if (!Number.isFinite(value)) return;
    const display = slider === touchSizeSlider ? `${Math.round(value)}px` : `${Math.round(value * 100)}%`;
    const output = slider.parentElement?.querySelector(".range-value");
    if (output && output.textContent !== display) output.textContent = display;
    if (slider.getAttribute("aria-valuetext") !== display) slider.setAttribute("aria-valuetext", display);
  }

  function syncComfortSettings() {
    stage?.classList.toggle("low-performance", settings.lowPerformance);
    stage?.classList.toggle("assist-active", assistActive());
    const excluded = game.started && game.runUsedAssist;
    assistNote.classList.toggle("record-warning", assistActive() || excluded);
    assistNote.textContent = assistActive()
      ? `舒缓模式已开启。速度降至 ${Math.round(ASSIST_SPEED * 100)}%，可连续冲刺两次，体力不限。本轮不计纪录。`
      : excluded ? "本轮用过辅助，仍不计纪录。重新开始攀登后可计入。"
      : "舒缓模式提供双冲刺与无限体力。开启后，本轮不计纪录。";
    const touchSize = `${settings.touchSize}px`;
    stage?.style.setProperty("--touch-size", touchSize);
    shell?.style.setProperty("--touch-size", touchSize);
  }

  function assistActive() {
    return settings.assistMode === "gentle";
  }

  function recordsEligible() {
    return !game.runUsedAssist && !assistActive();
  }

  function trainingSessionActive() {
    return Boolean(practice.activeDrill || practice.activeChallenge || practice.activeRouteContract || practice.activeFeelFixture);
  }

  function campaignRoomIntro() {
    return game.runStartedAsFullRoute && !trainingSessionActive();
  }

  function roomActionHint() {
    if (!game.roomStartedAtEntry) return "已回到出口，可向左探索。";
    if (game.roomIndex === 1 && mechanicFirstTouchCueData("relay", { seen: notices.mechanicFirstTouchSeen, roomFocus: records.roomFocus, bestRoomTimes: records.bestRoomTimes })) {
      const source = gameplayInputSource();
      const dash = source === "touch" ? "冲" : source === "gamepad" ? "B" : keyCodeLabel(effectiveBindings().dash);
      return `到桥头按「${dash}」穿过青环，踏上光阶。`;
    }
    if (game.roomIndex === 5 && game.room.entities.waypoints.some(interactions.isActiveCamp)) return "向右跃起，冲刺破门落上相位台。";
    return ROOM_WHISPERS[game.roomIndex];
  }

  function roomIntroTitle() {
    const name = `R${game.roomIndex + 1} ${ROOM_NAMES[game.roomIndex] || "Summit"}`;
    if (cues.entryBestGain >= 0.005 && campaignRoomIntro() && game.roomIntroTimer > 0) {
      return `${name} · 上一房快了 ${cues.entryBestGain.toFixed(2)} 秒`;
    }
    return name;
  }

  function syncPlayModeClass() {
    const trainingActive = trainingSessionActive();
    stage?.classList.toggle("run-started", game.started && !game.won);
    stage?.classList.toggle("free-play", game.started && !game.won && !trainingActive);
    stage?.classList.toggle("training-active", game.started && !game.won && trainingActive);
    stage?.classList.toggle("timing-active", game.started && !game.won && game.timingArmed);
  }

  function focusResetArmed() {
    return performance.now() < focusResetConfirmUntil;
  }

  function updateFocusResetButton() {
    if (!focusResetButton) return;
    const armed = focusResetArmed();
    focusResetButton.textContent = armed ? "确认清空" : "清空";
    focusResetButton.classList.toggle("armed", armed);
    focusResetButton.title = armed ? "再次点击，清空所有训练统计" : "清空训练统计，需要二次确认";
  }

  function clearFocusResetConfirm() {
    focusResetConfirmUntil = 0;
    if (focusResetExpiryTimer) {
      window.clearTimeout(focusResetExpiryTimer);
      focusResetExpiryTimer = 0;
    }
    updateFocusResetButton();
  }

  function scheduleFocusResetExpiry() {
    if (focusResetExpiryTimer) window.clearTimeout(focusResetExpiryTimer);
    focusResetExpiryTimer = window.setTimeout(() => {
      focusResetExpiryTimer = 0;
      if (!focusResetArmed()) updateFocusResetButton();
    }, FOCUS_RESET_CONFIRM_MS + 32);
  }

  function confirmFocusReset() {
    if (focusResetArmed()) {
      clearFocusResetConfirm();
      return true;
    }
    focusResetConfirmUntil = performance.now() + FOCUS_RESET_CONFIRM_MS;
    scheduleFocusResetExpiry();
    updateFocusResetButton();
    notices.setGameStatus("再次点击“确认清空”以清除专注训练统计");
    return false;
  }

  function defaultSettings() {
    return {
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      shake: 0,
      calmEffects: true,
      lowPerformance: false,
      controlsPreset: "comfort",
      keyboardLayout: "pc",
      customBindings: defaultBindingsForLayout("pc"),
      grabMode: "hold",
      gamepadDeadzone: GAMEPAD_DEADZONE_DEFAULT,
      touchSize: TOUCH_SIZE_DEFAULT,
      practiceLines: true,
      ghostOpacity: 0.75,
      assistMode: "off",
      audioEnabled: true,
      audioVolume: 0.35
    };
  }

  function clampGamepadDeadzone(value) {
    return clampGamepadDeadzoneData(value, {
      min: GAMEPAD_DEADZONE_MIN,
      max: GAMEPAD_DEADZONE_MAX,
      fallback: GAMEPAD_DEADZONE_DEFAULT
    });
  }

  function clampTouchSize(value) {
    return clampTouchSizeData(value, {
      min: TOUCH_SIZE_MIN,
      max: TOUCH_SIZE_MAX,
      fallback: TOUCH_SIZE_DEFAULT
    });
  }

  function normalizeSettings(saved, defaults) {
    return normalizeSettingsData(saved, defaults, {
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      bindingActions: BINDING_ACTIONS,
      defaultBindingsForLayout,
      validBindingCode,
      controlPresets: CONTROL_PRESETS,
      gamepadDeadzone: {
        min: GAMEPAD_DEADZONE_MIN,
        max: GAMEPAD_DEADZONE_MAX,
        fallback: GAMEPAD_DEADZONE_DEFAULT
      },
      touchSize: {
        min: TOUCH_SIZE_MIN,
        max: TOUCH_SIZE_MAX,
        fallback: TOUCH_SIZE_DEFAULT
      }
    });
  }

  function playSound(name, intensity = 1) {
    audio.playSound(name, intensity, chapterIndexForRoom(game.roomIndex));
  }

  function jumpHeld() {
    return devices.held("jump");
  }

  function toggleDebug() {
    setDebugVisible(!view.debugVisible);
  }

  function updateGlobalEffects(dt) {
    if (dt <= 0) {
      if (view.debugVisible) hud.updateDebug();
      return;
    }
    const chapterBreathing = game.chapterTransitionTicks > 0;
    game.nearMissCooldown = Math.max(0, game.nearMissCooldown - dt);
    game.recallCooldown = Math.max(0, game.recallCooldown - dt);
    game.recallPulseTimer = Math.max(0, game.recallPulseTimer - dt);
    game.echoLessonTimer = Math.max(0, game.echoLessonTimer - dt);
    if (!chapterBreathing) game.roomIntroTimer = Math.max(0, game.roomIntroTimer - dt);
    if (game.openingGuideActive && (game.roomIndex !== 0 || (player.onGround && player.x >= FIRST_GAP_LANDING_X))) {
      game.openingGuideActive = false;
    }
    cues.splitPopupTimer = Math.max(0, cues.splitPopupTimer - (chapterBreathing ? 0 : dt));
    cues.feelCueTimer = Math.max(0, cues.feelCueTimer - dt);
    cues.routeCueTimer = Math.max(0, cues.routeCueTimer - (chapterBreathing ? 0 : dt));
    game.respawnRecoveryTimer = Math.max(0, game.respawnRecoveryTimer - dt);
    cues.masteryPopupTimer = Math.max(0, cues.masteryPopupTimer - (chapterBreathing ? 0 : dt));
    cues.focusPopupTimer = Math.max(0, cues.focusPopupTimer - (chapterBreathing ? 0 : dt));
    notices.updateGameTip(dt);
    scoring.updateFlow(chapterBreathing ? 0 : dt);
    updateSummitReveal(dt);
    for (const key of Object.keys(actionPulse)) {
      actionPulse[key] = Math.max(0, actionPulse[key] - dt);
    }
    effects.updateShake(dt);
  }

  function getPlayerBox() {
    return { x: player.x, y: player.y, w: player.w, h: player.h };
  }

  function render(time) {
    if (!game.started) {
      if (!menuScenePainted) {
        drawBackground(0);
        menuScenePainted = true;
      }
      return;
    }
    drawBackground(time);
    const offset = effects.shakeOffset();
    ctx.save();
    ctx.translate(offset.x - game.cameraX, offset.y);
    const abutments = terrainArt.terrainImages.get("assets/abutments.webp");
    if (abutments) paintAbutments(ctx, game.room.visualGroups.abutments, abutments, TILE, game.cameraX, W, game.roomIndex);
    terrainArt.drawHazardFields(time);
    terrainArt.drawObstacleArchitecture(time);
    terrainArt.drawTiles();
    entityArt.drawResonantStep();
    replayArt.drawBestRoomPath(time);
    replayArt.drawCurrentRoomPath(time);
    replayArt.drawBestRoomGhost(time);
    entityArt.drawRelayRoutes(time);
    entityArt.drawActiveRelayThread(time);
    overlayArt.drawVelocityWake(time);
    effects.drawLightTrails(time);
    entityArt.drawEntities(time);
    replayArt.drawRequirementBeacons(time);
    overlayArt.drawRouteCompass(time);
    effects.drawParticles();
    drawGhosts();
    overlayArt.drawSparkCue(time);
    overlayArt.drawDashAimPreview(time);
    overlayArt.drawInputCues(time);
    drawPlayerAura(time);
    if (player.deadTimer <= 0) drawPlayer(time);
    ctx.restore();
    overlayArt.drawFlowAtmosphere(time);
    if (game.chapterTransitionTicks > 0) {
      overlayArt.drawChapterTransition(time);
      effects.drawVignette();
      return;
    }
    overlayArt.drawTimingGateCue(time);
    overlayArt.drawRoomIntro(time);
    overlayArt.drawRouteFocusCue(time);
    overlayArt.drawFeelCue(time);
    if (!campaignRoomIntro()) {
      overlayArt.drawMasteryPopup(time);
      overlayArt.drawSplitPopup(time);
    }
    overlayArt.drawFocusPopup(time);
    overlayArt.drawTrainingOverlay();
    overlayArt.drawPaceRibbon(time);
    overlayArt.drawSummitReveal(time);
    effects.drawVignette();
  }

  function fitText(text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let trimmed = text;
    while (trimmed.length > 3 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    return `${trimmed}...`;
  }

  function isPortraitViewport() {
    const viewportWidth = window.visualViewport?.width || window.innerWidth;
    const viewportHeight = window.visualViewport?.height || window.innerHeight;
    return viewportWidth <= 760 && viewportHeight > viewportWidth;
  }

  function gateLandmarkProgress() {
    const kind = ROOM_LANDMARKS[game.roomIndex]?.kind;
    return mountainGateLandmarkProgressData(kind, {
      roomTech: game.roomTech,
      relays: game.room.entities.relays
    });
  }

  function relayLandmarkProgress() {
    return oldPeakRelayLandmarkProgressData(
      ROOM_LANDMARKS[game.roomIndex]?.kind,
      game.room.entities.relays
    );
  }

  function summitSkyProgress() {
    const runProgress = totalLumens > 0 ? Math.max(0, Math.min(1, game.collected.size / totalLumens)) : 0;
    const challengeWins = LONG_TERM_CHALLENGES.filter((challenge) => records.profile.challengeWins?.[challenge.id]).length;
    const masteryProgress = LONG_TERM_CHALLENGES.length > 0 ? challengeWins / LONG_TERM_CHALLENGES.length : 0;
    return Math.max(runProgress, masteryProgress);
  }

  function drawBackground(time) {
    const chapter = chapterIndexForRoom(game.roomIndex);
    const entered = scenery.draw(time, {
      started: game.started, roomIndex: game.roomIndex, chapter, cameraX: game.cameraX, worldWidth: roomWorldWidth(), prefersReducedMotion: view.prefersReducedMotion,
      activeRouteContract: Boolean(practice.activeRouteContract), activeChallenge: Boolean(practice.activeChallenge), flowScore: game.flowScore,
      gateProgress: gateLandmarkProgress(), relayProgress: relayLandmarkProgress(),
      skyProgress: chapter === 3 ? summitSkyProgress() : 0
    });
    if (entered) {
      terrainArt.requestTerrainMaterial(game.roomIndex);
      entityArt.requestLumenSheet();
    }
  }

  function roundRect(context, x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + w - r, y);
    context.quadraticCurveTo(x + w, y, x + w, y + r);
    context.lineTo(x + w, y + h - r);
    context.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    context.lineTo(x + r, y + h);
    context.quadraticCurveTo(x, y + h, x, y + h - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }
})().catch((error) => {
  console.error("[summit-spark] boot failed", error);
  document.documentElement.classList.add("app-boot-failed");
  const startReadiness = document.getElementById("startReadiness");
  const startActions = document.querySelector("#startPanel .start-actions");
  const loadStrip = document.querySelector("#startPanel .load-strip");
  const loadStatus = document.getElementById("loadStatus");
  const bootFallback = document.getElementById("bootFallback");
  const retryButton = document.getElementById("bootRetryButton");
  if (startReadiness) startReadiness.textContent = "启动未完成";
  startActions?.setAttribute("inert", "");
  startActions?.setAttribute("aria-hidden", "true");
  loadStrip?.setAttribute("aria-hidden", "false");
  if (loadStatus) loadStatus.textContent = "启动资源加载失败";
  if (bootFallback) {
    bootFallback.textContent = "网络或浏览器缓存中断了资源加载。重新加载不会清除本地存档。";
    bootFallback.setAttribute("role", "alert");
    bootFallback.removeAttribute("aria-hidden");
  }
  if (retryButton) {
    retryButton.hidden = false;
    retryButton.addEventListener("click", () => window.location.reload(), { once: true });
  }
});
