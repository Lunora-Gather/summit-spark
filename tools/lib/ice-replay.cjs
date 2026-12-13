"use strict";

// Self-contained for both WebKit evaluation and the Safari transport.
function replayWindGorgeIce() {
  const panel = document.getElementById("debugPanel");
  const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, {code, bubbles: true}));
  const tap = code => { key("keydown", code); key("keyup", code); };
  function stepUntil(label, match, frames) {
    for (let i = 0; i < frames; i++) {
      window.stepGameFrame();
      if (match(panel.textContent)) return;
    }
    throw new Error(label + ": " + panel.textContent);
  }
  const x = text => Number(text.match(/pos ([\d.-]+),/)?.[1]);
  if (panel.classList.contains("hidden")) tap("F3");
  tap("Digit8");
  stepUntil("R8 fully restored", text => /room 8\/10/.test(text) && /crumble 15\/15 q0 a0/.test(text)
    && /ground 1/.test(text) && /act 0\.000/.test(text), 180);
  key("keydown", "KeyD");
  try {
    stepUntil("Reach the launch pocket", text => /ground 1/.test(text) && x(text) >= 155 && x(text) <= 170, 90);
    tap("KeyK");
    stepUntil("First tile arms while the strip is queued", text =>
      /crumble 15\/15 q[1-4] a1/.test(text) && x(text) >= 240 && x(text) <= 450, 120);
    stepUntil("Only the five contiguous tiles break", text => /crumble 10\/15 q0 a0/.test(text), 120);
  } finally {
    key("keyup", "KeyD");
  }
  tap("KeyR");
  stepUntil("Retry restores every tile", text => /快速重开 · R8/.test(document.getElementById("gameStatus").textContent)
    && /crumble 15\/15 q0 a0/.test(text), 120);
}

module.exports = { replayWindGorgeIce };
