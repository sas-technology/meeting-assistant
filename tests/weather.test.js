"use strict";
const assert = require("node:assert");
const { makeApp, ev } = require("./sandbox");
const j = (v) => JSON.stringify(v);

// A synthetic Open-Meteo: Singapore, UTC+8, two days of hourly data and two daily rows.
const hours = [];
for (const day of ["2026-12-10", "2026-12-11"])
  for (let h = 0; h < 24; h++)
    hours.push(day + "T" + String(h).padStart(2, "0") + ":00");
const forecast = {
  utc_offset_seconds: 28800,
  current: { temperature_2m: 30.4, weather_code: 2 },
  hourly: {
    time: hours,
    temperature_2m: hours.map((_, i) => 26 + (i % 24) / 4),
    weather_code: hours.map((_, i) => (i % 24 === 9 ? 63 : 1)),
    precipitation_probability: hours.map((_, i) => (i % 24 === 9 ? 70 : 10)),
  },
  daily: {
    time: ["2026-12-10", "2026-12-11"],
    weather_code: [95, 3],
    temperature_2m_max: [31.4, 30.2],
    temperature_2m_min: [25.6, 25.1],
    precipitation_probability_max: [80, 40],
  },
};
const geo = {
  results: [
    {
      name: "Singapore",
      country: "Singapore",
      latitude: 1.29,
      longitude: 103.85,
    },
  ],
};
const okFetch = (url) =>
  url.includes("geocoding-api")
    ? { code: 200, body: j(url.includes("Nowhere") ? {} : geo) }
    : { code: 200, body: j(forecast) };
const NOW = Date.parse("2026-12-10T08:00:00+08:00");

// ── Pure helpers ──
let app = makeApp();
assert.strictEqual(app.call("weatherLabel_(0).text"), "Clear");
assert.strictEqual(app.call("weatherLabel_(63).icon"), "water_drop");
assert.strictEqual(app.call("weatherLabel_(95).icon"), "thunderstorm");
assert.strictEqual(app.call("weatherLabel_(73).text"), "Snow");
assert.strictEqual(
  app.call("weatherLabel_(12345).text"),
  "Weather",
  "unknown code",
);
assert.strictEqual(app.call(`formatTemp_(30.6, "C")`), "31°C");
assert.strictEqual(app.call(`formatTemp_(88.2, "F")`), "88°F");
assert.strictEqual(app.call(`formatTemp_(undefined, "C")`), "");
assert.deepStrictEqual(
  app.call("localKeys_(Date.parse('2026-12-10T23:30:00Z'), 28800)"),
  {
    hour: "2026-12-11T07:00",
    day: "2026-12-11",
  },
);
const fc = app.call(
  `shapeForecast_(${j(forecast)}, { name: "Singapore" }, "C")`,
);
assert.strictEqual(fc.place, "Singapore");
assert.strictEqual(fc.current.temp, 30.4);
assert.strictEqual(app.call(`shapeForecast_({}, { name: "x" }, "C")`), null);
const at9 = app.call(
  `pickHour_(${j(fc)}, Date.parse("2026-12-10T09:20:00+08:00"))`,
);
assert.strictEqual(at9.code, 63);
assert.strictEqual(at9.rain, 70);
assert.strictEqual(
  app.call(`pickHour_(${j(fc)}, Date.parse("2027-01-01T09:00:00+08:00"))`),
  null,
);
const day = app.call(
  `pickDay_(${j(fc)}, Date.parse("2026-12-11T15:00:00+08:00"))`,
);
assert.deepStrictEqual(
  [day.code, day.max, day.min, day.rain],
  [3, 30.2, 25.1, 40],
);
assert.strictEqual(
  app.call(`pickDay_(${j(fc)}, Date.parse("2026-12-30T15:00:00+08:00"))`),
  null,
);

// ── Settings: defaults, form parsing, saving ──
assert.deepStrictEqual(app.call("weatherSettings_()"), {
  city: "Singapore",
  units: "C",
  on: true,
});
const form = (city, units, on) => ({
  commonEventObject: {
    formInputs: Object.assign(
      {
        city: { stringInputs: { value: [city] } },
        units: { stringInputs: { value: [units] } },
      },
      on ? { weatherOn: { stringInputs: { value: ["1"] } } } : {},
    ),
  },
});
assert.deepStrictEqual(
  app.call(`readSettingsInput_(${j(form("  Singapore  ", "F", true))})`),
  {
    city: "Singapore",
    units: "F",
    on: true,
  },
);
assert.strictEqual(
  app.call(`readSettingsInput_(${j(form("Rome", "C", false))})`).on,
  false,
  "switch off = key missing",
);
assert.strictEqual(
  app.call(`readSettingsInput_(${j(form("x".repeat(200), "C", true))})`).city
    .length,
  80,
);
assert.deepStrictEqual(app.call("readSettingsInput_({})"), {
  city: "",
  units: "C",
  on: false,
});

// ── Fetching: city name only, to Open-Meteo only, cached ──
app = makeApp({ fetch: okFetch });
const got = app.call("getForecast_()");
assert.strictEqual(got.place, "Singapore, Singapore");
assert.ok(
  app.fetched.length === 2,
  "one lookup and one forecast: " + app.fetched.join(" | "),
);
for (const url of app.fetched) {
  assert.ok(
    /^https:\/\/(api|geocoding-api)\.open-meteo\.com\//.test(url),
    "only Open-Meteo: " + url,
  );
  assert.ok(!/me@example\.org/.test(url), "no account details in a request");
}
assert.ok(app.fetched[0].includes("name=Singapore"));
app.call("getForecast_()");
assert.strictEqual(app.fetched.length, 2, "second call served from cache");

// Unavailable service: quiet null, never an error
app = makeApp({ fetch: () => ({ code: 500, body: "oops" }) });
assert.strictEqual(app.call("getForecast_()"), null);
app = makeApp({
  fetch: () => {
    throw new Error("network down");
  },
});
assert.strictEqual(app.call("getForecast_()"), null);

// A missing permission is reported, not hidden
app = makeApp({
  fetch: () => {
    throw new Error("You do not have permission to call UrlFetchApp.fetch");
  },
});
app.call("!!buildWeatherSection_(" + NOW + ")");
assert.ok(
  app.cards.texts().some((t) => /re-install the add-on/.test(t)),
  "permission problem shown: " + app.cards.texts().join(" | "),
);
app = makeApp({ fetch: okFetch });
app.call(`handleSaveSettings(${j(form("Nowhere", "C", true))})`);
app = makeApp({
  fetch: (url) =>
    url.includes("geocoding-api")
      ? { code: 200, body: "{}" }
      : { code: 500, body: "" },
  props: { weatherCity: "Nowhere" },
});
app.call("!!buildWeatherSection_(" + NOW + ")");
assert.ok(
  app.cards.texts().some((t) => /Couldn't find your home city/.test(t)),
);
app = makeApp({ fetch: () => ({ code: 500, body: "oops" }) });
app.call("!!buildWeatherSection_(" + NOW + ")");
assert.ok(app.cards.texts().some((t) => /didn't answer/.test(t)));
app.call("handleOpenSettings()");

// Weather off: nothing is sent at all
app = makeApp({ fetch: okFetch, props: { weatherOn: "0" } });
assert.strictEqual(app.call("getForecast_()"), null);
assert.strictEqual(app.fetched.length, 0, "off means no requests");

// ── Saving settings ──
app = makeApp({ fetch: okFetch });
app.call(`handleSaveSettings(${j(form("Singapore", "F", true))})`);
assert.deepStrictEqual(app.call("weatherSettings_()"), {
  city: "Singapore",
  units: "F",
  on: true,
});
app.call(`handleSaveSettings(${j(form("Nowhere", "C", true))})`);
assert.strictEqual(
  app.call("weatherSettings_()").city,
  "Singapore",
  "unknown city keeps the old one",
);
assert.ok(
  app.cards.log.some(
    (l) => l.call === "setText" && /Couldn't find Nowhere/.test(l.args[0]),
  ),
  "tells you the city wasn't found",
);
app.call(`handleSaveSettings(${j(form("", "C", false))})`);
const off = app.call("weatherSettings_()");
assert.strictEqual(off.on, false);
assert.strictEqual(off.city, "Singapore", "blank city keeps the old one");

// ── Cards ──
// Homepage: weather section with place, high/low, rain and attribution
app = makeApp({ fetch: okFetch });
app.call(`!!buildWeatherSection_(${NOW})`);
let texts = app.cards.texts();
assert.ok(texts.includes("WEATHER"));
assert.ok(
  texts.some((t) => /30°C/.test(t) && /Partly cloudy/.test(t)),
  texts.join(" | "),
);
assert.ok(
  texts.some((t) =>
    /Singapore, Singapore · H 31°C · L 26°C · 80% chance of rain/.test(t),
  ),
);
assert.ok(
  texts.some((t) => /Open-Meteo\.com/.test(t)),
  "attribution shown",
);
app.call("onHomepage()");

// Event panel: the hour of the event
const e1 = ev("w1", "Outdoor session", {
  start: { dateTime: "2026-12-10T09:00:00+08:00" },
  end: { dateTime: "2026-12-10T10:00:00+08:00" },
});
app = makeApp({ fetch: okFetch, events: [e1] });
app.call(`!!buildEventWeatherSection_(${j(e1)})`);
texts = app.cards.texts();
assert.ok(
  texts.some((t) => /Rain/.test(t)),
  texts.join(" | "),
);
assert.ok(texts.some((t) => / at .+ · 70% chance of rain/.test(t)));
// No part of the event is ever sent
app.call(
  `buildEventCard_(${j(Object.assign({}, e1, { location: "12 Example Road" }))})`,
);
assert.ok(
  app.fetched.every((u) => !/Example|Outdoor|Road/.test(u)),
  "event titles and places never leave: " + app.fetched.join(" | "),
);

// All-day event uses the day's forecast; far-future and off give no section
const e2 = ev("w2", "Holiday", {
  start: { date: "2026-12-11" },
  end: { date: "2026-12-12" },
});
app = makeApp({ fetch: okFetch });
app.call(`!!buildEventWeatherSection_(${j(e2)})`);
assert.ok(app.cards.texts().some((t) => /H 30°C · L 25°C/.test(t)));
const e3 = ev("w3", "Far away", {
  start: { dateTime: "2027-03-01T09:00:00+08:00" },
  end: { dateTime: "2027-03-01T10:00:00+08:00" },
});
app = makeApp({ fetch: okFetch });
assert.strictEqual(
  app.call(`!!buildEventWeatherSection_(${j(e3)})`),
  false,
  "outside the forecast window",
);
app = makeApp({ fetch: okFetch, props: { weatherOn: "0" } });
assert.strictEqual(app.call(`!!buildEventWeatherSection_(${j(e1)})`), false);

// Settings card builds, shows your values and status
app = makeApp({ props: { weatherCity: "Singapore", weatherUnits: "F" } });
app.call("buildSettingsCard_()");
texts = app.cards.texts();
assert.ok(texts.includes("WEATHER") && texts.includes("STATUS"));
assert.ok(texts.some((t) => /Visitor pass not set up/.test(t)));
assert.ok(texts.some((t) => /Built-in rules/.test(t)));
assert.ok(
  app.cards.log.some(
    (l) =>
      l.call === "addItem" &&
      l.args[0] === "Fahrenheit (°F)" &&
      l.args[2] === true,
  ),
);
app.call("menuSettings()");
app.call("handleSettingsAutomation()");
assert.ok(app.triggers.length > 0, "automation toggled on");
app.call("handleSettingsAutomation()");
assert.strictEqual(app.triggers.length, 0, "and back off");

// authorize(): reaches Open-Meteo and, unlike fetchJson_, lets a permission error through so the editor prompts
app = makeApp({ fetch: okFetch });
app.call("authorize()");
assert.ok(
  app.fetched.some((u) =>
    u.startsWith("https://geocoding-api.open-meteo.com/"),
  ),
  "authorize calls Open-Meteo",
);
app = makeApp({
  fetch: () => {
    throw new Error("You do not have permission to call UrlFetchApp.fetch");
  },
});
assert.throws(() => app.call("authorize()"), /permission/);

console.log("weather ok");
