import {
  maps, ROOM_ATMOSPHERES, ROOM_LIGHT_STEPS, ROOM_NAMES, ROOM_GUIDES
} from "../game/room-data.mjs?v=20261213-p346";
import {
  chapterIndexForRoom
} from "../runtime/run-state.mjs?v=20261213-p346";
import {
  TILE, updraftFieldBounds
} from "../game/player-physics.mjs?v=20261213-p346";
import {
  DRIFT_SHARD_AMPLITUDE, driftAxis
} from "../game/obstacles.mjs?v=20261213-p346";
import {
  paintMapMechanic, mapMechanics, paintExitSign
} from "../game/terrain-art.mjs?v=20261213-p346";
import {
  roomExitLandingsData, roomEntrySpawnData
} from "../game/world-model.mjs?v=20261213-p346";

// Practice map projection, zoom and navigation.
export function createMapPreview({
  pauseTerrain, openPanel, roomSelect, game, roomTerrain, dialogs, updateRoomBrief, practicePanel,
  terrainMap, entityArt, notices
}) {
  const terrainViewport = document.getElementById("terrainViewport");
  const terrainPosition = document.getElementById("terrainPosition");
  const terrainZoom = document.getElementById("terrainZoom");
  const terrainExitKey = document.getElementById("terrainExitKey");
  const terrainCampKey = document.getElementById("terrainCampKey");
  terrainZoom.addEventListener("click", (event) => {
    const zoomed = terrainZoom.getAttribute("aria-pressed") !== "true";
    setTerrainZoom(zoomed);
    if (zoomed && event.detail === 0) terrainViewport.focus({ preventScroll: true });
  });
  terrainViewport.addEventListener("scroll", updateTerrainPosition, { passive: true });
  new ResizeObserver(updateTerrainPosition).observe(terrainViewport);
  terrainViewport.addEventListener("keydown", (event) => {
    if (!terrainViewport.classList.contains("zoomed") || event.altKey || event.ctrlKey || event.metaKey) return;
    const step = Math.max(32, Math.round(terrainViewport.clientWidth / 4));
    switch (event.key) {
      case "ArrowLeft": terrainViewport.scrollLeft -= step; break;
      case "ArrowRight": terrainViewport.scrollLeft += step; break;
      case "Home": terrainViewport.scrollLeft = 0; break;
      case "End": terrainViewport.scrollLeft = terrainViewport.scrollWidth; break;
      case "Escape":
        setTerrainZoom(false);
        terrainZoom.focus({ preventScroll: true });
        break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
  });
  pauseTerrain.addEventListener("click", () => {
    openPanel("practice");
    roomSelect.value = String(game.roomIndex);
    const group = roomTerrain.closest(".settings-group");
    group.open = true;
    dialogs.syncDisclosure(group);
    roomTerrain.open = true;
    updateRoomBrief();
    practicePanel.updatePracticeCoach();
    roomTerrain.querySelector("summary").focus({ preventScroll: true });
    roomTerrain.scrollIntoView({ block: "nearest" });
  });
  roomTerrain.addEventListener("toggle", drawRoomTerrainPreview);
  roomTerrain.closest(".settings-group").addEventListener("toggle", drawRoomTerrainPreview);

  function updateTerrainPosition() {
    const width = terrainViewport.scrollWidth;
    const visible = terrainViewport.clientWidth;
    terrainPosition.hidden = !terrainViewport.classList.contains("zoomed") || visible === 0 || width <= visible;
    if (terrainPosition.hidden) return;
    const left = Math.max(0, Math.min(width - visible, terrainViewport.scrollLeft));
    terrainPosition.style.setProperty("--map-left", `${100 * left / width}%`);
    terrainPosition.style.setProperty("--map-width", `${100 * visible / width}%`);
  }

  function setTerrainZoom(zoomed) {
    terrainZoom.setAttribute("aria-pressed", String(zoomed));
    terrainZoom.textContent = zoomed ? "显示全图" : "放大地形";
    terrainViewport.classList.toggle("zoomed", zoomed);
    terrainViewport.tabIndex = zoomed ? 0 : -1;
    if (!zoomed) terrainViewport.scrollLeft = 0;
    updateTerrainPosition();
  }

  function drawRoomTerrainPreview() {
    if (dialogs.mode !== "practice" || !roomTerrain.open
      || !roomTerrain.closest(".settings-group").open) return;
    const index = Number(roomSelect.value);
    const rows = maps[index];
    if (!rows || terrainMap.dataset.room === String(index)) return;
    const pen = terrainMap.getContext("2d");
    if (!pen) return;
    const tile = 16;
    if (terrainViewport.dataset.room !== String(index)) {
      setTerrainZoom(false);
      terrainViewport.dataset.room = String(index);
    }
    terrainViewport.style.setProperty("--detail-width", (rows[0].length * tile) + "px");
    terrainMap.width = rows[0].length * tile;
    terrainMap.height = rows.length * tile;
    pen.scale(tile, tile);
    const atmosphere = ROOM_ATMOSPHERES[index];
    const sky = pen.createLinearGradient(0, 0, 0, rows.length);
    sky.addColorStop(0, `${atmosphere.top}88`);
    sky.addColorStop(1, `${atmosphere.midPeak}33`);
    pen.fillStyle = sky;
    pen.fillRect(0, 0, rows[0].length, rows.length);
    pen.fillStyle = "#b5ebe326";
    rows.forEach((row, y) => [...row].forEach((symbol, x) => {
      if (symbol === "U") {
        const field = updraftFieldBounds({ x: x * TILE, y: y * TILE, w: TILE, h: TILE * 4 });
        pen.fillRect(field.x / TILE, field.y / TILE, field.w / TILE, field.h / TILE);
      } else if (symbol === "K") {
        const travel = DRIFT_SHARD_AMPLITUDE / TILE;
        const dx = driftAxis(y) === "x" ? travel : 0, dy = dx ? 0 : travel;
        pen.save();
        pen.strokeStyle = "#f6adab";
        pen.lineWidth = 0.09;
        pen.setLineDash([0.15, 0.22]);
        pen.beginPath();
        pen.moveTo(x + 0.5 - dx, y + 0.5 - dy);
        pen.lineTo(x + 0.5 + dx, y + 0.5 + dy);
        pen.stroke();
        pen.restore();
      }
    }));
    let summit = false;
    let lumens = 0;
    let camps = 0;
    const mechanics = new Set();
    for (const [y, row] of rows.entries()) {
      for (let x = 0; x < row.length; x++) {
        const symbol = row[x];
        if ("#CED".includes(symbol)) {
          const exposed = rows[y - 1]?.[x] !== symbol;
          if (symbol === "#") {
            pen.fillStyle = "#54727e";
            pen.fillRect(x, y, 1, 1);
            if (exposed) {
              pen.fillStyle = "#c0d8d6";
              pen.fillRect(x, y, 1, 0.14);
            }
          } else {
            mechanics.add(symbol);
            paintMapMechanic(pen, symbol, x + 0.5, y + 0.5, exposed);
          }
        } else if ("^>v<".includes(symbol)) {
          pen.save();
          pen.translate(x + 0.5, y + 0.5);
          pen.rotate("^>v<".indexOf(symbol) * Math.PI / 2);
          pen.fillStyle = "#ec9d86";
          pen.beginPath();
          pen.moveTo(0, -0.46);
          pen.lineTo(0.48, 0.5);
          pen.lineTo(-0.48, 0.5);
          pen.fill();
          pen.restore();
        } else if (Object.hasOwn(mapMechanics, symbol)) {
          mechanics.add(symbol);
          paintMapMechanic(pen, symbol, x + 0.5, y + 0.5);
        } else if (symbol === "P" || symbol === "J") {
          camps++;
          pen.fillStyle = "#9de2bd";
          pen.fillRect(x + 0.18, y - 0.2, 0.15, 1.16);
          pen.fillRect(x + 0.33, y - 0.2, 0.72, 0.48);
        } else if (symbol === "H") {
          summit = true;
          pen.save();
          pen.translate(x + 0.5, y + 0.5);
          pen.beginPath();
          for (let ray = 0; ray < 8; ray++) {
            const angle = ray * Math.PI / 4;
            const radius = ray % 2 === 0 ? 0.88 : 0.24;
            pen.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
          }
          pen.closePath();
          pen.fillStyle = "#ffdf9a";
          pen.fill();
          pen.restore();
        } else if (symbol === "L") {
          lumens++;
          entityArt.paintLumenToken(pen, chapterIndexForRoom(index), x + 0.5, y + 0.5, 1.45);
        }
      }
    }
    for (const shelf of roomExitLandingsData(rows)) {
      pen.save();
      pen.translate(shelf.x + 0.5, shelf.y);
      pen.scale(1 / 25, 1 / 25);
      paintExitSign(pen, chapterIndexForRoom(index));
      pen.restore();
    }
    const crossing = ROOM_LIGHT_STEPS[index];
    if (crossing) {
      mechanics.add("G");
      pen.save();
      pen.strokeStyle = mapMechanics.G[1];
      pen.lineWidth = 0.1;
      pen.setLineDash([0.18, 0.2]);
      pen.beginPath(); pen.moveTo(crossing.ringX + 0.5, crossing.ringY + 0.5);
      pen.lineTo(crossing.x, crossing.y); pen.stroke();
      pen.setLineDash([]); pen.lineWidth = 0.18;
      pen.beginPath(); pen.moveTo(crossing.x, crossing.y); pen.lineTo(crossing.x + crossing.width, crossing.y); pen.stroke();
      pen.restore();
    }
    const legend = document.getElementById("terrainMechanics");
    legend.replaceChildren(...Object.entries(mapMechanics).filter(([symbol]) => mechanics.has(symbol)).map(([symbol, [label]]) => {
      const item = document.createElement("span");
      const icon = document.createElement("canvas");
      icon.width = icon.height = 32;
      icon.setAttribute("aria-hidden", "true");
      const key = icon.getContext("2d");
      key.scale(32, 32);
      paintMapMechanic(key, symbol, 0.5, 0.5);
      item.append(icon, label);
      return item;
    }));
    legend.hidden = mechanics.size === 0;
    const entry = roomEntrySpawnData(rows);
    if (entry) {
      pen.fillStyle = "#d6f3ef";
      pen.beginPath();
      pen.arc(entry.tileX + 0.55, entry.tileY + 0.68, 0.36, 0, Math.PI * 2);
      pen.fill();
    }
    terrainCampKey.hidden = camps === 0;
    notices.setElementText(terrainExitKey, summit ? "✦ 星顶终点" : "向右出房 →");
    terrainMap.setAttribute("aria-label", `R${index + 1} ${ROOM_NAMES[index]}，${lumens} 个微光，${camps} 处检查点。${summit ? "触碰星顶终点" : "从右侧离开房间"}。${ROOM_GUIDES[index]}`);
    if (mechanics.size) terrainMap.setAttribute("aria-label", terrainMap.getAttribute("aria-label") + " 机关：" + [...mechanics].map(symbol => mapMechanics[symbol][0]).join("、") + "。");
    roomTerrain.dataset.lumenChapter = String(chapterIndexForRoom(index));
    terrainMap.dataset.room = String(index);
  }

  return {
    drawRoomTerrainPreview
  };
}
