const GAMEPAD_ACTIONS = ["left", "right", "up", "down", "jump", "dash", "grab", "recall", "retry", "roomRestart", "pause"];
const GAMEPAD_EDGE_ACTIONS = ["jump", "dash", "grab", "recall", "retry", "roomRestart", "pause"];
const INPUT_BUFFER_FIELDS = Object.freeze({
  jump: "jumpBuffer",
  dash: "dashBuffer"
});

function gamepadButtonPressed(pad, index, threshold = 0.5) {
  return Boolean(pad?.buttons?.[index]?.pressed || pad?.buttons?.[index]?.value > threshold);
}

export function resolveGamepadState(pads, { supported, deadzone }) {
  const connectedPads = Array.from(pads || []).filter(pad => pad && pad.connected !== false);
  const pad = connectedPads[0] || null;
  const input = Object.fromEntries(GAMEPAD_ACTIONS.map((action) => [action, false]));

  if (pad) {
    const rawX = pad.axes?.[0] || 0;
    const rawY = pad.axes?.[1] || 0;
    const axisX = Math.abs(rawX) > deadzone ? rawX : 0;
    const axisY = Math.abs(rawY) > deadzone ? rawY : 0;
    input.left = axisX < -deadzone || gamepadButtonPressed(pad, 14);
    input.right = axisX > deadzone || gamepadButtonPressed(pad, 15);
    input.up = axisY < -deadzone || gamepadButtonPressed(pad, 12);
    input.down = axisY > deadzone || gamepadButtonPressed(pad, 13);
    input.jump = gamepadButtonPressed(pad, 0);
    input.dash = gamepadButtonPressed(pad, 1)
      || gamepadButtonPressed(pad, 2)
      || gamepadButtonPressed(pad, 7, 0.35);
    input.grab = gamepadButtonPressed(pad, 4)
      || gamepadButtonPressed(pad, 5)
      || gamepadButtonPressed(pad, 6, 0.35);
    input.recall = gamepadButtonPressed(pad, 3);
    input.retry = gamepadButtonPressed(pad, 8);
    input.pause = gamepadButtonPressed(pad, 9);
    input.roomRestart = gamepadButtonPressed(pad, 10) && gamepadButtonPressed(pad, 11);
  }

  const rawX = pad?.axes?.[0] || 0;
  const rawY = pad?.axes?.[1] || 0;
  const axisMagnitude = Math.hypot(rawX, rawY);
  return {
    input,
    heldActions: GAMEPAD_EDGE_ACTIONS.filter((action) => input[action]),
    status: {
      supported,
      connected: Boolean(pad),
      count: connectedPads.length,
      standardMapping: connectedPads.filter((item) => item.mapping === "standard").length,
      axisX: Math.round(rawX * 100) / 100,
      axisY: Math.round(rawY * 100) / 100,
      axisMagnitude: Math.round(axisMagnitude * 100) / 100,
      driftRisk: Boolean(pad) && axisMagnitude > deadzone * 0.72 && axisMagnitude <= deadzone,
      activeActions: GAMEPAD_ACTIONS.filter((action) => input[action])
    }
  };
}

export function newlyPressedActions(previousHeld, nextHeld) {
  const previous = previousHeld instanceof Set ? previousHeld : new Set(previousHeld || []);
  return Array.from(nextHeld || []).filter((action) => !previous.has(action));
}

export function pressInput(held, pressed, value) {
  const firstPress = !held.has(value);
  if (firstPress) pressed.add(value);
  held.add(value);
  return firstPress;
}

export function releaseInput(held, value) {
  const wasHeld = held.has(value);
  held.delete(value);
  return wasHeld;
}

export function transitionDigitalInput(input, pressed, action, value) {
  const wasHeld = Boolean(input[action]);
  const isHeld = Boolean(value);
  input[action] = isHeld;
  if (isHeld && !wasHeld) pressed.add(action);
  return {
    pressed: isHeld && !wasHeld,
    released: !isHeld && wasHeld
  };
}

export function syncInputHeld(held, pressed, nextValues) {
  const next = nextValues instanceof Set ? nextValues : new Set(nextValues || []);
  const newlyPressed = newlyPressedActions(held, next);
  newlyPressed.forEach((value) => pressed.add(value));
  held.clear();
  next.forEach((value) => held.add(value));
  return newlyPressed;
}

export function clearInputEdges(...pressedSets) {
  pressedSets.forEach((pressed) => pressed.clear());
}

export function releaseInputState({
  heldSets = [],
  pressedSets = [],
  digitalStates = []
} = {}) {
  heldSets.forEach((held) => held.clear());
  clearInputEdges(...pressedSets);
  digitalStates.forEach((input) => {
    Object.keys(input).forEach((action) => {
      input[action] = false;
    });
  });
}

export function shouldResumeGameplayInputData({
  started = false,
  won = false,
  documentHidden = false,
  settingsVisible = false,
  focusPaused = false
} = {}) {
  return Boolean(started
    && !won
    && !documentHidden
    && !settingsVisible
    && focusPaused);
}

export function setInputBuffer(state, action, duration) {
  const field = Object.hasOwn(INPUT_BUFFER_FIELDS, action) ? INPUT_BUFFER_FIELDS[action] : "";
  if (!field) return false;
  state[field] = Number.isFinite(duration) ? Math.max(0, duration) : 0;
  return true;
}

export function tickInputBuffers(state, dt) {
  const elapsed = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  Object.values(INPUT_BUFFER_FIELDS).forEach((field) => {
    const remaining = Number.isFinite(state[field]) ? Math.max(0, state[field]) : 0;
    state[field] = Math.max(0, remaining - elapsed);
  });
}

export function consumeInputBuffer(state, action) {
  return setInputBuffer(state, action, 0);
}

export function clearInputBuffers(state) {
  Object.keys(INPUT_BUFFER_FIELDS).forEach((action) => {
    consumeInputBuffer(state, action);
  });
}

export function hasInputBuffer(state, action) {
  const field = Object.hasOwn(INPUT_BUFFER_FIELDS, action) ? INPUT_BUFFER_FIELDS[action] : "";
  return Boolean(field && Number.isFinite(state[field]) && state[field] > 0);
}

export function resolveMovementInput({
  left,
  right,
  up,
  down,
  grab
}) {
  return {
    x: Number(Boolean(right)) - Number(Boolean(left)),
    y: Number(Boolean(down)) - Number(Boolean(up)),
    grab: Boolean(grab)
  };
}

export function defaultBindingsForLayoutData(layout, layoutDefaults) {
  return { ...layoutDefaults[layout === "mac" ? "mac" : "pc"] };
}

export function presetBindingsForData(preset, layout, controlPresets) {
  const presetName = typeof preset === "string" && Object.hasOwn(controlPresets, preset)
    ? preset
    : "comfort";
  const layoutName = layout === "mac" ? "mac" : "pc";
  return controlPresets[presetName][layoutName];
}

export function effectiveBindingsData(settings, controlPresets) {
  return settings.controlsPreset === "custom"
    ? settings.customBindings
    : presetBindingsForData(settings.controlsPreset, settings.keyboardLayout, controlPresets);
}

export function validBindingCodeData(code, reservedCodes) {
  return typeof code === "string"
    && code.length > 0
    && code.length <= 32
    && !reservedCodes.has(code);
}

export function keyCodeLabelData(code, layout = "pc") {
  const common = {
    Space: "Space",
    ArrowLeft: "←",
    ArrowRight: "→",
    ArrowUp: "↑",
    ArrowDown: "↓",
    ShiftLeft: "Shift",
    ShiftRight: "Shift",
    ControlLeft: layout === "mac" ? "⌃ Control" : "Ctrl",
    ControlRight: layout === "mac" ? "⌃ Control" : "Ctrl",
    AltLeft: layout === "mac" ? "⌥ Option" : "Alt",
    AltRight: layout === "mac" ? "⌥ Option" : "Alt",
    MetaLeft: layout === "mac" ? "⌘ Command" : "Win",
    MetaRight: layout === "mac" ? "⌘ Command" : "Win",
    Backspace: layout === "mac" ? "Delete" : "Backspace"
  };
  if (common[code]) return common[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (/^Numpad/.test(code)) return `Num ${code.slice(6)}`;
  return String(code || "").replace(/(Left|Right)$/, "");
}

export function rebindActionData(bindings, actions, action, code) {
  const next = { ...bindings };
  const previousCode = next[action];
  const occupiedAction = actions.find((candidate) => candidate !== action && next[candidate] === code) || "";
  if (occupiedAction && previousCode) next[occupiedAction] = previousCode;
  next[action] = code;
  return { bindings: next, occupiedAction };
}

export function shouldBlockKeyData(code, {
  blockedCodes,
  controlsPreset,
  bindingActions,
  customBindings
}) {
  return blockedCodes.has(code)
    || (controlsPreset === "custom"
      && bindingActions.some((action) => customBindings?.[action] === code));
}

export function isStartCodeData(code, bindings) {
  return code === "Enter"
    || ["jump", "dash", "grab"].some((action) => bindings?.[action] === code);
}

// Keep physical holds separate from single-step actions. Opening a sheet clears
// gameplay edges, but a held controller button is still the same press.
export function createInputDevices(bindings) {
  const keys = new Set();
  const pressed = new Set();
  const touch = {};
  const touchPressed = new Set();
  const slideAim = { left: 0, right: 0 };
  const gamepadHeld = new Set();
  const gamepadPressed = new Set();
  const gamepad = {};
  let status = resolveGamepadState([], { supported: false, deadzone: 0 }).status;
  let waitForNeutral = false;

  function held(action) {
    return keys.has(bindings()[action]) || Boolean(touch[action] || gamepad[action]);
  }

  function movement(grab) {
    return resolveMovementInput({
      left: held("left"), right: held("right"),
      up: held("up") || slideAim.left < 0 || slideAim.right < 0,
      down: held("down") || slideAim.left > 0 || slideAim.right > 0,
      grab
    });
  }

  function pollGamepad(navigator, deadzone, blocked) {
    const supported = typeof navigator.getGamepads === "function";
    let pads;
    try {
      pads = supported ? navigator.getGamepads() : [];
    } catch {
      // Missing data is not a button release. Stop movement while preserving
      // the previous sample for edge detection when polling recovers.
      releaseInputState({ digitalStates: [gamepad] });
      return null;
    }
    const resolved = resolveGamepadState(pads, { supported, deadzone });
    status = resolved.status;
    if (blocked || waitForNeutral) {
      waitForNeutral = status.activeActions.length > 0;
      releaseInputState({ digitalStates: [gamepad], pressedSets: [gamepadPressed] });
      if (!waitForNeutral) gamepadHeld.clear();
      return null;
    }
    const active = status.activeActions.some(action => !gamepad[action]);
    const releasedJump = status.connected && gamepad.jump && !resolved.input.jump;
    Object.assign(gamepad, resolved.input);
    const actions = syncInputHeld(gamepadHeld, gamepadPressed, resolved.heldActions);
    return { active, releasedJump, actions };
  }

  return {
    held, movement, pollGamepad,
    get status() { return status; },
    keyHeld: code => keys.has(code),
    keyDown: code => pressInput(keys, pressed, code),
    keyUp: code => releaseInput(keys, code),
    setTouch: (action, value) => transitionDigitalInput(touch, touchPressed, action, value),
    setAim(direction, value) { slideAim[direction] = value; },
    padPressed: action => gamepadPressed.has(action),
    devicePressed: action => touchPressed.has(action) || gamepadPressed.has(action),
    justPressed: action => pressed.has(bindings()[action]) || touchPressed.has(action) || gamepadPressed.has(action),
    clearEdges() { clearInputEdges(pressed, touchPressed, gamepadPressed); },
    release({ suspend = false } = {}) {
      if (suspend) waitForNeutral = true;
      releaseInputState({
        heldSets: [keys],
        pressedSets: [pressed, touchPressed, gamepadPressed],
        digitalStates: [touch, gamepad]
      });
      slideAim.left = slideAim.right = 0;
    }
  };
}
