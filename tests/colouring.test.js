"use strict";
const assert = require("node:assert");
const { makeApp, ev } = require("./sandbox");

const events = [
  ev("a", "Toddle daily standup"),
  ev("b", "Budget review", { colorId: "4" }), // already coloured
  ev("c", "Something unknown"),
  ev("d", "Team meeting", {
    attendees: [{ self: true, responseStatus: "declined" }],
  }),
  ev("e1", "Weekly Jamie check in", { recurringEventId: "s1" }),
  ev("e2", "Weekly Jamie check in", { recurringEventId: "s1" }),
  ev("s1", "Weekly Jamie check in", { recurrence: ["RRULE:FREQ=WEEKLY"] }),
  ev("w", "Office", { eventType: "workingLocation" }),
];

// Fill-in mode: only uncoloured; declined → Graphite; a series is patched once at the master
let app = makeApp({ events });
let r = app.call(`colourEvents_(${JSON.stringify(events)}, false)`);
const patched = Object.fromEntries(
  app.cal.state.patches.map((p) => [p.id, p.body.colorId]),
);
assert.strictEqual(patched.a, "11", "Toddle → Tomato");
assert.strictEqual(patched.b, undefined, "existing colour kept");
assert.strictEqual(patched.d, "8", "declined → Graphite");
assert.strictEqual(patched.s1, "9", "series master → Blueberry");
assert.ok(
  !("e1" in patched) && !("e2" in patched),
  "instances not patched one by one",
);
assert.ok(!("w" in patched), "working location ignored");
assert.deepStrictEqual(r.unmatched, ["Something unknown"]);
assert.ok(
  app.cal.state.patches.every((p) => p.opts.sendUpdates === "none"),
  "never notifies guests",
);

// Overwrite mode recolours existing colours too
app = makeApp({ events });
app.call(`colourEvents_(${JSON.stringify(events)}, true)`);
assert.ok(
  app.cal.state.patches.some((p) => p.id === "b" && p.body.colorId === "9"),
  "Budget → Leadership",
);

// Incremental: first run is a full sync and stores a token; next run only sees what changed
app = makeApp({ events });
app.call("colourNewEvents()");
assert.ok(app.props.syncToken, "token stored");
const before = app.cal.state.patches.length;
app.cal.touch("c", { summary: "Toddle gradebook check" });
r = app.call("colourNewEvents()");
assert.ok(
  r.scanned < 8,
  "incremental run looked at " +
    r.scanned +
    " of 8 events (its own colour changes plus the edit)",
);
assert.strictEqual(r.changed, 1, "only the edited event is coloured");
assert.strictEqual(app.cal.store.c.colorId, "11");
assert.ok(app.cal.state.patches.length > before);

// Expired token → silently does a full sync again
app.cal.state.expireToken = true;
r = app.call("colourNewEvents()");
assert.ok(r, "recovered from an expired sync token");
assert.ok(app.props.syncToken);

// Busy lock → skips quietly
app = makeApp({ events });
app.lockState.held = true;
assert.strictEqual(app.call("colourNewEvents()"), null);

// Triggers: install / remove only our own
app = makeApp();
app.call("installTriggers()");
assert.strictEqual(app.triggers.length, 2);
assert.strictEqual(app.call("automationOn_()"), true);
app.call("removeTriggers()");
assert.strictEqual(app.triggers.length, 0);

// School year starts 1 July
assert.strictEqual(
  app.call(`schoolYearStart_(new Date("2027-03-01T00:00:00Z")).toISOString()`),
  "2026-06-30T16:00:00.000Z",
);
console.log("colouring ok");

// Recolour in steps (add-ons can't run it in the background): pages until there's no next token
{
  const { makeApp, ev } = require("./sandbox");
  const app = makeApp({
    events: [
      ev("p1", "Toddle standup", {
        start: { dateTime: "2099-01-01T09:00:00+08:00" },
      }),
    ],
  });
  const step = app.call(`recolourStep_("")`);
  assert.strictEqual(step.changed, 1);
  assert.strictEqual(step.next, "");
  // menu + Start/Continue cards build, and old one-off triggers get cleaned up
  app.triggers.push({ getHandlerFunction: () => "recolourJob" });
  app.call("menuRecolour()");
  assert.strictEqual(
    app.triggers.length,
    0,
    "leftover recolourJob trigger removed",
  );
  app.call(
    `handleRecolourStep({ parameters: { token: "", scanned: "0", changed: "0", unmatched: "0" } })`,
  );
  assert.ok(app.props.lastRun, "last run recorded when finished");
}
console.log("recolour steps ok");
