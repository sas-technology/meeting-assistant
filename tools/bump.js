#!/usr/bin/env node
"use strict";
/* npm run bump -- [patch|minor|major] "what changed"
   Bumps package.json, APP_VERSION in src/Config.js and adds a CHANGELOG line. */
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const [part = "patch", ...note] = process.argv.slice(2);
const pkgPath = path.join(root, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
let [maj, min, pat] = pkg.version.split(".").map(Number);
if (part === "major") {
  maj++;
  min = 0;
  pat = 0;
} else if (part === "minor") {
  min++;
  pat = 0;
} else if (part === "patch") {
  pat++;
} else {
  console.error("Use patch, minor or major");
  process.exit(1);
}
const v = `${maj}.${min}.${pat}`;
pkg.version = v;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
const codePath = path.join(root, "src", "Config.js");
fs.writeFileSync(
  codePath,
  fs
    .readFileSync(codePath, "utf8")
    .replace(
      /const APP_VERSION = (["'])[^"']+\1/,
      (m, q) => `const APP_VERSION = ${q}${v}${q}`,
    ),
);
const clPath = path.join(root, "CHANGELOG.md");
const today = new Date().toISOString().slice(0, 10);
const prev = fs.existsSync(clPath)
  ? fs.readFileSync(clPath, "utf8").replace(/^# Changelog\n\n?/, "")
  : "";
fs.writeFileSync(
  clPath,
  `# Changelog\n\n- v${v} · ${today} · ${note.join(" ") || "—"}\n${prev}`,
);
// The docs site's changelog page is the same list, with the page's front matter
const docsPath = path.join(root, "docs", "changelog.md");
if (fs.existsSync(path.dirname(docsPath))) {
  const list = fs.readFileSync(clPath, "utf8").replace(/^# Changelog\n\n?/, "");
  fs.writeFileSync(
    docsPath,
    "---\n---\n\n# Changelog\n\n[Docs home](./)\n\n" + list,
  );
}
console.log("v" + v);
