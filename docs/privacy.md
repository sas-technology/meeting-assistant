---
---

# Privacy policy

Last updated: 8 December 2026

This policy covers **Meeting Assistant**, a Google Calendar add-on built by Technology &
Innovation (T&I) at Singapore American School (SAS) for SAS staff. It describes what the add-on
reads, what it changes, what it stores and what it does not do.

## In short

- The add-on runs inside your own Google account. It has no analytics or advertising.
- It does not send your data to T&I. Apart from Google's own services (Calendar, Gmail, Google
  Workspace directory, Google Sheets and Apps Script), the only outside service it contacts is
  Open-Meteo.com, for weather, and only your home city's name goes there. You can turn weather off.
- It changes event colours, and adds a visitor-pass guest only when you click the button.
- Colours, rules and remembered titles are yours alone.

## What the add-on can access

| Google service                  | What it reads                                                                                                                                                                                                          | Why                                                      |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Calendar                        | Event titles, times, locations, guest lists and responses, video-call links and colours on your primary calendar                                                                                                       | To colour events, show your day and fill the event panel |
| Gmail                           | Only the **Subject** line and date of up to six recent threads to or from one attendee, and only when you tap **Emails**. Message bodies are not read                                                                  | To show recent conversations with that person            |
| Directory                       | Name, job title and photo of colleagues in your own Google Workspace domain                                                                                                                                            | To show who an attendee is                               |
| Google Sheets                   | Your personal rules Sheet, which the add-on creates in your Drive                                                                                                                                                      | To keep your categories and rules                        |
| Your account                    | Your email address                                                                                                                                                                                                     | To work out which domain's directory to use              |
| Open-Meteo.com (outside Google) | Nothing about you is read from it. It receives only your **home city's name** (to find its coordinates), then those coordinates (to get the forecast). Event titles, places, guests and account details are never sent | To show the weather                                      |

The add-on asks for these Google permissions (scopes): Calendar, Calendar add-on access, Gmail
read-only, Sheets, directory read-only, Apps Script triggers, your email address, and permission to make outside web requests (used only for weather, and limited to Open-Meteo.com). Gmail access
is read-only, and the add-on does not send, delete or change any email.

## What it changes

- **Event colour** only. Updates are made with guest notifications switched off, and other
  attendees never see your colours.
- **Visitor pass.** When you click **Add visitor pass**, the add-on adds SAS's visitor-system
  address to the open event as a guest. You still click Save, so nothing is sent without you. Once
  that guest is on the event, SAS's visitor system (Proxyclick) receives the invitation like any
  other guest and handles it under SAS's own arrangements with that provider.
- **Your rules Sheet.** The add-on creates it in your Drive the first time you open **Rules sheet**.

## Weather

Weather comes from [Open-Meteo.com](https://open-meteo.com), a free weather service. The add-on
asks it for the forecast for your home city, which is Singapore until you change it in Settings.
Event details are never part of a weather request, so the forecast on an event is for your home
city at the event's time, not for where the event is held. Open-Meteo receives the request from
Google's servers, and its handling of requests is described on its own site.

## What it stores, and where

| What                                                                                                                                                                                                                         | Where                                                                                                        | How long                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------- |
| Link to your rules Sheet, your remembered titles and the category you chose for each, a calendar sync marker, a summary of the last run, and your weather settings (home city, units, on or off) with the city's coordinates | The add-on's per-user storage in your Google account                                                         | Until you remove them      |
| Your rules Sheet                                                                                                                                                                                                             | Your own Google Drive                                                                                        | Until you delete it        |
| A copy of your rules, kept briefly to be fast                                                                                                                                                                                | Per-user cache                                                                                               | Up to 10 minutes           |
| Name, title and photo of colleagues you have looked up                                                                                                                                                                       | Per-user cache                                                                                               | Up to 6 hours              |
| The latest weather forecast for your home city                                                                                                                                                                               | Per-user cache                                                                                               | Up to 30 minutes           |
| The visitor-pass address                                                                                                                                                                                                     | The add-on's script settings, set once by the add-on owner. It is an organisation address, not personal data | Until the owner changes it |

## Logs

When something goes wrong, Apps Script and Google Cloud keep error logs. These logs can include the
title of an event that could not be coloured and the email address of a colleague whose directory
lookup failed. They are visible to the people who administer the add-on's Google Cloud project and
follow Google's logging retention settings.

## What it does not do

- It does not read the body of your emails.
- It does not send your data to any server outside Google, other than your home city's name and
  its coordinates to Open-Meteo.com for weather.
- It does not use your data for advertising, sell it, or share it with third parties.
- It does not use your data to train artificial intelligence or machine learning models. The
  add-on does not use AI.
- It does not track you or run analytics.

## Google API Services User Data Policy

Meeting Assistant's use and transfer of information received from Google APIs adheres to the
[Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy),
including the Limited Use requirements.

## Students, families and other people on your calendar

The add-on is a tool for staff. It shows what is already on your own calendar, on your own screen,
in the same way Calendar does. If an event includes a student, parent or visitor, their details
appear only to you. The add-on does not collect them or keep them beyond the storage listed above.

## Your choices

- **Turn off automatic colouring:** menu, then **Turn automation on / off**.
- **Turn off weather:** menu, then **Settings**, then switch off **Show weather**. No weather
  requests are made while it is off. You can also change your home city there.
- **Delete your rules and remembered titles:** delete your rules Sheet in Drive, and ask T&I to
  clear your stored settings.
- **Remove access:** remove the add-on, or revoke it under Google Account, Security, Third-party
  access.

## Changes to this policy

Changes are published on this page, with the date above, and noted in the
[changelog](changelog).

## Contact

Questions about this policy or about your data: contact SAS Technology & Innovation through the
usual SAS IT help channel.
