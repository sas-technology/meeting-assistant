"use strict";
const assert = require("node:assert");
const { makeApp } = require("./sandbox");
const app = makeApp();
const cat = (summary, eventType) =>
  app.call(`categorise_(${JSON.stringify({ summary, eventType })})`);

const cases = [
  ["Toddle daily standup", "Learning platforms"],
  ["Gradebook play time", "Learning platforms"],
  ["Weekly 1:1 with Sam", "Leadership & 1:1s"],
  ["Monday Morning Check-In", "Leadership & 1:1s"],
  ["Division THCs x Central IT", "Team meetings"],
  ["Technology & Innovation Full Team Meeting (Monthly)", "Team meetings"],
  ["EdTech Impact Walk Through", "Vendors & external"],
  ["Google Technical Community - Call - Option 1", "Vendors & external"],
  ["AI Hub Hosting/Apps Script", "Projects & builds"],
  ["Attendance Dashboard discussion", "Projects & builds"],
  ["Holiday Party Potluck", "Social"],
  ["Emerging Tech Cafe: Vibe Coding", "PD & training"],
  ["Out of office", "Personal / OOO"],
  ["Team stand-up", "Team meetings"],
  ["Vendor demo with Example Co", "Vendors & external"],
  ["Anything", "Personal / OOO", "outOfOffice"],
];
for (const [title, want, type] of cases)
  assert.strictEqual(cat(title, type), want, title);
assert.strictEqual(cat("Completely unrelated"), null);

// The shipped defaults stay team-wide: no individual, vendor-contact or trip names
const shipped = app.call("JSON.stringify(DEFAULT_RULES)").toLowerCase();
for (const name of [
  "jamie",
  "britta",
  "ruth",
  "andrew",
  "arti",
  "arleen",
  "bryan",
  "fawcett",
  "turi beach",
  "boasberg",
  "trevor noah",
])
  assert.ok(!shipped.includes(name), "default rules must not name " + name);

// Remembered titles win, and also cover titles that start with them
app.call(`saveTitleOverride_("Toddle daily standup", "Social")`);
assert.strictEqual(cat("Toddle daily standup"), "Social");
assert.strictEqual(
  cat("Toddle Daily Standup - extended"),
  "Social",
  "prefix match",
);
assert.strictEqual(
  cat("Toddle daily standups"),
  "Learning platforms",
  "must be a whole-word prefix",
);
app.call(`saveTitleOverride_("Toddle daily standup", null)`);
assert.strictEqual(cat("Toddle daily standup"), "Learning platforms");

assert.strictEqual(
  app.call(
    `myStatus_({ attendees: [{ self: true, responseStatus: "declined" }] })`,
  ),
  "declined",
);
assert.strictEqual(app.call(`myStatus_({})`), "accepted");
console.log("rules ok (" + cases.length + " cases)");
