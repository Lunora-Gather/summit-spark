// The display clock has a single owner. A suspended page must not carry pending
// frames, delayed retries or elapsed wall time into the next visible session.
export function createLifecycle({
  window, document, canvas, frame, resetFrameClock, suspend, flush,
  recoverFrame, configureDisplay, displayStatus
}) {
  let request = null;
  let retry = null;
  let faultCount = 0;
  let faultStart = 0;
  let contextLost = false;
  let pageHidden = false;
  let blurred = false;
  let faultPaused = false;

  function unavailable() {
    return document.hidden || pageHidden || contextLost;
  }

  function scheduleFrame() {
    if (unavailable() || request !== null || retry !== null) return;
    request = window.requestAnimationFrame(runFrame);
  }

  function stop() {
    if (request !== null) window.cancelAnimationFrame(request);
    if (retry !== null) window.clearTimeout(retry);
    request = retry = null;
    suspend();
    resetFrameClock();
  }

  function resume() {
    if (unavailable()) return;
    resetFrameClock();
    scheduleFrame();
  }

  function runFrame(now) {
    request = null;
    if (unavailable()) return;
    if (faultCount && now - faultStart > 2000) faultCount = 0;
    try {
      frame(now);
    } catch (error) {
      if (unavailable()) return;
      if (!faultCount) faultStart = now;
      faultCount++;
      console.error("[summit-spark] frame recovered", error);
      suspend();
      resetFrameClock();
      retry = window.setTimeout(() => {
        retry = null;
        scheduleFrame();
      }, Math.min(250, 40 * faultCount));
      faultPaused = !recoverFrame();
      return;
    }
    scheduleFrame();
  }

  window.addEventListener("blur", () => {
    blurred = true;
    suspend();
  });
  window.addEventListener("focus", () => {
    blurred = false;
    resetFrameClock();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stop();
      flush();
    } else {
      blurred = !document.hasFocus();
      resume();
    }
  });
  window.addEventListener("pagehide", () => {
    pageHidden = true;
    stop();
    flush();
  });
  window.addEventListener("pageshow", () => {
    if (!pageHidden) return;
    pageHidden = false;
    blurred = !document.hasFocus();
    resume();
  });

  canvas.addEventListener("contextlost", event => {
    event.preventDefault();
    contextLost = true;
    stop();
    displayStatus("lost");
  });
  canvas.addEventListener("contextrestored", () => {
    try {
      configureDisplay();
    } catch (error) {
      console.error("[summit-spark] canvas context restore failed", error);
      displayStatus("failed");
      return;
    }
    contextLost = false;
    resume();
    displayStatus("restored");
  });

  return {
    scheduleFrame,
    get unavailable() { return unavailable(); },
    get contextLost() { return contextLost; },
    get focusPaused() { return blurred || faultPaused; },
    get faultCount() { return faultCount; },
    resumeInput() {
      if (unavailable()) return;
      blurred = faultPaused = false;
      resetFrameClock();
    }
  };
}
