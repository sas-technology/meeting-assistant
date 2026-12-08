"use strict";
const assert = require("node:assert");
const { makeApp } = require("./sandbox");
const app = makeApp();
const cat = (summary, eventType) =>
  app.call(`categorise_(${JSON.stringify({ summary, eventType })})`);

const cases = [
  ["Toddle daily standup", "Toddle / LMS"],
  ["Gradebook play time", "Toddle / LMS"],
  ["Weekly 1:1 with Jamie", "Leadership & 1:1s"],
  ["OOL Monday Morning Check-In", "Leadership & 1:1s"],
  ["Division THCs x Central IT", "Team & THC"],
  ["Technology & Innovation Full Team Meeting (Monthly)", "Team & THC"],
  ["EdTech Impact Walk Through", "Vendors & external"],
  ["Google Technical Community - Call - Option 1", "Vendors & external"],
  ["AI Hub 2.0 Hosting/Apps Script", "Projects & builds"],
  ["Attendance Dashboard discussion", "Projects & builds"],
  ["Holiday Party Potluck", "Social"],
  ["Emerging Tech Cafe: Vibe Coding", "PD & training"],
  ["Out of office", "Personal / OOO"],
  ["Anything", "Personal / OOO", "outOfOffice"],
];
for (const [title, want, type] of cases)
  assert.strictEqual(cat(title, type), want, title);
assert.strictEqual(cat("Completely unrelated"), null);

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
  "Toddle / LMS",
  "must be a whole-word prefix",
);
app.call(`saveTitleOverride_("Toddle daily standup", null)`);
assert.strictEqual(cat("Toddle daily standup"), "Toddle / LMS");

assert.strictEqual(
  app.call(
    `myStatus_({ attendees: [{ self: true, responseStatus: "declined" }] })`,
  ),
  "declined",
);
assert.strictEqual(app.call(`myStatus_({})`), "accepted");
console.log("rules ok (" + cases.length + " cases)");
