// The moon sits in open sky in each composition, including the narrow canyon openings.
const ROOM_PAINTINGS = [
  { file: "gate", moonX: 0.74, moonY: 0.13 },
  { file: "bridge", revision: 2, moonX: 0.64, moonY: 0.12 },
  { file: "springs", moonX: 0.65, moonY: 0.08 },
  { file: "ruins", moonX: 0.57, moonY: 0.11 },
  { file: "switchback", moonX: 0.62, moonY: 0.10 },
  { file: "pass", moonX: 0.51, moonY: 0.12 },
  { file: "wind", moonX: 0.45, moonY: 0.13 },
  { file: "gallery", moonX: 0.52, moonY: 0.27 },
  { file: "echo", moonX: 0.28, moonY: 0.13 },
  { file: "summit", moonX: 0.21, moonY: 0.14 }
];
// Only artwork and transition caches persist. All changing game state comes from the frame.
export function createSceneryRenderer(ctx, {
  W, H, settings, palette, ROOM_ATMOSPHERES, ROOM_LANDMARKS, performanceShadowBlur
}) {
  const roomPaintingCache = new Map();
  let lastSceneryRoom = -1;
  let lastSceneryCamera = 0;
  let outgoingScenery = null;
  let mountainRoom = -1;
  let mountainLayers;

  function requestRoomPainting(index) {
    const scene = ROOM_PAINTINGS[index];
    if (!scene || roomPaintingCache.has(index)) return;
    const image = new Image();
    const entry = { image, readyAt: null };
    roomPaintingCache.set(index, entry);
    image.decoding = "async";
    image.src = `assets/rooms/${scene.file}.jpg` + (scene.revision ? `?v=${scene.revision}` : "");
    image.decode().then(() => {
      entry.readyAt = performance.now();
    }).catch(() => {
      // Keep the playable fallback and allow another attempt on re-entry.
      if (roomPaintingCache.get(index) === entry) roomPaintingCache.delete(index);
    });
  }

  function draw(time, frame) {
    const { started, roomIndex, chapter, prefersReducedMotion } = frame;
    // Apply the motion preference once, including while the illustration is loading.
    const cameraX = prefersReducedMotion ? 0 : frame.cameraX;
    const now = performance.now();
    const ambientTime = prefersReducedMotion ? 0 : time;
    const atmosphere = ROOM_ATMOSPHERES[roomIndex];
    const blendScenery = started && !prefersReducedMotion && !settings.lowPerformance;
    const entered = started && lastSceneryRoom !== roomIndex;
    if (entered) {
      const previous = roomPaintingCache.get(lastSceneryRoom);
      outgoingScenery = blendScenery && previous?.readyAt != null
        ? { image: previous.image, index: lastSceneryRoom, camera: lastSceneryCamera, since: now }
        : null;
      for (const index of roomPaintingCache.keys()) {
        if (Math.abs(index - roomIndex) > 1) roomPaintingCache.delete(index);
      }
      requestRoomPainting(roomIndex);
      requestRoomPainting(roomIndex + 1);
      lastSceneryRoom = roomIndex;
    }
    const entry = started ? roomPaintingCache.get(roomIndex) : null;
    const opacity = entry?.readyAt == null ? 0
      : prefersReducedMotion || settings.lowPerformance ? 1
      : Math.min(1, Math.max(0, (now - entry.readyAt) / 260));
    if (opacity < 1) drawFallbackLandscape(ambientTime, atmosphere, frame, cameraX);
    if (opacity > 0) drawRoomPainting(entry.image, opacity, atmosphere, roomIndex, cameraX);
    if (outgoingScenery) {
      const { image, index, camera, since } = outgoingScenery;
      const t = Math.min(1, (now - since) / 240);
      if (blendScenery && t < 1) drawRoomPainting(image, 1 - t * t * (3 - 2 * t), ROOM_ATMOSPHERES[index], index, camera);
      else outgoingScenery = null;
    }
    lastSceneryCamera = cameraX;
    drawChapterResonance(ambientTime, atmosphere, frame);
    ctx.save();
    ctx.translate(-cameraX * 0.12, 0);
    if (chapter === 3) drawSummitConstellation(ambientTime, atmosphere, frame);
    drawRoomLandmark(ambientTime, atmosphere, frame, 1 - opacity);
    ctx.restore();
    drawChapterWeather(ambientTime, atmosphere, frame);
    return entered;
  }

  function drawRoomPainting(image, opacity, atmosphere, index, camera) {
    // Overscan provides camera travel on both sides, including negative camera X on portrait entry.
    const scale = Math.max(W / image.naturalWidth, H / image.naturalHeight) * 1.08;
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const drift = settings.lowPerformance ? 0 : camera * 0.065;
    const left = Math.max(W - width, Math.min(0, (W - width) / 2 - drift));
    const top = (H - height) / 2;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.drawImage(image, left, top, width, height);
    // A cool wash unifies the plates with the slate foreground and leaves the brightest marks to the route.
    ctx.fillStyle = "rgba(25, 43, 56, 0.17)";
    ctx.fillRect(0, 0, W, H);
    if (index === 5) {
      const haze = ctx.createRadialGradient(left + width * 0.78, top + height * 0.23, 0,
        left + width * 0.78, top + height * 0.23, width * 0.32);
      haze.addColorStop(0, "rgba(175, 144, 151, 0.39)");
      haze.addColorStop(1, "rgba(175, 144, 151, 0)");
      ctx.fillStyle = haze;
      ctx.fillRect(left, top, width, height);
    }
    const scene = ROOM_PAINTINGS[index];
    ctx.translate(left + width * scene.moonX, top + height * scene.moonY);
    ctx.fillStyle = atmosphere.moon;
    ctx.globalAlpha = opacity * (index >= 8 ? 0.78 : 0.38);
    ctx.beginPath();
    ctx.moveTo(3, -10);
    ctx.bezierCurveTo(-12, -6, -11, 10, 3, 11);
    ctx.bezierCurveTo(-5, 8, -5, -5, 3, -10);
    ctx.fill();
    ctx.restore();
  }

  function drawFallbackLandscape(ambientTime, atmosphere, frame, cameraX) {
    const { roomIndex, prefersReducedMotion, chapter } = frame;
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, atmosphere.top);
    gradient.addColorStop(0.55, atmosphere.mid);
    gradient.addColorStop(1, atmosphere.low);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    const horizonGlow = ctx.createRadialGradient(W * 0.72, H * 0.66, 18, W * 0.72, H * 0.66, W * 0.58);
    horizonGlow.addColorStop(0, `${atmosphere.rim}24`);
    horizonGlow.addColorStop(0.46, `${atmosphere.haze}12`);
    horizonGlow.addColorStop(1, `${atmosphere.haze}00`);
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = 0.18;
    const starCount = settings.lowPerformance || prefersReducedMotion ? 16 : 28;
    for (let i = 0; i < starCount; i++) {
      const x = ((i * 137 + roomIndex * 53 - cameraX * 0.06) % W + W) % W;
      const y = (i * 79 + 40) % 210;
      ctx.fillStyle = i % 6 === 0 ? atmosphere.rim : i % 5 === 0 ? atmosphere.haze : "#ecf9ff";
      const size = i % 7 === 0 ? 2 : 1;
      ctx.fillRect(x, y, size, size);
    }
    ctx.restore();

    drawMoon(ambientTime, atmosphere, roomIndex, chapter, cameraX);
    if (!settings.lowPerformance && !prefersReducedMotion) drawSkyRibbons(ambientTime, atmosphere, roomIndex);

    if (mountainRoom !== roomIndex) {
      mountainLayers = buildMountainLayers(frame);
      mountainRoom = roomIndex;
    }
    drawMountainLayer(0, atmosphere.back, atmosphere, cameraX);
    drawMountainLayer(1, atmosphere.midPeak, atmosphere, cameraX);
    ctx.save();
    ctx.translate(-cameraX * 0.12, 0);
    drawChapterLandmarks(ambientTime, atmosphere, roomIndex, chapter);
    ctx.restore();
    if (!settings.lowPerformance) {
      const valleyMist = ctx.createLinearGradient(0, H * 0.40, 0, H * 0.84);
      valleyMist.addColorStop(0, `${atmosphere.haze}00`);
      valleyMist.addColorStop(0.70, `${atmosphere.haze}26`);
      valleyMist.addColorStop(1, `${atmosphere.haze}00`);
      ctx.fillStyle = valleyMist;
      ctx.fillRect(0, H * 0.40, W, H * 0.44);
    }
    drawMountainLayer(2, atmosphere.front, atmosphere, cameraX);
  }

  function drawMoon(ambientTime, atmosphere, roomIndex, moonChapter, cameraX) {
    // Let the moon travel across the chapters instead of pinning every exit
    // against the same bright disc. It starts high on the right and drifts to
    // the left as the climb advances, leaving late-room goals a clear focal area.
    const moonTrack = [0.76, 0.58, 0.34, 0.2];
    const moonHeights = [88, 78, 98, 82];
    const chapterRoomOffset = ((roomIndex % 3) - 1) * 14;
    const moonX = W * moonTrack[moonChapter] + chapterRoomOffset - cameraX * 0.08;
    const moonY = moonHeights[moonChapter] + Math.sin(ambientTime * 0.3) * 2;
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 18, moonX, moonY, 76);
    moonGlow.addColorStop(0, `${atmosphere.moon}2e`);
    moonGlow.addColorStop(1, `${atmosphere.moon}00`);
    ctx.fillStyle = moonGlow;
    ctx.fillRect(moonX - 78, moonY - 78, 156, 156);
    ctx.fillStyle = `${atmosphere.moon}b8`;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `${atmosphere.rim}36`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = `${atmosphere.top}1c`;
    ctx.beginPath();
    ctx.ellipse(moonX + 15, moonY + 11, 14, 8, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(moonX - 9, moonY + 5, 4, 3, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSkyRibbons(time, atmosphere, roomIndex) {
    // Fade both ends into the sky. Bright solid strokes read as route markers.
    const drift = Math.sin(time * 0.06 + roomIndex) * 32;
    ctx.save();
    ctx.translate(drift, 0);
    const mist = ctx.createLinearGradient(70, 0, 710, 0);
    mist.addColorStop(0, `${atmosphere.haze}00`);
    mist.addColorStop(0.52, `${atmosphere.haze}${settings.calmEffects ? "0b" : "14"}`);
    mist.addColorStop(1, `${atmosphere.haze}00`);
    ctx.fillStyle = mist;
    ctx.beginPath();
    ctx.moveTo(40, 112);
    ctx.bezierCurveTo(280, 67, 395, 126, 745, 63);
    ctx.bezierCurveTo(430, 137, 263, 89, 40, 112);
    ctx.fill();
    ctx.restore();
  }

  function drawChapterResonance(time, atmosphere, { roomIndex, activeRouteContract, activeChallenge, flowScore }) {
    const routePulse = activeRouteContract ? 0.35 : 0;
    const challengePulse = activeChallenge ? 0.22 : 0;
    const flowPulse = Math.max(0, Math.min(0.7, flowScore / 380));
    const intensity = Math.max(routePulse, challengePulse, flowPulse);
    if (intensity <= 0.02) return;
    const color = activeRouteContract ? palette.green : flowScore >= 170 ? palette.gold : atmosphere.haze;
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 5 : 12);
    const lineCount = settings.lowPerformance ? 2 : 4;
    for (let i = 0; i < lineCount; i += 1) {
      const y = 34 + i * 22 + Math.sin(time * 0.7 + roomIndex + i) * 5;
      const start = ((time * (18 + i * 4) + i * 90 + roomIndex * 37) % (W + 240)) - 120;
      ctx.globalAlpha = (settings.calmEffects ? 0.035 : 0.055) + intensity * (0.035 + i * 0.006);
      ctx.strokeStyle = i % 2 === 0 ? color : atmosphere.rim;
      ctx.lineWidth = 2 + intensity * 2.2;
      ctx.beginPath();
      ctx.moveTo(start, y);
      ctx.bezierCurveTo(start + 80, y - 18, start + 180, y + 22, start + 290, y - 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawChapterLandmarks(time, atmosphere, roomIndex, act) {
    const drift = (roomIndex % 3) * 24;
    ctx.save();
    ctx.globalAlpha = settings.lowPerformance ? (act === 0 ? 0.12 : 0.09) : (act === 0 ? 0.19 : 0.14);
    ctx.strokeStyle = atmosphere.rim;
    ctx.fillStyle = atmosphere.haze;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (act === 0) {
      const gateX = 126 + drift;
      const gateY = 268;
      ctx.fillRect(gateX, gateY - 80, 13, 96);
      ctx.fillRect(gateX + 88, gateY - 80, 13, 96);
      ctx.fillRect(gateX - 8, gateY - 88, 122, 10);
      ctx.globalAlpha *= 0.72;
      ctx.beginPath();
      ctx.moveTo(gateX + 18, gateY - 78);
      ctx.lineTo(gateX + 50, gateY - 48);
      ctx.lineTo(gateX + 82, gateY - 78);
      ctx.stroke();
      ctx.globalAlpha = settings.lowPerformance ? 0.18 : 0.26;
      ctx.fillStyle = atmosphere.rim;
      [gateX + 27, gateX + 75].forEach((lanternX) => {
        ctx.fillRect(lanternX, gateY - 78, 1.5, 9);
        ctx.beginPath();
        ctx.moveTo(lanternX + 0.75, gateY - 70);
        ctx.lineTo(lanternX + 5, gateY - 64);
        ctx.lineTo(lanternX + 0.75, gateY - 58);
        ctx.lineTo(lanternX - 3.5, gateY - 64);
        ctx.closePath();
        ctx.fill();
      });
      ctx.globalAlpha = settings.lowPerformance ? 0.08 : 0.13;
      ctx.fillStyle = atmosphere.haze;
      for (let i = 0; i < 3; i += 1) {
        const cairnX = 690 + i * 48 - drift;
        const cairnY = 300 - i * 9;
        ctx.fillRect(cairnX - 10, cairnY, 20, 5);
        ctx.fillRect(cairnX - 7, cairnY - 7, 14, 5);
        ctx.fillRect(cairnX - 3, cairnY - 12, 6, 3);
      }
    } else if (act === 1) {
      const bridgeY = 258 - (roomIndex - 3) * 7;
      ctx.fillRect(108, bridgeY, 72, 7);
      ctx.fillRect(238, bridgeY - 18, 82, 7);
      ctx.fillRect(390, bridgeY - 6, 58, 7);
      ctx.fillRect(540, bridgeY - 27, 94, 7);
      ctx.strokeStyle = atmosphere.haze;
      ctx.beginPath();
      ctx.moveTo(176, bridgeY + 2);
      ctx.quadraticCurveTo(208, bridgeY + 32, 242, bridgeY - 15);
      ctx.moveTo(316, bridgeY - 15);
      ctx.quadraticCurveTo(350, bridgeY + 28, 394, bridgeY - 3);
      ctx.moveTo(444, bridgeY - 3);
      ctx.quadraticCurveTo(490, bridgeY + 34, 544, bridgeY - 24);
      ctx.stroke();
      [118, 304, 620].forEach((x, index) => {
        ctx.fillRect(x, bridgeY + 6 - index * 8, 9, 94 + index * 10);
      });
    } else if (act === 2) {
      for (let i = 0; i < 4; i += 1) {
        const poleX = 116 + i * 206 + drift * 0.5;
        const poleY = 222 + (i % 2) * 34;
        ctx.fillRect(poleX, poleY, 4, 114);
        ctx.beginPath();
        ctx.moveTo(poleX + 4, poleY + 8);
        ctx.quadraticCurveTo(poleX + 34 + Math.sin(time * 1.4 + i) * 4, poleY + 15, poleX + 58, poleY + 30);
        ctx.lineTo(poleX + 4, poleY + 38);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha *= 0.6;
      for (let i = 0; i < 7; i += 1) {
        const y = 172 + i * 25;
        const x = 40 + ((i * 137 + roomIndex * 31) % 760);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 34 + (i % 3) * 12, y - 4);
        ctx.stroke();
      }
    } else {
      const domeX = 720 - drift;
      const domeY = 284;
      ctx.beginPath();
      ctx.arc(domeX, domeY, 62, Math.PI, 0);
      ctx.lineTo(domeX + 62, domeY + 18);
      ctx.lineTo(domeX - 62, domeY + 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(domeX - 7, domeY - 112, 14, 130);
      ctx.beginPath();
      ctx.moveTo(domeX, domeY - 134);
      ctx.lineTo(domeX + 16, domeY - 108);
      ctx.lineTo(domeX - 16, domeY - 108);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSummitConstellation(time, atmosphere, { skyProgress: progress, prefersReducedMotion }) {
    const stars = [[118, 154], [184, 122], [250, 166], [326, 110], [392, 148]];
    const segmentProgress = progress * (stars.length - 1);
    const breathe = prefersReducedMotion ? 0 : Math.sin(time * 2.2) * 0.025;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = atmosphere.haze;
    ctx.fillStyle = atmosphere.haze;
    ctx.lineWidth = 1;
    ctx.globalAlpha = settings.lowPerformance ? 0.045 : settings.calmEffects ? 0.06 : 0.08;
    ctx.beginPath();
    stars.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      ctx.fillRect(x - 1, y - 1, 2, 2);
    });
    ctx.stroke();

    if (progress <= 0) {
      ctx.restore();
      return;
    }
    ctx.strokeStyle = atmosphere.rim;
    ctx.fillStyle = atmosphere.rim;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = atmosphere.rim;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 1 : 6);
    ctx.globalAlpha = (settings.calmEffects ? 0.14 : 0.2) + progress * 0.18 + breathe;
    for (let i = 0; i < stars.length - 1; i += 1) {
      const amount = Math.max(0, Math.min(1, segmentProgress - i));
      if (amount <= 0) break;
      const [fromX, fromY] = stars[i];
      const [toX, toY] = stars[i + 1];
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.lineTo(fromX + (toX - fromX) * amount, fromY + (toY - fromY) * amount);
      ctx.stroke();
    }
    stars.forEach(([x, y], index) => {
      const amount = Math.max(0, Math.min(1, progress * stars.length - index));
      if (amount <= 0) return;
      const size = 2 + amount * (index === 3 ? 3 : 2);
      ctx.globalAlpha = (settings.calmEffects ? 0.16 : 0.24) + amount * 0.2 + breathe;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    });
    ctx.restore();
  }

  function drawRoomLandmark(time, atmosphere, frame, opacity) {
    const { roomIndex, gateProgress, relayProgress } = frame;
    const landmark = ROOM_LANDMARKS[roomIndex];
    if (!landmark) return;
    const scale = Number(landmark.scale) || 1;
    ctx.save();
    ctx.translate(W * landmark.x, H * landmark.y);
    ctx.scale(scale, scale);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (opacity > 0) drawLandmarkSilhouette(landmark, time, atmosphere, frame, opacity);
    drawGateLandmarkResponse(landmark.kind, gateProgress, time, frame);
    drawRelayLandmarkResponse(landmark.kind, relayProgress, time, atmosphere, frame);
    ctx.restore();
  }

  function drawLandmarkSilhouette(landmark, time, atmosphere, { roomIndex, prefersReducedMotion }, opacity) {
    const pulse = prefersReducedMotion ? 0 : Math.sin(time * 0.55 + roomIndex) * 0.035;
    ctx.globalAlpha = opacity * ((settings.lowPerformance ? 0.11 : settings.calmEffects ? 0.15 : 0.18) + pulse);
    ctx.strokeStyle = atmosphere.rim;
    ctx.fillStyle = atmosphere.haze;
    ctx.lineWidth = 3;
    ctx.shadowColor = atmosphere.haze;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 2 : 7);

    if (landmark.kind === "gate-steps") {
      ctx.beginPath();
      ctx.moveTo(-82, 54);
      ctx.lineTo(-42, 54);
      ctx.lineTo(-42, 34);
      ctx.lineTo(-4, 34);
      ctx.lineTo(-4, 14);
      ctx.lineTo(35, 14);
      ctx.lineTo(35, -8);
      ctx.lineTo(78, -8);
      ctx.stroke();
      ctx.fillRect(48, -80, 6, 72);
      ctx.fillRect(92, -80, 6, 72);
      ctx.fillRect(42, -84, 62, 6);
    } else if (landmark.kind === "relay-bridge") {
      ctx.beginPath();
      ctx.moveTo(-100, 22);
      ctx.quadraticCurveTo(-48, 76, 0, 12);
      ctx.quadraticCurveTo(50, -46, 104, 10);
      ctx.stroke();
      [-100, 0, 104].forEach((x, index) => {
        const y = index === 1 ? 12 : index === 2 ? 10 : 22;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-8, -8, 16, 16);
        ctx.restore();
      });
    } else if (landmark.kind === "mist-springs") {
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.ellipse(0, 34 - i * 35, 74 - i * 12, 18, 0, Math.PI * 0.08, Math.PI * 0.92);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-58, 52);
      ctx.lineTo(-34, 30);
      ctx.lineTo(-10, 52);
      ctx.lineTo(14, 30);
      ctx.lineTo(38, 52);
      ctx.lineTo(62, 30);
      ctx.stroke();
    } else if (landmark.kind === "triple-link") {
      [-62, 0, 62].forEach((x, index) => {
        ctx.save();
        ctx.translate(x, index === 1 ? -22 : 16);
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-18, -18, 36, 36);
        ctx.restore();
      });
      ctx.beginPath();
      ctx.moveTo(-43, 3);
      ctx.lineTo(-18, -15);
      ctx.moveTo(18, -15);
      ctx.lineTo(43, 3);
      ctx.stroke();
    } else if (landmark.kind === "switchback") {
      ctx.beginPath();
      ctx.moveTo(-92, 66);
      ctx.lineTo(72, 66);
      ctx.lineTo(72, 28);
      ctx.lineTo(-52, 28);
      ctx.lineTo(-52, -10);
      ctx.lineTo(52, -10);
      ctx.lineTo(52, -50);
      ctx.lineTo(-18, -50);
      ctx.stroke();
      [[-92, 66], [72, 28], [-52, -10], [52, -50]].forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (landmark.kind === "broken-gate") {
      ctx.fillRect(-76, -52, 9, 116);
      ctx.fillRect(68, -52, 9, 116);
      ctx.beginPath();
      ctx.moveTo(-72, -50);
      ctx.lineTo(-38, -78);
      ctx.lineTo(-5, -54);
      ctx.moveTo(18, -62);
      ctx.lineTo(42, -80);
      ctx.lineTo(72, -50);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-48, 66);
      ctx.lineTo(-18, 38);
      ctx.lineTo(10, 66);
      ctx.lineTo(38, 38);
      ctx.stroke();
    } else if (landmark.kind === "wind-notch") {
      ctx.beginPath();
      ctx.moveTo(-112, 70);
      ctx.lineTo(-52, -48);
      ctx.lineTo(-18, 18);
      ctx.lineTo(20, -58);
      ctx.lineTo(104, 70);
      ctx.stroke();
      for (let i = 0; i < 3; i += 1) {
        const y = -28 + i * 34;
        ctx.beginPath();
        ctx.moveTo(-18, y);
        ctx.quadraticCurveTo(16, y - 16, 58, y - 2);
        ctx.stroke();
      }
    } else if (landmark.kind === "prism-hall") {
      for (let i = 0; i < 3; i += 1) {
        const size = 34 + i * 28;
        ctx.save();
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-size / 2, -size / 2, size, size);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.moveTo(-112, 0);
      ctx.lineTo(-64, 0);
      ctx.moveTo(64, 0);
      ctx.lineTo(112, 0);
      ctx.stroke();
    } else if (landmark.kind === "echo-rings") {
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(0, 0, 30 + i * 27, Math.PI * 0.18, Math.PI * 1.82);
        ctx.stroke();
      }
      ctx.save();
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-13, -13, 26, 26);
      ctx.restore();
      ctx.fillRect(-2, -104, 4, 28);
    } else if (landmark.kind === "summit-mark") {
      ctx.beginPath();
      ctx.moveTo(-92, 66);
      ctx.lineTo(0, -74);
      ctx.lineTo(92, 66);
      ctx.moveTo(-46, -4);
      ctx.lineTo(-18, -30);
      ctx.lineTo(4, -8);
      ctx.lineTo(24, -34);
      ctx.lineTo(52, 4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -74, 12, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 5; i += 1) {
        const angle = -Math.PI * 0.8 + i * Math.PI * 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 22, -74 + Math.sin(angle) * 22);
        ctx.lineTo(Math.cos(angle) * 36, -74 + Math.sin(angle) * 36);
        ctx.stroke();
      }
    }
  }

  function drawProgressiveLandmarkPath(points, progress) {
    if (!Array.isArray(points) || points.length < 2 || progress <= 0) return;
    const segmentProgress = Math.max(0, Math.min(1, progress)) * (points.length - 1);
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 0; i < points.length - 1; i += 1) {
      const amount = Math.max(0, Math.min(1, segmentProgress - i));
      if (amount <= 0) break;
      const [fromX, fromY] = points[i];
      const [toX, toY] = points[i + 1];
      ctx.lineTo(fromX + (toX - fromX) * amount, fromY + (toY - fromY) * amount);
      if (amount < 1) break;
    }
    ctx.stroke();
  }

  function drawGateLandmarkResponse(kind, progress, time, { roomIndex, prefersReducedMotion }) {
    if (progress <= 0) return;
    const breathe = prefersReducedMotion ? 0 : Math.sin(time * 1.8 + roomIndex) * 0.022;
    const paths = {
      "gate-steps": [[-82, 54], [-42, 54], [-42, 34], [-4, 34], [-4, 14], [35, 14], [35, -8], [78, -8]],
      "relay-bridge": [[-100, 22], [-52, 48], [0, 12], [52, -18], [104, 10]],
      "mist-springs": [[-58, 52], [-34, 30], [-10, 52], [14, 30], [38, 52], [62, 30], [34, -2], [0, -36]]
    };
    const path = paths[kind];
    if (!path) return;
    const color = progress >= 1 ? palette.green : palette.cyan;
    ctx.save();
    ctx.globalAlpha = (settings.calmEffects ? 0.18 : 0.28) + progress * 0.2 + breathe;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = settings.calmEffects ? 1.8 : 2.4;
    ctx.shadowColor = color;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 1 : 6);
    drawProgressiveLandmarkPath(path, progress);
    path.forEach(([x, y], index) => {
      const amount = Math.max(0, Math.min(1, progress * path.length - index));
      if (amount <= 0) return;
      const size = 1.8 + amount * 1.8;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    });
    ctx.restore();
  }

  function drawRelayLandmarkResponse(kind, progress, time, atmosphere, { roomIndex, prefersReducedMotion }) {
    if (progress <= 0) return;
    const breathe = prefersReducedMotion ? 0 : Math.sin(time * 2.1 + roomIndex) * 0.025;
    const paths = {
      "triple-link": [[-62, 16], [0, -22], [62, 16]],
      switchback: [[-92, 66], [72, 66], [72, 28], [-52, 28], [-52, -10], [52, -10], [52, -50], [-18, -50]],
      "broken-gate": [[-72, -50], [-38, -78], [-5, -54], [7, -67], [18, -62], [42, -80], [72, -50]]
    };
    const path = paths[kind];
    if (!path) return;
    ctx.save();
    ctx.globalAlpha = (settings.calmEffects ? 0.2 : 0.3) + progress * 0.22 + breathe;
    ctx.strokeStyle = progress >= 1 ? atmosphere.rim : palette.cyan;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = settings.calmEffects ? 2 : 2.5;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = performanceShadowBlur(settings.calmEffects ? 1 : 7);
    drawProgressiveLandmarkPath(path, progress);
    path.forEach(([x, y], index) => {
      const amount = Math.max(0, Math.min(1, progress * path.length - index));
      if (amount <= 0) return;
      const size = 2 + amount * 2;
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    });
    ctx.restore();
  }

  function drawChapterWeather(time, atmosphere, { chapter, roomIndex, prefersReducedMotion }) {
    const count = settings.lowPerformance ? 6 : settings.calmEffects ? 10 : 16;
    const motion = prefersReducedMotion ? 0 : time;
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowBlur = 0;
    for (let i = 0; i < count; i += 1) {
      const seedX = (i * 173 + roomIndex * 67) % (W + 120);
      const seedY = (i * 83 + roomIndex * 31) % 330;
      if (chapter === 0) {
        const y = 72 + ((seedY + motion * (7 + i % 3)) % 250);
        const x = (seedX + Math.sin(motion * 0.45 + i) * 12) % W;
        ctx.globalAlpha = 0.12 + (i % 4) * 0.018;
        ctx.fillStyle = i % 3 === 0 ? atmosphere.rim : atmosphere.haze;
        ctx.fillRect(x, y, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
      } else if (chapter === 1) {
        const x = (seedX + motion * (3 + i % 2)) % (W + 80) - 40;
        const y = 76 + ((seedY + motion * (12 + i % 4)) % 300);
        ctx.globalAlpha = 0.08 + (i % 3) * 0.02;
        ctx.fillStyle = i % 4 === 0 ? atmosphere.rim : "#d8c7ad";
        ctx.fillRect(x, y, 1.5, 2.5);
      } else if (chapter === 2) {
        const x = (seedX + motion * (36 + i % 4 * 5)) % (W + 160) - 80;
        const y = 64 + seedY * 0.82 + Math.sin(motion * 1.2 + i) * 9;
        ctx.globalAlpha = 0.08 + (i % 3) * 0.025;
        ctx.strokeStyle = i % 4 === 0 ? atmosphere.rim : atmosphere.haze;
        ctx.lineWidth = i % 5 === 0 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 18 + (i % 4) * 6, y - 3);
        ctx.stroke();
      } else {
        const x = seedX % W;
        const y = H - ((seedY + motion * (14 + i % 5)) % (H - 48));
        const twinkle = prefersReducedMotion ? 0.12 : 0.1 + Math.sin(time * 1.8 + i) * 0.04;
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = i % 4 === 0 ? atmosphere.rim : atmosphere.moon;
        const size = i % 6 === 0 ? 2 : 1;
        ctx.fillRect(x, y, size, size + 1);
      }
    }
    ctx.restore();
  }

  function buildMountainLayers({ chapter, roomIndex, worldWidth }) {
    const profiles = [
      [0.38, 0.44, 0.60, 0.54, 0.64, 0.81, 0.76, 0.59, 0.49, 0.43, 0.48, 0.37, 0.30, 0.42, 0.56, 0.53, 0.69, 0.82, 0.95, 0.75, 0.72, 0.51],
      [0.24, 0.30, 0.56, 0.58, 0.57, 0.78, 0.80, 0.68, 0.67, 0.40, 0.34, 0.34, 0.45, 0.49, 0.83, 0.86, 0.84, 0.72, 0.73, 0.42, 0.43, 0.30],
      [0.88, 0.78, 0.75, 0.62, 0.57, 0.55, 0.42, 0.24, 0.22, 0.15, 0.21, 0.32, 0.48, 0.74, 0.91, 0.85, 0.80, 0.71, 0.65, 0.61, 0.52, 0.44],
      [0.33, 0.54, 0.48, 0.65, 0.71, 0.63, 0.79, 0.96, 0.85, 0.90, 0.67, 0.74, 0.55, 0.57, 0.44, 0.67, 0.62, 0.81, 0.72, 0.56, 0.61, 0.45]
    ];
    const heights = profiles[chapter];
    return [0, 1, 2].map(depth => {
      const silhouette = new Path2D();
      const faces = new Path2D();
      const snow = new Path2D();
      const trees = new Path2D();
      const points = [];
      const origin = -190;
      const spacing = 45 + depth * 8;
      const extent = W + worldWidth * 0.22 + spacing;
      const valley = H * (0.60 + depth * 0.16);
      const rise = H * (0.43 - depth * 0.016);
      for (let i = 0, x = origin; x <= extent; i++, x += spacing) {
        const index = (i + depth * 7 + roomIndex * 3) % heights.length;
        points.push({ x: x + ((i * 19 + depth * 3) % 23), y: valley - rise * heights[index] });
      }
      silhouette.moveTo(points[0].x, H);
      for (const point of points) silhouette.lineTo(point.x, point.y);
      silhouette.lineTo(points[points.length - 1].x, H);
      silhouette.closePath();

      for (let i = 1; i < points.length - 1; i++) {
        const a = points[i - 1], b = points[i], c = points[i + 1];
        if (b.y < a.y && b.y < c.y) {
          const drop = 23 + (i * 13) % 41;
          faces.moveTo(b.x, b.y);
          faces.lineTo(c.x, c.y);
          faces.lineTo(c.x + 15, c.y + drop * 1.3);
          faces.lineTo(b.x + 12, b.y + drop * 0.45);
          faces.lineTo(b.x + 7, b.y + drop * 0.56);
          faces.closePath();
          if (chapter === 3 || (depth === 0 && b.y < valley - rise * 0.74)) {
            snow.moveTo(a.x * 0.44 + b.x * 0.56, a.y * 0.44 + b.y * 0.56);
            snow.lineTo(b.x, b.y);
            snow.lineTo(b.x * 0.67 + c.x * 0.33, b.y * 0.67 + c.y * 0.33);
            snow.lineTo(b.x + 4, b.y + 5);
            snow.lineTo(b.x - 4, b.y + 13);
            snow.lineTo(b.x - 5, b.y + 8);
            snow.closePath();
          }
        }
        if (chapter === 0 && depth > 0) {
          const count = (i * 7 + depth) % 5;
          for (let tree = 1; tree <= count; tree++) {
            const t = tree / (count + 1);
            const x = a.x + (b.x - a.x) * t;
            const y = a.y + (b.y - a.y) * t;
            const h = (4 + (i * 3 + tree * 7) % 8) * depth;
            trees.moveTo(x, y - h);
            trees.lineTo(x + h * 0.19, y - h * 0.50);
            trees.lineTo(x + h * 0.10, y - h * 0.52);
            trees.lineTo(x + h * 0.29, y - h * 0.16);
            trees.lineTo(x + 1, y - h * 0.22);
            trees.lineTo(x + 1, y + 2);
            trees.lineTo(x - 1, y + 2);
            trees.lineTo(x - 1, y - h * 0.22);
            trees.lineTo(x - h * 0.27, y - h * 0.14);
            trees.lineTo(x - h * 0.10, y - h * 0.51);
            trees.lineTo(x - h * 0.19, y - h * 0.47);
            trees.closePath();
          }
        }
      }
      return { silhouette, faces, snow, trees };
    });
  }

  function drawMountainLayer(depth, color, atmosphere, cameraX) {
    const layer = mountainLayers[depth];
    ctx.save();
    ctx.translate(-cameraX * (0.06 + depth * 0.08), 0);
    ctx.globalAlpha = 0.68 + depth * 0.14;
    ctx.fillStyle = color;
    ctx.fill(layer.silhouette);
    ctx.fill(layer.trees);
    if (!settings.lowPerformance) {
      ctx.globalAlpha = 0.13 + depth * 0.025;
      ctx.fillStyle = atmosphere.top;
      ctx.fill(layer.faces);
      ctx.fillStyle = atmosphere.moon;
      ctx.fill(layer.snow);
    }
    ctx.restore();
  }

  return { draw, requestRoomPainting };
}
