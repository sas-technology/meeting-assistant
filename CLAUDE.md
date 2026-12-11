# Meeting Assistant — notes for Claude Code

Google Calendar add-on (Apps Script, V8) for SAS. Owner: Bryan Fawcett (T&I).
Read `README.md` for features and layout, `AGENTS.md` for the org rules.

## How this repo works

- `src/` is the Apps Script project, pushed with clasp (`npm run push` = tests, then `clasp push`).
  `.clasp.json` is local and never committed. The test deployment runs HEAD.
- Built on `sas-technology/sas-apps-script-kit`: `tests/as-mocks.js` comes from the kit's
  `test-mocks` component (`saskit add test-mocks`, recorded in `.kit.json`) — don't edit it,
  extend `tests/sandbox.js` instead.
- Tests: `npm test` (node, synthetic data only — use example.org / example.com addresses).
  `npm run check` runs the org PII scan and page check. Don't change `tools/pii_scan.py`'s allowlist.

## Org rules that CI enforces

- `main` is protected: every change goes through a PR from a branch
  (`bfawcett/<short-description>`). Fill in `.github/PULL_REQUEST_TEMPLATE.md`.
  The org ruleset needs no approving review: a PR merges once every required check is green
  (squash auto-merge is fine when the owner asks). Never `--admin` or bypass the ruleset.
- Required checks: Org lint (Prettier 3 on changed files, markdownlint MD060 table spacing),
  Release version check, PR metadata, Repo standards, All checks green.
- Run `npx prettier@3 --write` on changed files before committing.
- Release version check: a PR gets the next **minor** after the version on `main`
  (0.3.0 → 0.4.0). Use `npm run bump -- minor "what changed"` once per PR; it updates
  `package.json`, `APP_VERSION` in `src/Config.js` and `CHANGELOG.md` together.
- Commit messages: Conventional Commits style, explain why.

## Apps Script constraints learned the hard way

- An add-on gets **one time-based trigger per user** (the 6am daily check uses it).
  Never create one-off/background time triggers — long jobs run in steps with a Continue
  button (see `recolourStep_` / `handleRecolourStep`).
- Card actions time out at 30 s. `Columns` widgets don't render in the Calendar event panel.
- Card icons can't be tinted; colour swatches are coloured text (`swatch_`).
- `VISITOR_PASS_EMAIL` lives in Script properties (Proxyclick address), not in code.
- Visitor pass uses `CalendarEventActionResponse.addAttendees` (needs
  `currentEventAccess: READ_WRITE`); the user still clicks Save.

- Weather (`src/Weather.js`) is the only outside call: Open-Meteo, city name or coordinates only,
  never event text. The manifest whitelists its two hosts. The kit's `Utilities.formatDate` mock does
  not implement `h:mm a`, so tests don't assert time text.

## Styling

SAS design system via the kit's tokens: SAS Blue `#001e5f` (primary, filled buttons),
SAS Red `#ab162b` (needs attention), muted `#5a5b5f`. Calendar colours: Leadership = Blueberry,
Learning platforms = Tomato, Projects = Banana, Team meetings = Peacock, Vendors = Sage, PD = Lavender,
Social = Flamingo, Personal/OOO + declined = Graphite. Calendar's colour labels were renamed
to match (only these 8 exist).

## Releasing

- One CHANGELOG entry per version (`npm run bump` writes it). Cut a release once the PRs are merged to `main`.
- Releases are deployed by the shared EdTech account, not a personal one: run `clasp login` as that
  account before `npm run release`.
- After every release, push to Apps Script: `npm run release` (tests, `clasp push`, then a numbered
  Apps Script version named `v<package.json version>`). Run it from an up-to-date `main`.
- `npm run release` uses `clasp push --force`. Without it, clasp silently skips a push that changes
  the manifest ("Skipping push") and still saves a version of the old remote code: Apps Script
  version 3 (labelled v0.12.0) is such a stale copy; use version 4. Check that the output says
  "Pushed N files".
- Merge only through the merge queue (squash, auto-merge once green); never `--admin`.

## Next up

- Private Google Workspace Marketplace listing: the kit is in `marketplace/` (icons, banner) and
  `docs/marketplace.md` (store text, setup notes). The GCP project already exists. Still to do by
  hand: turn on GitHub Pages (the listing's terms, privacy and support links point at it), the
  screenshots, linking the script to the GCP project, and the IT install.
