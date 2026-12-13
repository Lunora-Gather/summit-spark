import {
  withProgressLock, createProgressStore, finiteNonNegativeNumber, readStoredJson as readStoredJsonData,
  normalizeProfileData, mergeProfileProgress, normalizeRoomBestsData, normalizeRoomPathsData,
  createRoomFocusEntryData, normalizeRoomFocusData
} from "./storage.mjs?v=20261213-p346";
import {
  SETTINGS_KEY, PROFILE_KEY, ROOM_BESTS_KEY, ROOM_PATHS_KEY, ROOM_FOCUS_KEY, BEST_TIME_KEY,
  BEST_FLOW_KEY, SAVE_BACKUP_KEY, PROFILE_SCHEMA_VERSION, ROOM_FOCUS_SCHEMA_VERSION
} from "./save-schema.mjs?v=20261213-p346";
import { DEATH_REASON_KEYS, DEATH_REASON_LABELS } from "../runtime/run-state.mjs?v=20261213-p346";
import { LONG_TERM_CHALLENGES, MAX_ROOM_PATH_POINTS, H } from "../runtime/tuning.mjs?v=20261213-p346";
import { TILE } from "../game/player-physics.mjs?v=20261213-p346";
import { maps } from "../game/room-data.mjs?v=20261213-p346";

// Publish edits to the UI immediately. Notify cloud sync after each local commit.
export async function createProgress({
  getStorage, normalizeSettings, defaultSettings, onSettingsChanged, onStorageIssue, onCommit
}) {
  const saveState = {
    storageHealthMessage: "",
    storageHealthToastShown: false,
    replacingSave: false
  };
  const pendingWrites = new Map();
  const progressKeys = [
    SETTINGS_KEY, PROFILE_KEY, ROOM_BESTS_KEY, ROOM_PATHS_KEY, ROOM_FOCUS_KEY,
    BEST_TIME_KEY, BEST_FLOW_KEY, SAVE_BACKUP_KEY
  ];
  const progressStore = await withProgressLock(() =>
    createProgressStore(getStorage, progressKeys, markStorageIssue)
  );

  const records = {
    roomFocus: readRoomFocus(),
    bestTime: readBestTime(),
    bestRoomTimes: readRoomBests(),
    bestRoomPaths: readRoomPaths(),
    bestFlow: readBestFlow(),
    profile: readProfile()
  };

  const settings = readSettings();

  function readBestTime() {
    try {
      return finiteNonNegativeNumber(progressStore.getItem(BEST_TIME_KEY) || 0, 0, 36000);
    } catch {
      return 0;
    }
  }

  function writeBestTime(value) {
    queueProgress(BEST_TIME_KEY, () => {
      const previous = readBestTime();
      const best = previous > 0 ? Math.min(previous, value) : value;
      progressStore.setItem(BEST_TIME_KEY, String(best));
      records.bestTime = Math.min(records.bestTime, best);
    });
  }

  function readBestFlow() {
    try {
      return finiteNonNegativeNumber(progressStore.getItem(BEST_FLOW_KEY) || 0, 0, 999);
    } catch {
      return 0;
    }
  }

  function writeBestFlow(value) {
    queueProgress(BEST_FLOW_KEY, () => {
      const best = Math.max(readBestFlow(), Math.floor(value));
      progressStore.setItem(BEST_FLOW_KEY, String(best));
      records.bestFlow = Math.max(records.bestFlow, best);
    });
  }

  // The game responds immediately. Persist each action against the latest
  // version, publishing results only after the last queued edit for that key.
  function queueProgress(key, commit) {
    if (saveState.replacingSave) return;
    pendingWrites.set(key, commit);
    withProgressLock(() => {
      commit(pendingWrites.get(key) === commit);
      onCommit();
    }).catch(() => markStorageIssue("本地存档不可写")).finally(() => {
      if (pendingWrites.get(key) === commit) pendingWrites.delete(key);
    });
  }

  function refreshProgress(key = null) {
    // The room time and ghost are one record, even when another tab delivers
    // a separate storage event for each key.
    const requested = key === ROOM_PATHS_KEY ? ROOM_BESTS_KEY : key;
    const needsRefresh = field => (requested === null || requested === field) && !pendingWrites.has(field);
    if (needsRefresh(ROOM_BESTS_KEY)) {
      records.bestRoomTimes = readRoomBests();
      records.bestRoomPaths = readRoomPaths();
    }
    if (needsRefresh(PROFILE_KEY)) records.profile = readProfile();
    if (needsRefresh(BEST_TIME_KEY)) records.bestTime = readBestTime();
    if (needsRefresh(BEST_FLOW_KEY)) records.bestFlow = readBestFlow();
    if (needsRefresh(ROOM_FOCUS_KEY)) records.roomFocus = readRoomFocus();
    if (needsRefresh(SETTINGS_KEY)) {
      Object.assign(settings, readSettings());
      onSettingsChanged();
    }
  }

  function markStorageIssue(message) {
    saveState.storageHealthMessage = message;
    onStorageIssue();
  }

  function readStoredJson(key, fallback, normalize) {
    return readStoredJsonData(progressStore, key, fallback, normalize, markStorageIssue);
  }

  function normalizeProfile(saved) {
    return normalizeProfileData(saved, {
      schemaVersion: PROFILE_SCHEMA_VERSION,
      challengeIds: LONG_TERM_CHALLENGES.map((challenge) => challenge.id)
    });
  }

  function readProfile() {
    return readStoredJson(PROFILE_KEY, {}, normalizeProfile);
  }

  function writeProfile(cleared = false) {
    const snapshot = { ...records.profile };
    queueProgress(PROFILE_KEY, latest => {
      const merged = mergeProfileProgress(readProfile(), snapshot, cleared);
      progressStore.setItem(PROFILE_KEY, JSON.stringify(merged));
      if (latest) records.profile = merged;
    });
  }

  function readRoomBests() {
    return readStoredJson(ROOM_BESTS_KEY, [], normalizeRoomBests);
  }

  function normalizeRoomBests(saved) {
    return normalizeRoomBestsData(saved, maps.length);
  }

  function readRoomPaths() {
    return readStoredJson(ROOM_PATHS_KEY, [], normalizeRoomPaths);
  }

  function normalizeRoomPaths(saved) {
    return normalizeRoomPathsData(saved, {
      roomCount: maps.length,
      maxPoints: MAX_ROOM_PATH_POINTS,
      tile: TILE,
      width: Math.max(...maps.map((rows) => rows[0].length * TILE)),
      height: H
    });
  }

  function writeRoomBest(index, elapsed, path) {
    queueProgress(ROOM_BESTS_KEY, latest => {
      const times = readRoomBests();
      const paths = readRoomPaths();
      if (!times[index] || elapsed < times[index]) {
        times[index] = elapsed;
        paths[index] = path;
        progressStore.replace([
          [ROOM_BESTS_KEY, JSON.stringify(times)],
          [ROOM_PATHS_KEY, JSON.stringify(paths)]
        ]);
      }
      if (latest) {
        records.bestRoomTimes = times;
        records.bestRoomPaths = paths;
      }
    });
  }

  function createRoomFocusEntry() {
    return createRoomFocusEntryData(ROOM_FOCUS_SCHEMA_VERSION, DEATH_REASON_KEYS);
  }

  function normalizeRoomFocus(raw) {
    return normalizeRoomFocusData(raw, {
      roomCount: maps.length,
      schemaVersion: ROOM_FOCUS_SCHEMA_VERSION,
      deathReasonKeys: DEATH_REASON_KEYS,
      deathReasonLabels: DEATH_REASON_LABELS
    });
  }

  function readRoomFocus() {
    const envelope = readStoredJson(ROOM_FOCUS_KEY, [], raw => ({
      schemaVersion: ROOM_FOCUS_SCHEMA_VERSION,
      rooms: normalizeRoomFocus(raw)
    }));
    return envelope.rooms;
  }

  // Apply immediately for this frame. Under the browser lock, replay only this
  // change against the latest counters, including changes from other tabs.
  function changeRoomFocus(index, change) {
    if (saveState.replacingSave) return;
    const apply = rooms => {
      if (!change) return normalizeRoomFocus([]);
      rooms[index] = change(rooms[index] || createRoomFocusEntry());
      return rooms;
    };
    records.roomFocus = apply(records.roomFocus);
    queueProgress(ROOM_FOCUS_KEY, latest => {
      const rooms = apply(readRoomFocus());
      progressStore.setItem(ROOM_FOCUS_KEY, JSON.stringify({ schemaVersion: ROOM_FOCUS_SCHEMA_VERSION, rooms }));
      if (latest) records.roomFocus = rooms;
    });
  }

  function readSettings() {
    const defaults = defaultSettings();
    return readStoredJson(SETTINGS_KEY, defaults, (saved) => normalizeSettings(saved, defaults));
  }

  function writeSettings() {
    if (saveState.replacingSave) return;
    try {
      progressStore.setItem(SETTINGS_KEY, JSON.stringify(settings));
      onCommit();
    } catch {
      markStorageIssue("本地存档不可写");
    }
  }

  return {
    records, settings, saveState, progressStore, refreshProgress, markStorageIssue,
    createRoomFocusEntry, changeRoomFocus, writeSettings, readBestTime, writeBestTime,
    readBestFlow, writeBestFlow, writeProfile, writeRoomBest, normalizeProfile,
    normalizeRoomBests, normalizeRoomPaths, normalizeRoomFocus,
    handlesKey: key => key === null || progressKeys.includes(key),
    get hasPendingWrites() { return pendingWrites.size > 0; }
  };
}
