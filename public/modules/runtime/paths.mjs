import {
  PATH_SAMPLE_INTERVAL, RECENT_PATH_SECONDS, MAX_ROOM_PATH_POINTS
} from "./tuning.mjs?v=20261213-p344";

// Path sampling and checkpoint replay history.
export function createPathRecorder({
  game, player, paths
}) {
  function downsamplePath(path, maxPoints) {
    if (path.length <= maxPoints) return path;
    const step = (path.length - 1) / (maxPoints - 1);
    return Array.from({ length: maxPoints }, (_, i) => path[Math.round(i * step)]);
  }

  function playerPathPoint() {
    return {
      room: game.roomIndex,
      x: player.x + player.w / 2,
      y: player.y + player.h / 2,
      dash: player.dashTimer > 0,
      spark: player.sparkHopTimer > 0,
      over: player.overdrive > 0,
      t: game.roomTime
    };
  }

  function samplePlayerPath(dt) {
    if (player.deadTimer > 0 || game.won) return;
    paths.pathSampleTimer -= dt;
    if (paths.pathSampleTimer > 0) return;
    paths.pathSampleTimer = PATH_SAMPLE_INTERVAL;
    const sample = playerPathPoint();
    for (const point of paths.recentPath) {
      point.age += PATH_SAMPLE_INTERVAL;
    }
    paths.recentPath.push({ ...sample, age: 0 });
    while (paths.recentPath.length > 0 && paths.recentPath[0].age > RECENT_PATH_SECONDS) {
      paths.recentPath.shift();
    }
    const last = paths.roomPath[paths.roomPath.length - 1];
    if (last && (sample.t <= last.t || sample.t - last.t < paths.roomPathSampleInterval)) return;
    paths.roomPath.push(sample);
    if (paths.roomPath.length > MAX_ROOM_PATH_POINTS * 2) {
      // Distribute the bounded trace across the whole attempt, including its start.
      paths.roomPath.splice(0, paths.roomPath.length, ...downsamplePath(paths.roomPath, MAX_ROOM_PATH_POINTS));
      paths.roomPathSampleInterval = Math.max(PATH_SAMPLE_INTERVAL, paths.roomPathSampleInterval) * 2;
    }
  }

  function clearRecentPath() {
    paths.recentPath.length = 0;
    paths.pathSampleTimer = 0;
  }

  function clearRoomPath() {
    paths.roomPath.length = 0;
    paths.roomPathSampleInterval = 0;
    paths.campReplay = null;
  }

  return {
    clearRoomPath, samplePlayerPath, playerPathPoint, downsamplePath, clearRecentPath
  };
}
