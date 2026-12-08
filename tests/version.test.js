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
// The docs site's changelog page carries the same entries as CHANGELOG.md
const body = (file) =>
  fs
    .readFileSync(path.join(__dirname, "..", file), "utf8")
    .split("\n")
    .filter((l) => l.startsWith("- v"))
    .join("\n");
assert.strictEqual(
  body("docs/changelog.md"),
  body("CHANGELOG.md"),
  "docs/changelog.md out of step with CHANGELOG.md (use npm run bump)",
);
console.log("version ok v" + v);
