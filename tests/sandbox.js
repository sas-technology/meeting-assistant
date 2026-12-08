"use strict";
/**
 * The app loaded into the kit's Apps Script sandbox (tests/as-mocks.js, from
 * sas-apps-script-kit), plus the services a Calendar add-on also needs:
 * user-scoped Properties/Cache/Lock, Calendar (advanced), CardService,
 * ScriptApp, People and Gmail. Synthetic data only.
 */
const fs = require("node:fs");
const path = require("node:path");
const { makeAsSandbox } = require("./as-mocks.js");

const SRC = path.join(__dirname, "..", "src");
const sources = () =>
  fs
    .readdirSync(SRC)
    .filter((f) => f.endsWith(".js"))
    .sort()
    .map((f) => path.join(SRC, f));

/** In-memory calendar: events by id, a sync token that changes on every patch. */
function makeCalendar(events) {
  const store = {};
  (events || []).forEach((e) => (store[e.id] = JSON.parse(JSON.stringify(e))));
  const state = {
    patches: [],
    version: 1,
    changedSince: {},
    expireToken: false,
  };
  const Events = {
    get: (cal, id) => {
      if (!store[id]) throw new Error("Not Found");
      return JSON.parse(JSON.stringify(store[id]));
    },
    patch: (body, cal, id, opts) => {
      if (!store[id]) throw new Error("Not Found");
      Object.assign(store[id], body);
      state.patches.push({ id, body, opts });
      state.version++;
      state.changedSince[id] = state.version;
      return store[id];
    },
    list: (cal, opts) => {
      if (opts.syncToken) {
        if (state.expireToken) {
          state.expireToken = false;
          throw new Error(
            "Sync token is no longer valid, a full sync is required. (410)",
          );
        }
        const since = Number(opts.syncToken.split(":")[1]);
        const items = Object.values(store).filter(
          (e) => (state.changedSince[e.id] || 0) > since,
        );
        return {
          items: JSON.parse(JSON.stringify(items)),
          nextSyncToken: "tok:" + state.version,
        };
      }
      let items = Object.values(store);
      if (opts.timeMin)
        items = items.filter(
          (e) =>
            !e.start ||
            !e.start.dateTime ||
            e.start.dateTime >= opts.timeMin.slice(0, 19) ||
            !opts.timeMax,
        );
      return {
        items: JSON.parse(JSON.stringify(items)),
        nextSyncToken: "tok:" + state.version,
      };
    },
  };
  return {
    Events,
    store,
    state,
    touch(id, fields) {
      Object.assign(store[id], fields);
      state.version++;
      state.changedSince[id] = state.version;
    },
  };
}

/** CardService that records every builder call, so card code can run and be inspected. */
function makeCardService() {
  const log = [];
  const recorder = (kind) => {
    const self = new Proxy(function () {}, {
      get(_, prop) {
        if (prop === "__kind") return kind;
        if (prop === "build") return () => ({ built: kind });
        return (...args) => {
          log.push({ kind, call: String(prop), args });
          return self;
        };
      },
    });
    return self;
  };
  const CardService = new Proxy(
    {},
    {
      get(_, prop) {
        if (String(prop).startsWith("new"))
          return () => recorder(String(prop).slice(3));
        return new Proxy({}, { get: (_, k) => String(prop) + "." + String(k) }); // enums
      },
    },
  );
  return {
    CardService,
    log,
    texts: () =>
      log
        .filter(
          (l) =>
            /^set(Text|TopLabel|BottomLabel|Header|Title|Subtitle)$/.test(
              l.call,
            ) && typeof l.args[0] === "string",
        )
        .map((l) => l.args[0]),
    headers: () =>
      log
        .filter((l) => l.call === "setHeader" && typeof l.args[0] === "string")
        .map((l) => l.args[0]),
  };
}

function makeApp(opts) {
  opts = opts || {};
  const app = makeAsSandbox({
    email: opts.email || "me@example.org",
    props: opts.props,
    sheets: opts.sheets,
  });
  // Add-ons store per-user state: point the user-scoped services at the kit's fakes
  const s = app.services;
  s.PropertiesService.getUserProperties =
    s.PropertiesService.getScriptProperties;
  s.CacheService.getUserCache = s.CacheService.getScriptCache;
  s.LockService.getUserLock = s.LockService.getScriptLock;
  s.Session.getScriptTimeZone = () => "Asia/Singapore";

  const fetched = [];
  const UrlFetchApp = {
    fetch: (url) => {
      fetched.push(url);
      const r = opts.fetch ? opts.fetch(url) : { code: 404, body: "{}" };
      return {
        getResponseCode: () => r.code,
        getContentText: () => r.body,
      };
    },
  };
  const cal = makeCalendar(opts.events);
  const cards = makeCardService();
  const triggers = [];
  const builder = (fn) => {
    const t = { getHandlerFunction: () => fn };
    const b = new Proxy(
      {},
      {
        get: (_, k) => (k === "create" ? () => (triggers.push(t), t) : () => b),
      },
    );
    return b;
  };
  Object.assign(app.ctx, {
    Calendar: { Events: cal.Events },
    CardService: cards.CardService,
    UrlFetchApp,
    ScriptApp: {
      getProjectTriggers: () => triggers.slice(),
      deleteTrigger: (t) => triggers.splice(triggers.indexOf(t), 1),
      newTrigger: builder,
    },
    People: { People: { searchDirectoryPeople: () => ({ people: [] }) } },
    Gmail: {
      Users: {
        Threads: {
          list: () => ({ threads: [] }),
          get: () => ({ messages: [] }),
        },
      },
    },
  });
  app.loadSources(sources());
  return Object.assign(app, {
    cal,
    cards,
    triggers,
    fetched,
    call: (expr) => {
      const out = require("node:vm").runInContext(expr, app.ctx);
      return out === undefined ? undefined : JSON.parse(JSON.stringify(out)); // plain host values, like the kit's run()
    },
  });
}

/** A synthetic timed event. */
function ev(id, summary, extra) {
  return Object.assign(
    {
      id,
      summary,
      status: "confirmed",
      eventType: "default",
      start: { dateTime: "2026-12-10T09:00:00+08:00" },
      end: { dateTime: "2026-12-10T10:00:00+08:00" },
    },
    extra,
  );
}

module.exports = { makeApp, ev };
