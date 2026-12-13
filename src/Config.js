/**
 * Meeting Assistant — Google Calendar add-on + auto colour-coder (SAS)
 *
 * Config.js   version, theme, Google colours, default categories and rules,
 *             and the per-person rules Sheet that overrides the defaults.
 * Categorise.js  deciding an event's category.
 * Colouring.js   recolouring, incremental sync, triggers.
 * Cards.js       everything the add-on shows.
 *
 * Colours are personal: attendees never see them, and no notifications are sent.
 */

const APP_VERSION = "0.16.0"; // kept in step with package.json by tools/bump.js

// ───────────────────────── SAS theme (from sas-apps-script-kit tokens.css) ─────────────────────────
// Cards can't load CSS or fonts, so only the colour tokens carry over.
const THEME = {
  accent: "#001e5f", // --color-accent   (SAS Blue)  primary buttons, emphasis
  accent2: "#ab162b", // --color-accent-2 (SAS Red)   status / needs attention
  text: "#1b2130", // --color-text
  muted: "#5a5b5f", // --color-neutral-700          captions, labels
};

// Public PNG of the add-on icon (also in appsscript.json → addOns.common.logoUrl)
const LOGO_URL =
  "https://lh3.googleusercontent.com/d/1pkne44ZjlroXNEL81-55xUCgN3ezCtaV";

// SAS banner for the top of the homepage card (assets/cards/banner.png, 1200x300).
// Cards can't load fonts or CSS, so the branding is baked into the image.
const BANNER_URL =
  "https://raw.githubusercontent.com/sas-technology/meeting-assistant/main/assets/cards/banner.png";

const CAL_ID = "primary";

/**
 * The guest that triggers campus visitor passes (Proxyclick), from Script properties →
 * VISITOR_PASS_EMAIL, so the address isn't in the code. Empty = Campus access shows how to set it.
 */
function visitorPassEmail_() {
  return String(
    PropertiesService.getScriptProperties().getProperty("VISITOR_PASS_EMAIL") ||
      "",
  )
    .trim()
    .toLowerCase();
}
const MAX_ATTENDEES = 8;

// ───────────────────────── Google Calendar's 11 event colours ─────────────────────────
const GOOGLE_COLOURS = {
  Lavender: { colorId: "1", hex: "#7986cb" },
  Sage: { colorId: "2", hex: "#33b679" },
  Grape: { colorId: "3", hex: "#8e24aa" },
  Flamingo: { colorId: "4", hex: "#e67c73" },
  Banana: { colorId: "5", hex: "#f6bf26" },
  Tangerine: { colorId: "6", hex: "#f4511e" },
  Peacock: { colorId: "7", hex: "#039be5" },
  Graphite: { colorId: "8", hex: "#5f6368" }, // display swatch ≈ Graphite
  Blueberry: { colorId: "9", hex: "#3f51b5" },
  Basil: { colorId: "10", hex: "#0b8043" },
  Tomato: { colorId: "11", hex: "#d50000" },
};

/** Events you've declined recede into this colour. */
const DECLINED_COLOUR = "Graphite";

// ───────────────────────── Defaults (used until a rules Sheet exists) ─────────────────────────
// Closest Google colours to the SAS palette.
const DEFAULT_CATEGORIES = [
  ["Leadership & 1:1s", "Blueberry"], // ≈ SAS Blue
  ["Learning platforms", "Tomato"], // ≈ SAS Red
  ["Projects & builds", "Banana"], // ≈ Eagle Yellow
  ["Team meetings", "Peacock"], // ≈ ES azure
  ["Vendors & external", "Sage"],
  ["PD & training", "Lavender"],
  ["Social", "Flamingo"],
  ["Personal / OOO", "Graphite"],
];

// Checked top to bottom; the first match wins. Each pattern is a case-insensitive regular expression.
// Neutral, team-wide starting points: generic words only, no names of people, vendors or trips.
// Each person tunes their own copy in the rules Sheet (⋮ → Rules sheet).
const DEFAULT_RULES = [
  [
    "Leadership & 1:1s",
    "1:1|one[- ]on[- ]one|leadership|coordinators|budget|performance review|check[- ]in|working (breakfast|lunch)|new hire|onboarding|steering",
  ],
  [
    "Personal / OOO",
    "out of office|\\booo\\b|\\bpto\\b|annual leave|day off|on leave|dentist|doctor|medical|focus time",
  ],
  [
    "Social",
    "party|celebrat|potluck|birthday|bday|farewell|baby shower|social|drinks|team lunch|dinner|photo|greeter",
  ],
  [
    "Learning platforms",
    "toddle|gradebook|grading|report card|standards|\\blms\\b|assignment|behaviou?r|change request|\\bcr list",
  ],
  [
    "Team meetings",
    "\\bthc|technology & innovation|team meeting|all[- ]hands|stand-?up|retro|it help|help ?desk|tech walkthrough",
  ],
  [
    "Vendors & external",
    "vendor|supplier|procurement|renewal|\\bdemo\\b|contract|quote|walk[- ]?through|google technical|workspace audit|dpia|data breach|safeguarding|calendly|sas <> ",
  ],
  [
    "PD & training",
    "training|workshop|webinar|conference|summit|in-service|\\bpd\\b|professional development|emerging tech|vibe coding",
  ],
  [
    "Projects & builds",
    "project|dashboard|\\bapp\\b|apps script|build|roadmap|sprint|launch|migration|ci/cd|ai hub|prototype|go-live",
  ],
];

// ───────────────────────── Loaded config ─────────────────────────

let CONFIG_ = null;

/** The categories and rules in force: from your rules Sheet if you have one, otherwise the defaults. */
function config_() {
  if (!CONFIG_) CONFIG_ = loadConfig_();
  return CONFIG_;
}
function cats_() {
  return config_().categories;
}
function rules_() {
  return config_().rules;
}

/**
 * Turns rows into config. Pure (no Apps Script calls) so the tests can run it.
 * Unknown colours, unknown categories and broken patterns are reported in `warnings`, never thrown.
 */
function buildConfig_(categoryRows, ruleRows, source) {
  const categories = {};
  const warnings = [];
  categoryRows.forEach(([name, colour], i) => {
    name = String(name || "").trim();
    colour = String(colour || "").trim();
    if (!name) return;
    const g = GOOGLE_COLOURS[colour];
    if (!g) {
      warnings.push(
        "Categories row " + (i + 2) + ': unknown colour "' + colour + '"',
      );
      return;
    }
    categories[name] = { colorId: g.colorId, swatch: colour, hex: g.hex };
  });
  const rules = [];
  ruleRows.forEach(([category, pattern], i) => {
    category = String(category || "").trim();
    pattern = String(pattern || "").trim();
    if (!category || !pattern) return;
    if (!categories[category]) {
      warnings.push(
        "Rules row " + (i + 2) + ': unknown category "' + category + '"',
      );
      return;
    }
    let re;
    try {
      re = new RegExp(pattern, "i");
    } catch (err) {
      re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      warnings.push(
        "Rules row " +
          (i + 2) +
          ": pattern isn't a valid expression, matched as plain text",
      );
    }
    rules.push([category, re]);
  });
  return {
    categories: categories,
    rules: rules,
    warnings: warnings,
    source: source || "defaults",
  };
}

function loadConfig_() {
  const id = PropertiesService.getUserProperties().getProperty("rulesSheetId");
  if (!id) return buildConfig_(DEFAULT_CATEGORIES, DEFAULT_RULES, "defaults");

  const cache = CacheService.getUserCache();
  const hit = cache.get("configRows");
  let rows = hit ? JSON.parse(hit) : null;
  if (!rows) {
    try {
      const ss = SpreadsheetApp.openById(id);
      const read = (name) => {
        const sh = ss.getSheetByName(name);
        return sh && sh.getLastRow() > 1
          ? sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues()
          : [];
      };
      rows = { categories: read("Categories"), rules: read("Rules") };
      cache.put("configRows", JSON.stringify(rows), 600); // 10 minutes
    } catch (err) {
      console.warn("Rules Sheet unreadable, using defaults", err);
      const fallback = buildConfig_(
        DEFAULT_CATEGORIES,
        DEFAULT_RULES,
        "defaults",
      );
      fallback.warnings.push(
        "Couldn't open your rules Sheet: using the defaults",
      );
      return fallback;
    }
  }
  const cfg = buildConfig_(rows.categories, rows.rules, "sheet");
  if (!Object.keys(cfg.categories).length) {
    const fallback = buildConfig_(
      DEFAULT_CATEGORIES,
      DEFAULT_RULES,
      "defaults",
    );
    fallback.warnings = cfg.warnings.concat(
      "Your Categories tab is empty: using the defaults",
    );
    return fallback;
  }
  return cfg;
}

/** Forget the cached Sheet rows so the next run reads them fresh. */
function reloadRules() {
  CacheService.getUserCache().remove("configRows");
  CONFIG_ = null;
}

function rulesSheetUrl_() {
  const id = PropertiesService.getUserProperties().getProperty("rulesSheetId");
  return id ? "https://docs.google.com/spreadsheets/d/" + id + "/edit" : null;
}

/** Creates your personal rules Sheet from the defaults (or returns the existing one). */
function createRulesSheet() {
  const props = PropertiesService.getUserProperties();
  const existing = props.getProperty("rulesSheetId");
  if (existing) {
    try {
      SpreadsheetApp.openById(existing);
      return existing;
    } catch (err) {
      /* deleted: make a new one */
    }
  }
  const ss = SpreadsheetApp.create("Meeting Assistant – Rules");
  const cats = ss.getSheets()[0].setName("Categories");
  const rules = ss.insertSheet("Rules");
  const help = ss.insertSheet("How it works");

  const style = (sh, headers, widths) => {
    sh.getRange(1, 1, 1, headers.length)
      .setValues([headers])
      .setFontWeight("bold")
      .setFontColor("#ffffff")
      .setBackground(THEME.accent);
    sh.setFrozenRows(1);
    widths.forEach((w, i) => sh.setColumnWidth(i + 1, w));
  };

  style(cats, ["Category", "Colour", "Notes"], [220, 140, 320]);
  cats
    .getRange(2, 1, DEFAULT_CATEGORIES.length, 2)
    .setValues(DEFAULT_CATEGORIES);
  cats
    .getRange(2, 2, 50, 1)
    .setDataValidation(
      SpreadsheetApp.newDataValidation()
        .requireValueInList(Object.keys(GOOGLE_COLOURS), true)
        .setAllowInvalid(false)
        .build(),
    );

  style(
    rules,
    ["Category", 'Matches (case-insensitive; | means "or")', "Notes"],
    [220, 560, 260],
  );
  rules.getRange(2, 1, DEFAULT_RULES.length, 2).setValues(DEFAULT_RULES);
  rules
    .getRange(2, 1, 500, 1)
    .setDataValidation(
      SpreadsheetApp.newDataValidation()
        .requireValueInRange(cats.getRange("A2:A50"), true)
        .setAllowInvalid(false)
        .build(),
    );

  help
    .getRange(1, 1, 9, 1)
    .setValues([
      ["How the rules work"],
      [
        "• Categories: one row per category. Pick its Google Calendar colour from the dropdown.",
      ],
      [
        "• Rules: checked top to bottom against the event title; the first match wins. Drag rows to change priority.",
      ],
      [
        '• "Matches" is a regular expression, case-insensitive. Plain words work: toddle|gradebook means toddle OR gradebook.',
      ],
      [
        '• ^ means "starts with", $ means "ends with", \\b means a word boundary.',
      ],
      [
        '• Titles you set from the add-on with "Remember for this title" win over these rules.',
      ],
      ["• Declined events turn " + DECLINED_COLOUR + "."],
      [
        "• Changes apply within 10 minutes, or straight away with ⋮ → Rules sheet → Reload.",
      ],
      ["• To recolour everything after big changes: ⋮ → Recolour events."],
    ]);
  help.getRange(1, 1).setFontWeight("bold").setFontSize(14);
  help.setColumnWidth(1, 820);

  props.setProperty("rulesSheetId", ss.getId());
  reloadRules();
  return ss.getId();
}
