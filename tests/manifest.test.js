"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const SRC = path.join(__dirname, "../src");
const m = require("../src/appsscript.json");
const code = fs
  .readdirSync(SRC)
  .filter((f) => f.endsWith(".js"))
  .map((f) => fs.readFileSync(path.join(SRC, f), "utf8"))
  .join("\n");
const has = (fn) => new RegExp("function " + fn + "\\b").test(code);

assert.strictEqual(m.runtimeVersion, "V8");
for (const fn of [
  m.addOns.common.homepageTrigger.runFunction,
  m.addOns.calendar.eventOpenTrigger.runFunction,
])
  assert.ok(has(fn), "missing " + fn);
for (const a of m.addOns.common.universalActions || [])
  assert.ok(has(a.runFunction), "menu item points at missing " + a.runFunction);
for (const fn of (
  code.match(
    /setFunctionName\(["']([A-Za-z_]+)["']\)|action_\(["']([A-Za-z_]+)["']/g,
  ) || []
).map((s) => s.match(/["']([^"']+)["']/)[1]))
  assert.ok(has(fn), "button calls missing " + fn);

const logo = (code.match(/const LOGO_URL =\s*["']([^"']+)["']/) || [])[1];
assert.strictEqual(
  m.addOns.common.logoUrl,
  logo,
  "logoUrl differs between manifest and Config.js",
);
assert.strictEqual(
  m.addOns.calendar.currentEventAccess,
  "READ_WRITE",
  "visitor pass needs write access to the open event",
);
assert.ok(
  m.oauthScopes.includes(
    "https://www.googleapis.com/auth/calendar.addons.current.event.write",
  ),
);
assert.ok(
  m.oauthScopes.includes("https://www.googleapis.com/auth/spreadsheets"),
  "rules Sheet",
);
assert.ok(
  m.oauthScopes.includes(
    "https://www.googleapis.com/auth/script.external_request",
  ),
  "weather needs the external request scope",
);
assert.deepStrictEqual(
  m.urlFetchWhitelist,
  ["https://api.open-meteo.com/", "https://geocoding-api.open-meteo.com/"],
  "outside requests are limited to Open-Meteo",
);
assert.ok(
  (m.addOns.common.universalActions || []).some(
    (a) => a.runFunction === "menuSettings",
  ),
  "Settings is in the menu",
);
console.log("manifest ok");
