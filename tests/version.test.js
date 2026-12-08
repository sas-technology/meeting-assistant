"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const pkg = require("../package.json");
const cfg = fs.readFileSync(path.join(__dirname, "../src/Config.js"), "utf8");
const v = (cfg.match(/const APP_VERSION = ["']([^"']+)["']/) || [])[1];
assert.strictEqual(
  v,
  pkg.version,
  "APP_VERSION in Config.js must match package.json (use npm run bump)",
);
assert.ok(
  fs
    .readFileSync(path.join(__dirname, "../CHANGELOG.md"), "utf8")
    .includes("v" + pkg.version),
  "CHANGELOG missing current version",
);
console.log("version ok v" + v);
