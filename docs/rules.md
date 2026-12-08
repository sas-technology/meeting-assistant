---
---

# Rules and categories

[Docs home](./)

## Default categories

| Category           | Google colour |
| ------------------ | ------------- |
| Leadership & 1:1s  | Blueberry     |
| Learning platforms | Tomato        |
| Projects & builds  | Banana        |
| Team meetings      | Peacock       |
| Vendors & external | Sage          |
| PD & training      | Lavender      |
| Social             | Flamingo      |
| Personal / OOO     | Graphite      |

Declined events always go Graphite. Only these eight colours are used.

## Default rules

The defaults are generic keywords, with no names of people or vendors. They are only a starting
point until you create your own rules Sheet. Checked top to bottom, first match wins:

| Category           | Examples it matches                                                          |
| ------------------ | ---------------------------------------------------------------------------- |
| Leadership & 1:1s  | 1:1, one-on-one, leadership, budget, check-in, working breakfast, onboarding |
| Personal / OOO     | out of office, OOO, PTO, annual leave, day off, dentist, focus time          |
| Social             | party, celebration, potluck, birthday, farewell, drinks, team lunch          |
| Learning platforms | toddle, gradebook, grading, report card, LMS, assignment                     |
| Team meetings      | THC, team meeting, all-hands, stand-up, retro, help desk                     |
| Vendors & external | vendor, supplier, procurement, renewal, demo, contract, walkthrough          |
| PD & training      | training, workshop, webinar, conference, summit, professional development    |
| Projects & builds  | project, dashboard, app, apps script, sprint, launch, migration              |

## Your own rules Sheet

Open the three-dot menu, then **Rules sheet**, to create a Sheet in your own Drive. It has three
tabs.

- **Categories:** one row per category. Pick its colour from the dropdown.
- **Rules:** a category and a pattern per row. Drag rows to change priority.
- **How it works:** a short reminder.

Patterns are case-insensitive regular expressions. Plain words work: `workshop|webinar` means
"workshop or webinar". `^` means starts with, `$` means ends with and `\b` marks a word boundary.
A pattern that is not a valid expression is matched as plain text and reported as a warning.

Changes apply within ten minutes, or straight away with **Rules sheet**, then **Reload**. To
recolour everything after a big change, use **Recolour events**.

Your Sheet belongs to you. Nobody else sees it, and each person keeps their own category names.
If your Sheet cannot be opened, or its Categories tab is empty, the add-on falls back to the
defaults and says so.
