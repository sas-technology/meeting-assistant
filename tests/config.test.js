"use strict";
const assert = require("node:assert");
const { makeApp } = require("./sandbox");

// Defaults: unique colours, every rule points at a real category
let app = makeApp();
const d = app.call("config_()");
assert.strictEqual(d.source, "defaults");
const ids = Object.values(d.categories).map((c) => c.colorId);
assert.strictEqual(new Set(ids).size, ids.length, "duplicate colour");
assert.deepStrictEqual(d.warnings, []);

// Bad rows are reported, never thrown
const bad = app.call(
  `buildConfig_([["A","Sage"],["B","Pink"]], [["A","x("],["Z","y"],["A","ok"]], "sheet")`,
);
assert.deepStrictEqual(Object.keys(bad.categories), ["A"]);
assert.strictEqual(bad.rules.length, 2, "broken pattern kept as plain text");
assert.strictEqual(bad.warnings.length, 3);
assert.ok(
  app.call(
    `buildConfig_([["A","Sage"]], [["A","x("]]).rules[0][1].test("box(es)")`,
  ),
);

// A rules Sheet overrides the defaults (kit's Spreadsheet fake)
app = makeApp({
  props: { rulesSheetId: "sheet-1" },
  sheets: {
    Categories: [
      ["Category", "Colour"],
      ["Admin", "Grape"],
      ["Teaching", "Basil"],
    ],
    Rules: [
      ["Category", "Matches"],
      ["Teaching", "class|lesson"],
      ["Admin", "budget"],
    ],
  },
});
const s = app.call("config_()");
assert.strictEqual(s.source, "sheet");
assert.deepStrictEqual(Object.keys(s.categories), ["Admin", "Teaching"]);
assert.strictEqual(
  app.call(`categorise_({ summary: "Grade 5 lesson" })`),
  "Teaching",
);
assert.strictEqual(
  app.call(`categorise_({ summary: "Budget review" })`),
  "Admin",
);
assert.strictEqual(
  app.call(`categorise_({ summary: "Toddle standup" })`),
  null,
  "defaults no longer apply",
);
assert.ok(app.cache.configRows, "rows cached");

// An empty Categories tab falls back to the defaults, with a warning
app = makeApp({
  props: { rulesSheetId: "sheet-1" },
  sheets: {
    Categories: [["Category", "Colour"]],
    Rules: [["Category", "Matches"]],
  },
});
const e = app.call("config_()");
assert.strictEqual(e.source, "defaults");
assert.ok(e.warnings.some((w) => /empty/.test(w)));
console.log("config ok");
