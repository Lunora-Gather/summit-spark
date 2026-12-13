import {
  SPARK_HOP_WINDOW, palette, DASH_AIM_PREVIEW_LENGTH, ACTION_PULSE_TIME, DASH_BUFFER_TIME,
  DASH_AIM_PREVIEW_MIN_ALPHA, WALL_COYOTE_TIME, W, H, CANVAS_PANEL_BG, CANVAS_PANEL_STROKE,
  CANVAS_PANEL_INK, CANVAS_PANEL_MUTED, ROUTE_CUE_TIME, MASTERY_POPUP_TIME, SUMMIT_REVEAL_TIME,
  SPLIT_POPUP_TIME, FOCUS_POPUP_TIME, DASH_TIME, ECHO_LESSON_TIME
} from "../runtime/tuning.mjs?v=20261213-p346";
import {
  routeSlotShort
} from "../ui/presentation.mjs?v=20261213-p346";
import {
  CHAPTER_EXPERIENCE, ROOM_TARGETS, CHAPTER_START_ROOMS, ROOM_CHAPTER_LABELS, ROOM_ATMOSPHERES
} from "../game/room-data.mjs?v=20261213-p346";
import {
  chapterIndexForRoom
} from "../runtime/run-state.mjs?v=20261213-p346";
import {
  formatTime, formatDelta
} from "../core/format.mjs?v=20261213-p346";
import {
  drawDrillHud, drawActiveChallengeHud
} from "../ui/training-hud.mjs?v=20261213-p346";
import {
  MOVE_SPEED
} from "../game/player-physics.mjs?v=20261213-p346";

// In-world timing, chapter, action and training overlays.
export function createOverlayArt({
  player, ctx, performanceShadowBlur, settings, coach, getInput, controlState, actionPulse, cues, game,
  fitText, roundRect, practice, campaignRoomIntro, notices, canvas, view, chapterTransitionResultText,
  summitChapterResultText, overlay, portraitViewport, roomIntroDuration, trainingSessionActive,
  roomIntroTitle, roomActionHint, cameraViewportWidth, training, visualRatio, gameplayInputSource,
  keyCodeLabel, effectiveBindings
}) {
  function drawSparkCue(time) {
    if (player.sparkHopTimer <= 0 || player.deadTimer > 0) return;
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    const charge = player.sparkHopTimer / SPARK_HOP_WINDOW;
    ctx.save();
    ctx.globalAlpha = 0.18 + charge * 0.42;
    ctx.strokeStyle = "#f8fbff";
    ctx.lineWidth = 2;
    ctx.shadowColor = palette.cyan;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 8 : 16);
    ctx.beginPath();
    ctx.arc(cx, cy, 18 + Math.sin(time * 28) * 1.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = palette.cyan;
    ctx.beginPath();
    ctx.arc(cx, cy, 11 + charge * 4, -Math.PI * 0.2, Math.PI * 1.25);
    ctx.stroke();
    ctx.restore();
  }

  function drawDashAimPreview(time) {
    if (!coach.practiceVisualsActive() || player.deadTimer > 0 || player.dashes <= 0 || player.dashCooldown > 0) return;
    const input = getInput();
    let dx = input.x;
    let dy = input.y;
    if (dx === 0 && dy === 0 && controlState.lastAimTimer > 0) {
      dx = controlState.lastAimX;
      dy = controlState.lastAimY;
    }
    if (dx === 0 && dy === 0) dx = player.facing || 1;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;

    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    const reach = DASH_AIM_PREVIEW_LENGTH * (player.overdrive > 0 ? 1.12 : 1);
    const endX = cx + dx * reach;
    const endY = cy + dy * reach;
    const pulse = 0.5 + Math.sin(time * 10) * 0.5;
    const armed = Math.max(actionPulse.dash, player.dashBuffer) / Math.max(ACTION_PULSE_TIME, DASH_BUFFER_TIME);
    const alpha = Math.min(0.72, DASH_AIM_PREVIEW_MIN_ALPHA + armed * 0.3 + pulse * 0.08);
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = player.overdrive > 0 ? palette.green : palette.cyan;
    ctx.fillStyle = player.overdrive > 0 ? palette.green : palette.cyan;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.shadowColor = player.overdrive > 0 ? palette.green : palette.cyan;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 5 : 11);
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(cx + dx * 18, cy + dy * 18);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(endX, endY);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawInputCues(time) {
    if (player.deadTimer > 0) return;
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    const dash = Math.max(actionPulse.dash, player.dashBuffer) / Math.max(ACTION_PULSE_TIME, DASH_BUFFER_TIME);
    const grab = actionPulse.grab / ACTION_PULSE_TIME;
    const fall = actionPulse.fall / ACTION_PULSE_TIME;
    const wall = Math.max(actionPulse.wall, player.wallCoyote) / Math.max(ACTION_PULSE_TIME, WALL_COYOTE_TIME);

    if (dash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.82, dash);
      ctx.strokeStyle = palette.cyan;
      ctx.lineWidth = 2;
      ctx.shadowColor = palette.cyan;
      ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 6 : 12);
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4 + time * 2.6);
      ctx.strokeRect(-14 - dash * 5, -14 - dash * 5, 28 + dash * 10, 28 + dash * 10);
      ctx.restore();
    }

    if (grab > 0 || wall > 0) {
      const t = Math.max(grab, wall);
      const side = player.wallDir || player.wallCoyoteDir || player.facing;
      ctx.save();
      ctx.globalAlpha = Math.min(0.72, t);
      ctx.strokeStyle = grab > wall ? palette.green : palette.cyan;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.shadowColor = grab > wall ? palette.green : palette.cyan;
      ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 5 : 11);
      const x = cx + side * (player.w * 0.85 + 6);
      ctx.beginPath();
      ctx.moveTo(x, cy - 16);
      ctx.lineTo(x + side * 7, cy - 7);
      ctx.moveTo(x, cy + 16);
      ctx.lineTo(x + side * 7, cy + 7);
      ctx.stroke();
      ctx.restore();
    }

    if (fall > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.62, fall);
      ctx.strokeStyle = "rgba(248,251,255,0.86)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      for (let i = -1; i <= 1; i++) {
        const x = cx + i * 7;
        const y = cy + 18 + (1 - fall) * 12;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 10 + fall * 8);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawFeelCue(time) {
    void time;
    if (player.deadTimer > 0
      || cues.feelCueTimer <= 0
      || !cues.feelCueText
      || cues.splitPopupTimer > 0
      || cues.masteryPopupTimer > 0
      || cues.focusPopupTimer > 0
      || game.chapterTransitionTicks > 0
      || game.summitRevealTimer > 0) return;
    const t = Math.max(0, Math.min(1, cues.feelCueTimer / cues.feelCueMax));
    ctx.save();
    ctx.font = "600 11px system-ui, sans-serif";
    const title = fitText(cues.feelCueText, 120);
    const detail = cues.feelCueDetail ? fitText(cues.feelCueDetail, 180) : "";
    const width = Math.min(210, Math.max(78, Math.max(ctx.measureText(title).width, detail ? ctx.measureText(detail).width : 0) + 24));
    const height = detail ? 38 : 24;
    const compact = isCompactCanvas();
    const x = compact ? W / 2 - width / 2 : 18;
    const y = compact ? H - height - 18 : 68;
    const alpha = Math.min(1, t * 1.55);
    ctx.globalAlpha = alpha * 0.78;
    ctx.fillStyle = CANVAS_PANEL_BG;
    roundRect(ctx, x, y, width, height, 9);
    ctx.fill();
    ctx.strokeStyle = CANVAS_PANEL_STROKE;
    ctx.lineWidth = 1;
    ctx.shadowBlur = 0;
    roundRect(ctx, x + 0.5, y + 0.5, width - 1, height - 1, 9);
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.7;
    ctx.fillStyle = cues.feelCueColor;
    roundRect(ctx, x + 6, y + 7, 3, height - 14, 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = CANVAS_PANEL_INK;
    ctx.fillText(title, x + 15, y + (detail ? 12 : height / 2));
    if (detail) {
      ctx.font = "600 9px system-ui, sans-serif";
      ctx.fillStyle = CANVAS_PANEL_MUTED;
      ctx.fillText(detail, x + 15, y + 27);
    }
    ctx.restore();
  }

  function drawRouteCompass(time) {
    if (!game.started || game.won || player.deadTimer > 0 || !coach.routeCueActive()) return;
    const target = coach.routeCompassTarget();
    if (!target) return;
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    let dx = target.x - cx;
    let dy = target.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 28) return;
    dx /= dist;
    dy /= dist;
    const data = coach.routeFocusData(game.roomIndex);
    const active = practice.activeDrill && practice.activeDrill.room === game.roomIndex;
    const fade = active ? 0.72 : Math.min(1, cues.routeCueTimer / ROUTE_CUE_TIME);
    const length = Math.min(82, Math.max(44, dist * 0.23));
    const sx = cx + dx * 24;
    const sy = cy + dy * 20;
    const ex = sx + dx * length;
    const ey = sy + dy * length;
    void time;

    ctx.save();
    ctx.globalAlpha = (settings.calmEffects ? 0.16 : 0.25) * Math.min(1, fade * 1.4);
    ctx.strokeStyle = data.color;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.setLineDash([6, 7]);
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.52 * Math.min(1, fade * 1.6);
    ctx.translate(ex, ey);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.strokeStyle = data.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(3, 0);
    ctx.lineTo(-5, 5);
    ctx.stroke();
    ctx.rotate(-Math.atan2(dy, dx));
    ctx.font = "600 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const label = fitText(target.label || routeSlotShort(data.slot), 64);
    const labelWidth = Math.min(76, Math.max(34, ctx.measureText(label).width + 12));
    ctx.globalAlpha = 0.64 * Math.min(1, fade * 1.5);
    ctx.fillStyle = CANVAS_PANEL_BG;
    roundRect(ctx, -labelWidth / 2, -30, labelWidth, 18, 7);
    ctx.fill();
    ctx.strokeStyle = CANVAS_PANEL_STROKE;
    ctx.lineWidth = 1;
    roundRect(ctx, -labelWidth / 2 + 0.5, -29.5, labelWidth - 1, 17, 7);
    ctx.stroke();
    ctx.globalAlpha = 0.82 * Math.min(1, fade * 1.5);
    ctx.fillStyle = CANVAS_PANEL_INK;
    ctx.fillText(label, 0, -21);
    ctx.restore();
  }

  function drawRouteFocusCue(time) {
    if (!game.started || game.won || player.deadTimer > 0 || !coach.routeCueActive()) return;
    if (campaignRoomIntro() || (practice.activeDrill && practice.activeDrill.room === game.roomIndex)) return;
    if (notices.gameTipVisible("death") || game.roomIntroTimer > 0.18) return;
    const data = coach.routeFocusData(game.roomIndex);
    const compact = isCompactCanvas();
    const fade = Math.min(1, cues.routeCueTimer / ROUTE_CUE_TIME);
    const alpha = Math.min(1, fade * 1.45);
    if (alpha <= 0) return;
    const width = compact ? 680 : 372;
    const height = compact ? 78 : 76;
    const x = compact ? W / 2 - width / 2 : W - width - 18;
    const y = compact ? H - 124 : 86;
    void time;

    ctx.save();
    ctx.globalAlpha = alpha * 0.78;
    ctx.fillStyle = CANVAS_PANEL_BG;
    roundRect(ctx, x, y, width, height, 10);
    ctx.fill();
    ctx.strokeStyle = CANVAS_PANEL_STROKE;
    ctx.lineWidth = 1;
    ctx.shadowBlur = 0;
    roundRect(ctx, x + 0.5, y + 0.5, width - 1, height - 1, 10);
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.fillStyle = CANVAS_PANEL_INK;
    ctx.fillText(`${data.reason} · ${data.title}`, x + 14, y + 17);
    ctx.font = `600 ${compact ? 13 : 12}px system-ui, sans-serif`;
    ctx.fillStyle = CANVAS_PANEL_INK;
    ctx.fillText(fitText(data.core, width - 28), x + 14, y + 38);
    ctx.font = "600 10px system-ui, sans-serif";
    ctx.fillStyle = "rgba(105,82,38,0.76)";
    ctx.fillText(fitText(data.detail, width - 28), x + 14, y + 57);
    drawRouteSegmentStrip(x + width - 156, y + 11, 138, 10, data.slot);
    ctx.restore();
  }

  function drawRouteSegmentStrip(x, y, width, height, activeSlot) {
    const labels = ["S", "F", "X"];
    const gap = 4;
    const segment = (width - gap * 2) / 3;
    ctx.save();
    ctx.font = "600 8px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    labels.forEach((label, index) => {
      const sx = x + index * (segment + gap);
      const active = index === activeSlot;
      const color = coach.routeSlotColor(index);
      ctx.fillStyle = active ? `${color}2b` : "rgba(46,68,76,0.07)";
      ctx.strokeStyle = active ? `${color}aa` : "rgba(46,68,76,0.15)";
      ctx.lineWidth = active ? 1.3 : 1;
      roundRect(ctx, sx, y, segment, height, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = active ? "rgba(42,64,72,0.84)" : "rgba(42,64,72,0.55)";
      ctx.fillText(label, sx + segment / 2, y + height / 2 + 0.5);
    });
    ctx.restore();
  }

  function drawMasteryPopup(time) {
    if (cues.masteryPopupTimer <= 0 || !cues.masteryPopupText) return;
    const t = cues.masteryPopupTimer / MASTERY_POPUP_TIME;
    const compact = isCompactCanvas();
    const width = compact ? 440 : 292;
    const height = cues.masteryPopupDetail ? 56 : 38;
    const x = compact ? W / 2 - width / 2 : 18;
    const y = compact ? 28 : 24;
    const rise = (1 - t) * 8;
    void time;
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.6) * 0.82;
    ctx.fillStyle = CANVAS_PANEL_BG;
    roundRect(ctx, x, y - rise, width, height, 10);
    ctx.fill();
    ctx.strokeStyle = CANVAS_PANEL_STROKE;
    ctx.lineWidth = 1;
    ctx.shadowBlur = 0;
    roundRect(ctx, x + 0.5, y + 0.5 - rise, width - 1, height - 1, 10);
    ctx.stroke();
    ctx.globalAlpha = Math.min(1, t * 1.7);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = CANVAS_PANEL_INK;
    ctx.font = `600 ${compact ? 14 : 13}px system-ui, sans-serif`;
    ctx.fillText(fitText(cues.masteryPopupText, width - 28), x + 14, y + (cues.masteryPopupDetail ? 18 : height / 2) - rise);
    if (cues.masteryPopupDetail) {
      ctx.font = "600 10px system-ui, sans-serif";
      ctx.fillStyle = CANVAS_PANEL_MUTED;
      ctx.fillText(fitText(cues.masteryPopupDetail, width - 28), x + 14, y + 39 - rise);
    }
    ctx.restore();
  }

  function isCompactCanvas() {
    return canvas.clientWidth <= 760 || window.innerWidth <= 760;
  }

  function drawChapterTransition(time) {
    if (game.chapterTransitionTicks <= 0 || !game.started || game.won) return;
    const chapter = CHAPTER_EXPERIENCE[game.chapterTransitionChapter] || CHAPTER_EXPERIENCE[0];
    const previousChapter = game.chapterTransitionFromChapter >= 0
      ? CHAPTER_EXPERIENCE[game.chapterTransitionFromChapter] || null
      : null;
    const progress = 1 - game.chapterTransitionTicks / game.chapterTransitionLength;
    const alpha = Math.max(0, Math.min(1, progress * 10, (1 - progress) * 7));
    const atmosphere = roomAtmosphere();
    const compact = isCompactCanvas();
    const centerY = compact ? H * 0.39 : H * 0.42;
    const drift = view.prefersReducedMotion ? 0 : (1 - progress) * 14;
    ctx.save();
    ctx.globalAlpha = alpha * 0.34;
    ctx.fillStyle = atmosphere.top;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = alpha * 0.52;
    const band = ctx.createLinearGradient(0, centerY - 68, 0, centerY + 68);
    band.addColorStop(0, "rgba(20, 29, 43, 0)");
    band.addColorStop(0.28, "rgba(20, 29, 43, 0.72)");
    band.addColorStop(0.72, "rgba(20, 29, 43, 0.72)");
    band.addColorStop(1, "rgba(20, 29, 43, 0)");
    ctx.fillStyle = band;
    ctx.fillRect(0, centerY - 68, W, 136);
    const lineWidth = compact ? 230 : 310;
    const line = ctx.createLinearGradient(W / 2 - lineWidth / 2, 0, W / 2 + lineWidth / 2, 0);
    line.addColorStop(0, `${atmosphere.rim}00`);
    line.addColorStop(0.5, `${atmosphere.rim}d8`);
    line.addColorStop(1, `${atmosphere.rim}00`);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = line;
    ctx.fillRect(W / 2 - lineWidth / 2, centerY - 39, lineWidth, 1.5);
    // Fade the text through clear space while the painted band remains in place.
    const closing = previousChapter && progress < 0.46;
    const textAlpha = previousChapter ? Math.min(1, Math.abs(progress - 0.46) / 0.09) : 1;
    drawChapterTransitionCopy({
      title: closing ? `${previousChapter.title} · 已越` : chapter.title,
      detail: closing ? previousChapter.resolve : chapter.vow,
      focus: closing ? chapterTransitionResultText(game.chapterTransitionFromResult) : chapter.focus,
      alpha: alpha * textAlpha,
      centerY,
      drift: closing ? -drift * 0.35 : drift,
      compact,
      atmosphere
    });
    ctx.restore();
  }

  function drawChapterTransitionCopy({ title, detail, focus, alpha, centerY, drift, compact, atmosphere }) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(248, 247, 239, 0.96)";
    ctx.font = `700 ${compact ? 21 : 25}px system-ui, sans-serif`;
    ctx.fillText(title, W / 2, centerY - 12 + drift);
    ctx.fillStyle = "rgba(240, 245, 239, 0.82)";
    ctx.font = `600 ${compact ? 11 : 12}px system-ui, sans-serif`;
    ctx.fillText(detail, W / 2, centerY + 17 + drift * 0.5);
    ctx.fillStyle = `${atmosphere.rim}d8`;
    ctx.font = `700 ${compact ? 9 : 10}px system-ui, sans-serif`;
    ctx.letterSpacing = "0.12em";
    ctx.fillText(fitText(focus, compact ? 260 : 360), W / 2, centerY + 39);
    ctx.restore();
  }

  function drawSummitReveal(time) {
    if (game.summitRevealTimer <= 0 || !game.won) return;
    const duration = view.prefersReducedMotion ? 1.35 : SUMMIT_REVEAL_TIME;
    const progress = 1 - game.summitRevealTimer / duration;
    const reveal = Math.max(0, Math.min(1, progress * 2.8));
    const goal = game.room.entities.goal;
    const gx = goal?.x || W * 0.72;
    const gy = goal?.y || H * 0.24;
    const compact = isCompactCanvas();
    ctx.save();
    const glow = ctx.createRadialGradient(gx, gy, 12, gx, gy, 190 + progress * 90);
    glow.addColorStop(0, `rgba(255, 232, 156, ${0.2 + reveal * 0.24})`);
    glow.addColorStop(0.4, `rgba(174, 225, 215, ${0.08 + reveal * 0.08})`);
    glow.addColorStop(1, "rgba(174, 225, 215, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    if (!view.prefersReducedMotion) {
      ctx.globalAlpha = (1 - progress) * 0.5;
      ctx.strokeStyle = palette.gold;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(gx, gy, 28 + progress * (70 + i * 34), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    const textAlpha = Math.max(0, Math.min(1, (progress - 0.18) * 4.2, (1 - progress) * 8));
    ctx.globalAlpha = textAlpha;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(18, 32, 42, 0.35)";
    ctx.shadowBlur = performanceShadowBlur(8);
    ctx.fillStyle = "rgba(250, 248, 236, 0.97)";
    ctx.font = `700 ${compact ? 22 : 27}px system-ui, sans-serif`;
    ctx.fillText("你抵达了星顶", W / 2, H * 0.43);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(240, 246, 238, 0.82)";
    ctx.font = `600 ${compact ? 11 : 12}px system-ui, sans-serif`;
    ctx.fillText("山风停了一瞬。", W / 2, H * 0.43 + 33);
    ctx.fillStyle = `${roomAtmosphere().rim}e0`;
    ctx.font = `700 ${compact ? 9 : 10}px system-ui, sans-serif`;
    ctx.fillText(fitText(summitChapterResultText(game.summitChapterResult), compact ? 300 : 380), W / 2, H * 0.43 + 55);
    ctx.restore();
    void time;
  }

  function drawRoomIntro(time) {
    void time;
    if (game.roomIntroTimer <= 0) return;
    if (game.chapterTransitionTicks > 0) return;
    if (!game.started || (overlay && !overlay.classList.contains("hidden"))) return;
    if (notices.gameTipVisible("death")) return;
    if (portraitViewport.matches) return; // The room brief already labels the portrait playfield in every mode.
    const campaign = campaignRoomIntro();
    const t = game.roomIntroTimer / roomIntroDuration(game.roomIndex);
    const introAlpha = Math.min(1, t * 2.4);
    const introTarget = ROOM_TARGETS[game.roomIndex] || 0;
    const trainingActive = trainingSessionActive();
    const introCompact = isCompactCanvas();
    const scale = introCompact ? Math.max(1, H / Math.max(1, canvas.clientHeight)) : 1;
    const width = introCompact ? 250 : 218;
    const height = introCompact ? 40 : 36;
    const x = -width / 2;
    ctx.save();
    // Keep the card below the fixed-height HUD when the canvas shrinks.
    const centerX = campaign ? (16 + width / 2) * scale : W / 2;
    ctx.translate(centerX, introCompact ? 72 * scale : 70);
    ctx.scale(scale, scale);
    ctx.globalAlpha = introAlpha * 0.9;
    ctx.fillStyle = "rgba(224, 234, 225, 0.72)";
    roundRect(ctx, x, 0, width, height, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(74, 108, 104, 0.24)";
    ctx.lineWidth = 1;
    roundRect(ctx, x + 0.5, 0.5, width - 1, height - 1, 10);
    ctx.stroke();
    ctx.globalAlpha = introAlpha;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(37, 59, 67, 0.96)";
    ctx.font = `700 ${introCompact ? 13 : 12}px system-ui, sans-serif`;
    ctx.fillText(fitText(roomIntroTitle(), width - 16), 0, 13);
    ctx.fillStyle = "rgba(50, 75, 80, 0.76)";
    ctx.font = `600 ${introCompact ? 11 : 10}px system-ui, sans-serif`;
    const openingChapter = game.roomStartedAtEntry && CHAPTER_START_ROOMS[0] === game.roomIndex
      ? CHAPTER_EXPERIENCE[chapterIndexForRoom(game.roomIndex)] : null;
    const subline = trainingActive
      ? `${ROOM_CHAPTER_LABELS[game.roomIndex] || "山巅"} · 目标 ${formatTime(introTarget)}`
      : openingChapter ? `${openingChapter.title} · ${openingChapter.vow}` : roomActionHint();
    ctx.fillText(fitText(subline, width - 18), 0, 27);
    ctx.restore();
  }

  function drawSplitPopup(time) {
    if (cues.splitPopupTimer <= 0 || !cues.splitPopupText) return;
    const t = cues.splitPopupTimer / SPLIT_POPUP_TIME;
    const y = 132 - (1 - t) * 12;
    const pulse = 1 + Math.sin(time * 18) * 0.018;
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.7);
    ctx.translate(W / 2, y);
    ctx.scale(pulse, pulse);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.shadowColor = cues.splitPopupAhead ? palette.gold : palette.hot;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 6 : 13);
    ctx.fillStyle = cues.splitPopupAhead ? palette.gold : "#ff99aa";
    ctx.fillText(cues.splitPopupText, 0, 0);
    ctx.restore();
  }

  function drawFocusPopup(time) {
    if (cues.focusPopupTimer <= 0 || !cues.focusPopupText) return;
    if (portraitViewport.matches && practice.activeDrill) return;
    const t = cues.focusPopupTimer / FOCUS_POPUP_TIME;
    const y = 158 - (1 - t) * 10;
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.45);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.shadowColor = palette.hot;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 5 : 11);
    ctx.fillStyle = "#ff99aa";
    ctx.fillText(fitText(cues.focusPopupText, isCompactCanvas() ? 680 : 560), W / 2, y + Math.sin(time * 16) * 1.2);
    if (cues.focusPopupDetail) {
      ctx.font = "600 10px system-ui, sans-serif";
      ctx.fillStyle = "rgba(248,251,255,0.72)";
      ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 3 : 7);
      ctx.fillText(fitText(cues.focusPopupDetail, isCompactCanvas() ? 690 : 600), W / 2, y + 18);
    }
    ctx.restore();
  }

  function drawTrainingOverlay() {
    if (game.won || (!practice.activeDrill && !practice.activeChallenge)) return;
    const portrait = portraitViewport.matches;
    // A canvas unit can be less than half a CSS pixel on landscape phones.
    const height = Math.max(1, canvas.clientHeight);
    const compact = portrait || height < H;
    if (compact && !portrait && notices.gameTipVisible()) return;
    const layout = {
      center: W / 2, visibleWidth: cameraViewportWidth(), portrait, compact,
      scale: compact ? H / height : 1,
      fitText, roundRect
    };
    if (practice.activeDrill) {
      if (practice.activeDrill.room !== game.roomIndex) return;
      const current = game.roomMistakes[game.roomIndex] || 0;
      const limit = activeRoomTimeLimit(game.roomIndex);
      const mode = practice.activeDrill.mode;
      const modeLabel = training.trainingModeName(mode);
      const timeLabel = limit > 0 ? ` ${formatTime(limit)}` : "";
      const text = `${portrait ? "" : `R${game.roomIndex + 1} · `}${modeLabel}${timeLabel}${current ? ` · 失误 ${current}` : ""}`;
      let detail = mode === "clean" ? coach.routeLineCore(game.roomIndex, 0) : coach.activeStyleProgress() || practice.activeDrill.objective;
      if (practice.activeFeelFixture) {
        detail = practice.activeFeelFixture.delay === undefined ? training.findFeelFixtureById(practice.activeFeelFixture.id).note
          : `已命中 ${Math.round(practice.activeFeelFixture.delay * 1000)} 毫秒 · 继续过关`;
      }
      if (portrait && cues.focusPopupTimer > 0 && practice.activeDrill.retryReason) {
        detail = `重练 · ${practice.activeDrill.retryReason}`;
      }
      drawDrillHud(ctx, layout, { text, detail: detail || "", current, limit, roomTime: game.roomTime });
      return;
    }
    if (player.deadTimer > 0 || game.roomIntroTimer > 0.25 || notices.gameTipVisible("death")) return;
    const state = coach.activeChallengeState();
    if (!state) return;
    const color = state.failed ? palette.hot : state.done ? palette.green : state.kind === "flow" ? palette.gold : palette.cyan;
    const y = game.timingArmed ? H - 82 : H - 132;
    drawActiveChallengeHud(ctx, layout, {
      state, color, y,
      panel: { background: CANVAS_PANEL_BG, stroke: CANVAS_PANEL_STROKE, ink: CANVAS_PANEL_INK, muted: CANVAS_PANEL_MUTED }
    });
  }

  function flowTierLabel(score) {
    if (score >= 260) return "AURORA";
    if (score >= 170) return "SURGE";
    if (score >= 80) return "SPARK";
    if (score > 0) return "FLOW";
    return "CALM";
  }

  function flowTierColor(score) {
    if (score >= 260) return "#fff0a0";
    if (score >= 170) return palette.gold;
    if (score >= 80) return palette.green;
    if (score > 0) return palette.cyan;
    return "rgba(248,251,255,0.72)";
  }

  function activeRoomTimeLimit(index = game.roomIndex) {
    const target = ROOM_TARGETS[index] || 0;
    if (!practice.activeDrill || practice.activeDrill.room !== index) return target;
    if (practice.activeDrill.mode === "pace" || practice.activeDrill.mode === "expert") return practice.activeDrill.target || target;
    if (practice.activeDrill.mode === "style") return coach.styleTrialTimeLimit(index);
    return 0;
  }

  function paceFeedbackActive() {
    if (practice.activeDrill && practice.activeDrill.room === game.roomIndex) {
      return ["pace", "style", "expert"].includes(practice.activeDrill.mode);
    }
    if (practice.activeRouteContract || practice.activeFeelFixture) return true;
    return Boolean(practice.activeChallenge && ["pace", "flow"].includes(practice.activeChallenge.kind));
  }

  function drawFlowAtmosphere(time) {
    if (player.deadTimer > 0 || game.flowScore < 60) return;
    const intensity = Math.max(0, Math.min(1, game.flowScore / 280));
    const color = flowTierColor(game.flowScore);
    const pulse = 0.5 + Math.sin(time * 5.5) * 0.5;
    ctx.save();
    ctx.globalAlpha = (settings.calmEffects ? 0.06 : 0.1) + intensity * 0.14;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2 + intensity * 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 4 : 14);
    ctx.strokeRect(5.5, 5.5, W - 11, H - 11);
    ctx.globalAlpha = (0.08 + intensity * 0.16) * (0.72 + pulse * 0.28);
    ctx.lineWidth = 4 + intensity * 4;
    ctx.beginPath();
    ctx.moveTo(36, 18);
    ctx.lineTo(W - 36, 18);
    ctx.moveTo(36, H - 18);
    ctx.lineTo(W - 36, H - 18);
    ctx.stroke();
    ctx.restore();
  }

  function drawPaceRibbon(time) {
    if (!game.started || game.won || !game.timingArmed || player.deadTimer > 0 || !paceFeedbackActive()) return;
    const limit = activeRoomTimeLimit(game.roomIndex);
    if (!(limit > 0)) return;
    const progress = Math.max(0, Math.min(1, game.roomTime / limit));
    const over = game.roomTime > limit;
    const delta = game.roomTime - limit;
    const active = Boolean(practice.activeDrill && practice.activeDrill.room === game.roomIndex);
    const width = active ? 168 : 146;
    const height = 20;
    const x = W / 2 - width / 2;
    const y = H - height - 8;
    const color = over ? palette.hot : delta <= -1.5 ? palette.green : palette.gold;
    const alpha = active || over || game.roomIntroTimer > 0 ? 0.94 : 0.72;
    const trackX = x + 9;
    const trackY = y + height - 5;
    const trackWidth = width - 18;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = "rgba(18,36,47,0.24)";
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 0 : 8);
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = "rgba(38,60,73,0.88)";
    roundRect(ctx, x, y, width, height, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = over ? "rgba(255,101,125,0.46)" : "rgba(226,239,234,0.22)";
    ctx.lineWidth = 1;
    roundRect(ctx, x + 0.5, y + 0.5, width - 1, height - 1, 6.5);
    ctx.stroke();

    ctx.fillStyle = "rgba(215,229,228,0.14)";
    roundRect(ctx, trackX, trackY, trackWidth, 2, 1);
    ctx.fill();
    ctx.fillStyle = color;
    roundRect(ctx, trackX, trackY, trackWidth * progress, 2, 1);
    ctx.fill();
    if (over) {
      const warning = 0.5 + Math.sin(time * 9) * 0.5;
      ctx.globalAlpha = 0.08 + warning * 0.05;
      ctx.fillStyle = palette.hot;
      roundRect(ctx, x + 1, y + 1, width - 2, height - 2, 6);
      ctx.fill();
    }
    ctx.globalAlpha = alpha;
    ctx.font = "650 9px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(241,247,244,0.9)";
    const label = active ? training.trainingModeName(practice.activeDrill.mode) : "限时";
    ctx.fillText(label, x + 10, y + 8);
    ctx.textAlign = "right";
    ctx.fillStyle = color;
    ctx.font = "700 9px system-ui, sans-serif";
    ctx.fillText(formatDelta(delta), x + width - 10, y + 8);
    ctx.restore();
  }

  function drawTimingGateCue(time) {
    void time;
  }

  function roomAtmosphere() {
    return ROOM_ATMOSPHERES[game.roomIndex % ROOM_ATMOSPHERES.length] || ROOM_ATMOSPHERES[0];
  }

  function drawVelocityWake(time) {
    if (player.deadTimer > 0 || view.prefersReducedMotion) return;
    const speed = Math.hypot(player.vx, player.vy);
    const dashPulse = Math.max(visualRatio("dash", 0.24), player.dashTimer / DASH_TIME);
    const sparkPulse = visualRatio("spark", 0.28);
    const springPulse = visualRatio("spring", 0.24);
    const over = player.overdrive > 0 ? 0.5 : 0;
    const boostedMotion = dashPulse > 0.04 || sparkPulse > 0.04 || springPulse > 0.04 || over > 0 || Math.abs(player.vx) > MOVE_SPEED * 1.05;
    if (!boostedMotion) return;
    const intensity = Math.max(0, Math.min(1, (speed - 260) / 420 + dashPulse * 0.45 + sparkPulse * 0.35 + over));
    if (intensity <= 0.04) return;
    const dx = speed > 24 ? player.vx / speed : player.facing || 1;
    const dy = speed > 24 ? player.vy / speed : 0;
    const nx = -dy;
    const ny = dx;
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    const count = settings.lowPerformance ? 2 : settings.calmEffects ? 3 : 5;
    const color = player.overdrive > 0 ? palette.gold : sparkPulse > 0.05 ? "#fff0a0" : palette.cyan;

    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 5 : 12);
    for (let i = 0; i < count; i += 1) {
      const phase = time * 12 + i * 1.7;
      const lane = (i - (count - 1) / 2) * 6 + Math.sin(phase) * 2;
      const back = 18 + i * 10 + intensity * 12;
      const length = 18 + i * 6 + intensity * 22;
      const x = cx - dx * back + nx * lane;
      const y = cy - dy * back + ny * lane;
      ctx.globalAlpha = (0.1 + intensity * 0.23) * (1 - i / (count + 1));
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2 + intensity * 2 - i * 0.18;
      ctx.beginPath();
      ctx.moveTo(x - dx * length * 0.55, y - dy * length * 0.55);
      ctx.lineTo(x + dx * length * 0.38, y + dy * length * 0.38);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEchoLessonCue(anchor, time) {
    const source = gameplayInputSource();
    const label = source === "touch"
      ? "点「召」返回"
      : source === "gamepad"
        ? "Y · 召回"
        : `${keyCodeLabel(effectiveBindings().recall)} · 召回`;
    const fade = Math.min(1, game.echoLessonTimer * 2.5, (ECHO_LESSON_TIME - game.echoLessonTimer) * 3.5);
    const drift = view.prefersReducedMotion ? 0 : Math.sin(time * 3.2) * 1.2;
    ctx.save();
    ctx.font = "700 10px system-ui, sans-serif";
    const width = Math.ceil(ctx.measureText(label).width) + 22;
    const height = 25;
    const x = Math.max(10, Math.min(W - width - 10, anchor.x - width / 2));
    const y = Math.max(14, anchor.y - 48 + drift);
    ctx.globalAlpha = fade * 0.92;
    ctx.fillStyle = CANVAS_PANEL_BG;
    roundRect(ctx, x, y, width, height, 9);
    ctx.fill();
    ctx.strokeStyle = "rgba(84, 132, 116, 0.34)";
    ctx.lineWidth = 1;
    roundRect(ctx, x + 0.5, y + 0.5, width - 1, height - 1, 9);
    ctx.stroke();
    ctx.fillStyle = CANVAS_PANEL_INK;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + width / 2, y + height / 2 + 0.5);
    ctx.restore();
  }

  return {
    drawVelocityWake, drawRouteCompass, drawSparkCue, drawDashAimPreview, drawInputCues,
    drawFlowAtmosphere, drawChapterTransition, drawTimingGateCue, drawRoomIntro, drawRouteFocusCue,
    drawFeelCue, drawMasteryPopup, drawSplitPopup, drawFocusPopup, drawTrainingOverlay, drawPaceRibbon,
    drawSummitReveal, drawEchoLessonCue, activeRoomTimeLimit, flowTierLabel
  };
}
