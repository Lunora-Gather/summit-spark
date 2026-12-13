import {
  TILE, spikeVariantAt, spikeProfile
} from "../game/player-physics.mjs?v=20261213-p346";
import {
  W, palette
} from "../runtime/tuning.mjs?v=20261213-p346";
import {
  CHAPTER_SURFACE_KINDS
} from "../game/room-data.mjs?v=20261213-p346";
import {
  chapterIndexForRoom
} from "../runtime/run-state.mjs?v=20261213-p346";
import {
  rockMaterials, paintLandmarkLedge, paintLedge, applyTerrainLight, paintSpikes, iceVariants,
  paintFracturedIce, paintIceStress
} from "../game/terrain-art.mjs?v=20261213-p346";
import {
  CRUMBLE_RIPPLE_DELAY, CRUMBLE_BREAK_TIME
} from "../game/obstacles.mjs?v=20261213-p346";

// Static terrain caches and dynamic obstacle layers.
export function createTerrainArt({
  game, view, settings, ctx, entityArt, canvas, roundRect
}) {
  const terrainImages = new Map();
  let ledgeSprites = new WeakMap();
  const spikeSprites = new Map();
  const cachedCrumbleTiles = new Map();

  function drawHazardFields(time) {
    for (const { x, y, tile } of game.room.visualGroups.spikes) {
      if ((x + 1) * TILE < game.cameraX || x * TILE > game.cameraX + W) continue;
      drawHazardField(x * TILE, y * TILE, tile, time, x + y * 0.7);
    }
  }

  function drawHazardField(x, y, dir, time, phase) {
    const pulse = view.prefersReducedMotion || settings.calmEffects ? 0.5 : 0.5 + Math.sin(time * 5.6 + phase) * 0.5;
    ctx.save();
    ctx.translate(x + TILE / 2, y + TILE / 2);
    if (dir === "v") ctx.rotate(Math.PI);
    if (dir === "<") ctx.rotate(-Math.PI / 2);
    if (dir === ">") ctx.rotate(Math.PI / 2);
    ctx.translate(-TILE / 2, -TILE / 2);
    // Warm reflected light hugs the base; the sharp silhouette marks the dangerous edge.
    entityArt.drawLightPool(TILE / 2, TILE - 3, TILE * .58, TILE * .52, "#de6d6a", .20 + pulse * .08);
    ctx.restore();
  }

  function requestTerrainMaterial(index) {
    const kind = CHAPTER_SURFACE_KINDS[chapterIndexForRoom(index)];
    const urls = ["assets/ledges.png", "assets/abutments.webp", `assets/terrain/${rockMaterials[kind].file}.jpg`];
    if (index === 1) urls.push("assets/terrain/relay-ledges.webp");
    for (const url of urls) {
      if (terrainImages.has(url)) continue;
      const image = new Image();
      terrainImages.set(url, null);
      image.decoding = "async";
      image.src = url;
      image.decode().then(() => terrainImages.set(url, image)).catch(() => terrainImages.delete(url));
    }
  }

  function createSpriteSurface(width = TILE, height = TILE) {
    const scale = canvas.width / W;
    const sprite = document.createElement("canvas");
    sprite.width = Math.round(width * scale);
    sprite.height = Math.round(height * scale);
    const surface = sprite.getContext("2d");
    surface.setTransform(sprite.width / width, 0, 0, sprite.height / height, 0, 0);
    return { sprite, surface };
  }

  function drawTiles() {
    const chapter = chapterIndexForRoom(game.roomIndex);
    const kind = CHAPTER_SURFACE_KINDS[chapter];
    const material = terrainImages.get(`assets/terrain/${rockMaterials[kind].file}.jpg`) || null;
    const sheet = terrainImages.get("assets/ledges.png");
    const relaySheet = terrainImages.get("assets/terrain/relay-ledges.webp");
    for (const run of game.room.visualGroups.ledges) {
      const left = run.x * TILE, width = run.length * TILE;
      if (left + width < game.cameraX || left > game.cameraX + W) continue;
      const landmark = run.relayFace !== undefined ? relaySheet : run.frame !== undefined && sheet;
      const image = landmark || material;
      let cached = ledgeSprites.get(run);
      if (!cached || cached.image !== image) {
        const { sprite, surface } = createSpriteSurface(width, TILE + 18);
        surface.translate(0, 6);
        if (landmark) paintLandmarkLedge(surface, run, TILE, image);
        else paintLedge(surface, run, TILE, rockMaterials[kind], game.roomIndex, image);
        applyTerrainLight(surface, width, TILE, game.roomIndex, run);
        cached = { image, sprite };
        ledgeSprites.set(run, cached);
      }
      ctx.drawImage(cached.sprite, left, run.y * TILE - 6, width, TILE + 18);
    }
    for (const { x, y } of game.room.entities.crumble.values()) {
      if (game.room.tiles[y][x] === "C" && (x + 1) * TILE >= game.cameraX && x * TILE <= game.cameraX + W) {
        drawCrumblePlatform(x * TILE, y * TILE, x, y);
      }
    }
    for (const { x, y, tile } of game.room.visualGroups.spikes) {
      if ((x + 1) * TILE >= game.cameraX && x * TILE <= game.cameraX + W) drawSpike(x, y, tile, chapter);
    }
  }

  function drawSpike(x, y, tile, chapter) {
    const variant = spikeVariantAt(x, y);
    const key = game.roomIndex * 3 + variant;
    let sprite = spikeSprites.get(key);
    if (!sprite) {
      const buffer = createSpriteSurface();
      paintSpikes(buffer.surface, chapter, spikeProfile(chapter, variant));
      applyTerrainLight(buffer.surface, TILE, TILE, game.roomIndex);
      sprite = buffer.sprite;
      spikeSprites.set(key, sprite);
    }
    ctx.save();
    ctx.translate((x + 0.5) * TILE, (y + 0.5) * TILE);
    if (tile === "v") ctx.rotate(Math.PI);
    if (tile === "<") ctx.rotate(-Math.PI / 2);
    if (tile === ">") ctx.rotate(Math.PI / 2);
    ctx.drawImage(sprite, -TILE / 2, -TILE / 2, TILE, TILE);
    ctx.restore();
  }

  function crumbleTileSprite(variant, left, right) {
    const key = (game.roomIndex * iceVariants + variant) * 4 + Number(left) * 2 + Number(right);
    if (cachedCrumbleTiles.has(key)) return cachedCrumbleTiles.get(key);
    const { sprite, surface } = createSpriteSurface();
    paintFracturedIce(surface, variant, left, right);
    applyTerrainLight(surface, TILE, TILE, game.roomIndex);
    cachedCrumbleTiles.set(key, sprite);
    return sprite;
  }

  function drawCrumblePlatform(x, y, gx, gy) {
    const row = game.room.tiles[gy];
    const variant = (gx + gy * 2 + game.roomIndex) % iceVariants;
    const sprite = crumbleTileSprite(variant, row[gx - 1] === "C", row[gx + 1] === "C");
    ctx.drawImage(sprite, x, y, TILE, TILE);
    const block = game.room.entities.crumble.get(`${gx}:${gy}`);
    const queued = block?.rippleDelay > 0
      ? 1 - block.rippleDelay / Math.max(block.rippleDelayMax, CRUMBLE_RIPPLE_DELAY)
      : 0;
    const fracture = block?.timer > 0 && block.rippleDelay <= 0 ? 1 - block.timer / CRUMBLE_BREAK_TIME : 0;
    if (queued <= 0 && fracture <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    paintIceStress(ctx, variant, queued, fracture, block.rippleDirection);
    ctx.restore();
  }

  function drawObstacleArchitecture(time) {
    const motionTime = view.prefersReducedMotion ? 0 : time;
    drawDashGateFrames(motionTime);
    drawPhaseRails(motionTime);
  }

  function drawDashGateFrames(time) {
    for (const column of game.room.visualGroups.dashGateColumns) {
      if (!column.length) continue;
      const left = column[0].x;
      const top = column[0].y;
      const bottom = column[column.length - 1].y + TILE;
      const intact = column.some((gate) => !gate.broken);
      const pulse = view.prefersReducedMotion ? 0 : Math.sin(time * 2.7 + left * 0.01) * 0.04;
      ctx.save();
      ctx.globalAlpha = intact ? 0.42 + pulse : 0.11;
      ctx.strokeStyle = "#d4b482";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const edge of [left-2, left+TILE+2]) {
        ctx.moveTo(edge, top-2); ctx.lineTo(edge, bottom+2);
      }
      ctx.moveTo(left-4,top-2); ctx.lineTo(left+TILE+4,top-2);
      ctx.moveTo(left-4,bottom+2); ctx.lineTo(left+TILE+4,bottom+2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPhaseRails(time) {
    for (const run of game.room.visualGroups.phaseRuns) {
      const left = run[0].x;
      const top = run[0].y;
      const width = run[run.length - 1].x + TILE - left;
      const active = run.some((block) => block.active);
      const warning = run.some((block) => block.warning);
      const pulse = warning && !view.prefersReducedMotion ? Math.sin(time * 18) * 0.08 : 0;
      ctx.save();
      ctx.globalAlpha = (active ? 0.24 : 0.11) + pulse;
      ctx.fillStyle = "rgba(71,112,126,0.52)";
      ctx.strokeStyle = active ? palette.cyan : "rgba(159,205,215,0.54)";
      ctx.lineWidth = 1.2;
      roundRect(ctx, left - 5, top + 8, width + 10, TILE - 16, 7);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha *= 0.85;
      ctx.beginPath();
      ctx.moveTo(left + 6, top + TILE / 2);
      ctx.lineTo(left + width - 6, top + TILE / 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function clearSprites() {
    ledgeSprites = new WeakMap();
    spikeSprites.clear();
    cachedCrumbleTiles.clear();
  }

  return {
    requestTerrainMaterial, terrainImages, drawHazardFields, drawObstacleArchitecture, drawTiles,
    clearSprites
  };
}
