"use strict";

const fs = require("node:fs");
const path = require("node:path");

// Only the checks discover files. The local server keeps an explicit allowlist.
const directory = path.resolve(__dirname, "../../public/modules");
module.exports = fs.readdirSync(directory, { recursive: true })
  .filter(file => file.endsWith(".mjs"))
  .map(file => "modules/" + file.split(path.sep).join("/"))
  .sort();
