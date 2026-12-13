import {
  CURRENT_PATH_DRAW_POINTS, palette, W, H, CANVAS_PANEL_BG, CANVAS_PANEL_INK, PATH_SAMPLE_INTERVAL
} from "../runtime/tuning.mjs?v=20261213-p345";
import {
  replayGhostStateData, replayActionMarkersData
} from "../training/replay.mjs?v=20261213-p345";

// Route requirements, guidance and recorded path playback.
export function createReplayArt({
  coach, paths, player, game, settings, ctx, records, performanceShadowBlur, roundRect, practice,
  fitText
}) {
  function drawCurrentRoomPath(time) {
    if (!coach.practiceVisualsActive() || paths.roomPath.length < 2 || player.deadTimer > 0) return;
    const roomPoints = paths.roomPath.filter((point) => point.room === game.roomIndex);
    const points = roomPoints.slice(-CURRENT_PATH_DRAW_POINTS);
    if (points.length < 2) return;
    const alpha = settings.ghostOpacity;
    ctx.save();
    ctx.globalAlpha = 0.22 * alpha;
    ctx.strokeStyle = player.overdrive > 0 ? palette.green : palette.cyan;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
    ctx.globalAlpha = (0.28 + Math.sin(time * 8) * 0.05) * alpha;
    const last = points[points.length - 1];
    ctx.fillStyle = palette.cyan;
    ctx.fillRect(last.x - 3, last.y - 3, 6, 6);
    ctx.restore();
    const origin = roomPoints[0];
    drawReplayTag(origin.x, origin.y - 15, "本次", palette.cyan, 0.58 * alpha);
  }

  function drawBestRoomGhost(time) {
    if (!coach.practiceVisualsActive() || player.deadTimer > 0) return;
    const path = records.bestRoomPaths[game.roomIndex];
    if (!Array.isArray(path) || path.length < 2) return;
    if (game.roomTime < path[0].t) return;
    const rawIndex = pathIndexAtTime(path, game.roomTime, records.bestRoomTimes[game.roomIndex] || 0);
    const ghost = pointOnPath(path, rawIndex);
    if (!ghost) return;
    const replayState = replayGhostStateData(ghost);
    const pulse = 1 + Math.sin(time * 9) * 0.06;
    ctx.save();
    ctx.globalAlpha = 0.46 * settings.ghostOpacity;
    ctx.translate(ghost.x, ghost.y);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = palette.gold;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 6 : 12);
    ctx.fillStyle = "rgba(247,198,93,0.64)";
    roundRect(ctx, -7, -11, 14, 18, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(248,251,255,0.72)";
    ctx.fillRect(-4, -7, 8, 2);
    ctx.fillStyle = ghost.over ? palette.green : ghost.spark ? "#fff0a0" : ghost.dash ? palette.cyan : palette.gold;
    ctx.fillRect(-3, -16, 6, 5);
    ctx.restore();
    if (replayState.kind !== "pace") {
      drawReplayTag(ghost.x, ghost.y - 31, replayState.label, replayActionColor(replayState.kind), 0.72 * settings.ghostOpacity);
    }
  }

  function replayActionColor(kind) {
    if (kind === "over" || kind === "overDash") return palette.green;
    if (kind === "spark" || kind === "prismSpark") return "#fff0a0";
    return palette.cyan;
  }

  function replayActionFamily(kind) {
    if (kind === "spark" || kind === "prismSpark") return "spark";
    if (kind === "over") return "over";
    return "dash";
  }

  function drawReplayTag(x, y, label, color, alpha) {
    const safeX = Math.max(28, Math.min(W - 28, x));
    const safeY = Math.max(13, Math.min(H - 13, y));
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = "700 9px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const width = Math.max(32, Math.min(86, ctx.measureText(label).width + 14));
    ctx.fillStyle = CANVAS_PANEL_BG;
    roundRect(ctx, safeX - width / 2, safeY - 9, width, 18, 5);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    roundRect(ctx, safeX - width / 2 + 0.5, safeY - 8.5, width - 1, 17, 5);
    ctx.stroke();
    ctx.fillStyle = CANVAS_PANEL_INK;
    ctx.fillText(label, safeX, safeY);
    ctx.restore();
  }

  function drawReplayActionMarker(marker, alpha, showLabel) {
    const color = replayActionColor(marker.kind);
    const ring = marker.kind === "over" || marker.kind === "overDash" || marker.kind === "prismSpark";
    const diamond = marker.kind === "spark" || marker.kind === "prismSpark";
    const chevron = marker.kind === "dash" || marker.kind === "overDash";
    ctx.save();
    ctx.translate(marker.x, marker.y);
    ctx.globalAlpha = 0.72 * alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.6;
    if (ring) {
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (diamond) {
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(5, 0);
      ctx.lineTo(0, 5);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fill();
    }
    if (chevron) {
      ctx.beginPath();
      ctx.moveTo(-5, -5);
      ctx.lineTo(2, 0);
      ctx.lineTo(-5, 5);
      ctx.moveTo(1, -5);
      ctx.lineTo(8, 0);
      ctx.lineTo(1, 5);
      ctx.stroke();
    }
    ctx.restore();
    if (showLabel) drawReplayTag(marker.x, marker.y - 17, marker.label, color, 0.66 * alpha);
  }

  function replayActionMarkersFor(path) {
    return replayActionMarkersData(path, {
      maxMarkers: settings.lowPerformance ? 6 : settings.calmEffects ? 8 : 10,
      minPointGap: settings.lowPerformance ? 5 : 3
    });
  }

  function pathIndexAtTime(path, elapsed, best) {
    if (path[0] && typeof path[0].t === "number") {
      if (elapsed <= path[0].t) return 0;
      for (let i = 1; i < path.length; i += 1) {
        const current = Number(path[i].t);
        const previous = Number(path[i - 1].t);
        if (!Number.isFinite(current) || !Number.isFinite(previous)) break;
        if (elapsed <= current) {
          const span = Math.max(0.001, current - previous);
          return i - 1 + Math.max(0, Math.min(1, (elapsed - previous) / span));
        }
      }
      return path.length - 1;
    }
    const duration = best > 0 ? best : Math.max(PATH_SAMPLE_INTERVAL, (path.length - 1) * PATH_SAMPLE_INTERVAL);
    return Math.max(0, Math.min(path.length - 1, (elapsed / duration) * (path.length - 1)));
  }

  function pointOnPath(path, rawIndex) {
    const lower = Math.floor(rawIndex);
    const upper = Math.min(path.length - 1, lower + 1);
    const a = path[lower];
    const b = path[upper];
    if (!a || !b) return a || null;
    const t = rawIndex - lower;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      dash: a.dash || b.dash,
      spark: a.spark || b.spark,
      over: a.over || b.over
    };
  }

  function drawRequirementBeacons(time) {
    const keys = coach.activeRequirementKeys();
    if (!keys.length || player.deadTimer > 0) return;
    const seen = new Set();
    let ordinal = 0;
    ctx.save();
    keys.forEach((key) => {
      if (seen.has(key)) return;
      seen.add(key);
      const color = coach.requirementBeaconColor(key);
      const candidates = coach.requirementBeaconPoints(key);
      if (practice.activeDrill.mode === "style" && coach.styleTrialForRoom(game.roomIndex).distinct?.[key]) {
        const distance = point => Math.hypot(point.x - player.x - player.w / 2, point.y - player.y - player.h / 2);
        candidates.sort((a, b) => distance(a) - distance(b));
      }
      const points = candidates.slice(0, key === "relayChain" ? 4 : 3);
      points.forEach((point) => {
        drawRequirementBeacon(point.x, point.y, point.label, color, time, ordinal);
        ordinal += 1;
      });
    });
    ctx.restore();
  }

  function drawRequirementBeacon(x, y, label, color, time, ordinal) {
    const pulse = 0.5 + Math.sin(time * 5.4 + ordinal * 0.9) * 0.5;
    const radius = 19 + pulse * 5;
    const text = fitText(label, 76);
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 6 : 12);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([4, 5]);
    ctx.globalAlpha = 0.34 + pulse * 0.18;
    ctx.beginPath();
    ctx.arc(x, y, radius + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = "600 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const width = Math.min(88, Math.max(38, ctx.measureText(text).width + 14));
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = "rgba(7,12,20,0.72)";
    roundRect(ctx, x - width / 2, y - radius - 24, width, 18, 5);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y - radius - 15);
    ctx.restore();
  }

  function drawBestRoomPath(time) {
    if (!coach.practiceVisualsActive()) return;
    const path = records.bestRoomPaths[game.roomIndex];
    if (!Array.isArray(path) || path.length < 2) return;
    const alpha = settings.ghostOpacity;
    ctx.save();
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.setLineDash([3, 7]);
    ctx.strokeStyle = `rgba(247, 198, 93, ${0.38 * alpha})`;
    ctx.shadowColor = palette.gold;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 4 : 9);
    ctx.beginPath();
    path.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < path.length; i += 12) {
      const point = path[i];
      const pulse = 1 + Math.sin(time * 5 + i) * 0.16;
      ctx.globalAlpha = alpha * 0.34;
      ctx.fillStyle = palette.gold;
      ctx.fillRect(point.x - 2 * pulse, point.y - 2 * pulse, 4 * pulse, 4 * pulse);
    }
    ctx.restore();
    drawReplayTag(path[0].x, path[0].y - 18, "PB 路线", palette.gold, 0.72 * alpha);
    const markers = replayActionMarkersFor(path);
    const labelledFamilies = new Set();
    for (const marker of markers) {
      const family = replayActionFamily(marker.kind);
      const showLabel = !labelledFamilies.has(family);
      drawReplayActionMarker(marker, alpha, showLabel);
      labelledFamilies.add(family);
    }
  }

  function drawRouteArrow(ax, ay, bx, by, index) {
    const t = 0.56;
    const x = ax + (bx - ax) * t;
    const y = ay + (by - ay) * t;
    const angle = Math.atan2(by - ay, bx - ax);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.setLineDash([]);
    ctx.fillStyle = index % 2 === 0 ? "rgba(248,251,255,0.52)" : "rgba(118,215,255,0.52)";
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  return {
    drawBestRoomPath, drawCurrentRoomPath, drawBestRoomGhost, drawRequirementBeacons, drawRouteArrow,
    replayActionMarkersFor
  };
}
