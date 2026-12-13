import {
  GAME_TIP_TIME
} from "../runtime/tuning.mjs?v=20261213-p344";
import {
  createSaveArchiveData, parseSaveBackupValue, parseSaveArchiveText, finiteNonNegativeNumber,
  withProgressLock, createSaveBackupData
} from "./storage.mjs?v=20261213-p344";
import {
  SAVE_ARCHIVE_KIND, SAVE_ARCHIVE_SCHEMA_VERSION, ROOM_FOCUS_SCHEMA_VERSION, SAVE_BACKUP_KEY,
  SAVE_ARCHIVE_MAX_CHARS, SETTINGS_KEY, PROFILE_KEY, ROOM_BESTS_KEY, ROOM_PATHS_KEY, ROOM_FOCUS_KEY,
  BEST_TIME_KEY, BEST_FLOW_KEY
} from "./save-schema.mjs?v=20261213-p344";
import {
  saveBackupSummaryData, saveArchiveSummaryData
} from "../ui/presentation.mjs?v=20261213-p344";
import {
  maps
} from "../game/room-data.mjs?v=20261213-p344";

// Validate imports and preserve a backup before replacing local progress.
export function createSaveArchive({
  progress, notices, playSound, downloadTextFile, normalizeSettings, defaultSettings, stopPendingSync
}) {
  const {
    settings, records, readBestTime, readBestFlow, progressStore, normalizeProfile,
    normalizeRoomBests, normalizeRoomPaths, normalizeRoomFocus, saveState, refreshProgress, markStorageIssue
  } = progress;
  const saveExportButton = document.getElementById("saveExportButton");
  const saveDownloadButton = document.getElementById("saveDownloadButton");
  const saveImportButton = document.getElementById("saveImportButton");
  const saveRestoreButton = document.getElementById("saveRestoreButton");
  const saveImportText = document.getElementById("saveImportText");
  const saveImportStatus = document.getElementById("saveImportStatus");
  const saveBackupStatus = document.getElementById("saveBackupStatus");
  saveExportButton?.addEventListener("click", () => {
    copySaveArchive().catch(() => {
      notices.setGameStatus("存档导出失败，可继续游玩");
      notices.showGameTip("存档导出失败", "本地存档仍保留在浏览器中", "death", GAME_TIP_TIME, 3);
    });
  });
  saveDownloadButton?.addEventListener("click", () => {
    downloadSaveArchiveAction();
  });
  saveImportButton?.addEventListener("click", () => {
    importSaveArchiveFromText();
  });
  saveRestoreButton?.addEventListener("click", () => {
    restoreSaveBackup();
  });
  saveImportText?.addEventListener("input", () => {
    updateSaveImportPreview();
  });

  function buildSaveArchive() {
    const archive = createSaveArchiveData({
      kind: SAVE_ARCHIVE_KIND,
      schemaVersion: SAVE_ARCHIVE_SCHEMA_VERSION,
      build: document.querySelector('meta[name="build-version"]')?.content || "dev",
      exportedAt: new Date().toISOString(),
      settings,
      profile: records.profile,
      roomBests: records.bestRoomTimes,
      roomPaths: records.bestRoomPaths,
      roomFocusSchemaVersion: ROOM_FOCUS_SCHEMA_VERSION,
      roomFocus: records.roomFocus,
      bestTime: readBestTime(),
      bestFlow: readBestFlow()
    });
    window.__summitLastSaveArchive = archive;
    return archive;
  }

  function setSaveImportStatus(text, state = "") {
    if (!saveImportStatus) return;
    saveImportStatus.textContent = text;
    saveImportStatus.classList.toggle("valid", state === "valid");
    saveImportStatus.classList.toggle("error", state === "error");
  }

  function readSaveBackup() {
    try {
      const backup = JSON.parse(progressStore.getItem(SAVE_BACKUP_KEY) || "null");
      return parseSaveBackupValue(backup, (archive) => {
        normalizeSaveArchiveText(JSON.stringify(archive));
      });
    } catch {
      return null;
    }
  }

  function updateSaveBackupStatus() {
    const backup = readSaveBackup();
    if (saveBackupStatus) {
      saveBackupStatus.textContent = backup ? saveBackupSummaryData(backup) : "暂无导入前备份";
      saveBackupStatus.classList.toggle("valid", Boolean(backup));
      saveBackupStatus.classList.toggle("error", false);
    }
    if (saveRestoreButton) {
      saveRestoreButton.disabled = !backup;
      saveRestoreButton.title = backup ? "恢复导入前备份；当前档案会先成为新的备份" : "暂无可恢复的导入前备份";
    }
    return backup;
  }

  function updateSaveImportPreview() {
    const text = (saveImportText?.value || "").trim();
    if (!text) {
      setSaveImportStatus("等待存档 JSON");
      return null;
    }
    try {
      const result = normalizeSaveArchiveText(text);
      setSaveImportStatus(saveArchiveSummaryData({ archive: result, roomTotal: maps.length }), "valid");
      return result;
    } catch (error) {
      setSaveImportStatus(error.message || "存档 JSON 无法识别", "error");
      return null;
    }
  }

  async function copySaveArchive() {
    const archive = buildSaveArchive();
    const text = JSON.stringify(archive, null, 2);
    if (saveImportText) {
      saveImportText.value = text;
      updateSaveImportPreview();
    }
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) downloadSaveArchive(text, archive.build);
    const verb = copied ? "已复制" : "已下载";
    notices.setGameStatus(`存档${verb}，可迁移到其他浏览器`);
    notices.showGameTip(`存档${verb}`, "包含设置、长期档案、房间成绩和路线记录", "storage", GAME_TIP_TIME, 3);
    playSound("ui", 0.7);
  }

  function downloadSaveArchiveAction() {
    const archive = buildSaveArchive();
    const text = JSON.stringify(archive, null, 2);
    if (saveImportText) {
      saveImportText.value = text;
      updateSaveImportPreview();
    }
    downloadSaveArchive(text, archive.build);
    notices.setGameStatus("存档已下载");
    notices.showGameTip("存档已下载", "可用同一面板导入 summit-spark-save JSON", "storage", GAME_TIP_TIME, 3);
    playSound("ui", 0.7);
  }

  function downloadSaveArchive(text, build) {
    downloadTextFile(text, `summit-spark-save-${build || "dev"}.json`, "application/json");
  }

  async function importSaveArchiveFromText() {
    const text = (saveImportText?.value || "").trim();
    if (!text) {
      notices.setGameStatus("请先粘贴存档 JSON");
      setSaveImportStatus("等待存档 JSON");
      notices.showGameTip("缺少存档 JSON", "导出后复制或粘贴 summit-spark-save 内容", "storage", GAME_TIP_TIME, 3);
      return;
    }
    let result;
    try {
      result = await importSaveArchive(text);
    } catch (error) {
      notices.setGameStatus("存档导入失败");
      setSaveImportStatus(error.message || "存档 JSON 无法识别", "error");
      notices.showGameTip("存档导入失败", error.message || "JSON 无法识别", "death", GAME_TIP_TIME, 3);
      return;
    }
    setSaveImportStatus(`已导入：${saveArchiveSummaryData({ archive: result, roomTotal: maps.length })}`, "valid");
    notices.setGameStatus("存档已导入，正在刷新");
    notices.showGameTip("存档已导入", "旧档已本地备份，刷新后使用导入档案", "storage", GAME_TIP_TIME, 3);
    playSound("ui", 0.74);
    window.setTimeout(() => window.location.reload(), 520);
  }

  async function restoreSaveBackup() {
    const backup = updateSaveBackupStatus();
    if (!backup) {
      notices.setGameStatus("暂无可恢复的导入前备份");
      notices.showGameTip("暂无备份", "导入存档后才会生成导入前备份", "storage", GAME_TIP_TIME, 3);
      return;
    }
    let result;
    try {
      result = await importSaveArchive(JSON.stringify(backup.archive));
    } catch (error) {
      notices.setGameStatus("备份恢复失败");
      if (saveBackupStatus) {
        saveBackupStatus.textContent = error.message || "备份无法识别";
        saveBackupStatus.classList.remove("valid");
        saveBackupStatus.classList.add("error");
      }
      notices.showGameTip("备份恢复失败", error.message || "备份无法识别", "death", GAME_TIP_TIME, 3);
      return;
    }
    setSaveImportStatus(`已恢复：${saveArchiveSummaryData({ archive: result, roomTotal: maps.length })}`, "valid");
    updateSaveBackupStatus();
    notices.setGameStatus("备份已恢复，正在刷新");
    notices.showGameTip("备份已恢复", "当前档案已先保存为新的备份", "storage", GAME_TIP_TIME, 3);
    playSound("ui", 0.74);
    window.setTimeout(() => window.location.reload(), 520);
  }

  async function importSaveArchive(text) {
    const normalized = normalizeSaveArchiveText(text);
    await writeNormalizedSaveArchive(normalized);
    return normalized;
  }

  function normalizeSaveArchiveText(text) {
    const parsed = parseSaveArchiveText(text, {
      maxChars: SAVE_ARCHIVE_MAX_CHARS,
      kind: SAVE_ARCHIVE_KIND,
      schemaVersion: SAVE_ARCHIVE_SCHEMA_VERSION
    });
    const source = parsed.storage;
    return {
      sourceBuild: parsed.sourceBuild,
      settings: normalizeSettings(source.settings, defaultSettings()),
      profile: normalizeProfile(source.profile),
      roomBests: normalizeRoomBests(source.roomBests),
      roomPaths: normalizeRoomPaths(source.roomPaths),
      roomFocus: normalizeRoomFocus(source.roomFocus),
      bestTime: finiteNonNegativeNumber(source.bestTime, 0, 36000),
      bestFlow: finiteNonNegativeNumber(source.bestFlow, 0, 999)
    };
  }

  async function writeNormalizedSaveArchive(normalized) {
    if (saveState.replacingSave) throw new Error("存档正在载入");
    saveState.replacingSave = true;
    try {
      await withProgressLock(() => {
        refreshProgress();
        commitSaveReplacement(normalized);
      });
      stopPendingSync();
    } catch {
      saveState.replacingSave = false;
      markStorageIssue("本地存档不可写");
      throw new Error("浏览器存档不可写");
    }
  }

  function commitSaveReplacement(normalized) {
    const backup = createCurrentSaveBackup(normalized.sourceBuild);
    progressStore.replace([
      [SAVE_BACKUP_KEY, JSON.stringify(backup)],
      [SETTINGS_KEY, JSON.stringify(normalized.settings)],
      [PROFILE_KEY, JSON.stringify(normalized.profile)],
      [ROOM_BESTS_KEY, JSON.stringify(normalized.roomBests)],
      [ROOM_PATHS_KEY, JSON.stringify(normalized.roomPaths)],
      [ROOM_FOCUS_KEY, JSON.stringify({
        schemaVersion: ROOM_FOCUS_SCHEMA_VERSION,
        rooms: normalized.roomFocus
      })],
      [BEST_TIME_KEY, String(normalized.bestTime)],
      [BEST_FLOW_KEY, String(Math.floor(normalized.bestFlow))]
    ]);
    window.__summitLastSaveBackup = backup;
  }

  function createCurrentSaveBackup(sourceBuild = "") {
    return createSaveBackupData({
      sourceBuild,
      archive: buildSaveArchive(),
      savedAt: new Date().toISOString(),
    });
  }

  return {
    normalizeSaveArchiveText, buildSaveArchive, writeNormalizedSaveArchive, updateSaveBackupStatus
  };
}
