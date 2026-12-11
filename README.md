# Meeting Assistant

SAS Google Calendar add-on, built on the [sas-apps-script-kit](https://github.com/sas-technology/sas-apps-script-kit) layout.

- **Colour-coding**: 8 categories mapped to the Google colours closest to the SAS palette; declined events go Graphite.
  New and changed events are coloured automatically (incremental sync: only what changed).
- **Event panel**: key attendees + recent email threads, category dropdown (Apply / Reset),
  **Campus access** (one click adds the Proxyclick guest (Script property `VISITOR_PASS_EMAIL`) so it sends visitor passes), today's load.
- **Weather**: forecast for your home city on the homepage and for each event's hour (Open-Meteo; only the city name is sent).
- **Menu (⋮)**: Recolour events · Colour new events now · Rules sheet · Automation on/off · Settings · About (version, last run, events that need a category).
- **Rules**: built-in defaults until you create your own rules Sheet (⋮ → Rules sheet). Each person gets their own,
  so the add-on can be shared with the T&I team later.

## Layout

| Path                  | What                                                                                                      |
| --------------------- | --------------------------------------------------------------------------------------------------------- |
| `src/Config.js`       | Version, SAS theme tokens, Google colours, default categories + rules, rules Sheet                        |
| `src/Categorise.js`   | Title → category (remembered titles first, then rules)                                                    |
| `src/Colouring.js`    | Recolouring, incremental sync, triggers                                                                   |
| `src/Cards.js`        | Homepage, event panel, menu cards                                                                         |
| `src/appsscript.json` | Manifest (scopes, menu, icon)                                                                             |
| `marketplace/`        | Private Marketplace listing: icons, store text, screenshot checklist, GCP + IT setup notes                |
| `tests/`              | Node tests on the kit's `test-mocks` sandbox (`as-mocks.js`) + Calendar/CardService fakes in `sandbox.js` |

## First time

    npm run setup      # installs clasp, signs in, links to your Script ID (or creates a project)
    npm run push       # tests, then pushes src/ to Apps Script

Then: Deploy → Test deployments → Install. In the add-on: ⋮ → Recolour events, then ⋮ → Turn automation on.

## Day to day

    npm test                          # all tests (synthetic data only)
    npm run watch                     # push on every save
    npm run bump -- minor "what"      # version in package.json + Config.js + CHANGELOG
    npm run release                   # test, push, save a numbered Apps Script version
    npm run check                     # org PII scan + page-delivery check

`assets/social-preview-1280x640.png` is the GitHub social preview (Settings › Social preview) and the docs site's share image.
The icon lives in My Drive (`meeting-assistant-96.png`, anyone with the link); `assets/` keeps the source.

## Licence

[MIT](LICENSE) © Singapore American School. The code is free to reuse; the SAS name and logo are not part of the licence.
