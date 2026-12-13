"use strict";

// Playwright's inspector can override headless launch. Disable it before loading the driver.
process.env.PWDEBUG = "";
const { webkit } = require("playwright-core");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const server = require("../game-server.js");
const { collectorRoute, installReplayClock, startCollectionReplay } = require("./lib/summit-collection-replay.cjs");
const { replayWindGorgeIce } = require("./lib/ice-replay.cjs");

// Remote runs repeatedly download a fresh copy of the whole game. Only network
// navigation gets extra time. Interaction, geometry and local checks stay strict.
const navigation = process.env.SUMMIT_SPARK_URL ? { timeout: 120000 } : {};

async function checkInputLifecycle(browser, url) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.addInitScript(installReplayClock);
    await page.goto(url, navigation);
    await page.locator("html.app-ready").waitFor({ state: "attached" });
    await page.evaluate(() => window.stepGameFrame());
    await page.locator("#guestEntryButton").click({ force: true });
    const result = await page.evaluate(() => {
      const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code }));
      const tick = (count = 1) => {
        for (let i = 0; i < count; i++) window.stepGameFrame();
        return document.querySelector("#debugPanel").textContent;
      };
      const x = text => Number(/pos ([\d.-]+)/.exec(text)[1]);
      const pad = { axes: [0, 0], buttons: [] };
      let pollingError = false;
      let polls = 0;
      Object.defineProperty(navigator, "getGamepads", { value: () => {
        polls++;
        if (pollingError) throw new Error("poll interrupted");
        return [pad];
      } });
      key("F3", true);
      key("F3", false);
      const initial = x(tick(8));
      const canvas = document.getElementById("game");
      canvas.dispatchEvent(new Event("contextlost", { cancelable: true }));
      key("KeyD", true);
      canvas.dispatchEvent(new Event("contextrestored"));
      const restored = x(tick(10));
      key("KeyD", false);
      pad.axes[0] = 1;
      const moving = x(tick(10));
      window.dispatchEvent(new Event("blur"));
      const blurred = tick(10);
      pad.axes[0] = 0;
      window.dispatchEvent(new Event("focus"));
      tick();
      pad.buttons[8] = { pressed: true };
      const retries = () => document.getElementById("deathCount").textContent;
      tick();
      const first = retries();
      pollingError = true;
      tick();
      pollingError = false;
      tick();
      const afterError = retries();
      pad.buttons[8].pressed = false;
      tick();
      pad.buttons[8].pressed = true;
      tick();
      const second = retries();
      pad.buttons[8].pressed = false;
      key("KeyW", true);
      const aim = text => Number(/aim ([\d.]+)/.exec(text)[1]);
      const heldAim = aim(tick(2));
      key("KeyW", false);
      key("KeyT", true);
      key("KeyT", false);
      const restartAim = aim(tick());

      polls = 0;
      window.dispatchEvent(new Event("pagehide"));
      canvas.dispatchEvent(new Event("contextlost", { cancelable: true }));
      canvas.dispatchEvent(new Event("contextrestored"));
      tick(4);
      const hiddenPolls = polls;
      window.dispatchEvent(new Event("pageshow"));
      window.dispatchEvent(new Event("pageshow"));
      tick(4);
      return { initial, restored, moving, frozen: x(blurred), paused: blurred.includes("pause focus 1"),
        first, afterError, second, heldAim, restartAim, hiddenPolls, visiblePolls: polls - hiddenPolls };
    });
    assert.equal(result.restored, result.initial, "keys pressed during context loss must not move the player");
    assert.ok(result.moving > result.restored, "fresh gamepad input should move the player");
    assert.ok(result.paused && result.frozen === result.moving, "held gamepad must not resume a blurred game");
    assert.equal(result.afterError, result.first, "a failed gamepad poll must not repeat retry");
    assert.notEqual(result.second, result.first, "release and press should still retry");
    assert.ok(result.heldAim > 0 && result.restartAim === 0, "room restart must forget the previous dash aim");
    assert.equal(result.hiddenPolls, 0, "canvas restoration cannot restart a cached page");
    assert.equal(result.visiblePolls, 4, "page restoration must start just one loop");
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function checkMenuNavigation(browser, url) {
  const page = await browser.newPage({ viewport: { width: 320, height: 480 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const tap = selector => page.locator(selector).tap({ timeout: 4000 });
  const active = () => page.evaluate(() => document.activeElement.id);
  const visibleWithin = (selector, container) => page.locator(selector).evaluate((node, root) => {
    const box = node.getBoundingClientRect();
    const bounds = document.querySelector(root).getBoundingClientRect();
    return box.height >= 44 && box.width >= 44 && box.top >= bounds.top - 1 && box.bottom <= bounds.bottom + 1
      && box.left >= bounds.left && box.right <= bounds.right && box.bottom <= innerHeight;
  }, container);
  try {
    await page.goto(url, navigation);
    await tap("#accountEntryButton");
    await tap('[data-auth-mode="password"]');
    const field = page.locator("#accountPassword");
    await tap("#showPassword");
    assert.equal(await field.getAttribute("type"), "text");
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    assert.equal(await field.getAttribute("type"), "password");
    await tap("#showPassword");
    await tap('[data-auth-mode="code"]');
    assert.equal(await field.getAttribute("type"), "password");
    await tap('[data-auth-mode="password"]');
    await tap("#showPassword");
    await tap("#settingsClose");
    assert.equal(await field.getAttribute("type"), "password");

    await tap("#guestEntryButton");
    await tap("#practiceButton");
    await tap(".settings-group-room > summary");
    const prev = '[data-room-step="-1"]', next = '[data-room-step="1"]';
    assert.ok(await page.locator(prev).isDisabled());
    await tap(next);
    assert.equal(await page.locator("#roomSelect").inputValue(), "1");
    assert.equal(await page.locator("#focusRoomButton").textContent(), "开始 R2 无失误");
    const goals = page.locator(".variant-button small");
    assert.equal(await goals.count(), 4);
    assert.ok(await goals.evaluateAll(items => items.every(item => item.textContent &&
      item.parentElement.title.startsWith("目标：" + item.textContent) &&
      item.parentElement.scrollWidth <= item.parentElement.clientWidth + 1)));
    const paceGoal = await page.locator("#drillPaceButton small").textContent();
    assert.equal(await page.locator("#roomCount").textContent(), "R1/10", "Preview must not start a room");
    await tap(".room-history > summary");
    await page.locator("#roomSelect").selectOption("8");
    await tap(next);
    assert.ok(await page.locator(next).isDisabled());
    assert.notEqual(await page.locator("#drillPaceButton small").textContent(), paceGoal,
      "The visible time goal must follow the room preview");
    assert.ok(await page.locator(".room-history").evaluate(node => node.open));
    assert.match(await page.locator("#roomBrief").textContent(), /R10 星顶终线/);
    await tap(prev);
    assert.match(await page.locator("#focusRoomButton").textContent(), /^开始 R9 /);
    assert.ok(await visibleWithin("#focusRoomButton", "#settingsPanel"));
    await tap("#focusRoomButton");
    await page.waitForFunction(() => document.querySelector("#roomCount").textContent.startsWith("R9/"));
    await tap("#settingsButton");
    await tap("#leaveRun");
    assert.equal(await active(), "cancelLeave");
    await page.touchscreen.tap(5, 20);
    assert.ok(await page.locator("#leavePrompt").isHidden());
    assert.equal(await active(), "leaveRun", "Tapping the backdrop should cancel exit and keep the climb paused");
    assert.ok(await page.locator("#settingsPanel").isVisible());
    await tap("#leaveRun");
    await page.keyboard.press("Escape");
    assert.equal(await active(), "leaveRun");
    assert.ok(await page.locator("#leavePrompt").isHidden());
    assert.ok(await page.locator("#settingsPanel").isVisible());
    await tap(".settings-group-display > summary");
    await page.waitForFunction(() => document.querySelector(".settings-body").scrollTop > 0);
    assert.ok(await visibleWithin(".settings-group-display > summary", ".settings-body"));
    await page.locator("#assistMode").selectOption("gentle");
    assert.match(await page.locator("#assistNote").textContent(), /不计纪录/);
    await page.locator("#assistMode").selectOption("off");
    assert.match(await page.locator("#assistNote").textContent(), /用过辅助/);
    await tap(".settings-group-display > summary");
    await tap("#leaveRun");
    await tap("#confirmLeave");
    assert.equal(await active(), "startButton");
    assert.ok(await page.locator("#gameHud").isHidden());
    assert.ok(await page.locator("#resumeTrainingButton").isVisible());
    await tap("#startSettingsButton");
    await tap(".settings-group-display > summary");
    await page.locator("#assistMode").selectOption("gentle");
    await page.locator("#assistMode").selectOption("off");
    await tap("#settingsClose");
    await tap("#startButton");
    await page.waitForFunction(() => document.querySelector("#roomCount").textContent === "R1/10");
    assert.equal(await page.locator("#deathCount").textContent(), "失 0");
    assert.equal(await page.locator(".dash-meter").getAttribute("aria-valuenow"), "1");
    await tap("#settingsButton");
    await tap(".settings-group-controls > summary");
    await tap('[data-grab-choice="toggle"]');
    assert.equal(await page.locator('[data-grab-choice="toggle"]').getAttribute("aria-pressed"), "true");
    await tap("#settingsClose");
    await page.evaluate(() => {
      // Deliberately finish both edges before the next animation frame.
      const grab = document.querySelector('[data-touch="grab"]');
      for (const type of ["pointerdown", "pointerup"]) {
        grab.dispatchEvent(new PointerEvent(type, { pointerId: 42, pointerType: "touch", bubbles: true }));
      }
    });
    await page.waitForSelector('[data-touch="grab"][aria-pressed="true"]', { timeout: 3000 });
    assert.equal(await page.locator('[data-touch="dash"]').getAttribute("data-charges"), "1");
    await tap("#settingsButton");
    await tap(".settings-group-audio > summary");
    await page.locator("#audioToggle").uncheck();
    await tap(".settings-group-audio > summary");
    assert.equal(await page.locator('[data-preview="audio"]').textContent(), "静音");
    await page.setViewportSize({ width: 480, height: 320 });
    await tap("#leaveRun");
    assert.ok(await visibleWithin("#confirmLeave", "#settingsPanel"));
    await tap("#cancelLeave");
    await tap("#settingsClose");
    assert.equal(await active(), "game");
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function checkDialogsAndAudio(browser, url) {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const active = () => page.evaluate(() => document.activeElement.id);
  const button = page.locator("#audioTestButton");
  const toggle = page.locator("#audioToggle");
  const group = page.locator(".settings-group-audio summary");
  const status = page.locator("#audioTestStatus");
  try {
    await page.goto(url, navigation);
    await page.locator("#guestEntryButton").click();
    await page.reload(navigation);
    await page.locator("#startSettingsButton").click();
    assert.equal(await active(), "settingsClose");
    await page.keyboard.press("Shift+Tab");
    assert.ok(await page.evaluate(() => document.querySelector("#settingsPanel").contains(document.activeElement)));
    await page.keyboard.press("Tab");
    assert.equal(await active(), "settingsClose", "modal focus should wrap in both directions");

    await group.click();
    await toggle.uncheck();
    await button.click();
    assert.equal(await toggle.isChecked(), false);
    assert.equal(await status.textContent(), "已静音");
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("summit-spark-settings")).audioEnabled), false);
    await toggle.check();
    const volume = page.locator("#audioVolumeSlider");
    await volume.press("Home");
    await button.click();
    assert.equal(await status.textContent(), "音量为零");
    assert.match(await page.locator("#gameStatus").textContent(), /请调高音量/);
    await volume.press("ArrowRight");
    await button.click();
    await page.waitForFunction(() => document.querySelector("#gameStatus").textContent.includes("声音试听"),
      undefined, { timeout: 3000 });
    await page.locator(".settings-group-controls summary").click();
    await page.waitForFunction(() => !document.querySelector(".settings-group-audio").open);

    for (const code of ["p", "o", "p"]) {
      await page.keyboard.press(code);
      assert.equal(await active(), "settingsClose");
      assert.equal(await page.locator("#panelTitle").textContent(), code === "p" ? "练习" : "设置");
    }
    await page.keyboard.press("Escape");
    assert.equal(await active(), "startSettingsButton", "switching modes must preserve the original menu opener");
    assert.ok(await page.locator("#settingsPanel").evaluate(element => element.inert));
    await page.locator("#startButton").click();
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#panelTitle").textContent(), "已暂停");
    await page.keyboard.press("Escape");
    assert.equal(await active(), "game");
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function checkWindGorgeIce(browser, url) {
  const page = await browser.newPage();
  try {
    await page.addInitScript(installReplayClock);
    await page.goto(url, navigation);
    await page.locator("html.app-ready").waitFor({ state: "attached" });
    await page.evaluate(() => window.stepGameFrame());
    await page.locator("#guestEntryButton").click({ force: true });
    await page.evaluate(replayWindGorgeIce);
  } finally {
    await page.close();
  }
}

async function checkScenery(page) {
  await page.evaluate(async () => {
    const version = document.querySelector('meta[name="build-version"]').content;
    const { createSceneryRenderer } = await import(`./modules/game/scenery.mjs?v=${version}`);
    const { ROOM_ATMOSPHERES, ROOM_LANDMARKS, ROOM_CHAPTER_INDEXES, maps } =
      await import(`./modules/game/room-data.mjs?v=${version}`);
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 272;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.scale(0.5, 0.5);
    const scenery = createSceneryRenderer(ctx, {
      W: 960, H: 544, palette: {}, settings: {}, ROOM_ATMOSPHERES, ROOM_LANDMARKS,
      performanceShadowBlur: () => 0
    });
    // Before an illustration decodes, test the procedural scenery in isolation.
    for (const [roomIndex, rows] of maps.entries()) {
      const render = (prefersReducedMotion, cameraX, time) => {
        scenery.draw(time, {
          started: false, roomIndex, chapter: ROOM_CHAPTER_INDEXES[roomIndex],
          worldWidth: rows[0].length * 32, cameraX, prefersReducedMotion,
          flowScore: 0, gateProgress: 0, relayProgress: 0, skyProgress: 0.5
        });
        return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      };
      const still = render(true, 0, 1);
      const moved = render(true, 200, 3);
      if (still.some((v, i) => v !== moved[i])) throw Error(`R${roomIndex + 1} reduced-motion scenery moved`);
      const normal = render(false, 0, 1);
      const shifted = render(false, 200, 1);
      if (!normal.some((v, i) => v !== shifted[i])) throw Error(`R${roomIndex + 1} lost its parallax`);
    }
  });
}

async function checkPlayerArt(page) {
  const pixels = await page.evaluate(async () => {
    const version = document.querySelector('meta[name="build-version"]').content;
    const { createPlayerRenderer } = await import(`./modules/game/player-art.mjs?v=${version}`);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d");
    const sample = (portrait, moving) => {
      const renderer = createPlayerRenderer(ctx, {
        player: Object.freeze({
          x: 38, y: 36, w: 19, h: 25, facing: 1, vx: moving ? 160 : 0, vy: 0,
          wasGrounded: !moving, onGround: !moving, inUpdraft: moving, wallDir: moving ? 1 : 0,
          dashTimer: 0, dashes: 2, overdrive: 0
        }),
        ghosts: [{ x: 12, y: 30, life: 0.5, max: 1, alpha: 0.7 }],
        palette: { cyan: "#00ffff", green: "#00ff00", gold: "#ffff00", hot: "#ff0000" },
        settings: { calmEffects: portrait }, MOVE_SPEED: 240, DASH_TIME: 0.135,
        isPortraitViewport: () => portrait, reducedMotion: () => portrait,
        visualRatio: () => moving ? 0.5 : 0, performanceShadowBlur: () => 0,
        roundRect: (context, ...args) => { context.beginPath(); context.roundRect(...args); }
      });
      ctx.clearRect(0, 0, 96, 96);
      if (moving) {
        renderer.drawGhosts();
        renderer.drawPlayerAura(1);
      }
      renderer.drawPlayer(1);
      if (!ctx.getTransform().isIdentity || ctx.globalAlpha !== 1) throw Error("Leaked player canvas state");
      const data = ctx.getImageData(0, 0, 96, 96).data;
      let opaque = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i]) opaque++;
      return opaque;
    };
    return [sample(false, false), sample(true, false), sample(true, true)];
  });
  assert.ok(pixels[0] > 0 && pixels[1] > pixels[0] && pixels[2] > pixels[1],
    "The frozen player should render at both scales and retain the extra motion cues: " + pixels);
}

async function checkPauseControls(browser, url) {
  const page = await browser.newPage({ viewport: { width: 320, height: 480 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.goto(url, navigation);
    await page.locator("#accountEntryButton").tap();
    const email = page.locator("#accountEmail");
    await email.focus();
    const imeKeysReserved = await email.evaluate(field => {
      for (const flags of [{ isComposing: true }, { keyCode: 229 }]) {
        for (const key of ["Enter", "Escape"]) {
          const event = new KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true, ...flags });
          if (!field.dispatchEvent(event) || document.querySelector("#settingsPanel").inert) return false;
        }
      }
      return true;
    });
    assert.ok(imeKeysReserved, "The input method must keep its commit and cancel keys");
    await page.keyboard.press("Escape");
    await page.locator("#guestEntryButton").tap();
    for (const viewport of [{ width: 320, height: 480 }, { width: 360, height: 540 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport);
      const layout = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect();
        const actions = rect(".hud-actions");
        const brief = rect("#portraitBrief");
        const root = document.documentElement;
        const artReady = root.classList.contains("lumen-art-ready");
        root.classList.remove("lumen-art-ready");
        const fallbackMeters = rect(".meters");
        root.classList.add("lumen-art-ready");
        const spriteMeters = rect(".meters");
        root.classList.toggle("lumen-art-ready", artReady);
        const meters = rect(".meters");
        const canvas = rect("#game");
        const goal = document.querySelector("#portraitRoomGoal");
        return {
          stageFits: rect(".stage").width >= innerWidth * 0.9,
          buttonsFit: actions.left >= goal.getBoundingClientRect().right &&
            actions.top >= brief.top && actions.bottom <= brief.bottom && actions.bottom <= canvas.top,
          metersFit: fallbackMeters.height === spriteMeters.height &&
            meters.top >= canvas.bottom && meters.bottom + 4 <= rect('[data-touch="up"]').top &&
            ["#lumenCount", "#roomCount", "#runTime"].every(selector => {
              const stat = rect(selector);
              return stat.width > 0 && stat.left >= meters.left && stat.right <= meters.right;
            }),
          briefFits: brief.top >= 0 && goal.scrollWidth <= goal.clientWidth + 1
        };
      });
      assert.deepEqual(layout, { stageFits: true, buttonsFit: true, metersFit: true, briefFits: true },
        `Portrait HUD at ${viewport.width}×${viewport.height}`);
      await page.keyboard.press("d");
      const guide = page.locator("#portraitGuideDock #openingGuide");
      await guide.waitFor();
      const guideFits = await guide.evaluate(element => {
        const box = element.getBoundingClientRect();
        const actions = document.querySelector(".hud-actions").getBoundingClientRect();
        const keys = element.querySelector("#openingGuideControls").getBoundingClientRect();
        return box.top >= 0 && box.bottom <= document.querySelector(".stage").getBoundingClientRect().top &&
          keys.right <= actions.left && getComputedStyle(document.querySelector("#portraitBrief")).visibility === "hidden";
      });
      assert.ok(guideFits, "The first-jump keys must leave the route and both HUD buttons visible");
      await page.locator('[data-touch="right"]').tap();
      await guide.waitFor({ state: "hidden" });
    }
    await page.setViewportSize({ width: 932, height: 430 });
    await page.locator(".stage #openingGuide").waitFor();
    const guideBelowHud = await page.evaluate(() =>
      document.querySelector("#openingGuide").getBoundingClientRect().top >=
      document.querySelector("#gameHud .meters").getBoundingClientRect().bottom
    );
    assert.ok(guideBelowHud, "The first-jump hint must leave the landscape HUD visible");
    await page.setViewportSize({ width: 320, height: 480 });
    const pause = page.locator("#settingsButton");
    const reserved = await page.evaluate(() => ["ctrlKey", "metaKey", "altKey"].every(modifier => {
      for (const code of ["KeyR", "KeyP"]) {
        const event = new KeyboardEvent("keydown", { code, [modifier]: true, bubbles: true, cancelable: true });
        if (!document.activeElement.dispatchEvent(event)) return false;
        window.dispatchEvent(new KeyboardEvent("keyup", { code, [modifier]: true }));
      }
      return document.querySelector("#settingsPanel").inert && document.querySelector("#deathCount").textContent === "失 0";
    }));
    assert.ok(reserved, "Browser shortcuts must keep their default action and leave the climb alone");
    for (const key of ["p", "o", "Enter"]) {
      await pause.focus();
      await page.keyboard.down(key);
      await page.keyboard.down(key);
      await page.keyboard.up(key);
      assert.ok(await page.locator("#settingsPanel").isVisible(), `Holding ${key} must open the panel once`);
      await page.keyboard.press("Escape");
    }
    await pause.focus();
    await page.keyboard.press("Space");
    await page.locator("#settingsClose").waitFor();
    await page.keyboard.press("Space");
    assert.equal(await page.evaluate(() => document.activeElement.id), "game", "Resume must return the keyboard to the climb");
    const terrain = page.locator("#pauseTerrain");
    const retry = page.locator("#pauseRetries [data-pause-retry]");
    for (let faults = 0; faults <= 2; faults++) {
      await pause.tap();
      await retry.waitFor();
      assert.equal(await terrain.isVisible(), faults === 2, `Terrain action after ${faults} faults`);
      if (faults < 2) await retry.tap();
    }
    const buttonsFit = await page.locator("#pauseRetries button").evaluateAll(buttons => buttons.every(button => {
      const box = button.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(button);
      const label = range.getBoundingClientRect();
      return box.width >= 44 && box.height >= 44 && label.top >= box.top && label.bottom <= box.bottom &&
        label.left >= box.left && label.right <= box.right;
    }));
    assert.ok(buttonsFit, "Every pause action must contain its label and retain a full touch target");
    await terrain.tap();
    await page.locator("#roomTerrainMap").waitFor();
    assert.equal(await page.locator("#roomTerrainMap").getAttribute("data-room"), "0");
    await page.locator("#settingsClose").tap();
    await page.locator("#settingsPanel").waitFor({ state: "hidden", timeout: 3000 });
    assert.equal(await page.locator("#deathCount").textContent(), "失 2");
    await page.locator("#practiceButton").tap();
    const roomGroup = page.locator(".settings-group-room");
    if (!await roomGroup.evaluate(group => group.open)) await roomGroup.locator(":scope > summary").tap();
    await page.locator("#roomSelect").selectOption("7");
    await page.locator("#focusRoomButton").tap();
    await page.locator("#settingsPanel").waitFor({ state: "hidden" });
    await page.locator(".stage.training-active #deathCount").waitFor();
    const practiceHint = await page.locator("#portraitRoomGoal").evaluate(goal => ({
      cue: goal.textContent,
      fits: goal.scrollWidth <= goal.clientWidth + 1
    }));
    assert.match(practiceHint.cue, /棱镜.*实岩/);
    assert.ok(practiceHint.fits, "R8 practice must show the safe landing cue in full on a compact phone");
    const clippedMeters = await page.locator(".meters > :visible").evaluateAll(items => items.filter(item => {
      const box = item.getBoundingClientRect();
      const bar = item.parentElement.getBoundingClientRect();
      return box.left < Math.max(0, bar.left) || box.right > Math.min(innerWidth, bar.right) ||
        (item.classList.contains("counter") && item.scrollWidth > item.clientWidth + 1);
    }).map(item => item.id || item.className));
    assert.deepEqual(clippedMeters, [], "Every practice meter and counter must fit on a compact phone");
    const bars = page.locator(".dash-meter, .stamina-meter");
    assert.ok(await bars.evaluateAll(items => items.every(item => item.clientWidth >= 44)),
      "The action bars must have space for the fills at 320px");
    for (const viewport of [{ width: 480, height: 320 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(viewport);
      const cue = await page.locator("#game").evaluate(async canvas => {
        const context = canvas.getContext("2d");
        const original = context.fillText;
        let result;
        context.fillText = function (text, x, y, ...rest) {
          if (/^R8 · 无失误/.test(text)) {
            const matrix = this.getTransform();
            const box = canvas.getBoundingClientRect();
            const scale = box.height / canvas.height;
            const size = parseFloat(this.font.match(/([\d.]+)px/)[1]) * matrix.d * scale;
            const top = box.top + (matrix.d * y + matrix.f) * scale - size / 2;
            const bar = document.querySelector(".meters").getBoundingClientRect();
            result = { size, top, bottom: bar.bottom };
          }
          return original.call(this, text, x, y, ...rest);
        };
        try {
          for (let frame = 0; frame < 120 && !result; frame++) await new Promise(requestAnimationFrame);
          return result;
        } finally {
          delete context.fillText;
        }
      });
      assert.ok(cue && cue.size >= 11.9 && cue.top >= cue.bottom + 2,
        `Practice text must clear the landscape HUD at ${viewport.width}px: ${JSON.stringify(cue)}`);
    }
    assert.deepEqual(errors, [], "Portrait entry, rotation and practice should run without page errors");
  } finally {
    await page.close();
  }
}

async function checkLandscapeGameTip(browser, url) {
  const page = await browser.newPage({ viewport: { width: 480, height: 320 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.addInitScript(installReplayClock);
    await page.goto(url, navigation);
    await page.locator("html.app-ready").waitFor({ state: "attached" });
    await page.evaluate(() => window.stepGameFrame());
    await page.locator("#guestEntryButton").click({ force: true });
    await page.evaluate(startCollectionReplay, collectorRoute);
    const touchDock = await page.evaluate(() => {
      const touch = document.querySelector("#touchControls").getBoundingClientRect();
      const stage = document.querySelector(".stage").getBoundingClientRect();
      return {
        touchBottom: touch.bottom,
        leftKey: document.querySelector('[data-touch="left"]').getBoundingClientRect().left,
        spawnRight: stage.left + stage.width * 64 / 960,
        stageBottom: stage.bottom,
        viewportBottom: innerHeight
      };
    });
    assert.ok(touchDock.leftKey >= touchDock.spawnRight, "Keep the two starting tiles clear of the left key");
    assert.ok(touchDock.touchBottom >= touchDock.stageBottom - 8 &&
      touchDock.touchBottom <= touchDock.viewportBottom - 4,
    `Landscape touch controls should sit at the lower safe edge: ${JSON.stringify(touchDock)}`);
    let tip = null;
    for (let frame = 0; frame < 6000 && !tip; frame += 8) {
      await page.evaluate(() => window.runCollectionBatch(8));
      if (await page.locator("#gameTip:not(.hidden)").count()) {
        tip = await page.locator("#gameTip:not(.hidden)").evaluate(element => {
          const box = element.getBoundingClientRect();
          const stage = document.querySelector(".stage").getBoundingClientRect();
          const controls = document.querySelector("#touchControls").getBoundingClientRect();
          return {
            height: box.height,
            top: box.top,
            bottom: box.bottom,
            stageTop: stage.top,
            controlsTop: controls.top
          };
        });
      }
    }
    assert.ok(tip, "A real collection cue should appear in the landscape route");
    assert.ok(tip.height <= 72 && tip.bottom <= tip.stageTop + 86 && tip.bottom <= tip.controlsTop - 8,
      `Landscape collection cue must stay compact and above touch controls: ${JSON.stringify(tip)}`);
    assert.deepEqual(errors, [], "Landscape collection cue should run without page errors");
  } finally {
    await page.close();
  }
}

async function checkTouchSizeComfort(browser, url) {
  const page = await browser.newPage({ viewport: { width: 320, height: 480 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.goto(url, navigation);
    await page.locator("#guestEntryButton").tap();
    await page.locator("#settingsButton").tap();
    const controls = page.locator(".settings-group-controls");
    if (!await controls.evaluate(group => group.open)) await controls.locator(":scope > summary").tap();
    await page.locator("#touchSizeSlider").evaluate(input => {
      input.value = "64";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const setting = await page.evaluate(() => {
      const slider = document.querySelector("#touchSizeSlider");
      const touchButton = document.querySelector('#touchControls [data-touch="left"]');
      const help = document.querySelector("#touchAimHelp");
      return {
        value: slider?.value,
        describedBy: slider?.getAttribute("aria-describedby"),
        help: help?.textContent || "",
        renderedSize: Number.parseFloat(getComputedStyle(touchButton).width)
      };
    });
    assert.equal(setting.value, "64", "The largest touch preference should remain selectable");
    assert.equal(setting.describedBy, "touchAimHelp", "Touch sizing should expose its responsive behavior to assistive technology");
    assert.match(setting.help, /窄屏.*自动收窄/);
    assert.ok(setting.renderedSize >= 44 && setting.renderedSize < 64,
      `320px portrait should fit the largest preference without shrinking below 44px: ${JSON.stringify(setting)}`);
    await page.locator("#settingsClose").tap();
    const layout = await page.evaluate(() => {
      const buttons = [...document.querySelectorAll("#touchControls button")]
        .map(button => button.getBoundingClientRect())
        .filter(box => box.width > 0 && box.height > 0);
      return {
        buttonCount: buttons.length,
        buttonsFit: buttons.every(box => box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight),
        minimumSize: Math.min(...buttons.map(box => Math.min(box.width, box.height))),
        touchBottom: document.querySelector("#touchControls").getBoundingClientRect().bottom
      };
    });
    assert.equal(layout.buttonCount, 8, `Portrait touch controls should expose every action: ${JSON.stringify(layout)}`);
    assert.ok(layout.buttonsFit, `Portrait touch controls should remain inside the viewport: ${JSON.stringify(layout)}`);
    assert.ok(layout.minimumSize >= 44, `Portrait touch controls should retain the minimum target size: ${JSON.stringify(layout)}`);
    assert.ok(layout.touchBottom <= 476, `Portrait touch controls should retain a lower safe margin: ${JSON.stringify(layout)}`);
    assert.deepEqual(errors, [], "Touch sizing should run without page errors");
  } finally {
    await page.close();
  }
}

async function checkNarrowPortraitExperience(browser, url) {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.goto(url, navigation);
    await page.locator("#guestEntryButton").tap();
    const jumpHint = page.locator("#portraitRoomGoal");
    await page.locator('#game[aria-describedby="portraitRoomGoal"]').waitFor({ timeout: 5000 });
    assert.match(await jumpHint.textContent(), /向右.*第一道山隙.*「跳」/);
    assert.ok(await page.locator("#openingGuide").isHidden(), "Only the portrait hint should explain the first jump");
    await page.locator("#practiceButton").tap();
    const rooms = page.locator(".settings-group-room");
    await rooms.evaluate(group => { group.open = true; });
    await page.locator("#roomSelect").selectOption("1");
    await page.locator("#focusRoomButton").tap();
    await page.locator(".stage.training-active #deathCount").waitFor();
    const practiceHud = await page.locator("#game").evaluate(async canvas => {
      const context = canvas.getContext("2d");
      const original = context.fillText;
      const result = { label: "", fontSize: 0, repeatedRoomName: false };
      context.fillText = function (value, ...args) {
        if (/^无失误/.test(value)) {
          result.label = value;
          const fontPixels = Number(this.font.match(/([\d.]+)px/)?.[1]);
          result.fontSize = fontPixels * this.getTransform().d * canvas.clientHeight / canvas.height;
        }
        if (/^R2\s*[· ]?\s*光继横桥$/.test(value)) result.repeatedRoomName = true;
        return original.call(this, value, ...args);
      };
      try {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return result;
      } finally {
        delete context.fillText;
      }
    });
    assert.equal(practiceHud.label, "无失误", "Clean practice should only show its actual goal");
    assert.ok(practiceHud.fontSize >= 11.9, `Practice goal is too small: ${JSON.stringify(practiceHud)}`);
    assert.equal(practiceHud.repeatedRoomName, false, "The room name should only appear above the portrait canvas");
    const goal = await page.locator("#portraitRoomGoal").evaluate(element => ({
      room: document.querySelector("#roomCount")?.textContent,
      cue: element.textContent,
      width: element.clientWidth,
      scrollWidth: element.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      viewportWidth: innerWidth
    }));
    assert.equal(goal.room, "R2/10", "The compact practice check should enter R2");
    assert.match(goal.cue, /「冲」.*青环.*光阶/, `R2 should name the touch dash button: ${JSON.stringify(goal)}`);
    await page.keyboard.press("d");
    await page.waitForFunction(() => document.querySelector("#portraitRoomGoal").textContent.includes("「K」"));
    assert.equal(await page.locator("#splitDelta").textContent(), "—", "A first untimed drill has no split to compare");
    assert.ok(goal.scrollWidth <= goal.width + 1,
      `R2 practice instruction should fit in a 320px portrait viewport: ${JSON.stringify(goal)}`);
    assert.ok(goal.bodyWidth <= goal.viewportWidth,
      `Narrow portrait practice should not create horizontal overflow: ${JSON.stringify(goal)}`);
    assert.deepEqual(errors, [], "Narrow portrait practice should run without page errors");
  } finally {
    await page.close();
  }
}

async function checkSaveReplacement(browser, url) {
  const page = await browser.newPage();
  const openSaves = async button => {
    await page.locator(button).click();
    const group = page.locator(".settings-group-feedback");
    if (!await group.evaluate(element => element.open)) await group.locator("summary").click();
  };
  const replaceAndReload = async button => {
    await Promise.all([
      page.waitForEvent("load", { timeout: navigation.timeout ?? 6000 }),
      page.locator(button).click()
    ]);
    await page.locator("html.app-ready").waitFor({ state: "attached" });
  };
  try {
    await page.goto(url, navigation);
    await page.locator("#guestEntryButton").click();
    await page.keyboard.press("r");
    await openSaves("#settingsButton");
    const field = page.locator("#saveImportText");
    const legacy = { kind: "summit-spark-save", storage: { bestFlow: 321 } };
    await field.fill(JSON.stringify({ ...legacy, schemaVersion: 999 }));
    await page.locator("#saveImportButton").click();
    assert.match(await page.locator("#saveImportStatus").textContent(), /版本不兼容/);
    assert.equal(await page.evaluate(() => localStorage.getItem("summit-spark-save-backup")), null);
    await field.fill(JSON.stringify(legacy));
    await replaceAndReload("#saveImportButton");
    const snapshot = () => page.evaluate(() => ({
      flow: Number(localStorage.getItem("summit-spark-best-flow")),
      faults: JSON.parse(localStorage.getItem("summit-spark-room-focus")).rooms[0].faults,
      backupFlow: JSON.parse(localStorage.getItem("summit-spark-save-backup")).archive.storage.bestFlow
    }));
    assert.deepEqual(await snapshot(), { flow: 321, faults: 0, backupFlow: 0 });
    await openSaves("#startSettingsButton");
    await replaceAndReload("#saveRestoreButton");
    assert.deepEqual(await snapshot(), { flow: 0, faults: 1, backupFlow: 321 });
  } finally {
    await page.close();
  }
}

async function checkStorageResilience(browser, url) {
  for (const mode of ["corrupt", "denied", "quota"]) {
    const page = await browser.newPage();
    try {
      await page.addInitScript(fault => {
        if (fault === "corrupt") {
          for (const key of ["room-focus", "profile", "room-bests", "room-paths"]) {
            localStorage.setItem("summit-spark-" + key, "{");
          }
        } else if (fault === "denied") {
          Object.defineProperty(window, "localStorage", {
            get() { throw new DOMException("Storage blocked", "SecurityError"); }
          });
        } else {
          Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
        }
      }, mode);
      await page.goto(url, navigation);
      await page.locator("#guestEntryButton").click({ timeout: 5000 });
      await page.keyboard.press("r");
      assert.equal(await page.locator("#deathCount").textContent(), "失 1", mode + " should allow play");
    } finally {
      await page.close();
    }
  }

  const context = await browser.newContext();
  try {
    const first = await context.newPage();
    const second = await context.newPage();
    for (const page of [first, second]) {
      await page.goto(url, navigation);
      await page.locator("#guestEntryButton").click();
    }
    await first.keyboard.press("r");
    await Promise.all([first.keyboard.press("r"), second.keyboard.press("r")]);
    await second.waitForFunction(() =>
      JSON.parse(localStorage.getItem("summit-spark-room-focus")).rooms[0].faults === 3,
      null, { timeout: 4000 });
  } finally {
    await context.close();
  }
}

// The low R2 route needs no dash. Release right just before the exit to
// exercise the same path with and without a remembered-direction dash.
async function checkTrainingTransitions(browser, url) {
  for (const scenario of ["route", "miss", "hit", "reset"]) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    try {
      await page.addInitScript(installReplayClock);
      await page.goto(url, navigation);
      await page.locator("html.app-ready").waitFor({ state: "attached" });
      const result = await page.evaluate(test => {
        const node = selector => document.querySelector(selector);
        const click = selector => node(selector).click();
        const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code }));
        const press = code => { key(code, true); key(code, false); };
        const step = window.stepGameFrame;
        const room = () => node("#roomCount").textContent.split("/")[0];
        step();
        click("#guestEntryButton");
        step();
        click("#practiceButton");
        node(".settings-group-training").open = true;
        if (test === "route") {
          const canvas = node("#game");
          canvas.dispatchEvent(new Event("contextlost", { cancelable: true }));
          for (const selector of ['[data-route-contract="stable"]', '[data-feel-fixture="aim-memory-dash"]', "#focusRoomButton"]) {
            click(selector);
            if (node("#settingsPanel").inert || room() !== "R1" || !node("#gameStatus").textContent.includes("画面正在恢复")) {
              throw new Error("Training interrupted the open panel during canvas recovery: " + selector);
            }
          }
          canvas.dispatchEvent(new Event("contextrestored"));
          step();
        }
        if (test === "route" || test === "reset") {
          node(".practice-subgroup-route").open = true;
          click('[data-route-contract="stable"]');
        } else {
          node(".practice-subgroup-feel").open = true;
          click('[data-feel-fixture="aim-memory-dash"]');
        }
        step();
        if (test === "reset") {
          press("KeyR");
          click("#practiceButton");
          node(".settings-group-training").open = true;
          node(".practice-subgroup-advanced").open = true;
          click("#focusResetButton");
          click("#focusResetButton");
          press("Escape");
        }
        const seen = new Set([room()]);
        key("KeyD", true);
        for (let frame = 0; frame < 240; frame++) {
          if (frame % 54 === 14) key("Space", true);
          if (frame % 54 === 24) key("Space", false);
          if (frame === 219 && test === "hit") {
            key("KeyD", false);
            press("KeyK");
          }
          step();
          seen.add(room());
          if (node("#gameStatus").textContent.includes("重练")) break;
        }
        key("KeyD", false);
        const status = node("#gameStatus").textContent;
        click("#practiceButton");
        return { seen: [...seen], status, card: node('[data-feel-fixture="aim-memory-dash"]').textContent };
      }, scenario);
      const entry = await page.evaluate(async () => {
        if (navigator.locks) await navigator.locks.request("summit-spark-progress", () => {});
        return JSON.parse(localStorage.getItem("summit-spark-room-focus")).rooms[1];
      });
      assert.deepEqual(errors, []);
      assert.equal(entry.clears, 1, JSON.stringify({ scenario, result, entry }));
      if (scenario === "route") {
        assert.deepEqual(result.seen, ["R2", "R5"]);
        assert.equal(entry.cleanWins, 1);
      } else if (scenario === "reset") {
        assert.match(result.status, /本轮有失误/);
        assert.equal(entry.clean, 0);
        assert.equal(entry.cleanWins, 0);
        assert.equal(entry.faults, 0);
        assert.equal(entry.cleanDrills, 2);
        assert.deepEqual(result.seen, ["R2"]);
      } else if (scenario === "miss") {
        assert.match(result.status, /动作未命中/);
        assert.equal(entry.paceWins, 0);
        assert.deepEqual(result.seen, ["R2"]);
      } else {
        assert.match(result.card, /刚完成.*毫秒/, JSON.stringify(result));
        assert.equal(entry.paceWins, 1);
      }
    } finally {
      await page.close();
    }
  }
}

async function run() {
  const browser = await webkit.launch({ headless: true });
  try {
    let url = process.env.SUMMIT_SPARK_URL;
    if (!url) {
      server.listen(0, "127.0.0.1");
      await once(server, "listening");
      url = `http://127.0.0.1:${server.address().port}/`;
    }
    await checkInputLifecycle(browser, url);
    await checkDialogsAndAudio(browser, url);
    await checkMenuNavigation(browser, url);
    await checkSaveReplacement(browser, url);
    await checkStorageResilience(browser, url);
    await checkTrainingTransitions(browser, url);
    await checkWindGorgeIce(browser, url);
    await checkPauseControls(browser, url);
    await checkTouchSizeComfort(browser, url);
    await checkNarrowPortraitExperience(browser, url);
    await checkLandscapeGameTip(browser, url);
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(installReplayClock);
    await page.goto(url, navigation);
    await page.locator("html.app-ready").waitFor({ state: "attached" });
    await page.evaluate(() => window.stepGameFrame());
    // Actionability waits for animation frames, which the replay advances by hand.
    await page.locator("#guestEntryButton").click({ force: true });
    await checkScenery(page);
    await checkPlayerArt(page);
    await page.evaluate(startCollectionReplay, collectorRoute);
    for (let frames = 0; frames < 6000; frames += 48) {
      const result = await page.evaluate(() => window.runCollectionBatch(48));
      if (errors.length) throw new Error(errors.join("\n"));
      if (result) {
        await page.locator("#finishTitle").focus();
        await page.keyboard.press("Shift+Tab");
        assert.equal(await page.evaluate(() => document.activeElement.id), "restartButton",
          "Reverse Tab from the review title should reach the final action");
        await page.keyboard.press("Tab");
        assert.ok(await page.evaluate(() => document.querySelector("#overlay").contains(document.activeElement)));
        await page.setViewportSize({ width: 320, height: 480 });
        const finish = await page.evaluate(() => {
          const sheet = document.querySelector(".finish-sheet").getBoundingClientRect();
          const restart = document.querySelector("#restartButton").getBoundingClientRect();
          return {
            sheet,
            restart,
            bodyWidth: document.body.scrollWidth,
            viewportWidth: innerWidth,
            restartVisible: restart.top >= 0 && restart.bottom <= innerHeight
          };
        });
        assert.ok(finish.restartVisible && finish.sheet.bottom <= 472,
          `Short portrait summit review should keep the restart action in view: ${JSON.stringify(finish)}`);
        assert.ok(finish.bodyWidth <= finish.viewportWidth,
          `Short portrait summit review should not create horizontal overflow: ${JSON.stringify(finish)}`);
        const review = page.locator(".review-more").first();
        const heading = review.locator("summary");
        await heading.click({ force: true });
        await page.evaluate(() => window.stepGameFrame());
        assert.ok(await review.evaluate(node => node.open && node.getBoundingClientRect().top < 32));
        await heading.press("Escape");
        assert.ok(await review.evaluate(node => !node.open && node.querySelector("summary") === document.activeElement));
        await page.locator("#finishMenu").click({ force: true });
        assert.equal(await page.evaluate(() => document.activeElement.id), "startButton");
        assert.ok(await page.locator("#finishTitle").count() === 0);
        await page.locator("#startButton").click({ force: true });
        await page.evaluate(() => window.stepGameFrame());
        assert.equal(await page.locator("#roomCount").textContent(), "R1/10 S",
          "Leaving the summit should retain the earned first-room grade on a fresh run");
        assert.ok(await page.locator("#gameHud").isVisible());
        assert.deepEqual(errors, []);
        console.log("Headless WebKit summit collection", result);
        return;
      }
    }
    throw new Error("Summit collection exceeded its frame limit");
  } finally {
    try {
      await browser.close();
    } finally {
      if (server.listening) await new Promise(resolve => server.close(resolve));
    }
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
