const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const port = Number(process.env.PORT || 4173);
const csp = [
  "default-src 'self'",
  "base-uri 'none'",
  "connect-src 'self' https://fra.cloud.appwrite.io",
  "font-src 'self' data:",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "frame-src 'none'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "object-src 'none'",
  "script-src 'self'",
  "script-src-attr 'none'",
  "style-src-elem 'self'",
  "style-src-attr 'unsafe-inline'",
  "worker-src 'none'"
].join("; ");
const types = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8"
};
const publicFiles = new Map([
  ["/assets/abutments.webp", path.join("public", "assets", "abutments.webp")],
  ["/assets/ledges.png", path.join("public", "assets", "ledges.png")],
  ["/assets/terrain/relay-ledges.webp", path.join("public", "assets", "terrain", "relay-ledges.webp")],
  ["/assets/lumens.png", path.join("public", "assets", "lumens.png")],
  ["/assets/moonlit-pass.jpg", path.join("public", "assets", "moonlit-pass.jpg")],
  ["/assets/trail-contours.svg", path.join("public", "assets", "trail-contours.svg")],
  ["/assets/trail-mark.svg", path.join("public", "assets", "trail-mark.svg")],
  ["/index.html", path.join("public", "index.html")],
  ["/summit-spark.css", path.join("public", "summit-spark.css")],
  ["/summit-spark.js", path.join("public", "summit-spark.js")],
  ["/modules/account/account.mjs", path.join("public", "modules", "account", "account.mjs")],
  ["/modules/gameplay/actions.mjs", path.join("public", "modules", "gameplay", "actions.mjs")],
  ["/modules/gameplay/interactions.mjs", path.join("public", "modules", "gameplay", "interactions.mjs")],
  ["/modules/rendering/effects.mjs", path.join("public", "modules", "rendering", "effects.mjs")],
  ["/modules/rendering/entities.mjs", path.join("public", "modules", "rendering", "entities.mjs")],
  ["/modules/rendering/overlays.mjs", path.join("public", "modules", "rendering", "overlays.mjs")],
  ["/modules/rendering/replay.mjs", path.join("public", "modules", "rendering", "replay.mjs")],
  ["/modules/rendering/terrain.mjs", path.join("public", "modules", "rendering", "terrain.mjs")],
  ["/modules/runtime/attempt.mjs", path.join("public", "modules", "runtime", "attempt.mjs")],
  ["/modules/runtime/paths.mjs", path.join("public", "modules", "runtime", "paths.mjs")],
  ["/modules/runtime/run-state.mjs", path.join("public", "modules", "runtime", "run-state.mjs")],
  ["/modules/runtime/scoring.mjs", path.join("public", "modules", "runtime", "scoring.mjs")],
  ["/modules/runtime/tuning.mjs", path.join("public", "modules", "runtime", "tuning.mjs")],
  ["/modules/systems/archive.mjs", path.join("public", "modules", "systems", "archive.mjs")],
  ["/modules/systems/progress.mjs", path.join("public", "modules", "systems", "progress.mjs")],
  ["/modules/systems/save-schema.mjs", path.join("public", "modules", "systems", "save-schema.mjs")],
  ["/modules/training/coaching.mjs", path.join("public", "modules", "training", "coaching.mjs")],
  ["/modules/training/drills.mjs", path.join("public", "modules", "training", "drills.mjs")],
  ["/modules/ui/diagnostics.mjs", path.join("public", "modules", "ui", "diagnostics.mjs")],
  ["/modules/ui/feedback.mjs", path.join("public", "modules", "ui", "feedback.mjs")],
  ["/modules/ui/hud.mjs", path.join("public", "modules", "ui", "hud.mjs")],
  ["/modules/ui/practice.mjs", path.join("public", "modules", "ui", "practice.mjs")],
  ["/modules/ui/summary.mjs", path.join("public", "modules", "ui", "summary.mjs")],
  ["/modules/ui/summit-review.mjs", path.join("public", "modules", "ui", "summit-review.mjs")],
  ["/modules/ui/terrain-map.mjs", path.join("public", "modules", "ui", "terrain-map.mjs")],
  ["/modules/core/format.mjs", path.join("public", "modules", "core", "format.mjs")],
  ["/modules/core/math.mjs", path.join("public", "modules", "core", "math.mjs")],
  ["/modules/game/room-data.mjs", path.join("public", "modules", "game", "room-data.mjs")],
  ["/modules/game/scenery.mjs", path.join("public", "modules", "game", "scenery.mjs")],
  ["/modules/game/obstacles.mjs", path.join("public", "modules", "game", "obstacles.mjs")],
  ["/modules/game/player-art.mjs", path.join("public", "modules", "game", "player-art.mjs")],
  ["/modules/game/player-physics.mjs", path.join("public", "modules", "game", "player-physics.mjs")],
  ["/modules/game/terrain-art.mjs", path.join("public", "modules", "game", "terrain-art.mjs")],
  ["/modules/game/world-model.mjs", path.join("public", "modules", "game", "world-model.mjs")],
  ["/modules/game/effect-budget.mjs", path.join("public", "modules", "game", "effect-budget.mjs")],
  ["/modules/game/landmark-progress.mjs", path.join("public", "modules", "game", "landmark-progress.mjs")],
  ["/modules/game/audio-cues.mjs", path.join("public", "modules", "game", "audio-cues.mjs")],
  ["/modules/game/lumen-progress.mjs", path.join("public", "modules", "game", "lumen-progress.mjs")],
  ["/modules/systems/storage.mjs", path.join("public", "modules", "systems", "storage.mjs")],
  ["/modules/systems/cloud-save.mjs", path.join("public", "modules", "systems", "cloud-save.mjs")],
  ["/modules/game/room-runtime.mjs", path.join("public", "modules", "game", "room-runtime.mjs")],
  ["/modules/systems/controls.mjs", path.join("public", "modules", "systems", "controls.mjs")],
  ["/modules/systems/lifecycle.mjs", path.join("public", "modules", "systems", "lifecycle.mjs")],
  ["/modules/systems/audio.mjs", path.join("public", "modules", "systems", "audio.mjs")],
  ["/modules/systems/input.mjs", path.join("public", "modules", "systems", "input.mjs")],
  ["/modules/training/state.mjs", path.join("public", "modules", "training", "state.mjs")],
  ["/modules/training/replay.mjs", path.join("public", "modules", "training", "replay.mjs")],
  ["/modules/ui/dialogs.mjs", path.join("public", "modules", "ui", "dialogs.mjs")],
  ["/modules/ui/training-hud.mjs", path.join("public", "modules", "ui", "training-hud.mjs")],
  ["/modules/ui/presentation.mjs", path.join("public", "modules", "ui", "presentation.mjs")],
  ["/vendor/appwrite-26.2.0.js", path.join("public", "vendor", "appwrite-26.2.0.js")],
  ["/vendor/APPWRITE-LICENSE", path.join("public", "vendor", "APPWRITE-LICENSE")]
]);
for (const room of ["gate", "bridge", "springs", "ruins", "switchback", "pass", "wind", "gallery", "echo", "summit"]) {
  const file = `${room}.jpg`;
  publicFiles.set(`/assets/rooms/${file}`, path.join("public", "assets", "rooms", file));
}
for (const material of ["moss", "sandstone", "basalt", "glacier"]) {
  const file = `${material}.jpg`;
  publicFiles.set(`/assets/terrain/${file}`, path.join("public", "assets", "terrain", file));
}
const securityHeaders = {
  "cache-control": "no-store",
  "content-security-policy": csp,
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-origin",
  "permissions-policy": "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY"
};

function respond(res, status, body, extraHeaders = {}) {
  res.writeHead(status, { ...securityHeaders, ...extraHeaders });
  if (body !== null) res.end(body);
  else res.end();
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    respond(res, 405, "Method not allowed", { allow: "GET, HEAD" });
    return;
  }

  let requested;
  try {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    requested = decodeURIComponent(url.pathname);
  } catch {
    respond(res, 400, "Bad request");
    return;
  }
  if (requested === "/") requested = "/index.html";
  const relative = publicFiles.get(requested);
  if (!relative) {
    respond(res, 404, "Not found");
    return;
  }
  const file = path.join(root, relative);

  fs.readFile(file, (error, data) => {
    if (error) {
      respond(res, 404, "Not found");
      return;
    }
    respond(
      res,
      200,
      req.method === "HEAD" ? null : data,
      { "content-type": types[path.extname(file)] || "text/plain; charset=utf-8" }
    );
  });
});

if (require.main === module) {
  server.listen(port, "127.0.0.1", () => {
    console.log(`山巅微光: http://127.0.0.1:${server.address().port}/`);
  });
}

module.exports = server;
