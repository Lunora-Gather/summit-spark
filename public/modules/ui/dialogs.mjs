// Own dialog state, disclosure semantics and focus. The runtime controls gameplay pause.
function canFocus(element) {
  return element instanceof HTMLElement && element.isConnected
    && !element.matches(":disabled") && !element.closest('[inert], [hidden], [aria-hidden="true"]')
    && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
}

function focusableElementsWithin(root) {
  return Array.from(root.querySelectorAll("button, select, input, textarea, summary, a[href], [tabindex]"))
    .filter(element => element.tabIndex >= 0 && canFocus(element));
}

function focus(element) {
  if (!canFocus(element)) return false;
  element.focus({ preventScroll: true });
  return document.activeElement === element;
}

function syncDisclosure(group) {
  group.querySelector(":scope > summary")?.setAttribute("aria-expanded", String(group.open));
}

export function createDialogs({
  stage, canvas, overlay, startButton, settingsButton, practiceButton,
  settingsPanel, settingsBackdrop, settingsCloseButton, panelTitle, pauseRetries, pauseTerrain
}) {
  let mode = null;
  let returnTarget = null;
  let session = 0;
  const body = settingsPanel.querySelector(".settings-body");
  const leavePrompt = settingsPanel.querySelector("#leavePrompt");
  const leaveRun = settingsPanel.querySelector("#leaveRun");
  const cancelLeaveButton = settingsPanel.querySelector("#cancelLeave");
  const previews = settingsPanel.querySelectorAll("[data-preview]");
  const pauseRoom = settingsPanel.querySelector("#pauseRoom");
  const groups = [...settingsPanel.querySelectorAll(".settings-group.settings-only")];

  function cancelLeave(restore = true) {
    if (leavePrompt.hidden) return false;
    leavePrompt.hidden = true;
    body.inert = false;
    if (restore && focus(leaveRun)) leaveRun.scrollIntoView({ block: "nearest" });
    return true;
  }

  leaveRun.addEventListener("click", () => {
    if (mode !== "settings" || pauseRetries.hidden) return;
    leavePrompt.hidden = false;
    body.inert = true;
    leavePrompt.scrollTop = 0;
    focus(cancelLeaveButton);
  });
  cancelLeaveButton.addEventListener("click", () => cancelLeave());

  function updatePreviews(settings) {
    const values = {
      controls: { classic: "经典", custom: "自定义", comfort: "舒适" }[settings.controlsPreset],
      audio: settings.audioEnabled && settings.audioVolume > 0 ? Math.round(settings.audioVolume * 100) + "%" : "静音",
      display: settings.assistMode === "gentle" ? "辅助开启" : settings.lowPerformance ? "低性能" : settings.calmEffects ? "克制特效" : "完整特效"
    };
    for (const preview of previews) {
      const value = values[preview.dataset.preview];
      if (preview.textContent !== value) preview.textContent = value;
    }
  }

  // The expanded item can change rows. Keep its heading visible inside its own scroller.
  function revealDisclosure(event) {
    const scroller = event.currentTarget;
    const header = event.target instanceof Element ? event.target.closest("summary") : null;
    const group = header?.parentElement;
    if (!group || group.open) return;
    const expected = session;
    requestAnimationFrame(() => {
      if (!group.open || session !== expected || !canFocus(header)) return;
      const bounds = scroller.getBoundingClientRect();
      const expanded = group.getBoundingClientRect();
      if (expanded.bottom > bounds.bottom || expanded.top < bounds.top) {
        scroller.scrollTop += expanded.top - bounds.top - 6;
      }
    });
  }
  body.addEventListener("click", revealDisclosure);
  overlay.addEventListener("click", revealDisclosure);
  overlay.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.isComposing || mode) return;
    const expanded = event.target.closest(".review-more[open]") || overlay.querySelector(".review-more[open]");
    if (!expanded) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    expanded.open = false;
    const heading = expanded.querySelector("summary");
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "nearest" });
  });

  function expandOnly(selected) {
    for (const group of groups) {
      group.open = group === selected;
      syncDisclosure(group);
    }
  }

  for (const group of settingsPanel.querySelectorAll(".settings-group")) {
    syncDisclosure(group);
    group.addEventListener("toggle", () => {
      syncDisclosure(group);
      if (group.open && mode === "settings" && groups.includes(group)) expandOnly(group);
    });
  }
  overlay.addEventListener("toggle", event => {
    if (event.target.matches(".review-more")) syncDisclosure(event.target);
  }, true);

  function open(nextMode, trigger = document.activeElement) {
    // In-panel switches keep the original opener. A backdrop shortcut owns its own return.
    if (!mode) returnTarget = null;
    if (trigger instanceof HTMLElement && trigger !== document.body && trigger !== document.documentElement
      && trigger !== settingsBackdrop && !settingsPanel.contains(trigger)) {
      returnTarget = trigger;
    }
    cancelLeave(false);
    mode = nextMode;
    session++;
    if (mode === "settings") expandOnly(null);
  }

  function hide() {
    cancelLeave(false);
    const previous = returnTarget;
    mode = null;
    session++;
    returnTarget = null;
    return previous;
  }

  function sync({ running, recovery, roomLabel, mistakes }) {
    const visible = mode !== null;
    const practice = mode === "practice";
    const account = mode === "account";
    const paused = running && mode === "settings";
    const title = practice ? "练习" : account ? (recovery ? "设置新密码" : "账号") : paused ? "已暂停" : "设置";
    stage.classList.toggle("settings-open", visible);
    settingsBackdrop.classList.toggle("hidden", !visible);
    settingsPanel.classList.toggle("hidden", !visible);
    settingsPanel.classList.toggle("mode-settings", visible && !practice);
    settingsPanel.classList.toggle("mode-practice", practice);
    settingsPanel.classList.toggle("account-focused", account);
    settingsPanel.setAttribute("aria-hidden", String(!visible));
    settingsPanel.toggleAttribute("inert", !visible);
    pauseRoom.hidden = pauseRetries.hidden = !paused;
    pauseTerrain.hidden = !paused || mistakes < 2;
    if (paused) pauseRoom.textContent = roomLabel;
    settingsCloseButton.classList.toggle("resume-run", paused);
    settingsCloseButton.textContent = paused ? "继续攀登" : "×";
    panelTitle.textContent = title;
    settingsCloseButton.setAttribute("aria-label", paused ? "继续攀登" : recovery && account ? "关闭改密" : "关闭" + title);
    settingsButton.setAttribute("aria-expanded", String(visible && !practice));
    practiceButton.setAttribute("aria-expanded", String(practice));
  }

  function focusPanel() {
    settingsPanel.scrollTop = 0;
    body.scrollTop = 0;
    focus(settingsCloseButton);
  }

  function focusGame() {
    if (mode) {
      if (!settingsPanel.contains(document.activeElement)) focus(settingsCloseButton);
      return;
    }
    focus(canvas);
  }

  function restoreFocus(previous, deferred = false) {
    const expected = session;
    const restore = () => {
      if (mode || expected !== session) return;
      const active = document.activeElement;
      if (deferred && active !== document.body && active !== document.documentElement
        && !settingsPanel.contains(active) && canFocus(active)) return;
      if (overlay.hidden || overlay.classList.contains("hidden")) return focusGame();
      if (focus(previous)) return;
      if (focus(overlay.querySelector("#finishTitle")) || focus(startButton)) return;
      focus(focusableElementsWithin(overlay)[0]);
    };
    if (deferred) requestAnimationFrame(restore);
    else restore();
  }

  function trapTab(event) {
    const finish = !overlay.hidden && overlay.classList.contains("finish-overlay") && !overlay.classList.contains("hidden");
    if (!mode && !finish) return false;
    const root = mode ? settingsPanel : overlay;
    const elements = focusableElementsWithin(root);
    const current = elements.indexOf(document.activeElement);
    // The summary title has tabindex=-1. Shift+Tab there must stay in the dialog.
    if (current < 0 || (event.shiftKey ? current === 0 : current === elements.length - 1)) {
      event.preventDefault();
      const target = event.shiftKey ? elements.at(-1) : elements[0];
      (target || (mode ? settingsCloseButton : overlay.querySelector("#finishTitle")))?.focus();
    }
    return true;
  }

  return {
    get visible() { return mode !== null; },
    get mode() { return mode; },
    get session() { return session; },
    open, hide, sync, cancelLeave, updatePreviews, expandOnly, syncDisclosure, focusGame, focusPanel, restoreFocus, trapTab
  };
}
