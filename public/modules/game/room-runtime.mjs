// Only immutable layout information survives a retry. Mutable entities belong to one attempt.
export function createRoomRuntime({
  maps, ROOM_LIGHT_STEPS, ROWS, VIEW_COLS, TILE, playerWidth, playerHeight,
  roomWorldData, roomEntrySpawnData, roomExitLandingsData,
  obstacles, createCrumbleBlock, isSpike, rockRuns, terrainAbutments
}) {
  const layouts = maps.map((rows, index) => {
    const world = roomWorldData(rows, { tile: TILE, minColumns: VIEW_COLS });
    const entry = roomEntrySpawnData(rows, { tile: TILE, playerWidth, playerHeight });
    if (!world || rows.length !== ROWS) throw new Error(`Room ${index} has invalid world dimensions.`);
    if (!entry) throw new Error(`Room ${index} needs exactly one start or checkpoint.`);
    return { rows, world, spawn: Object.freeze({ x: entry.x, y: entry.y }) };
  });

  function create(index, collected, practiceKnownLumens) {
    const { rows, world, spawn } = layouts[index];
    const cols = world.columns;
    const entities = {
      lumens: [],
      refills: [],
      relays: [],
      updrafts: [],
      prisms: [],
      anchors: [],
      dashGates: [],
      phaseBlocks: [],
      driftShards: [],
      crumble: new Map(),
      checkpoints: [],
      waypoints: [],
      springs: [],
      goal: null,
      start: { ...spawn }
    };
    const tiles = rows.map((row) => row.split(""));

    const spikes = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < cols; x++) {
        const tile = tiles[y][x];
        if (isSpike(tile)) spikes.push({ x, y, tile });
        const cx = x * TILE + TILE / 2;
        const cy = y * TILE + TILE / 2;
        switch (tile) {
          case "S":
            break;
          case "P":
            entities.checkpoints.push({ x: cx, y: cy });
            break;
          case "J":
            entities.waypoints.push({ x: cx, y: cy, pulse: 0 });
            break;
          case "L": {
            const id = `${index}:${x}:${y}`;
            entities.lumens.push({ id, x: cx, y: cy, taken: collected.has(id) || practiceKnownLumens.has(id), bob: Math.random() * 6 });
            break;
          }
          case "R":
            entities.refills.push({ x: cx, y: cy, ready: true, timer: 0, bob: Math.random() * 6 });
            break;
          case "A":
            entities.relays.push({ x: cx, y: cy, ready: true, timer: 0, bob: Math.random() * 6, pulse: 0, awakened: false });
            break;
          case "U":
            entities.updrafts.push({ x: x * TILE, y: y * TILE, w: TILE, h: TILE * 4, bob: Math.random() * 6, pulse: 0 });
            break;
          case "B":
            entities.prisms.push({ x: cx, y: cy, ready: true, timer: 0, bob: Math.random() * 6, pulse: 0 });
            break;
          case "M":
            entities.anchors.push({ x: cx, y: cy, pulse: 0 });
            break;
          case "D":
            entities.dashGates.push({ x: x * TILE, y: y * TILE, w: TILE, h: TILE, broken: false });
            break;
          case "E":
            entities.phaseBlocks.push(obstacles.createPhaseBlock(x, y));
            break;
          case "K":
            entities.driftShards.push(obstacles.createDriftShard(x, y));
            break;
          case "C":
            entities.crumble.set(`${x}:${y}`, createCrumbleBlock(x, y));
            continue;
          case "T":
            entities.springs.push({ x: x * TILE, y: y * TILE + 18, w: TILE, h: 14, pulse: 0, used: false });
            break;
          case "H":
            entities.goal = { x: cx, y: cy };
            break;
          default:
            continue;
        }
        tiles[y][x] = ".";
      }
    }

    const visualGroups = {
      spikes,
      ledges: rockRuns(rows, index),
      abutments: terrainAbutments(rows, index),
      dashGateColumns: dashGateColumns(entities.dashGates),
      phaseRuns: phaseBlockRuns(entities.phaseBlocks, TILE)
    };
    const crossing = ROOM_LIGHT_STEPS[index];
    const lightStep = crossing ? {
      x: crossing.x * TILE, y: crossing.y * TILE, w: crossing.width * TILE, landed: false, litAt: 0,
      ring: entities.relays.find(relay => relay.x === (crossing.ringX + 0.5) * TILE && relay.y === (crossing.ringY + 0.5) * TILE)
    } : null;
    return { tiles, entities, visualGroups, lightStep, exits: roomExitLandingsData(rows), cols, worldWidth: world.width, dynamicTime: 0, crumbleSlipTimer: 0 };
  }

  return { create, entry: index => layouts[index].spawn };
}

function dashGateColumns(gates) {
  const columns = new Map();
  for (const gate of gates) {
    if (!columns.has(gate.x)) columns.set(gate.x, []);
    columns.get(gate.x).push(gate);
  }
  return [...columns.values()].map((column) => column.sort((a, b) => a.y - b.y));
}

function phaseBlockRuns(blockList, tile) {
  const rows = new Map();
  for (const block of blockList) {
    if (!rows.has(block.y)) rows.set(block.y, []);
    rows.get(block.y).push(block);
  }
  const runs = [];
  for (const blocks of rows.values()) {
    blocks.sort((a, b) => a.x - b.x);
    let run = [];
    for (const block of blocks) {
      if (run.length && block.x > run[run.length - 1].x + tile + 1) {
        runs.push(run);
        run = [];
      }
      run.push(block);
    }
    if (run.length) runs.push(run);
  }
  return runs;
}

const visualLists = ["spikes", "ledges", "abutments", "dashGateColumns", "phaseRuns"];
const roomEntityLists = [
  "lumens", "refills", "relays", "updrafts", "prisms", "anchors", "dashGates",
  "phaseBlocks", "driftShards", "checkpoints", "waypoints", "springs"
];

export function validRoomState(room, ROWS, VIEW_COLS) {
  return Boolean(room)
    && Number.isInteger(room.cols)
    && room.cols >= VIEW_COLS
    && Number.isFinite(room.worldWidth)
    && Array.isArray(room.tiles)
    && room.tiles.length === ROWS
    && room.tiles.every((row) => Array.isArray(row) && row.length === room.cols)
    && visualLists.every(key => Array.isArray(room.visualGroups?.[key]))
    && Boolean(room.entities)
    && roomEntityLists.every((key) => Array.isArray(room.entities[key]))
    && room.entities.crumble instanceof Map
    && (room.entities.goal === null || (Number.isFinite(room.entities.goal?.x) && Number.isFinite(room.entities.goal?.y)));
}

// Respawns retain the checkpoint snapshot. A fresh room always replaces it.
export function resetPlayerMotion(player, maxStamina, assisted, {
  facing = 1, jumpBuffer = 0, dashBuffer = 0
} = {}) {
  Object.assign(player, {
    vx: 0,
    vy: 0,
    facing,
    onGround: false,
    wasGrounded: false,
    wallDir: 0,
    wallCoyote: 0,
    wallCoyoteDir: 0,
    overdrive: 0,
    stamina: maxStamina,
    dashes: assisted ? 2 : 1,
    lumenReserve: assisted,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: facing,
    dashDirY: 0,
    ghostTimer: 0,
    coyote: 0,
    jumpBuffer,
    dashBuffer,
    sparkHopTimer: 0,
    sparkHopDirX: facing,
    sparkHopDirY: 0,
    sparkHopVariant: "spark",
    springLaunchTimer: 0,
    wallJumpLock: 0,
    inUpdraft: false,
    deadTimer: 0
  });
}

export function startRoomPlayer(player, roomIndex, spawn, maxStamina, assisted) {
  resetPlayerMotion(player, maxStamina, assisted);
  Object.assign(player, {
    x: spawn.x, y: spawn.y, respawnRoom: roomIndex,
    respawnX: spawn.x, respawnY: spawn.y, respawnRoomTime: 0, respawnLumens: []
  });
}
