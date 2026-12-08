"use strict";
/**
 * as-mocks.js: the Apps Script services as testable fakes - a small
 * Spreadsheet, Utilities, PropertiesService, CacheService, LockService,
 * Session and an include_ hook, normalized from the service-mock core of
 * sas-hs-device-management's tests/mock.js so any kit app can drive its
 * server code under node with no Google account.
 *
 *   const { makeAsSandbox } = require("./as-mocks.js");
 *   const app = makeAsSandbox({ email: "owner@example.org" });
 *   app.loadSources([path.join(root, "src/Code.js")]);
 *   const out = app.run("myFunction_", "arg");
 *
 * The sandbox's values are plain host objects; assert against
 * app.services.book (the sheets) and app.props directly.
 */
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");

const clone = (v) => JSON.parse(JSON.stringify(v));

function makeRange(sheet, row, col, rows, cols) {
  const width = () => Math.max(1, cols);
  const r = {
    getRow: () => row,
    getColumn: () => col,
    getValues: () => {
      const out = [];
      for (let i = 0; i < rows; i++) {
        const line = [];
        for (let j = 0; j < width(); j++)
          line.push(clone(sheet.cell(row + i, col + j)));
        out.push(line);
      }
      return out;
    },
    setValues: (vs) => {
      vs.forEach((line, i) =>
        line.forEach((v, j) => sheet.setCell(row + i, col + j, clone(v))),
      );
      return r;
    },
    getValue: () => clone(sheet.cell(row, col)),
    setValue: (v) => (sheet.setCell(row, col, clone(v)), r),
    getNumberFormats: () => r.getValues().map((l) => l.map(() => sheet.fmt)),
    getNumberFormat: () => sheet.fmt,
    setNumberFormat: (f) => ((sheet.fmt = f), r),
    setFontWeight: () => r,
    setBackground: () => r,
    clear: () => {
      for (let i = 0; i < rows; i++)
        for (let j = 0; j < width(); j++) sheet.setCell(row + i, col + j, "");
      return r;
    },
  };
  return r;
}

function makeSheet(name) {
  const sheet = {
    name,
    rows: [[""]] /* row 1 is the header row */,
    fmt: "",
    cell(r, c) {
      const line = this.rows[r - 1] || (this.rows[r - 1] = []);
      return line[c - 1] === undefined ? "" : line[c - 1];
    },
    setCell(r, c, v) {
      const line = this.rows[r - 1] || (this.rows[r - 1] = []);
      line[c - 1] = v;
    },
    getName: () => name,
    getLastRow: () => {
      let last = 0;
      sheet.rows.forEach((line, i) => {
        if (line && line.some((v) => v !== "" && v !== undefined)) last = i + 1;
      });
      return last;
    },
    getLastColumn: () =>
      Math.max(
        1,
        ...sheet.rows.map((line) =>
          line.reduce(
            (m, v, j) => (v !== "" && v !== undefined ? j + 1 : m),
            0,
          ),
        ),
      ),
    getMaxRows: () => Math.max(1000, sheet.rows.length),
    appendRow: (vals) => (sheet.rows.push(vals.slice()), sheet),
    setFrozenRows: () => sheet,
    getRange: (row, col, numRows, numCols) =>
      makeRange(sheet, row, col, numRows || 1, numCols || 1),
    getDataRange: () =>
      makeRange(
        sheet,
        1,
        1,
        Math.max(1, sheet.getLastRow()),
        Math.max(1, sheet.getLastColumn()),
      ),
  };
  return sheet;
}

/**
 * The sandbox. opts: { email, now, sheets: {name: rows}, props,
 * lockHeld, pages: {name: html} }.
 */
function makeAsSandbox(opts) {
  opts = opts || {};
  const book = {
    sheets: {},
    sheet(name, rows) {
      const s = makeSheet(name);
      if (rows) s.rows = rows.map((r) => r.slice());
      return (book.sheets[name] = s);
    },
  };
  (opts.sheets || {}).forEach ? null : null;
  Object.keys(opts.sheets || {}).forEach((n) => book.sheet(n, opts.sheets[n]));

  const props = Object.assign({}, opts.props);
  const cache = {};
  const lockState = { held: !!opts.lockHeld, waits: 0 };

  const services = {
    book,
    SpreadsheetApp: {
      getActive: () => bookApi,
      getActiveSpreadsheet: () => bookApi,
      openById: () => bookApi,
      flush() {},
    },
    Utilities: {
      base64Encode: (v) =>
        Buffer.from(
          Array.isArray(v)
            ? Buffer.from(v.map((b) => (b < 0 ? b + 256 : b)))
            : String(v),
          "utf8",
        ).toString("base64"),
      base64Decode: (s) =>
        Array.from(Buffer.from(String(s), "base64"), (b) =>
          b > 127 ? b - 256 : b,
        ),
      getUuid: () => crypto.randomUUID(),
      /* formatDate(date, tz, pattern): honor the pattern the app asks
         for (yyyy-MM-dd in Singapore), like the real service. */
      formatDate: (d, tz, pattern) => {
        const tzs = { "Asia/Singapore": 8, UTC: 0 };
        const off = (tzs && tzs[tz]) || 0;
        const dd = new Date(new Date(d).getTime() + off * 3600e3);
        const p = (n) => String(n).padStart(2, "0");
        return String(pattern)
          .replace("yyyy", String(dd.getUTCFullYear()))
          .replace("MM", p(dd.getUTCMonth() + 1))
          .replace("dd", p(dd.getUTCDate()))
          .replace("HH", p(dd.getUTCHours()))
          .replace("mm", p(dd.getUTCMinutes()));
      },
      DigestAlgorithm: { SHA_256: "SHA_256" },
      computeDigest: (alg, value) =>
        Array.from(
          // A deterministic non-crypto stand-in: the token only needs to be
          // stable and unguessable-ish in tests; production uses SHA-256.
          (value + "::" + (alg || "")).slice(0, 64),
        ).map((ch) => ch.charCodeAt(0) % 256),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (k in props ? props[k] : null),
        setProperty: (k, v) => ((props[k] = String(v)), null),
        deleteProperty: (k) => (delete props[k], null),
        getProperties: () => Object.assign({}, props),
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (k in cache ? cache[k] : null),
        put: (k, v) => ((cache[k] = String(v)), null),
        remove: (k) => (delete cache[k], null),
        getAll: (keys) => {
          const out = {};
          keys.forEach((k) => {
            if (k in cache) out[k] = cache[k];
          });
          return out;
        },
        putAll: (obj) => {
          Object.keys(obj).forEach((k) => (cache[k] = String(obj[k])));
          return null;
        },
        removeAll: (keys) => {
          keys.forEach((k) => delete cache[k]);
          return null;
        },
      }),
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => !lockState.held && ((lockState.held = true), true),
        releaseLock: () => (lockState.held = false),
        hasLock: () => lockState.held,
        waitLock: () => {
          lockState.waits++;
          if (lockState.held) throw new Error("lock busy in test");
          lockState.held = true;
        },
      }),
    },
    Session: {
      getActiveUser: () => ({ getEmail: () => opts.email || "" }),
    },
  };
  const bookApi = {
    getName: () => "book",
    getSheetByName: (n) => book.sheets[n] || null,
    insertSheet: (n) => book.sheet(n),
    delete: (n) => delete book.sheets[n],
    getSheets: () => Object.values(book.sheets),
  };

  const pages = Object.assign({}, opts.pages);
  const sandbox = {
    console,
    SpreadsheetApp: services.SpreadsheetApp,
    Utilities: services.Utilities,
    PropertiesService: services.PropertiesService,
    CacheService: services.CacheService,
    LockService: services.LockService,
    Session: services.Session,
    /* Calendar: tests set ctx-level flags (__calExists / __calWritable)
       to drive the calendar link step (see server.test.js 23). */
    CalendarApp: {
      getCalendarById: (id) => {
        if (!id || sandbox.__calExists === false) return null;
        return {
          createAllDayEvent: () => {
            if (sandbox.__calWritable === false)
              throw new Error("You need to make changes to events");
            return { deleteEvent: () => {} };
          },
        };
      },
    },
    include_: (n) => pages[n] || "",
    now: opts.now || new Date(2026, 0, 1, 9, 0, 0).getTime(),
  };
  const ctx = vm.createContext(sandbox);
  return {
    ctx,
    services,
    props,
    cache,
    lockState,
    /** Run app source files together (top-level const is script-scoped in
        a vm, so sources always load as one script, like clasp pushes them). */
    loadSources(files) {
      vm.runInContext(
        files.map((f) => fs.readFileSync(f, "utf8")).join("\n;\n"),
        ctx,
      );
      return this;
    },
    /** Call a loaded function; values cross the vm boundary as JSON. */
    run(expr) {
      return clone(vm.runInContext(expr, ctx));
    },
  };
}

module.exports = { makeAsSandbox };
