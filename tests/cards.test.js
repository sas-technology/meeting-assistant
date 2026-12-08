"use strict";
const assert = require("node:assert");
const { makeApp, ev } = require("./sandbox");

const guest = (email, extra) =>
  Object.assign({ email, responseStatus: "accepted" }, extra);
const me = { email: "me@example.org", self: true, responseStatus: "accepted" };

// Today: overlaps counted once, back-to-backs, declined and "free" left out
const PASS = { VISITOR_PASS_EMAIL: "passes@example.org" };
let app = makeApp();
const load = app.call(
  `summariseLoad_(${JSON.stringify([
    ev("1", "A", {
      start: { dateTime: "2026-12-10T09:00:00+08:00" },
      end: { dateTime: "2026-12-10T10:00:00+08:00" },
    }),
    ev("2", "B", {
      start: { dateTime: "2026-12-10T09:30:00+08:00" },
      end: { dateTime: "2026-12-10T10:30:00+08:00" },
    }),
    ev("3", "C", {
      start: { dateTime: "2026-12-10T10:30:00+08:00" },
      end: { dateTime: "2026-12-10T11:00:00+08:00" },
    }),
    ev("4", "Declined", {
      attendees: [{ self: true, responseStatus: "declined" }],
    }),
    ev("5", "Free", { transparency: "transparent" }),
  ])}, Date.parse("2026-12-10T09:45:00+08:00"))`,
);
assert.strictEqual(load.count, 3);
assert.strictEqual(load.minutes, 120);
assert.strictEqual(load.backToBack, 2);
assert.strictEqual(load.next.summary, "C");

// Event card: attendees first (only when someone else is invited), visitor pass flagged for outside guests
const e1 = ev("x", "Vendor demo", {
  attendees: [me, guest("rep@example.com", { organizer: true })],
});
app = makeApp({ events: [e1], props: PASS });
app.call(`buildEventCard_(${JSON.stringify(e1)})`);
const headers = app.cards.headers();
assert.ok(
  headers[0].startsWith("KEY ATTENDEES"),
  "attendees first: " + headers.join(", "),
);
assert.ok(headers.includes("CAMPUS ACCESS"));
assert.ok(
  app.cards.texts().some((t) => /1 outside guest · no visitor pass/.test(t)),
  "flags missing pass",
);

// Just you: no attendees section
const e2 = ev("y", "Planning", { attendees: [me] });
app = makeApp({ events: [e2], props: PASS });
app.call(`buildEventCard_(${JSON.stringify(e2)})`);
assert.ok(!app.cards.headers().some((h) => /KEY ATTENDEES/.test(h)));

// Pass already added: shown as requested, Proxyclick not listed as a person
const e3 = ev("z", "Visit", {
  attendees: [me, guest("guest@example.com"), guest("passes@example.org")],
});
app = makeApp({ events: [e3], props: PASS });
app.call(`buildEventCard_(${JSON.stringify(e3)})`);
assert.ok(app.cards.texts().some((t) => /Visitor pass requested/.test(t)));
assert.ok(
  !app.cards.texts().some((t) => /proxyclick/.test(t) && /<b>/.test(t)),
  "Proxyclick isn't a key attendee",
);

// The button adds exactly the configured address to the open event
app = makeApp({ props: PASS });
app.call("handleAddVisitorPass()");
const add = app.cards.log.find((l) => l.call === "addAttendees");
assert.deepStrictEqual(JSON.parse(JSON.stringify(add.args[0])), [
  "passes@example.org",
]);

// Not set up: says how, instead of a broken button
app = makeApp();
app.call(`buildEventCard_(${JSON.stringify(e1)})`);
assert.ok(app.cards.texts().some((t) => /Visitor pass not set up/.test(t)));
assert.ok(
  !app.cards.log.some(
    (l) => l.call === "setText" && l.args[0] === "Add visitor pass",
  ),
);

// Unsaved event still offers the visitor pass
app = makeApp({ props: PASS });
app.call(`onCalendarEventOpen({ calendar: { attendees: [] } })`);
assert.ok(app.cards.headers().includes("CAMPUS ACCESS"));

// Homepage, About and Rules cards build without errors
app = makeApp({
  events: [
    ev("u", "Uncoloured thing", {
      start: { dateTime: "2099-01-01T09:00:00+08:00" },
      end: { dateTime: "2099-01-01T10:00:00+08:00" },
    }),
  ],
});
app.call("onHomepage()");
app.call("buildAboutCard_()");
app.call("buildRulesCard_()");
assert.ok(app.cards.texts().some((t) => /Built-in defaults/.test(t)));
console.log("cards ok");
