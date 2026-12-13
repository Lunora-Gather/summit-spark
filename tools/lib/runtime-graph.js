"use strict";

const fs = require("node:fs");
const path = require("node:path");
const modules = require("./runtime-modules.js");

const root = path.resolve(__dirname, "../../public");
const read = file => fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");
const entry = "summit-spark.js";

// Walk both the entry's lazy imports and static imports between ES modules.
// A stale nested URL can load two independent copies of a runtime module.
function runtimeGraph(version, load = read) {
  const sources = new Map();
  const visiting = new Set();
  function visit(file) {
    if (visiting.has(file)) throw new Error(`Circular runtime import at ${file}`);
    if (sources.has(file)) return;
    visiting.add(file);
    const source = load(file);
    sources.set(file, source);
    const targets = new Set();
    for (const match of source.matchAll(/(?:\bimport\s*\(\s*|\bfrom\s+|\bimport\s+)["']([^"']+\.mjs)(?:\?v=([^"']+))?["']/g)) {
      const target = path.posix.join(path.posix.dirname(file), match[1]);
      if (!modules.includes(target)) throw new Error(`Unknown import in ${file}: ${target}`);
      if (targets.has(target)) throw new Error(`Duplicate import in ${file}: ${target}`);
      if (match[2] !== version) throw new Error(`Stale import in ${file}: ${match[0]}`);
      targets.add(target);
      visit(target);
    }
    visiting.delete(file);
  }
  visit(entry);
  for (const file of modules) {
    if (!sources.has(file)) throw new Error(`Unreachable runtime module: ${file}`);
  }
  return sources;
}

function runtimeSource() {
  const version = read("index.html").match(/name="build-version" content="([^"]+)"/)[1];
  return [...runtimeGraph(version).values()].join("\n");
}

module.exports = { runtimeGraph, runtimeSource };
