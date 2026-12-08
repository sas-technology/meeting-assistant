---
---

# Marketplace and IT setup

[Docs home](./)

Everything needed to publish Meeting Assistant as a **private** Google Workspace Marketplace app
for the SAS domain, and to have IT install it for the T&I group or OU.

Nothing here has been run against the live GCP project or Admin console yet. Items marked
**Confirm** are limits and menu names recalled from Google's documentation and should be checked
against the console form when you reach that step.

## Contents

| Path                                   | What                                                           |
| -------------------------------------- | -------------------------------------------------------------- |
| `marketplace/icons/` in the repository | App icon at 32, 48, 96 and 128 px (square PNG, from `assets/`) |
| This page                              | Store listing text, screenshot checklist, setup and IT notes   |

The 96 px file is the same image already used as the add-on logo. The 32, 48 and 128 px files are
resampled from `assets/meeting-assistant-256.png`.

## Store listing text

**Name:** Meeting Assistant

**Short description** (about 150 characters; **Confirm** the console limit):

> Colour-codes your Calendar by category, shows key attendees and recent emails on each event, and adds the campus visitor-pass guest in one click.

**Detailed description:**

> Meeting Assistant lives in the Google Calendar side panel and takes the sorting out of a busy week.
>
> **Colour-coding that looks after itself.** Events are sorted into eight categories (leadership
> and 1:1s, LMS, projects, team, vendors, training, social, personal) using simple keyword rules
> you can edit in your own Google Sheet. New and changed events are coloured automatically.
> Events you decline fade to Graphite. Colours are personal: attendees never see them and no
> notifications are sent.
>
> **Know who you are meeting.** Open any event to see the key attendees with their recent email
> threads, a category you can apply or reset, and how heavy your day is.
>
> **Campus access in one click.** Add the visitor-pass guest to an event so visitors receive their
> campus pass. You review the event and click Save as usual.
>
> **Yours to tune.** Each person gets their own rules Sheet, so the defaults are just a starting
> point.
>
> Built by Technology & Innovation for SAS. Available to the SAS domain only.

**Category:** Productivity (**Confirm** against the category list in the console).

**Support:** the T&I help address or ticket form. Use the real one when filling in the console;
it is deliberately not stored in this repo.

## Graphics

| Asset             | Size                        | Status                                               |
| ----------------- | --------------------------- | ---------------------------------------------------- |
| Application icons | 32, 48, 96, 128 px          | Done: `marketplace/icons/`                           |
| Card banner       | 220 x 140 px (**Confirm**)  | To make: icon on SAS Blue, no text smaller than 14px |
| Screenshots       | 1280 x 800 px (**Confirm**) | To capture: see checklist                            |

## Screenshot checklist

Use a throwaway calendar with **synthetic data only**: invented event titles, invented people at
`example.org` addresses, no real students, staff, visitors or meetings. Do not capture the real
visitor-pass address; use a placeholder when showing the Campus access card.

- [ ] 1. Week view with every category colour visible (one event per category)
- [ ] 2. Event panel: key attendees with recent email threads
- [ ] 3. Event panel: category dropdown with Apply and Reset
- [ ] 4. Event panel: Campus access card
- [ ] 5. Today's load section
- [ ] 6. Menu (⋮): Recolour events, Rules sheet, Automation on/off, About
- [ ] 7. Rules Sheet open on the Categories and Rules tabs
- [ ] Each file is 1280 x 800, PNG or JPG, with no personal data in the frame, the tab bar or the
      account chip
- [ ] Check the full-size image once more for real names in the browser chrome

## Setup: GCP project

The add-on currently runs on the default Apps Script project. A Marketplace listing needs a
**standard** Google Cloud project instead.

1. In the Google Cloud console, create a project under the SAS organisation (for example
   `meeting-assistant`). Note the **project number** (not the ID).
2. In the Apps Script editor, open **Project Settings**, then **Change project**, and paste the
   project number. The script owner must have access to the project.
3. In the GCP project, enable these APIs (**Confirm** the list against the manifest):
   - Google Calendar API
   - People API
   - Gmail API
   - Google Workspace Marketplace SDK
4. Open **OAuth consent screen** and set **User type: Internal**. Fill in the app name, support
   email and the add-on logo. Internal apps are limited to the SAS domain and, as far as we know,
   skip Google's public verification. **Confirm** this with Google's current policy, because the
   scopes below include restricted and sensitive ones.
5. Add the scopes from `src/appsscript.json` in the repository in the repository. They must match the manifest exactly:

| Scope                                 | Why the add-on needs it                                                      |
| ------------------------------------- | ---------------------------------------------------------------------------- |
| `calendar`                            | Read and recolour events                                                     |
| `calendar.addons.execute`             | Run as a Calendar add-on                                                     |
| `calendar.addons.current.event.read`  | Read the open event                                                          |
| `calendar.addons.current.event.write` | Add the visitor-pass guest to the open event                                 |
| `gmail.readonly`                      | Recent email threads with key attendees                                      |
| `spreadsheets`                        | Create and read each person's rules Sheet                                    |
| `directory.readonly`                  | Look up attendee names                                                       |
| `script.scriptapp`                    | The 6am automation trigger                                                   |
| `script.external_request`             | Weather from Open-Meteo.com, limited by `urlFetchWhitelist` to its two hosts |
| `userinfo.email`                      | Identify the signed-in user                                                  |

## Setup: versioned deployment

Marketplace needs a numbered version, not HEAD.

1. `npm test`, then `npm run release`. It pushes `src/` and saves a numbered Apps Script version
   named after `package.json`.
2. In Apps Script: **Deploy, New deployment, type Add-on**, choose that version, and deploy.
3. Copy the **Deployment ID**. The Marketplace SDK asks for it.
4. For every later release, bump the version, run `npm run release`, then update the deployment
   to the new version.

## Setup: Marketplace SDK configuration

In the GCP project, open **Google Workspace Marketplace SDK**.

1. **App Configuration**
   - Visibility: **Private** (SAS domain only)
   - Installation settings: allow individual install and admin install
   - App integration: **Google Workspace add-on**, then paste the Apps Script Deployment ID
   - OAuth scopes: paste the same list as above
   - Developer information: T&I name, support and website
2. **Store Listing**: paste the text above, upload the icons and banner, add the screenshots,
   pick the category and language.
3. **Publish**. Private apps are expected to publish without Google review (**Confirm**).
   A privacy policy link is asked for: use the [privacy policy](privacy) page on this site, once Pages is on. A terms link may also be asked for; if so, point it at SAS's own pages.

## Setup: IT install for T&I

Ask IT (a Super Admin) to:

1. Open **Admin console, Apps, Google Workspace Marketplace apps**, then **Add app** and
   search for Meeting Assistant under the domain's private apps. (**Confirm** the menu names.)
2. Choose **Admin install** and limit it to the **T&I group or OU**, not the whole domain.
3. Accept the data-access prompt listing the scopes above.
4. Tell the team to reload Calendar. The add-on appears in the right-hand side panel.

After install:

- **Set `VISITOR_PASS_EMAIL`** in the Apps Script project's Script properties. It is one value for
  all users, set once by the script owner. Until it is set, the Campus access card explains how.
- Each person opens **⋮, Rules sheet** to create their own rules Sheet. Their rules are stored in
  their own user properties, so nobody else sees them.
- Each person runs **⋮, Recolour events**, then **⋮, Turn automation on**.

## Decisions for the owner

These are not changed in this PR.

- **Script ownership.** The script and GCP project belong to whoever creates them. Consider a
  shared T&I owner account or a shared-drive-owned project so the add-on survives a staff change.
- **Logo hosting.** `logoUrl` in `src/appsscript.json` in the repository points at a file in the owner's My Drive.
  Moving it to a shared location avoids a broken logo if that file is removed.
- **Broad scopes.** `calendar`, `gmail.readonly` and `spreadsheets` are wide. Check with IT and the
  data-protection lead that the T&I rollout is covered before widening beyond the group.
