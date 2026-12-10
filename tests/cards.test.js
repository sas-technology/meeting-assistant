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
assert.strictEqual(
  headers[0],
  "DETAILS",
  "details first: " + headers.join(", "),
);
assert.ok(
  headers[1].startsWith("KEY ATTENDEES"),
  "attendees next: " + headers.join(", "),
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
// Dashboard helpers
assert.strictEqual(app.call("untilLabel_(1000, 5000, 0)"), "in 1 min");
assert.strictEqual(app.call("untilLabel_(0, 60000*30, 60000*10 - 0)"), "now");
assert.strictEqual(app.call("untilLabel_(60000*25, 60000*60, 0)"), "in 25 min");
assert.strictEqual(
  app.call("untilLabel_(60000*65, 60000*120, 0)"),
  "in 1 h 5 min",
);
assert.strictEqual(app.call("untilLabel_(60000*120, 60000*180, 0)"), "in 2 h");
assert.strictEqual(app.call("untilLabel_(0, 1000, 5000)"), "ended");
const bar = (m) => app.call(`loadBar_(${m})`);
assert.strictEqual((bar(0).match(/●/g) || []).length, 0);
assert.strictEqual((bar(180).match(/●/g) || []).length, 5);
assert.strictEqual((bar(900).match(/●/g) || []).length, 10, "capped at ten");
assert.ok(bar(361).includes("#ab162b"), "red above six hours");
assert.ok(bar(300).includes("#001e5f"), "blue at or below six hours");

// Homepage dashboard: agenda rows carry the category, footer has both actions, empty day is calm
// Today in Singapore (the script's time zone), not UTC: between midnight and 8am SGT the UTC
// date is still yesterday, which put these events on the wrong day.
const today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
const at = (h, m) =>
  today +
  "T" +
  String(h).padStart(2, "0") +
  ":" +
  String(m).padStart(2, "0") +
  ":00+08:00";
app = makeApp({
  events: [
    ev("h1", "Planning session", {
      start: { dateTime: at(0, 0) },
      end: { dateTime: at(0, 30) },
      colorId: "9",
    }),
    ev("h2", "Mystery meeting", {
      start: { dateTime: at(23, 0) },
      end: { dateTime: at(23, 30) },
    }),
  ],
});
app.call("onHomepage()");
let texts = app.cards.texts();
assert.ok(texts.includes("AGENDA"), "agenda section: " + texts.join(" | "));
assert.ok(
  texts.some((t) => /Leadership & 1:1s/.test(t)),
  "category from the event colour",
);
assert.ok(
  texts.some((t) => /Needs a category/.test(t)),
  "uncategorised row flagged",
);
assert.ok(
  app.cards.log.some((l) => l.call === "setFixedFooter"),
  "footer present",
);
assert.ok(
  app.cards.log.some(
    (l) => l.call === "setFunctionName" && l.args[0] === "handleHomeColourNew",
  ),
);
app = makeApp();
app.call("onHomepage()");
assert.ok(!app.cards.texts().includes("AGENDA"), "no agenda on an empty day");
assert.ok(app.cards.texts().some((t) => /No meetings today/.test(t)));
app.call("handleHomeRules()");
// Event details helpers
const j = (v) => JSON.stringify(v);
assert.strictEqual(
  app.call(
    `durationLabel_("2026-12-10T09:00:00+08:00","2026-12-10T09:45:00+08:00")`,
  ),
  "45 min",
);
assert.strictEqual(
  app.call(
    `durationLabel_("2026-12-10T09:00:00+08:00","2026-12-10T10:00:00+08:00")`,
  ),
  "1 h",
);
assert.strictEqual(
  app.call(
    `durationLabel_("2026-12-10T09:00:00+08:00","2026-12-10T10:30:00+08:00")`,
  ),
  "1 h 30 min",
);
assert.strictEqual(app.call(`durationLabel_(undefined, undefined)`), "");
assert.strictEqual(
  app.call(
    `durationLabel_("2026-12-10T10:00:00+08:00","2026-12-10T09:00:00+08:00")`,
  ),
  "",
);
assert.strictEqual(
  app.call(
    `guestSummary_(${j([
      me,
      guest("a@example.com"),
      guest("b@example.com", { responseStatus: "declined" }),
      guest("c@example.com", { responseStatus: "needsAction" }),
      guest("d@example.com", { responseStatus: "tentative" }),
      guest("room@example.com", { resource: true }),
    ])})`,
  ),
  "4 guests · 1 accepted · 1 declined · 2 awaiting",
);
assert.strictEqual(app.call(`guestSummary_(${j([me])})`), "");
assert.strictEqual(
  app.call(`guestSummary_(${j([me, guest("a@example.com")])})`),
  "1 guest · 1 accepted",
);
assert.strictEqual(
  app.call(`joinUrl_(${j({ hangoutLink: "https://meet.example.org/abc" })})`),
  "https://meet.example.org/abc",
);
assert.strictEqual(
  app.call(
    `joinUrl_(${j({
      conferenceData: {
        entryPoints: [
          { entryPointType: "phone", uri: "tel:123" },
          { entryPointType: "video", uri: "https://video.example.org/x" },
        ],
      },
    })})`,
  ),
  "https://video.example.org/x",
);
assert.strictEqual(
  app.call(`joinUrl_(${j({ hangoutLink: "javascript:alert(1)" })})`),
  "",
  "only https links",
);
assert.strictEqual(app.call(`joinUrl_(${j({})})`), "");
const base = ev("m", "Main", {
  start: { dateTime: "2026-12-10T09:00:00+08:00" },
  end: { dateTime: "2026-12-10T10:00:00+08:00" },
});
const clash = app.call(
  `overlapping_(${j(base)}, ${j([
    base,
    ev("o1", "Overlaps", {
      start: { dateTime: "2026-12-10T09:30:00+08:00" },
      end: { dateTime: "2026-12-10T10:30:00+08:00" },
    }),
    ev("o2", "Touches only", {
      start: { dateTime: "2026-12-10T10:00:00+08:00" },
      end: { dateTime: "2026-12-10T11:00:00+08:00" },
    }),
    ev("o3", "Free", {
      transparency: "transparent",
      start: { dateTime: "2026-12-10T09:15:00+08:00" },
      end: { dateTime: "2026-12-10T09:45:00+08:00" },
    }),
    ev("o4", "Declined", {
      attendees: [{ self: true, responseStatus: "declined" }],
      start: { dateTime: "2026-12-10T09:15:00+08:00" },
      end: { dateTime: "2026-12-10T09:45:00+08:00" },
    }),
    ev("o5", "Cancelled", {
      status: "cancelled",
      start: { dateTime: "2026-12-10T09:15:00+08:00" },
      end: { dateTime: "2026-12-10T09:45:00+08:00" },
    }),
  ])})`,
);
assert.deepStrictEqual(
  clash.map((c) => c.summary),
  ["Overlaps"],
);

// Event panel shows details, a clash warning, a join button and location
const e4 = ev("d1", "Design review", {
  location: "Room 1",
  hangoutLink: "https://meet.example.org/abc",
  attendees: [me, guest("a@example.org")],
});
const other = ev("d2", "Another meeting", {
  start: { dateTime: "2026-12-10T09:30:00+08:00" },
  end: { dateTime: "2026-12-10T10:30:00+08:00" },
});
app = makeApp({ events: [e4, other], props: PASS });
app.call(`buildEventCard_(${j(e4)})`);
texts = app.cards.texts();
assert.ok(texts.includes("DETAILS"));
assert.ok(texts.some((t) => /1 guest · 1 accepted/.test(t)));
assert.ok(
  texts.some((t) => /CLASHES WITH/.test(t)) &&
    texts.includes("Another meeting"),
);
assert.ok(texts.includes("Room 1"));
assert.ok(
  app.cards.log.some(
    (l) => l.call === "setUrl" && l.args[0] === "https://meet.example.org/abc",
  ),
);

// All-day event with nothing else still builds a Details row
const e5 = ev("d3", "Holiday", {
  start: { date: "2026-12-25" },
  end: { date: "2026-12-26" },
});
app = makeApp({ events: [e5] });
app.call(`buildEventCard_(${j(e5)})`);
assert.ok(app.cards.texts().includes("All day"));
// Colour swatches are round dots in the category's Google colour, never square blocks
app = makeApp();
assert.strictEqual(
  app.call(`swatch_("Leadership & 1:1s")`),
  '<font color="#3f51b5">●</font>',
);
assert.strictEqual(
  app.call(`dot_("#5f6368")`),
  '<font color="#5f6368">●</font>',
);
app.call("onHomepage()");
app.call(`buildAboutCard_()`);
assert.ok(
  !app.cards.texts().some((t) => /[█▢▰▱]/.test(t)),
  "no square blocks in any card text",
);
assert.ok(
  app.cards.texts().some((t) => t.includes("●")),
  "legend uses dots",
);
console.log("cards ok");
