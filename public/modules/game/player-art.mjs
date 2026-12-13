// Own only the canvas passes. The runtime decides their order relative to world cues.
export function createPlayerRenderer(ctx, {
  player, ghosts, palette, settings, MOVE_SPEED, DASH_TIME,
  visualRatio, roundRect, performanceShadowBlur, isPortraitViewport, reducedMotion
}) {
  function drawPlayerAura(time) {
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    const dash = visualRatio("dash", 0.24);
    const spark = visualRatio("spark", 0.28);
    const relay = visualRatio("relay", 0.34);
    const prism = visualRatio("prism", 0.42);
    const spring = visualRatio("spring", 0.24);
    const springApex = visualRatio("springApex", 0.34);
    const recharge = visualRatio("recharge", 0.26);
    const recall = visualRatio("recall", 0.34);
    const death = visualRatio("death", 0.28);
    const land = visualRatio("land", 0.18);
    const wall = visualRatio("wall", 0.22);
    const strongest = Math.max(dash, spark, relay, prism, spring, springApex, recall, death, wall);

    if (land > 0) {
      ctx.save();
      ctx.globalAlpha = land * 0.5;
      ctx.fillStyle = "rgba(231,244,247,0.72)";
      ctx.beginPath();
      ctx.ellipse(cx, player.y + player.h + 3, 18 + land * 10, 4 + land * 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (recharge > 0) {
      const expansion = reducedMotion() ? 0 : 1 - recharge;
      const radius = (settings.calmEffects ? 9 : 10) + expansion * (settings.calmEffects ? 7 : 11);
      ctx.save();
      ctx.globalAlpha = recharge * (settings.calmEffects ? 0.34 : 0.5);
      ctx.strokeStyle = palette.cyan;
      ctx.lineWidth = 1.5;
      ctx.shadowColor = palette.cyan;
      ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 2 : 7);
      ctx.beginPath();
      ctx.ellipse(cx, player.y + player.h + 1.5, radius, radius * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha *= 0.72;
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.55, player.y + player.h - 1);
      ctx.lineTo(cx - radius * 0.3, player.y + player.h - 5 - recharge * 2);
      ctx.moveTo(cx + radius * 0.55, player.y + player.h - 1);
      ctx.lineTo(cx + radius * 0.3, player.y + player.h - 5 - recharge * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (springApex > 0) {
      const expansion = reducedMotion() ? 0 : 1 - springApex;
      const radius = 14 + expansion * (settings.calmEffects ? 6 : 10);
      ctx.save();
      ctx.globalAlpha = springApex * (settings.calmEffects ? 0.34 : 0.52);
      ctx.strokeStyle = palette.green;
      ctx.lineWidth = 1.6;
      ctx.shadowColor = palette.green;
      ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 1 : 6);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, Math.PI * 0.08, Math.PI * 0.92);
      ctx.stroke();
      ctx.restore();
    }

    if (strongest <= 0) return;

    const color = prism > 0 ? palette.gold
      : relay > 0 ? palette.cyan
        : spark > 0 ? "#fff0a0"
          : spring > 0 || springApex > 0 || recall > 0 ? palette.green
            : death > 0 ? palette.hot
              : palette.cyan;
    const radius = 17 + strongest * 12;
    ctx.save();
    ctx.globalAlpha = 0.08 + strongest * 0.18;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    if (dash > 0) {
      const dx = player.dashDirX || player.facing;
      const dy = player.dashDirY || 0;
      ctx.globalAlpha = 0.16 + dash * 0.28;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - dx * 32, cy - dy * 32);
      ctx.lineTo(cx - dx * 7, cy - dy * 7);
      ctx.stroke();
    }
    if (wall > 0) {
      const side = player.wallJumpLock > 0 ? -player.facing : player.wallDir || player.wallCoyoteDir || -player.facing;
      ctx.globalAlpha = 0.14 + wall * 0.28;
      ctx.beginPath();
      ctx.moveTo(cx + side * 20, cy - 18);
      ctx.lineTo(cx + side * 28, cy);
      ctx.lineTo(cx + side * 20, cy + 18);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGhosts() {
    for (const ghost of ghosts) {
      const t = Math.max(0, ghost.life / ghost.max);
      const cx = ghost.x + player.w / 2;
      const cy = ghost.y + player.h / 2;
      ctx.save();
      ctx.globalAlpha = ghost.alpha * t * 0.62;
      ctx.translate(cx, cy);
      ctx.scale(1 + (1 - t) * 0.12, 1 + (1 - t) * 0.06);
      ctx.translate(-cx, -cy);
      ctx.fillStyle = "#76b8cc";
      roundRect(ctx, ghost.x + 4, ghost.y + 8, player.w - 8, 14, 3);
      ctx.fill();
      ctx.fillStyle = "#fff0a0";
      ctx.fillRect(ghost.x + 7, ghost.y + 4, 7, 7);
      ctx.restore();
    }
  }

  function drawPlayerStateFrame(x, y, cx, cy, time, state) {
    const dash = state.dashPulse;
    const wall = state.wallPulse;
    const side = state.walling ? player.wallDir : player.facing;
    const accent = state.accent;

    if (dash > 0.06) {
      const dx = player.dashDirX || player.facing;
      const dy = player.dashDirY || 0;
      ctx.save();
      ctx.globalAlpha = Math.min(0.68, 0.18 + dash * 0.52);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.shadowColor = accent;
      ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 5 : 12);
      ctx.beginPath();
      ctx.moveTo(cx - dx * (28 + dash * 12), cy - dy * (28 + dash * 12));
      ctx.lineTo(cx - dx * 7, cy - dy * 7);
      ctx.stroke();
      ctx.globalAlpha = Math.min(0.46, dash * 0.48);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - dx * 38 - dy * 7, cy - dy * 38 + dx * 7);
      ctx.lineTo(cx - dx * 15 - dy * 4, cy - dy * 15 + dx * 4);
      ctx.moveTo(cx - dx * 38 + dy * 7, cy - dy * 38 - dx * 7);
      ctx.lineTo(cx - dx * 15 + dy * 4, cy - dy * 15 - dx * 4);
      ctx.stroke();
      ctx.restore();
    }

    if (state.walling || wall > 0.12) {
      const grip = state.walling ? 1 : wall;
      const wallSide = player.wallDir || player.wallCoyoteDir || side || 1;
      ctx.save();
      ctx.globalAlpha = Math.min(0.72, 0.22 + grip * 0.5);
      ctx.fillStyle = palette.green;
      ctx.shadowColor = palette.green;
      ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 3 : 8);
      const gx = cx + wallSide * 15;
      ctx.fillRect(gx, y + 10, wallSide * 5, 3);
      ctx.fillRect(gx - wallSide * 1, y + 17, wallSide * 4, 3);
      ctx.strokeStyle = "rgba(247,245,240,0.7)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(gx + wallSide * 8, y + 7);
      ctx.lineTo(gx + wallSide * 2, y + 14);
      ctx.lineTo(gx + wallSide * 8, y + 21);
      ctx.stroke();
      ctx.restore();
    }

    if (state.windborne) {
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = palette.cyan;
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      for (let i = -1; i <= 1; i += 1) {
        const sway = reducedMotion() ? 0 : Math.sin(time * 7 + i * 1.8) * 2;
        ctx.beginPath();
        ctx.moveTo(cx + i * 8, y + 35);
        ctx.quadraticCurveTo(cx + i * 8 + sway, y + 25, cx + i * 7 - sway, y + 14);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (!state.airborne && state.run > 0.42) {
      ctx.save();
      ctx.globalAlpha = 0.18 + state.run * 0.16;
      ctx.strokeStyle = "rgba(247,245,240,0.55)";
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      const shift = Math.sin(time * 20) * 2;
      ctx.beginPath();
      ctx.moveTo(x - player.facing * (4 + shift), y + 30);
      ctx.lineTo(x - player.facing * (16 + shift), y + 31);
      ctx.moveTo(x + 6 - player.facing * (2 - shift), y + 31);
      ctx.lineTo(x + 6 - player.facing * (12 - shift), y + 32);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPlayer(time) {
    const x = player.x;
    const y = player.y;
    const cx = x + player.w / 2;
    const cy = y + player.h / 2;
    const run = Math.min(1, Math.abs(player.vx) / MOVE_SPEED);
    const step = Math.sin(time * 16) * run;
    const over = player.overdrive > 0;
    const airborne = !player.wasGrounded && !player.onGround;
    const walling = player.wallDir !== 0 && airborne;
    const windborne = Boolean(player.inUpdraft);
    const dashPulse = Math.max(visualRatio("dash", 0.24), player.dashTimer / DASH_TIME);
    const sparkPulse = visualRatio("spark", 0.28);
    const prismPulse = visualRatio("prism", 0.42);
    const relayPulse = visualRatio("relay", 0.34);
    const springPulse = visualRatio("spring", 0.24);
    const recallPulse = visualRatio("recall", 0.34);
    const landPulse = visualRatio("land", 0.18);
    const wallPulse = Math.max(visualRatio("wall", 0.22), walling ? 0.28 : 0);
    const charged = dashPulse > 0.05 || sparkPulse > 0.05 || prismPulse > 0.05 || relayPulse > 0.05;
    const coat = over ? "#f7c65d" : player.dashes > 0 ? "#2fc7d6" : "#6f8fa8";
    const coatDark = over ? "#9f6a1b" : player.dashes > 0 ? "#146d86" : "#304d63";
    const accent = prismPulse > 0 ? palette.gold
      : relayPulse > 0 ? palette.cyan
        : sparkPulse > 0 ? "#fff0a0"
          : over ? palette.green
            : player.dashes > 0 ? palette.cyan
              : "#9bb4c6";
    const hairColor = "#294657";
    const playerVisualScale = isPortraitViewport() ? 1.38 : 1.09;
    const squashX = 1 + landPulse * 0.16 + dashPulse * 0.08 - springPulse * 0.05;
    const squashY = 1 - landPulse * 0.14 - dashPulse * 0.06 + Math.max(sparkPulse, springPulse) * 0.1 + (windborne ? 0.035 : 0);
    const lean = Math.max(-0.22, Math.min(0.22, player.vx / 980 + dashPulse * player.dashDirX * 0.12 + wallPulse * player.facing * 0.05 + (windborne && !reducedMotion() ? Math.sin(time * 6) * 0.018 : 0)));
    const eyeX = x + 11 + player.facing * 2;

    ctx.save();

    if (over || prismPulse > 0 || recallPulse > 0) {
      const glow = Math.max(prismPulse, recallPulse, over ? 0.18 : 0);
      ctx.globalAlpha = 0.12 + glow * 0.28 + Math.sin(time * 18) * 0.03;
      ctx.strokeStyle = prismPulse > 0 ? palette.gold : recallPulse > 0 ? palette.green : palette.gold;
      ctx.lineWidth = 2;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = performanceShadowBlur(10);
      ctx.beginPath();
      ctx.arc(cx, cy, 19 + glow * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }

    // The contact shadow belongs to the floor, not the character. Keeping it
    // attached while airborne reads as a third black foot at this sprite size.
    if (!airborne) {
      ctx.fillStyle = "rgba(23,49,60,0.1)";
      ctx.beginPath();
      ctx.ellipse(cx, y + player.h + 3.2, 9.5 + run * 1.4 + landPulse * 3, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    drawPlayerStateFrame(x, y, cx, cy, time, {
      dashPulse,
      sparkPulse,
      wallPulse,
      walling,
      windborne,
      airborne,
      run,
      accent
    });

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(lean);
    ctx.translate(0, player.h / 2);
    ctx.scale(playerVisualScale, playerVisualScale);
    ctx.translate(0, -player.h / 2);
    ctx.scale(squashX, squashY);
    ctx.translate(-cx, -cy);

    if (charged) {
      ctx.globalAlpha = 0.12 + Math.max(dashPulse, sparkPulse, relayPulse, prismPulse) * 0.2;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(cx - player.facing * 3, y + 16, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    const outline = "rgba(31, 66, 82, 0.58)";
    const skin = "#f1c7a4";
    const handSkin = "#d6aa8f";
    if (airborne) {
      // Keep the jump pose tucked beneath the coat. Wide, thin toe strokes turn
      // into forked hooks at gameplay scale, so both rounded legs stay compact
      // and let the rear leg recede without drawing a separate shoe shape.
      const riseTuck = Math.max(0, Math.min(1, -player.vy / 420));
      const fallExtend = Math.max(0, Math.min(1, player.vy / 520));
      const leadKneeX = 2.75 + riseTuck * 0.5 - fallExtend * 0.15;
      const leadKneeY = 2.45 + fallExtend * 0.65;
      const leadEndX = 4.25 + riseTuck * 0.55 + fallExtend * 0.2;
      const leadEndY = 5.55 - riseTuck * 0.55 + fallExtend * 1.35;
      const rearKneeX = -2.65 - riseTuck * 0.45 + fallExtend * 0.2;
      const rearKneeY = 1.95 + fallExtend * 0.55;
      const rearEndX = -3.25 - riseTuck * 0.35 + fallExtend * 0.45;
      const rearEndY = 4.45 - riseTuck * 0.8 + fallExtend * 1.45;
      ctx.save();
      ctx.translate(cx, y + 21);
      ctx.scale(player.facing, 1);

      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.save();
      ctx.globalAlpha = 0.76;
      ctx.strokeStyle = "#527f8d";
      ctx.lineWidth = 2.65;
      ctx.beginPath();
      ctx.moveTo(-2.35, 0.25);
      ctx.quadraticCurveTo(rearKneeX, rearKneeY, rearEndX, rearEndY);
      ctx.stroke();
      ctx.restore();

      const leadLegTone = ctx.createLinearGradient(0, 0, 0, 7.5);
      leadLegTone.addColorStop(0, "#6b9aa3");
      leadLegTone.addColorStop(1, "#477988");
      ctx.strokeStyle = leadLegTone;
      ctx.lineWidth = 3.05;
      ctx.beginPath();
      ctx.moveTo(2.35, 0.25);
      ctx.quadraticCurveTo(leadKneeX, leadKneeY, leadEndX, leadEndY);
      ctx.stroke();
      ctx.restore();
    } else {
      const stride = step * 2.2;
      const frontFootX = x + 5 + stride;
      const backFootX = x + 15 - stride;
      const groundedLegTone = ctx.createLinearGradient(0, y + 20, 0, y + 29);
      groundedLegTone.addColorStop(0, "#47798a");
      groundedLegTone.addColorStop(1, "#355f70");
      ctx.strokeStyle = groundedLegTone;
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x + 7.2, y + 20.5);
      ctx.quadraticCurveTo(x + 6.8 + stride * 0.35, y + 24.4, frontFootX, y + 28);
      ctx.moveTo(x + 12.8, y + 20.5);
      ctx.quadraticCurveTo(x + 13.2 - stride * 0.35, y + 24.4, backFootX, y + 28);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(cx - 7.5 * player.facing, y + 11.5);
    ctx.scale(player.facing, 1);
    ctx.fillStyle = "#334f5a";
    roundRect(ctx, -3.7, -0.8, 8, 11.4, 3.2);
    ctx.fill();
    // Two seed-shaped lenses share the brass clasp. The second opens as the reserve fills.
    ctx.fillStyle = player.dashes > 1 ? "#ffe09b" : "#69766e";
    ctx.beginPath();
    ctx.moveTo(-2.9, 4.2);
    if (player.dashes > 1) ctx.quadraticCurveTo(-4.2, -0.5, 1.9, 0);
    else ctx.lineTo(1.9, 2.7);
    ctx.quadraticCurveTo(1.3, 4.8, -2.9, 4.2); ctx.fill();
    ctx.fillStyle = player.dashes > 0 ? "#bcf3e7" : "#526670";
    ctx.beginPath();
    ctx.moveTo(-2.9, 5.5); ctx.quadraticCurveTo(0, 5, 2.1, 6.2);
    ctx.quadraticCurveTo(1.8, 9, -2.3, 9.4); ctx.closePath(); ctx.fill();
    ctx.restore();

    const backArmX = cx - player.facing * 2;
    const backHandX = walling ? cx + player.wallDir * 12 : cx - player.facing * (7 + dashPulse * 2);
    ctx.strokeStyle = coatDark;
    ctx.lineWidth = 2.65;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(backArmX, y + 12);
    ctx.lineTo(backHandX, y + 16 + step);
    ctx.stroke();
    ctx.fillStyle = walling ? palette.green : handSkin;
    ctx.beginPath();
    ctx.arc(backHandX, y + 16 + step, walling ? 1.3 : 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = coat;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 11);
    ctx.quadraticCurveTo(cx, y + 8.5, x + 15, y + 11);
    ctx.lineTo(x + 14.5, y + 22);
    ctx.quadraticCurveTo(cx, y + 24, x + 4.5, y + 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = coatDark;
    ctx.fillRect(x + 5.5, y + 18.5, 8.5, 2);
    ctx.fillStyle = "rgba(255,255,255,0.38)";
    ctx.fillRect(x + 7, y + 11.5, 1.5, 6);

    const frontHandX = cx + player.facing * (8 + dashPulse * 2);
    ctx.strokeStyle = coatDark;
    ctx.lineWidth = 2.55;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx + player.facing * 2, y + 12);
    ctx.lineTo(frontHandX, y + 15 - step * 0.8);
    ctx.stroke();
    ctx.fillStyle = handSkin;
    ctx.beginPath();
    ctx.arc(frontHandX, y + 15 - step * 0.8, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.moveTo(x + 4 - dashPulse * player.facing, y + 5);
    ctx.quadraticCurveTo(x + 10, y + 1.5 - Math.max(sparkPulse, springPulse), x + 16, y + 5);
    ctx.lineTo(x + 16 + player.facing, y + 11);
    ctx.lineTo(x + 11, y + 12.5);
    ctx.lineTo(x + 4, y + 10.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = skin;
    roundRect(ctx, x + 7 + player.facing, y + 5, 8, 8, 3);
    ctx.fill();
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 5.5);
    ctx.lineTo(x + 15.5, y + 4.5);
    ctx.lineTo(x + 13 + player.facing, y + 7.5);
    ctx.lineTo(x + 7, y + 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#1b2533";
    ctx.beginPath();
    ctx.arc(eyeX, y + 9, 1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }
  return { drawPlayerAura, drawGhosts, drawPlayer };
}
