---
---

# Development

Meeting Assistant is a Google Calendar add-on written in Apps Script (V8), built on the SAS apps
kit layout. The source is public at
[github.com/sas-technology/meeting-assistant](https://github.com/sas-technology/meeting-assistant)
under the MIT licence.

## Layout

| Path                  | What                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------ |
| `src/Config.js`       | Version, SAS theme tokens, Google colours, default categories and rules, rules Sheet |
| `src/Categorise.js`   | Title to category: remembered titles first, then rules                               |
| `src/Colouring.js`    | Recolouring, incremental sync, triggers                                              |
| `src/Cards.js`        | Homepage, event panel and menu cards                                                 |
| `src/Weather.js`      | Weather from Open-Meteo: settings, forecast fetch and cache, pure helpers            |
| `src/appsscript.json` | Manifest: scopes, menu, icon                                                         |
| `tests/`              | Node tests on the kit's `test-mocks` sandbox plus Calendar and CardService fakes     |
| `marketplace/`        | Marketplace icons                                                                    |
| `docs/`               | This site: GitHub Pages (Jekyll) on the SAS design system; see "Docs site" below     |

## Day to day

```text
npm run setup      # install clasp, sign in, link to your Script ID
npm test           # all tests, synthetic data only
npm run check      # org PII scan and page check
npm run bump -- minor "what changed"   # version in package.json, Config.js and CHANGELOG
npm run release    # test, clasp push, save a numbered Apps Script version
```

Tests run in Node with fakes for Calendar, CardService, Properties, Cache and Lock. They record
what the card code builds, so they check content and behaviour, not how a card looks in Calendar.

## Releases

- Every pull request takes the next **minor** version after `main`. `npm run bump` updates
  `package.json`, `APP_VERSION` in `src/Config.js`, `CHANGELOG.md` and the changelog page on this
  site together. The Release version check refuses any other number.
- Merges go through the merge queue (squash, auto-merge once the checks pass).
- After a release, push to Apps Script with `npm run release`. The test deployment runs HEAD; a
  Marketplace deployment should point at a numbered version.
- Each release gets a GitHub release whose notes list the versions it covers.

## Constraints learned the hard way

- An add-on gets **one time-based trigger per user**. The 6am daily check uses it, so long jobs
  run in steps with a Continue button and never create one-off triggers.
- Card actions time out after 30 seconds.
- `Columns` widgets do not render in the Calendar event panel.
- Card icons cannot be tinted, so colour swatches are coloured text.
- The visitor-pass address lives in the Script property `VISITOR_PASS_EMAIL`, not in the code.
- Visitor pass uses `CalendarEventActionResponse.addAttendees`, which needs
  `currentEventAccess: READ_WRITE`. The user still clicks Save.

## Weather

`src/Weather.js` calls Open-Meteo (a geocoding request for the city, then a forecast request) with
`UrlFetchApp`. The manifest limits outside requests to its two hosts with `urlFetchWhitelist` and
adds the `script.external_request` scope. The city name and coordinates are the only things sent,
the forecast is cached for 30 minutes, and a failure shows no weather rather than an error. Tests
use a fake `UrlFetchApp` and assert that no event title, place or account detail appears in any
request.

## Data and privacy

- Colours are personal: attendees never see them and updates are sent with notifications off.
- Rules and remembered titles are stored in each user's own properties and Drive.
- Tests and examples use synthetic data only (example.org and example.com addresses).
- The add-on reads Calendar, recent Gmail threads with attendees and the directory, and creates one
  Sheet per user. The full scope list and the reason for each is on
  [Marketplace and IT setup](marketplace).

## Contributing

Every change goes through a pull request from a branch. Run the tests and Prettier before
committing, add a CHANGELOG entry through `npm run bump`, and fill in the pull request template. A
human reviews every pull request.

## Docs site

The site is built by GitHub Pages from `docs/` on `main`, with no build step of our own.

- **Look:** `assets/css/sas/` holds the SAS design system's `tokens.css` and component `bundle.css`,
  copied from the design system. Don't edit them here; copy them again when the system changes.
  `assets/css/site.css` is only page glue and uses tokens, never raw colours.
- **Layout:** `_layouts/default.html` uses the design system's page shell: a header with search,
  the section sidebar, the page, an "On this page" panel and previous and next links.
- **Adding a page:** add the Markdown file with an empty front matter block, give it a title in
  `_config.yml`, and add it to its section in `_data/nav.yml`. The sidebar, previous and next
  links and search all follow that file.
- **Search** and the "On this page" panel are built in the browser by `assets/js/docs.js` from
  `search.json`, which Jekyll generates from every page in the nav.
