export function isComposingKey(event) {
  // WebKit can end composition before dispatching its final keydown (key code 229).
  return event.isComposing || event.keyCode === 229;
}

// DOM event ownership stays here. The game decides what each accepted input does.
export function bindControls({
  window, document, settingsPanel, dialogs, devices, playing, unavailable,
  capturing, captureKeyBinding, customModifiers, shouldBlockKey, openSettingsPanel,
  closeSettings, onKey, onTouch, jumpKey, cutJump, resumeGameplayFromInput
}) {
  function usesBrowserShortcut(event) {
    if (!event.metaKey && !event.ctrlKey && !event.altKey) return false;
    // A player may bind a modifier as a held action, for example Ctrl to grab while jumping.
    const bindings = customModifiers();
    return ["Meta", "Control", "Alt"].some(modifier =>
      event.getModifierState(modifier) && !event.code.startsWith(modifier) &&
      !bindings.some(code => code.startsWith(modifier) && devices.keyHeld(code)));
  }

  function isSettingsTextEntryTarget(target) {
    if (!dialogs.visible || !(target instanceof Element) || !settingsPanel.contains(target)) return false;
    if (target.tagName === "TEXTAREA") return true;
    if (target.tagName !== "INPUT") return false;
    const type = String(target.getAttribute("type") || "text").toLowerCase();
    return !["checkbox", "range", "radio", "button", "submit", "reset"].includes(type);
  }

  window.addEventListener("keydown", (event) => {
    if (isComposingKey(event) || usesBrowserShortcut(event)) return;
    const textEntry = isSettingsTextEntryTarget(event.target);
    if (capturing()) {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) captureKeyBinding(event.code);
      return;
    }
    if (event.code === "Tab" && dialogs.trapTab(event)) return;
    if (!dialogs.visible && event.code === "Escape" && playing()) {
      event.preventDefault();
      if (!event.repeat) openSettingsPanel();
      return;
    }
    if (dialogs.visible && event.code === "Escape") {
      event.preventDefault();
      if (event.repeat) return;
      if (!dialogs.cancelLeave()) closeSettings();
      return;
    }
    if (textEntry || event.target instanceof HTMLSelectElement) return;
    if (event.target instanceof Element && event.target.matches("summary")
      && (event.code === "Enter" || event.code === "Space")) {
      if (event.repeat) event.preventDefault();
      return;
    }
    if (event.target instanceof HTMLButtonElement && !event.target.hasAttribute("data-touch")
      && (event.code === "Enter" || event.code === "Space")) {
      if (event.repeat) event.preventDefault();
      return;
    }
    if (dialogs.visible && event.code !== "KeyO" && event.code !== "KeyP" && event.code !== "F3") {
      return;
    }
    if (shouldBlockKey(event.code)) event.preventDefault();
    if (event.repeat) return;
    if (unavailable() || !devices.keyDown(event.code)) return;
    onKey(event.code);
  });

  window.addEventListener("keyup", event => {
    if (devices.keyUp(event.code) && jumpKey(event.code)) cutJump();
  });
  window.addEventListener("pointerdown", resumeGameplayFromInput, true);

  const touchPointerIds = new Map();
  const directionTouches = new Map();
  const thumbButtons = Object.fromEntries(["left", "right"].map(direction =>
    [direction, document.querySelector(`[data-touch="${direction}"]`)]));
  function syncThumbDirections() {
    for (const [direction, button] of Object.entries(thumbButtons)) {
      let held = false, aim = 0;
      for (const gesture of directionTouches.values()) {
        if (gesture.direction !== direction) continue;
        held = true;
        aim = gesture.aim || aim;
      }
      const edge = devices.setTouch(direction, held);
      if (edge.pressed) onTouch(direction);
      devices.setAim(direction, aim);
      button.classList.toggle("active", held);
      if (aim) button.dataset.slideAim = aim < 0 ? "up" : "down";
      else delete button.dataset.slideAim;
    }
  }

  document.querySelectorAll("[data-touch]").forEach((button) => {
    const action = button.dataset.touch;
    const horizontal = action === "left" || action === "right";

    const set = (value) => {
      const transition = devices.setTouch(action, value);
      button.classList.toggle("active", value);
      if (transition.pressed) {
        onTouch(action);
      } else if (transition.released && action === "jump") {
        cutJump();
      }
    };
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (unavailable() || dialogs.visible || button.disabled || touchPointerIds.has(button)) return;
      touchPointerIds.set(button, event.pointerId);
      if (horizontal) {
        const left = thumbButtons.left.getBoundingClientRect();
        const right = thumbButtons.right.getBoundingClientRect();
        directionTouches.set(event.pointerId, { direction: action, aim: 0, startY: event.clientY,
          upThreshold: left.height * 0.35, leftEdge: left.right, rightEdge: right.left });
        syncThumbDirections();
      } else set(true);
      try {
        button.setPointerCapture?.(event.pointerId);
      } catch {
        // Movement still works without capture; pointerleave/blur remain the
        // fallback release paths on older or interrupted touch engines.
      }
    });
    if (horizontal) button.addEventListener("pointermove", (event) => {
      const gesture = directionTouches.get(event.pointerId);
      if (event.pointerType !== "touch" || touchPointerIds.get(button) !== event.pointerId || !gesture) return;
      const dy = event.clientY - gesture.startY;
      const threshold = gesture.upThreshold * (gesture.aim ? 0.7 : 1);
      const aim = Math.abs(dy) >= threshold ? Math.sign(dy) : 0;
      let direction = gesture.direction;
      if (event.clientX <= gesture.leftEdge) direction = "left";
      if (event.clientX >= gesture.rightEdge) direction = "right";
      if (direction === gesture.direction && aim === gesture.aim) return;
      gesture.direction = direction;
      gesture.aim = aim;
      syncThumbDirections();
    });
    const releasePointer = (event) => {
      if (touchPointerIds.get(button) !== event.pointerId) return;
      if (event.type === "pointerleave" && button.hasPointerCapture?.(event.pointerId)) return;
      touchPointerIds.delete(button);
      if (horizontal) {
        directionTouches.delete(event.pointerId);
        syncThumbDirections();
      } else set(false);
    };
    button.addEventListener("pointerup", releasePointer);
    button.addEventListener("pointercancel", releasePointer);
    button.addEventListener("lostpointercapture", releasePointer);
    button.addEventListener("pointerleave", releasePointer);
  });

  return {
    release(options) {
      devices.release(options);
      for (const [button, id] of touchPointerIds) {
        if (button.hasPointerCapture?.(id)) button.releasePointerCapture(id);
      }
      touchPointerIds.clear();
      directionTouches.clear();
      document.querySelectorAll("[data-touch]").forEach(button => {
        button.classList.remove("active");
        delete button.dataset.slideAim;
      });
    }
  };
}
