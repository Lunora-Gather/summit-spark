// Canvas presentation only. Timing and action evidence come from the simulation.
export function drawDrillHud(ctx, layout, model) {
  const { center, scale, portrait, visibleWidth, fitText, roundRect } = layout;
  const { text, detail, limit, roomTime, current } = model;
  const maxWidth = portrait ? Math.min(430, visibleWidth / scale - 12) : 430;
  const height = portrait ? 24 : 32;
  const y = portrait ? height / 2 + 3 : 70;
  ctx.save();
  ctx.translate(center, 0);
  ctx.scale(scale, scale);
  const labelFont = `700 ${portrait ? 12 : 11}px system-ui, sans-serif`;
  const detailFont = `500 ${portrait ? 12 : 10}px system-ui, sans-serif`;
  ctx.font = labelFont;
  const label = fitText(text, Math.min(210, maxWidth - 32));
  const labelWidth = ctx.measureText(label).width;
  ctx.font = detailFont;
  const width = Math.min(maxWidth, Math.max(portrait ? 0 : 250, labelWidth + ctx.measureText(detail).width + 40));
  const x = -width / 2;
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = "rgba(39,61,73,0.88)";
  roundRect(ctx, x, y - height / 2, width, height, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(213,231,231,0.18)";
  ctx.lineWidth = 1;
  roundRect(ctx, x + 0.5, y - height / 2 + 0.5, width - 1, height - 1, 10);
  ctx.stroke();
  if (limit > 0) {
    const progress = Math.max(0, Math.min(1, roomTime / limit));
    const over = roomTime > limit;
    ctx.fillStyle = over ? "rgba(220,142,132,0.82)" : "rgba(132,193,181,0.82)";
    roundRect(ctx, x + 10, y + height / 2 - 4, (width - 20) * progress, 2, 1);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.shadowBlur = 0;
  ctx.font = labelFont;
  ctx.fillStyle = current ? "#f0c4b8" : "#eef6f4";
  ctx.fillText(label, x + 13, y - 1);
  ctx.font = detailFont;
  ctx.fillStyle = portrait ? "#e0ece9" : "rgba(222,236,234,0.68)";
  ctx.textAlign = "right";
  ctx.fillText(fitText(detail, width - labelWidth - 36), x + width - 13, y - 1);
  ctx.restore();
}

export function drawActiveChallengeHud(ctx, layout, model) {
  const { center, portrait, fitText, roundRect } = layout;
  const { state, color, compact, y, panel } = model;
  if (portrait) {
    drawDrillHud(ctx, layout, {
      text: `${state.label} · ${state.status}`,
      detail: state.detail,
      current: state.failed
    });
    return;
  }
  const width = compact ? 360 : 340;
  const height = 52;
  const x = compact ? center * 2 - width - 16 : 18;
  const progress = Math.max(0, Math.min(1, state.progress / 100));
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = panel.background;
  roundRect(ctx, x, y, width, height, 10);
  ctx.fill();
  ctx.strokeStyle = panel.stroke;
  ctx.lineWidth = 1;
  ctx.shadowBlur = 0;
  roundRect(ctx, x + 0.5, y + 0.5, width - 1, height - 1, 10);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = "600 11px system-ui, sans-serif";
  const title = fitText(`挑战 · ${state.label} · ${state.status}`, width - 28);
  ctx.fillStyle = panel.ink;
  ctx.fillText(title, x + 14, y + 15);
  ctx.font = "600 10px system-ui, sans-serif";
  const detail = fitText(state.detail, width - 28);
  ctx.fillStyle = panel.muted;
  ctx.fillText(detail, x + 14, y + 33);
  ctx.globalAlpha = 0.58;
  ctx.fillStyle = "rgba(46,68,76,0.14)";
  roundRect(ctx, x + 14, y + height - 8, width - 28, 3, 2);
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = color;
  roundRect(ctx, x + 14, y + height - 8, (width - 28) * progress, 3, 2);
  ctx.fill();
  ctx.restore();
}
