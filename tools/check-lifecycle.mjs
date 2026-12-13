import assert from "node:assert/strict";
import { createLifecycle } from "../public/modules/systems/lifecycle.mjs";

const window = new EventTarget();
const document = new EventTarget();
const canvas = new EventTarget();
document.hidden = false;
document.hasFocus = () => true;
const frames = new Map();
const retries = new Map();
let nextId = 0;
let rendered = 0;
let flushes = 0;
let resets = 0;
let interrupted = false;
const display = [];
window.requestAnimationFrame = callback => {
  frames.set(nextId, callback);
  return nextId++;
};
window.cancelAnimationFrame = id => frames.delete(id);
window.setTimeout = (callback, delay) => {
  retries.set(nextId, { callback, delay });
  return nextId++;
};
window.clearTimeout = id => retries.delete(id);
const lifecycle = createLifecycle({
  window, document, canvas,
  frame() {
    if (interrupted) throw new Error("test frame fault");
    rendered++;
  },
  suspend() {},
  resetFrameClock() { resets++; },
  recoverFrame: () => false,
  configureDisplay() {},
  flush() { flushes++; },
  displayStatus: state => display.push(state)
});
function step(now) {
  assert.equal(frames.size, 1);
  const [[id, callback]] = frames;
  frames.delete(id);
  callback(now);
}

lifecycle.scheduleFrame();
lifecycle.scheduleFrame();
step(0);
window.dispatchEvent(new Event("blur"));
assert.ok(lifecycle.focusPaused);
const lost = new Event("contextlost", { cancelable: true });
canvas.dispatchEvent(lost);
assert.ok(lost.defaultPrevented);
assert.equal(frames.size, 0);
document.hidden = true;
document.dispatchEvent(new Event("visibilitychange"));
canvas.dispatchEvent(new Event("contextrestored"));
assert.deepEqual(display, ["lost", "restored"]);
assert.equal(frames.size, 0);
window.dispatchEvent(new Event("pagehide"));
document.hidden = false;
document.dispatchEvent(new Event("visibilitychange"));
assert.equal(frames.size, 0, "page is cached until pageshow");
window.dispatchEvent(new Event("pageshow"));
assert.equal(flushes, 2);
assert.ok(resets > 0);
step(1000);
assert.equal(rendered, 2);

interrupted = true;
const log = console.error;
const errors = [];
try {
  console.error = (_, error) => errors.push(error.message);
  step(1016);
  assert.equal(frames.size, 0);
  assert.ok(lifecycle.focusPaused);
  assert.equal(lifecycle.faultCount, 1);
  lifecycle.scheduleFrame();
  assert.equal(frames.size, 0, "pending retry owns the next frame");
  const [[id, retry]] = retries;
  assert.equal(retry.delay, 40);
  retries.delete(id);
  retry.callback();
  step(1060);
  assert.equal(lifecycle.faultCount, 2);
  assert.equal([...retries.values()][0].delay, 80);
} finally {
  console.error = log;
}
assert.deepEqual(errors, ["test frame fault", "test frame fault"]);
window.dispatchEvent(new Event("pagehide"));
assert.equal(retries.size, 0);
window.dispatchEvent(new Event("pageshow"));
assert.ok(lifecycle.focusPaused, "page restoration must not dismiss a fault pause");
interrupted = false;
lifecycle.resumeInput();
step(4000);
assert.equal(rendered, 3);
assert.equal(lifecycle.faultCount, 0);
assert.equal(lifecycle.focusPaused, false);
assert.equal(frames.size, 1);
console.log("Lifecycle check passed: overlapping interruptions, one frame loop, retry backoff and recovery.");
