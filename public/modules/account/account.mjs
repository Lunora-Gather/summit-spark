import {
  isComposingKey
} from "../systems/controls.mjs?v=20261213-p345";
import {
  normalizedSaveArchiveSyncKeyData, saveArchiveSyncKeyData, hasMeaningfulSaveData, withProgressLock
} from "../systems/storage.mjs?v=20261213-p345";
import {
  SAVE_ARCHIVE_KIND, SAVE_ARCHIVE_SCHEMA_VERSION, ROOM_FOCUS_SCHEMA_VERSION, SAVE_ARCHIVE_MAX_CHARS
} from "../systems/save-schema.mjs?v=20261213-p345";
import {
  formatLocalDateTime
} from "../core/format.mjs?v=20261213-p345";
import {
  maps
} from "../game/room-data.mjs?v=20261213-p345";
import {
  commitCloudSave
} from "../systems/cloud-save.mjs?v=20261213-p345";

// Own the authentication session and cloud sync queue. No login is required to play.
export function createAccounts({
  openPanel, dialogs, coarsePointerQuery, overlay, entryGate, startPanel, hasTrainingProgress,
  guestEntryButton, game, begin, startButton, startAccountButton, syncSettingsVisibility, saveArchive,
  defaultSettings, normalizeSettings, progress, closeSettings
}) {
  const { normalizeProfile, settings, records, readBestTime, readBestFlow, saveState } = progress;
  const accountGroup = document.querySelector(".settings-group-account");
  const accountSummary = document.getElementById("accountSummary");
  const accountGuest = document.getElementById("accountGuest");
  const accountUserPanel = document.getElementById("accountUser");
  const accountAuthTabs = document.getElementById("accountAuthTabs");
  const accountEmailField = document.getElementById("accountEmailField");
  const accountEmailInput = document.getElementById("accountEmail");
  const accountPasswordInput = document.getElementById("accountPassword");
  const showPassword = document.getElementById("showPassword");
  const accountPasswordField = document.getElementById("accountPasswordField");
  const accountPasswordLabel = document.getElementById("accountPasswordLabel");
  const accountRecoveryButton = document.getElementById("accountRecovery");
  const accountCodeFields = document.getElementById("accountCodeFields");
  const accountCodeInput = document.getElementById("accountCode");
  const accountSendCodeButton = document.getElementById("accountSendCode");
  const accountSubmitButton = document.getElementById("accountSubmit");
  const accountNote = document.getElementById("accountNote");
  const accountEmailLabel = document.getElementById("accountEmailLabel");
  const accountAvatar = document.getElementById("accountAvatar");
  const accountNewPasswordInput = document.getElementById("accountNewPassword");
  const accountOldPasswordInput = document.getElementById("accountOldPassword");
  const accountSetPasswordButton = document.getElementById("accountSetPassword");
  const accountLogoutButton = document.getElementById("accountLogout");
  const accountStatus = document.getElementById("accountStatus");
  const cloudSyncStatus = document.getElementById("cloudSyncStatus");
  const cloudRetryButton = document.getElementById("cloudRetryButton");
  const cloudComparison = document.getElementById("cloudComparison");
  const localSaveSummary = document.getElementById("localSaveSummary");
  const remoteSaveSummary = document.getElementById("remoteSaveSummary");
  const cloudUploadButton = document.getElementById("cloudUploadButton");
  const cloudDownloadButton = document.getElementById("cloudDownloadButton");
  const APPWRITE_ENDPOINT = "https://fra.cloud.appwrite.io/v1";
  const APPWRITE_PROJECT_ID = "summit-spark";
  const APPWRITE_DATABASE_ID = "summit-spark";
  const APPWRITE_SAVES_TABLE_ID = "saves";
  const CLOUD_SYNC_DELAY_MS = 1800;
  const ACCOUNT_RESTORE_TIMEOUT_MS = 6500;
  const CLOUD_INSPECTION_TIMEOUT_MS = 10000;
  const ENTRY_MODE_SESSION_KEY = "summit-spark-entry-mode";
  const ACCOUNT_HINT_STORAGE_KEY = "summit-spark-account-hint";
  const ACCOUNT_OTP_SESSION_KEY = "summit-spark-otp-user";
  const ACCOUNT_OTP_EMAIL_SESSION_KEY = "summit-spark-otp-email";
  let authMode = "code";
  let entryMode = "";
  let recoveryUserId = "";
  let recoverySecret = "";
  let accountUser = null;
  let accountTokenUserId = "";
  let accountTokenEmail = "";
  let accountSdk = null;
  let accountSdkLoadPromise = null;
  let deferredAccountUi = false;
  let deferredAccountStatus = null;
  let deferredCloudStatus = null;
  let cloudRow = null;
  let cloudSyncReady = false;
  let cloudSyncBusy = false;
  let cloudInspectionPending = false;
  let cloudInspectionNeedsRetry = false;
  let cloudRemoteUsable = false;
  let cloudUploadPermitted = false;
  let cloudSyncTimer = 0;
  let cloudSaveDirty = false;
  let cloudSyncFlushRequested = false;
  let cloudSyncRetryBlocked = false;
  let accountSessionGeneration = 0;
  let lastCloudArchiveSyncKey = "";
  document.querySelectorAll("[data-auth-mode]").forEach((button) => {
    button.addEventListener("click", () => setAuthMode(button.dataset.authMode === "password" ? "password" : "code"));
  });
  accountSendCodeButton?.addEventListener("click", sendAccountCode);
  accountSubmitButton?.addEventListener("click", submitAccountLogin);
  accountRecoveryButton?.addEventListener("click", sendPasswordRecovery);
  for (const field of [accountEmailInput, accountCodeInput, accountPasswordInput]) {
    field?.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.repeat || isComposingKey(event)) return;
      if (field === accountEmailInput && recoverySecret) return;
      event.preventDefault();
      if (field === accountEmailInput && authMode === "code" && !(accountCodeInput?.value || "").trim()) sendAccountCode();
      else submitAccountLogin();
    });
  }
  accountEmailInput?.addEventListener("input", () => {
    const tokenEmail = accountTokenEmail || readSessionValue(ACCOUNT_OTP_EMAIL_SESSION_KEY);
    if (!tokenEmail) return;
    const currentEmail = (accountEmailInput.value || "").trim().toLowerCase();
    if (currentEmail === tokenEmail) return;
    clearAccountOtpState();
    setAccountStatus("邮箱已更改，请重新获取验证码", "error");
  });
  accountSetPasswordButton?.addEventListener("click", setAccountPassword);
  accountLogoutButton?.addEventListener("click", logoutAccount);
  cloudUploadButton?.addEventListener("click", () => uploadCloudSave({ force: true }));
  cloudDownloadButton?.addEventListener("click", downloadCloudSave);
  cloudRetryButton?.addEventListener("click", () => {
    if (!accountUser || cloudSyncBusy || cloudInspectionPending || !cloudInspectionNeedsRetry) return;
    if (document.activeElement === cloudRetryButton) cloudSyncStatus?.focus({ preventScroll: true });
    inspectCloudSave();
  });

  function openAccountPanel(event) {
    const trigger = event?.currentTarget;
    openPanel("account", trigger instanceof HTMLButtonElement ? trigger : document.activeElement);
    const session = dialogs.session;
    if (!accountSdk) loadAppwriteSdk();
    if (accountGroup) {
      dialogs.expandOnly(accountGroup);
      accountGroup.scrollIntoView({ block: "start" });
      // On a touchscreen the field tap itself must own text focus and open the software keyboard.
      const touchEntry = event?.pointerType === "touch" || (event?.detail > 0 && coarsePointerQuery?.matches);
      if (!accountUser) {
        const field = recoverySecret ? accountPasswordInput : accountEmailInput;
        if (!touchEntry) field?.focus({ preventScroll: true });
        return;
      }
      window.setTimeout(() => {
        if (session !== dialogs.session || dialogs.mode !== "account" || !accountGroup.open) return;
        if (!accountUser) return;
        if (cloudComparison && !cloudComparison.hidden) {
          cloudComparison.focus({ preventScroll: true });
          return;
        }
        const cloudAction = [cloudUploadButton, cloudDownloadButton, cloudRetryButton]
          .find((button) => button && !button.disabled && button.getClientRects().length > 0);
        cloudAction?.focus({ preventScroll: true });
      }, 0);
    }
  }

  function readSessionValue(key) {
    try {
      return sessionStorage.getItem(key) || "";
    } catch {
      return "";
    }
  }

  function writeSessionValue(key, value) {
    try {
      sessionStorage.setItem(key, value);
    } catch {
      // Session storage is an optional refresh aid, never an auth result.
    }
  }

  function removeSessionValue(key) {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // Session storage is an optional refresh aid, never an auth result.
    }
  }

  function readAccountHint() {
    try {
      return localStorage.getItem(ACCOUNT_HINT_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  }

  function writeAccountHint(active) {
    try {
      if (active) localStorage.setItem(ACCOUNT_HINT_STORAGE_KEY, "1");
      else localStorage.removeItem(ACCOUNT_HINT_STORAGE_KEY);
    } catch {
      // The hint is optional and contains no account or session data.
    }
  }

  function initEntryMode() {
    const saved = readSessionValue(ENTRY_MODE_SESSION_KEY);
    if (saved === "guest") {
      resolveEntryMode("guest", false);
      return;
    }
    if (saved === "account" || readAccountHint()) {
      entryMode = "account";
      overlay?.classList.add("entry-checking");
      entryGate?.classList.add("hidden");
      startPanel?.classList.add("entry-pending");
      return;
    }
    if (hasTrainingProgress()) {
      resolveEntryMode("guest");
      return;
    }
    entryMode = "";
    revealEntryGate();
  }

  function revealEntryGate() {
    if (entryMode === "guest") return;
    const shouldFocus = entryGate?.classList.contains("hidden")
      || document.activeElement === document.body
      || document.activeElement === document.documentElement;
    entryMode = "";
    overlay?.classList.remove("entry-checking");
    entryGate?.classList.remove("hidden");
    startPanel?.classList.add("entry-pending");
    requestAnimationFrame(() => {
      if (!shouldFocus || dialogs.visible || entryGate?.classList.contains("hidden")) return;
      guestEntryButton?.focus({ preventScroll: true });
    });
  }

  function startGuestClimb() {
    if (game.started || dialogs.visible || entryGate.classList.contains("hidden")) return;
    resolveEntryMode("guest", false);
    begin();
  }

  function resolveEntryMode(mode, focus = true) {
    entryMode = mode === "account" ? "account" : "guest";
    writeSessionValue(ENTRY_MODE_SESSION_KEY, entryMode);
    if (entryMode === "guest") writeAccountHint(false);
    overlay?.classList.remove("entry-checking");
    entryGate?.classList.add("hidden");
    startPanel?.classList.remove("entry-pending");
    if (focus) startButton?.focus({ preventScroll: true });
  }

  async function initCloudAccount() {
    setAuthMode("code");
    const params = new URLSearchParams(window.location.search);
    const incomingRecoveryUserId = params.get("userId") || "";
    const incomingRecoverySecret = params.get("secret") || "";
    if (incomingRecoveryUserId || incomingRecoverySecret) {
      recoveryUserId = incomingRecoveryUserId;
      recoverySecret = incomingRecoverySecret;
      params.delete("userId");
      params.delete("secret");
      const query = params.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
    }
    const shouldAutoConnect = Boolean(recoveryUserId && recoverySecret)
      || readAccountHint()
      || readSessionValue(ENTRY_MODE_SESSION_KEY) === "account";
    if (!window.Appwrite?.Client || !window.Appwrite?.Account || !window.Appwrite?.TablesDB) {
      if (shouldAutoConnect) {
        setAccountStatus("本地进度已就绪，正在连接云存档");
        if (document.readyState === "complete") loadAppwriteSdk();
        else window.addEventListener("load", () => loadAppwriteSdk(), { once: true });
      } else {
        setAccountStatus("本地进度已就绪；打开账号页时再连接云存档", "valid");
      }
      return;
    }
    const client = new window.Appwrite.Client()
      .setEndpoint(APPWRITE_ENDPOINT)
      .setProject(APPWRITE_PROJECT_ID);
    accountSdk = {
      account: new window.Appwrite.Account(client),
      tables: new window.Appwrite.TablesDB(client),
      ID: window.Appwrite.ID,
      Permission: window.Appwrite.Permission,
      Role: window.Appwrite.Role
    };
    if (recoveryUserId && recoverySecret) {
      setAuthMode("password");
      if (accountPasswordInput) {
        accountPasswordInput.value = "";
        accountPasswordInput.placeholder = "输入新密码，至少 8 位";
        accountPasswordInput.autocomplete = "new-password";
      }
      if (accountSubmitButton) accountSubmitButton.textContent = "确认新密码";
      if (accountRecoveryButton) accountRecoveryButton.classList.add("hidden");
      setAccountStatus("改密链接已验证，请设置新密码", "valid");
    }
    await restoreAccountSession();
  }

  function loadAppwriteSdk() {
    if (accountSdk) return Promise.resolve(true);
    if (accountSdkLoadPromise) return accountSdkLoadPromise;
    setAccountStatus("正在连接云存档；本地游戏可正常使用");
    document.getElementById("appwriteSdk")?.remove();
    const script = document.createElement("script");
    script.id = "appwriteSdk";
    script.src = "vendor/appwrite-26.2.0.js";
    script.async = true;
    const pending = new Promise((resolve) => {
      script.addEventListener("load", async () => {
        try {
          await initCloudAccount();
          resolve(Boolean(accountSdk));
        } catch {
          accountSdk = null;
          script.remove();
          revealEntryGate();
          setAccountStatus("云服务连接失败，可在账号页重试；本地存档不受影响", "error");
          resolve(false);
        }
      }, { once: true });
      script.addEventListener("error", () => {
        script.remove();
        revealEntryGate();
        setAccountStatus("云服务暂时未载入，可在账号页重试；本地存档不受影响", "error");
        resolve(false);
      }, { once: true });
      document.head.append(script);
    });
    accountSdkLoadPromise = pending.finally(() => {
      accountSdkLoadPromise = null;
    });
    return accountSdkLoadPromise;
  }

  async function ensureAccountSdk() {
    if (accountSdk) return true;
    return loadAppwriteSdk();
  }

  async function restoreAccountSession() {
    if (!accountSdk) return;
    if (recoveryUserId && recoverySecret) {
      accountUser = null;
      revealEntryGate();
      syncAccountUi();
      setAccountStatus("改密链接已验证，请设置新密码", "valid");
      window.setTimeout(openAccountPanel, 0);
      return;
    }
    const configuredTimeout = Number(window.__summitAccountRestoreTimeoutMs);
    const timeoutMs = Number.isFinite(configuredTimeout)
      ? Math.max(50, configuredTimeout)
      : ACCOUNT_RESTORE_TIMEOUT_MS;
    let timeoutId = 0;
    try {
      const restoredUser = await Promise.race([
        accountSdk.account.get(),
        new Promise((_, reject) => {
          timeoutId = window.setTimeout(() => reject(Object.assign(new Error("account restore timeout"), { type: "restore_timeout" })), timeoutMs);
        })
      ]);
      accountUser = restoredUser;
      accountSessionGeneration += 1;
      await finishAccountLogin(accountSessionGeneration);
    } catch (error) {
      accountUser = null;
      accountSessionGeneration += 1;
      if (Number(error?.code) === 401) writeAccountHint(false);
      revealEntryGate();
      syncAccountUi();
      if (error?.type === "project_paused") setAccountStatus(friendlyAccountError(error), "error");
      else if (error?.type === "restore_timeout") setAccountStatus("云端连接超时，可先以游客身份开始", "error");
      else setAccountStatus("进度保存在本机，登录后可同步");
    } finally {
      if (timeoutId) window.clearTimeout(timeoutId);
    }
  }

  function setPasswordVisible(visible) {
    if (visible === (accountPasswordInput.type === "text")) return;
    accountPasswordInput.type = visible ? "text" : "password";
    showPassword.setAttribute("aria-pressed", String(visible));
  }

  showPassword.addEventListener("click", () => setPasswordVisible(accountPasswordInput.type === "password"));
  window.addEventListener("blur", () => setPasswordVisible(false));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) setPasswordVisible(false);
  });

  function setAuthMode(mode) {
    setPasswordVisible(false);
    authMode = mode === "password" ? "password" : "code";
    const recovering = Boolean(recoveryUserId && recoverySecret);
    document.querySelectorAll("[data-auth-mode]").forEach((button) => {
      const active = button.dataset.authMode === authMode;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    accountAuthTabs?.classList.toggle("hidden", recovering);
    accountEmailField?.classList.toggle("hidden", recovering);
    accountNote?.classList.toggle("hidden", recovering);
    if (accountNote) accountNote.textContent = authMode === "password"
      ? "已有密码可直接登录；首次使用请选择邮箱验证码。"
      : "首次使用会自动创建账号，无需单独注册。";
    accountPasswordField?.classList.toggle("hidden", !recovering && authMode !== "password");
    accountRecoveryButton?.classList.toggle("hidden", recovering || authMode !== "password");
    accountCodeFields?.classList.toggle("hidden", recovering || authMode !== "code");
    if (accountPasswordLabel) accountPasswordLabel.textContent = recovering ? "新密码" : "密码";
    if (accountSubmitButton && !recoverySecret) {
      accountSubmitButton.textContent = authMode === "password" ? "使用密码登录" : "使用验证码继续";
    }
  }

  function syncAccountUi() {
    const signedIn = Boolean(accountUser);
    if (startAccountButton) startAccountButton.querySelector("span").textContent = signedIn ? "云存档 · 已登录" : "登录 · 云存档";
    if (game.started && !dialogs.visible) {
      deferredAccountUi = true;
      return;
    }
    deferredAccountUi = false;
    accountGuest?.classList.toggle("hidden", signedIn);
    accountUserPanel?.classList.toggle("hidden", !signedIn);
    if (accountSummary) {
      accountSummary.textContent = signedIn
        ? cloudInspectionPending
          ? "检查中"
          : cloudSyncReady
            ? "已同步"
            : "待确认"
        : "未登录";
    }
    syncCloudActionAvailability();
    if (!signedIn) return;
    const email = accountUser.email || "已登录账号";
    if (accountEmailLabel) accountEmailLabel.textContent = email;
    const firstCharacter = Array.from(email.trim())[0] || "S";
    if (accountAvatar) accountAvatar.textContent = /\p{L}/u.test(firstCharacter) ? firstCharacter.toUpperCase() : "S";
  }

  function setAccountStatus(message, state = "") {
    if (!accountStatus) return;
    if (game.started && !dialogs.visible) {
      deferredAccountStatus = { message, state };
      return;
    }
    deferredAccountStatus = null;
    accountStatus.textContent = message;
    accountStatus.classList.toggle("valid", state === "valid");
    accountStatus.classList.toggle("error", state === "error");
  }

  function friendlyAccountError(error) {
    const code = Number(error?.code || 0);
    const type = String(error?.type || "");
    if (type === "project_paused") return "云服务暂时暂停，可先以游客游玩，本机进度会保留。";
    if (code === 401) return "邮箱、密码或验证码不正确";
    if (code === 409) return "当前已有登录会话，请刷新后重试";
    if (code === 429) return "操作过于频繁，请稍后再试";
    if (type.includes("dictionary")) return "这个密码过于常见，请换一个更安全的密码";
    if (type.includes("personal_data")) return "密码不能包含邮箱或账号信息";
    if (type.includes("history")) return "请勿重复使用最近设置过的密码";
    if (type.includes("password")) return "密码至少 8 位，并请检查原密码";
    if (type.includes("email")) return "请填写有效邮箱";
    if (type.includes("token")) return "验证码已失效，请重新发送";
    if (code >= 500) return "云服务暂时不可用，本地存档不受影响";
    return error?.message ? String(error.message).slice(0, 100) : "操作失败，请稍后重试";
  }

  function validAccountEmail() {
    const email = (accountEmailInput?.value || "").trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
  }

  function clearAccountOtpState({ clearCode = true } = {}) {
    accountTokenUserId = "";
    accountTokenEmail = "";
    removeSessionValue(ACCOUNT_OTP_SESSION_KEY);
    removeSessionValue(ACCOUNT_OTP_EMAIL_SESSION_KEY);
    if (clearCode && accountCodeInput) accountCodeInput.value = "";
  }

  async function sendAccountCode() {
    if (cloudSyncBusy) return;
    if (!await ensureAccountSdk() || cloudSyncBusy || accountUser) return;
    const email = validAccountEmail();
    if (!email) {
      setAccountStatus("请先填写有效邮箱", "error");
      accountEmailInput?.focus();
      return;
    }
    clearAccountOtpState();
    setAccountBusy(true);
    setAccountStatus("正在发送验证码…");
    try {
      const token = await accountSdk.account.createEmailToken({
        userId: accountSdk.ID.unique(),
        email,
        phrase: true
      });
      accountTokenUserId = token.userId || "";
      accountTokenEmail = email;
      writeSessionValue(ACCOUNT_OTP_SESSION_KEY, accountTokenUserId);
      writeSessionValue(ACCOUNT_OTP_EMAIL_SESSION_KEY, accountTokenEmail);
      if (accountCodeInput) accountCodeInput.value = "";
      const phrase = token.phrase ? `，安全短语：${token.phrase}` : "";
      setAccountStatus(`验证码已发送${phrase}`, "valid");
    } catch (error) {
      setAccountStatus(friendlyAccountError(error), "error");
      return;
    } finally {
      setAccountBusy(false);
    }
    // Safari cannot focus the code field while the request has disabled it.
    if (dialogs.visible && accountGroup?.open && authMode === "code"
      && [document.body, accountEmailInput, accountSendCodeButton].includes(document.activeElement)) {
      accountCodeInput?.focus();
    }
  }

  async function submitAccountLogin() {
    setPasswordVisible(false);
    if (cloudSyncBusy) return;
    if (!await ensureAccountSdk() || cloudSyncBusy || accountUser) return;
    if (recoveryUserId && recoverySecret) {
      const password = accountPasswordInput?.value || "";
      if (password.length < 8) {
        setAccountStatus("新密码至少 8 位", "error");
        return;
      }
      setAccountBusy(true);
      try {
        await accountSdk.account.updateRecovery({ userId: recoveryUserId, secret: recoverySecret, password });
        recoveryUserId = "";
        recoverySecret = "";
        if (accountPasswordInput) {
          accountPasswordInput.value = "";
          accountPasswordInput.placeholder = "至少 8 位";
          accountPasswordInput.autocomplete = "current-password";
        }
        setAccountStatus("密码已更新，现在可以密码登录", "valid");
        setAuthMode("password");
        syncSettingsVisibility();
      } catch (error) {
        setAccountStatus(friendlyAccountError(error), "error");
      } finally {
        setAccountBusy(false);
      }
      return;
    }

    const email = validAccountEmail();
    if (!email) {
      setAccountStatus("请先填写有效邮箱", "error");
      accountEmailInput?.focus();
      return;
    }
    let otpUserId = "";
    let otpSecret = "";
    if (authMode === "code") {
      otpUserId = accountTokenUserId || readSessionValue(ACCOUNT_OTP_SESSION_KEY);
      const otpEmail = accountTokenEmail || readSessionValue(ACCOUNT_OTP_EMAIL_SESSION_KEY);
      otpSecret = (accountCodeInput?.value || "").trim();
      if (!otpUserId || !otpEmail || !otpSecret) {
        setAccountStatus("请先发送并填写验证码", "error");
        return;
      }
      if (otpEmail !== email) {
        clearAccountOtpState();
        setAccountStatus("邮箱已更改，请重新获取验证码", "error");
        accountEmailInput?.focus();
        return;
      }
    }
    setAccountBusy(true);
    setAccountStatus("正在登录…");
    try {
      if (authMode === "password") {
        const password = accountPasswordInput?.value || "";
        if (password.length < 8) throw new Error("密码至少 8 位");
        await accountSdk.account.createEmailPasswordSession({ email, password });
        if (accountPasswordInput) accountPasswordInput.value = "";
      } else {
        await accountSdk.account.createSession({ userId: otpUserId, secret: otpSecret });
        clearAccountOtpState();
      }
      accountUser = await accountSdk.account.get();
      accountSessionGeneration += 1;
    } catch (error) {
      setAccountStatus(friendlyAccountError(error), "error");
      return;
    } finally {
      setAccountBusy(false);
    }
    await finishAccountLogin(accountSessionGeneration);
  }

  async function sendPasswordRecovery() {
    if (cloudSyncBusy) return;
    if (!await ensureAccountSdk() || cloudSyncBusy || accountUser) return;
    const email = validAccountEmail();
    if (!email) {
      setAccountStatus("请先填写要找回的邮箱", "error");
      return;
    }
    setAccountBusy(true);
    try {
      await accountSdk.account.createRecovery({
        email,
        url: `${window.location.origin}${window.location.pathname}`
      });
      setAccountStatus("改密邮件已发送，请从邮件链接返回设置新密码", "valid");
    } catch (error) {
      setAccountStatus(friendlyAccountError(error), "error");
    } finally {
      setAccountBusy(false);
    }
  }

  async function finishAccountLogin(expectedGeneration = accountSessionGeneration) {
    if (!accountUser || expectedGeneration !== accountSessionGeneration) return;
    cloudRow = null;
    cloudSyncReady = false;
    cloudInspectionPending = false;
    cloudInspectionNeedsRetry = false;
    cloudRemoteUsable = false;
    cloudUploadPermitted = false;
    cloudSaveDirty = false;
    cloudSyncFlushRequested = false;
    cloudSyncRetryBlocked = false;
    lastCloudArchiveSyncKey = "";
    writeAccountHint(true);
    resolveEntryMode("account", false);
    syncAccountUi();
    setAccountStatus("登录成功，正在比较本地与云端进度…", "valid");
    await inspectCloudSave(expectedGeneration);
  }

  async function inspectCloudSave(expectedGeneration = accountSessionGeneration) {
    if (!accountSdk || !accountUser) return;
    const expectedUserId = accountUser.$id;
    const sessionIsCurrent = () => expectedGeneration === accountSessionGeneration
      && accountUser?.$id === expectedUserId;
    cloudSyncReady = false;
    cloudInspectionPending = true;
    cloudInspectionNeedsRetry = false;
    cloudRemoteUsable = false;
    cloudUploadPermitted = false;
    setCloudStatus("正在检查云端进度", "检查中");
    syncCloudActionAvailability();
    let inspectedRow = null;
    let timeoutId;
    try {
      inspectedRow = await Promise.race([
        accountSdk.tables.getRow({
          databaseId: APPWRITE_DATABASE_ID,
          tableId: APPWRITE_SAVES_TABLE_ID,
          rowId: expectedUserId
        }),
        new Promise((_, reject) => {
          timeoutId = window.setTimeout(() => reject({ type: "cloud_inspection_timeout" }), CLOUD_INSPECTION_TIMEOUT_MS);
        })
      ]);
    } catch (error) {
      if (!sessionIsCurrent()) return;
      if (Number(error?.code) !== 404 || error?.type !== "row_not_found") {
        cloudInspectionPending = false;
        cloudInspectionNeedsRetry = true;
        syncCloudActionAvailability();
        const timedOut = error?.type === "cloud_inspection_timeout";
        setCloudStatus(timedOut ? "云端读取超时" : "云端读取失败", "读取失败");
        setAccountStatus(timedOut
          ? "云端暂未响应。本机存档已保留，可重新检查云存档。"
          : `${friendlyAccountError(error)}。可重新检查云存档。`, "error");
        return;
      }
    } finally {
      window.clearTimeout(timeoutId);
    }
    if (!sessionIsCurrent()) return;
    cloudRow = inspectedRow;
    cloudInspectionPending = false;
    if (!cloudRow) {
      cloudSyncReady = true;
      cloudUploadPermitted = true;
      syncCloudActionAvailability();
      setCloudStatus("首次同步，正在上传本地进度", "同步中");
      await uploadCloudSave({ force: true });
      return;
    }
    let remote;
    try {
      remote = saveArchive.normalizeSaveArchiveText(cloudRow.archive);
    } catch {
      cloudUploadPermitted = true;
      syncCloudActionAvailability();
      setCloudStatus("云端存档无法识别", "存档异常");
      setAccountStatus("云端存档损坏，本地进度尚未覆盖它", "error");
      return;
    }
    cloudRemoteUsable = true;
    cloudUploadPermitted = true;
    syncCloudActionAvailability();
    const localArchive = saveArchive.buildSaveArchive();
    const remoteSyncKey = normalizedSaveArchiveSyncKeyData(remote, {
      kind: SAVE_ARCHIVE_KIND,
      schemaVersion: SAVE_ARCHIVE_SCHEMA_VERSION,
      roomFocusSchemaVersion: ROOM_FOCUS_SCHEMA_VERSION
    });
    const localSyncKey = saveArchiveSyncKeyData(localArchive);
    if (remoteSyncKey === localSyncKey) {
      lastCloudArchiveSyncKey = localSyncKey;
      cloudSyncReady = true;
      cloudSaveDirty = false;
      setCloudStatus(`已同步 · ${formatLocalDateTime(cloudRow.$updatedAt)}`);
      setAccountStatus("本地与云端进度一致", "valid");
      syncCloudActionAvailability();
      return;
    }
    if (!hasMeaningfulLocalProgress() && meaningfulSaveData(remote)) {
      await downloadCloudSave();
      return;
    }
    setCloudStatus(`发现不同进度 · ${formatLocalDateTime(cloudRow.$updatedAt)}`);
    setAccountStatus("请选择“使用云端”或“上传本地”，确认后将自动同步");
  }

  function meaningfulSaveData(value) {
    const defaults = defaultSettings();
    return hasMeaningfulSaveData({
      ...value,
      settings: normalizeSettings(value?.settings, defaults),
      baselineSettings: normalizeSettings({}, defaults),
      profile: normalizeProfile(value?.profile)
    });
  }

  function hasMeaningfulLocalProgress() {
    return meaningfulSaveData({
      settings,
      profile: records.profile,
      roomBests: records.bestRoomTimes,
      roomPaths: records.bestRoomPaths,
      roomFocus: records.roomFocus,
      bestTime: readBestTime(),
      bestFlow: readBestFlow()
    });
  }

  function setCloudStatus(message, summary = "") {
    if (game.started && !dialogs.visible) {
      deferredCloudStatus = { message, summary };
      return;
    }
    deferredCloudStatus = null;
    if (cloudSyncStatus) cloudSyncStatus.textContent = message;
    if (accountSummary) accountSummary.textContent = accountUser ? (summary || (cloudSyncReady ? "已同步" : "待确认")) : "未登录";
  }

  function syncCloudComparison() {
    if (!cloudComparison || !localSaveSummary || !remoteSaveSummary) return;
    const visible = Boolean(accountUser && !cloudSyncReady && cloudRemoteUsable && !cloudInspectionPending && cloudRow?.archive);
    cloudComparison.hidden = !visible;
    if (!visible) return;

    const remote = saveArchive.normalizeSaveArchiveText(cloudRow.archive);
    const summarize = (archive) => {
      const cleared = maps.reduce((count, _, index) =>
        count + Number(archive.roomBests[index] > 0 || (archive.roomFocus[index]?.clears || 0) > 0), 0);
      const drills = archive.roomFocus.reduce((count, room) => count + (room.drillClears || 0), 0);
      return `通关 ${cleared}/${maps.length} 房\n登顶 ${archive.profile.summitClears} 次\n完成训练 ${drills} 次`;
    };
    localSaveSummary.textContent = summarize({ profile: records.profile, roomBests: records.bestRoomTimes, roomFocus: records.roomFocus });
    remoteSaveSummary.textContent = `${summarize(remote)}\n更新于 ${formatLocalDateTime(cloudRow.$updatedAt)}`;
  }

  function syncCloudActionAvailability() {
    if (game.started && !dialogs.visible) {
      deferredAccountUi = true;
      return;
    }
    const signedIn = Boolean(accountUser);
    if (cloudUploadButton) cloudUploadButton.disabled = !signedIn || cloudSyncBusy || cloudInspectionPending || !cloudUploadPermitted;
    if (cloudDownloadButton) cloudDownloadButton.disabled = !signedIn || cloudSyncBusy || cloudInspectionPending || !cloudRemoteUsable;
    if (cloudRetryButton) {
      cloudRetryButton.hidden = !signedIn || !cloudInspectionNeedsRetry;
      cloudRetryButton.disabled = cloudSyncBusy || cloudInspectionPending;
    }
    syncCloudComparison();
  }

  function setAccountBusy(busy) {
    cloudSyncBusy = busy;
    if (game.started && !dialogs.visible) {
      deferredAccountUi = true;
      if (!busy) queueMicrotask(resumeQueuedCloudSave);
      return;
    }
    accountGroup?.setAttribute("aria-busy", String(busy));
    [
      ...document.querySelectorAll("[data-auth-mode]"),
      accountEmailInput,
      accountPasswordInput,
      showPassword,
      accountCodeInput,
      accountNewPasswordInput,
      accountOldPasswordInput,
      accountSendCodeButton,
      accountSubmitButton,
      accountRecoveryButton,
      accountSetPasswordButton,
      accountLogoutButton
    ].forEach((button) => {
      if (button) button.disabled = busy;
    });
    syncCloudActionAvailability();
    if (!busy) queueMicrotask(resumeQueuedCloudSave);
  }

  function flushDeferredAccountUi() {
    if (!dialogs.visible || dialogs.mode === "practice") return;
    const pendingStatus = deferredAccountStatus;
    const pendingCloud = deferredCloudStatus;
    if (deferredAccountUi) syncAccountUi();
    setAccountBusy(cloudSyncBusy);
    if (pendingCloud) setCloudStatus(pendingCloud.message, pendingCloud.summary);
    if (pendingStatus) setAccountStatus(pendingStatus.message, pendingStatus.state);
  }

  async function uploadCloudSave({ force = false } = {}) {
    if (progress.hasPendingWrites) await withProgressLock(() => {});
    if (saveState.replacingSave || !accountSdk || !accountUser || cloudSyncBusy || cloudInspectionPending || !cloudUploadPermitted || (!cloudSyncReady && !force)) return false;
    const archive = saveArchive.buildSaveArchive();
    const archiveText = JSON.stringify(archive);
    if (archiveText.length > SAVE_ARCHIVE_MAX_CHARS) {
      setAccountStatus("存档过大，暂时无法上传", "error");
      return false;
    }
    const syncKey = saveArchiveSyncKeyData(archive);
    if (!force && syncKey === lastCloudArchiveSyncKey) {
      cloudSaveDirty = false;
      setCloudStatus(`已同步 · ${formatLocalDateTime(cloudRow?.$updatedAt)}`);
      return true;
    }
    if (cloudSyncTimer) {
      window.clearTimeout(cloudSyncTimer);
      cloudSyncTimer = 0;
    }
    cloudSaveDirty = false;
    cloudSyncRetryBlocked = false;
    let uploadSucceeded = false;
    setAccountBusy(true);
    setCloudStatus("正在同步…", "同步中");
    try {
      const userRole = accountSdk.Role.user(accountUser.$id);
      const uploadedRow = await commitCloudSave(accountSdk.tables, {
        location: {
          databaseId: APPWRITE_DATABASE_ID,
          tableId: APPWRITE_SAVES_TABLE_ID,
          rowId: accountUser.$id
        },
        expectedRow: cloudRow,
        data: { build: archive.build, archive: archiveText },
        permissions: [
          accountSdk.Permission.read(userRole),
          accountSdk.Permission.update(userRole),
          accountSdk.Permission.delete(userRole)
        ]
      });
      cloudRow = { ...uploadedRow, archive: uploadedRow.archive || archiveText };
      cloudRemoteUsable = true;
      cloudUploadPermitted = true;
      lastCloudArchiveSyncKey = syncKey;
      cloudSyncReady = true;
      setCloudStatus(`已同步 · ${formatLocalDateTime(cloudRow.$updatedAt)}`);
      setAccountStatus("进度已安全保存到云端", "valid");
      uploadSucceeded = true;
      return true;
    } catch (error) {
      cloudSaveDirty = true;
      cloudSyncRetryBlocked = true;
      if (error?.type === "cloud_save_conflict") {
        cloudSyncReady = false;
        cloudSyncFlushRequested = false;
        cloudRemoteUsable = false;
        cloudInspectionNeedsRetry = !error.remoteKnown;
        cloudUploadPermitted = error.remoteKnown;
        if (error.remoteKnown) {
          cloudRow = error.remoteRow;
          if (cloudRow?.archive) {
            try { saveArchive.normalizeSaveArchiveText(cloudRow.archive); cloudRemoteUsable = true; }
            catch { /* A damaged remote archive must never be downloaded. */ }
          }
        }
        setCloudStatus("云端进度已变化，本地进度已保留", "待确认");
        if (cloudInspectionNeedsRetry) {
          setAccountStatus("暂时无法读取更新后的云存档。本机存档已保留，请重新检查云存档。", "error");
        } else {
          setAccountStatus("另一设备更新了云存档。请选择“使用云端”或“上传本地”，确认后将自动同步");
        }
      } else {
        setCloudStatus("同步失败，本地进度已保留", "同步失败");
        setAccountStatus(friendlyAccountError(error), "error");
      }
      return false;
    } finally {
      setAccountBusy(false);
      if (uploadSucceeded && cloudSaveDirty && accountUser && cloudSyncReady) {
        setCloudStatus("有新进度等待同步", "待同步");
        if (cloudSyncFlushRequested) {
          cloudSyncFlushRequested = false;
          uploadCloudSave();
        } else {
          armCloudSyncTimer();
        }
      } else if (!cloudSaveDirty) {
        cloudSyncFlushRequested = false;
      }
    }
  }

  async function downloadCloudSave() {
    if (!accountSdk || !accountUser || !cloudRow?.archive || !cloudRemoteUsable || cloudSyncBusy || cloudInspectionPending) return;
    setAccountBusy(true);
    try {
      const normalized = saveArchive.normalizeSaveArchiveText(cloudRow.archive);
      await saveArchive.writeNormalizedSaveArchive(normalized);
      cloudSyncReady = true;
      setAccountStatus("云端进度已载入，正在刷新…", "valid");
      window.setTimeout(() => window.location.reload(), 350);
    } catch (error) {
      setAccountStatus(friendlyAccountError(error), "error");
      setAccountBusy(false);
    }
  }

  async function setAccountPassword() {
    if (!accountSdk || !accountUser || cloudSyncBusy) return;
    const password = accountNewPasswordInput?.value || "";
    if (password.length < 8) {
      setAccountStatus("新密码至少 8 位", "error");
      return;
    }
    setAccountBusy(true);
    try {
      const oldPassword = accountOldPasswordInput?.value || "";
      await accountSdk.account.updatePassword(oldPassword ? { password, oldPassword } : { password });
      if (accountNewPasswordInput) accountNewPasswordInput.value = "";
      if (accountOldPasswordInput) accountOldPasswordInput.value = "";
      setAccountStatus("密码已更新", "valid");
    } catch (error) {
      setAccountStatus(friendlyAccountError(error), "error");
    } finally {
      setAccountBusy(false);
    }
  }

  async function logoutAccount() {
    if (!accountSdk || !accountUser || cloudSyncBusy) return;
    let refreshCloudAfterFailure = false;
    try {
      if (cloudSyncReady) {
        const synced = await uploadCloudSave();
        if (!synced) {
          setAccountStatus("最后一次云同步失败，账号仍保持登录；请检查网络后重试退出", "error");
          return;
        }
      }
      if (cloudSyncTimer) {
        window.clearTimeout(cloudSyncTimer);
        cloudSyncTimer = 0;
      }
      accountSessionGeneration += 1;
      setAccountBusy(true);
      await accountSdk.account.deleteSession({ sessionId: "current" });
      accountUser = null;
      cloudRow = null;
      cloudSyncReady = false;
      cloudInspectionPending = false;
      cloudInspectionNeedsRetry = false;
      cloudRemoteUsable = false;
      cloudUploadPermitted = false;
      cloudSaveDirty = false;
      cloudSyncFlushRequested = false;
      cloudSyncRetryBlocked = false;
      lastCloudArchiveSyncKey = "";
      syncAccountUi();
      setCloudStatus("未登录");
      setAccountStatus("已退出；本地进度仍保留", "valid");
      removeSessionValue(ENTRY_MODE_SESSION_KEY);
      writeAccountHint(false);
      clearAccountOtpState();
      if (accountPasswordInput) accountPasswordInput.value = "";
      if (accountNewPasswordInput) accountNewPasswordInput.value = "";
      if (accountOldPasswordInput) accountOldPasswordInput.value = "";
      if (!game.started) {
        revealEntryGate();
        closeSettings();
      }
    } catch (error) {
      accountSessionGeneration += 1;
      refreshCloudAfterFailure = Boolean(accountUser);
      setAccountStatus(friendlyAccountError(error), "error");
    } finally {
      setAccountBusy(false);
      if (refreshCloudAfterFailure) inspectCloudSave(accountSessionGeneration);
    }
  }

  function scheduleCloudSave() {
    if (!accountUser || !cloudSyncReady) return;
    cloudSaveDirty = true;
    cloudSyncRetryBlocked = false;
    setCloudStatus("有新进度等待同步", "待同步");
    if (cloudSyncBusy) return;
    armCloudSyncTimer();
  }

  function armCloudSyncTimer() {
    if (cloudSyncTimer) window.clearTimeout(cloudSyncTimer);
    cloudSyncTimer = window.setTimeout(() => {
      cloudSyncTimer = 0;
      uploadCloudSave();
    }, CLOUD_SYNC_DELAY_MS);
  }

  function resumeQueuedCloudSave() {
    if (!cloudSaveDirty
      || !accountUser
      || !cloudSyncReady
      || cloudSyncBusy
      || cloudInspectionPending
      || cloudSyncRetryBlocked
      || cloudSyncTimer) return;
    setCloudStatus("有新进度等待同步", "待同步");
    if (cloudSyncFlushRequested) {
      cloudSyncFlushRequested = false;
      uploadCloudSave();
    } else {
      armCloudSyncTimer();
    }
  }

  function flushPendingCloudSave() {
    if (!cloudSaveDirty || !accountUser || !cloudSyncReady) return;
    cloudSyncRetryBlocked = false;
    if (cloudSyncBusy) {
      cloudSyncFlushRequested = true;
      return;
    }
    if (cloudSyncTimer) {
      window.clearTimeout(cloudSyncTimer);
      cloudSyncTimer = 0;
    }
    uploadCloudSave();
  }

  function stopPendingSync() {
    window.clearTimeout(cloudSyncTimer);
    cloudSyncTimer = 0;
    cloudSaveDirty = false;
    cloudSyncFlushRequested = false;
  }

  return {
    flushPendingCloudSave, startGuestClimb, openAccountPanel, initEntryMode, initCloudAccount,
    flushDeferredAccountUi, scheduleCloudSave, stopPendingSync,
    maskPassword: () => setPasswordVisible(false),
    get recovering() { return Boolean(recoveryUserId && recoverySecret); }
  };
}
