---
---

# User guide

[Docs home](./)

Open Google Calendar and click the Meeting Assistant icon in the right-hand side panel.

## Homepage

The homepage shows your day at a glance.

- **Today:** how many meetings you have, how many hours they book, and how many are back-to-back.
  A ten-cell bar shows the load and turns red above six hours.
- **Now or next:** the meeting happening now, or the next one with a countdown such as "in 25 min".
  Tap it to open its panel.
- **Agenda:** up to eight meetings, each with a colour swatch and its category. Rows without a
  category are flagged. Tap a row to open the event.
- **Weather:** how it is now, today's high and low and the chance of rain for your home city.
- **Needs attention:** a count of upcoming events that have no colour yet.
- **Colour key:** the categories and their colours, collapsed by default.
- **Footer buttons:** **Colour new events** and **Rules sheet**.

## Event panel

Open any event on your primary calendar.

- **Details:** time and length, location, guest responses, a warning if the meeting clashes with
  another one (tap it to jump there) and a **Join meeting** button when the event has a video link.
- **Weather:** the forecast for the event's hour at your home city, when the event is within the
  next 16 days.
- **Key attendees:** organiser first, then people who accepted. Each has an **Emails** button that
  lists recent threads with them. Shown only when someone else is invited.
- **Category:** the current category, a dropdown to change it, and two options. **Remember for this
  title** applies the choice to titles that start the same way. **Apply to the whole series** is
  offered for recurring events. Use **Apply** or **Reset** in the footer.
- **Campus access:** see below.
- **Today:** the same load summary as the homepage.

### Campus access

For events with outside guests, **Add visitor pass** adds the Proxyclick guest to the event. Save
the event and Proxyclick sends each guest their pass. If the address has not been set up, the card
says how.

## Menu

Open the three-dot menu in the add-on header.

| Item                     | What it does                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------ |
| Recolour events          | Recolours everything in steps, with a **Continue** button between steps                          |
| Colour new events now    | Colours what changed since the last check                                                        |
| Rules sheet              | Opens or creates your personal rules Sheet; **Reload** applies edits now                         |
| Settings                 | Home city, temperature units, weather on or off; shows automation, visitor pass and rules status |
| Turn automation on / off | New and changed events are coloured within minutes, plus a 6am daily check                       |
| About                    | Version, last run, and events that need a category                                               |

Recolouring runs in steps because an add-on gets one time-based trigger per user and card actions
time out after 30 seconds.

## Settings and weather

Open the three-dot menu, then **Settings**.

- **Home city:** the city weather is shown for. It is Singapore until you change it. If the city
  cannot be found, the old one is kept and you are told.
- **Temperature:** Celsius or Fahrenheit.
- **Show weather:** switch it off and no weather requests are made.
- **Status:** whether automation is on (with a button to switch it), whether the visitor pass is
  set up, and whether you are using your own rules Sheet.

Weather comes from Open-Meteo.com. Only your home city's name is sent, never event details. See
the [privacy policy](privacy).

## How colours are chosen

1. A title you chose to **remember** wins.
2. Otherwise the rules are checked from top to bottom and the first match wins.
3. Events you have declined go Graphite.
4. Out-of-office events go to Personal / OOO.

See [Rules and categories](rules) for the defaults and how to edit them.
