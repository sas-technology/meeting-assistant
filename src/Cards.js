/** Everything the add-on shows: homepage, event panel, menu (⋮) cards. */

// ───────────────────────── Styling helpers ─────────────────────────

function font_(text, color) {
  return '<font color="' + color + '">' + text + "</font>";
}
function muted_(text) {
  return font_(text, THEME.muted);
}
function kicker_(text) {
  return text.toUpperCase();
}
/** A round dot in a colour, like Google Calendar's (icons can't be tinted; text can). */
function dot_(hex) {
  return font_("●", hex);
}
/** The round dot for a category's Calendar colour. */
function swatch_(category) {
  return dot_(cats_()[category].hex);
}

function primaryButton_(label, action) {
  return CardService.newTextButton()
    .setText(label)
    .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
    .setBackgroundColor(THEME.accent)
    .setOnClickAction(action);
}

function secondaryButton_(label, action) {
  return CardService.newTextButton()
    .setText(label)
    .setTextButtonStyle(CardService.TextButtonStyle.OUTLINED)
    .setOnClickAction(action);
}

function action_(fn, params) {
  const a = CardService.newAction().setFunctionName(fn);
  return params ? a.setParameters(params) : a;
}

function icon_(name) {
  return CardService.newIconImage().setMaterialIcon(
    CardService.newMaterialIcon().setName(name),
  );
}

function header_(title, subtitle) {
  const h = CardService.newCardHeader()
    .setTitle(title)
    .setImageUrl(LOGO_URL)
    .setImageStyle(CardService.ImageStyle.SQUARE);
  if (subtitle) h.setSubtitle(subtitle);
  return h;
}

/** The SAS banner as the first widget of a card (homepage). */
function banner_() {
  return CardService.newImage()
    .setImageUrl(BANNER_URL)
    .setAltText("Meeting Assistant, Singapore American School");
}

function params_(e) {
  return (
    (e && e.commonEventObject && e.commonEventObject.parameters) ||
    (e && e.parameters) ||
    {}
  );
}

function formatWhen_(ev) {
  const tz = Session.getScriptTimeZone();
  if (ev.start && ev.start.dateTime)
    return Utilities.formatDate(
      new Date(ev.start.dateTime),
      tz,
      "EEE d MMM · h:mm a",
    );
  return ev.start && ev.start.date ? ev.start.date + " (all day)" : "";
}

function simpleCard_(title, text) {
  return CardService.newCardBuilder()
    .setHeader(header_(title))
    .addSection(
      CardService.newCardSection().addWidget(
        CardService.newTextParagraph().setText(muted_(text)),
      ),
    )
    .build();
}

// ───────────────────────── Homepage ─────────────────────────

function onHomepage() {
  const tz = Session.getScriptTimeZone();
  const card = CardService.newCardBuilder().setHeader(
    header_(
      "Meeting Assistant",
      Utilities.formatDate(new Date(), tz, "EEEE d MMMM"),
    ),
  );
  let load = null;
  try {
    load = getTodayLoad_();
  } catch (err) {
    console.error("Today load failed", err);
  }
  card.addSection(CardService.newCardSection().addWidget(banner_()));
  if (load) {
    card.addSection(buildGlanceSection_(load, Date.now()));
    const wx = buildWeatherSection_(Date.now());
    if (wx) card.addSection(wx);
    const agenda = buildAgendaSection_(load, Date.now());
    if (agenda) card.addSection(agenda);
  } else {
    card.addSection(buildLoadSection_());
  }
  const todo = buildNeedsCategorySection_();
  if (todo) card.addSection(todo);
  card.addSection(buildLegendSection_());
  card.setFixedFooter(
    CardService.newFixedFooter()
      .setPrimaryButton(
        primaryButton_("Colour new events", action_("handleHomeColourNew")),
      )
      .setSecondaryButton(
        secondaryButton_("Rules sheet", action_("handleHomeRules")),
      ),
  );
  return [card.build()];
}

/** Pure: "now", "in 25 min", "in 1 h 5 min" or "ended" for a meeting, from epoch milliseconds. */
function untilLabel_(startMs, endMs, nowMs) {
  if (nowMs >= endMs) return "ended";
  if (nowMs >= startMs) return "now";
  const mins = Math.max(1, Math.round((startMs - nowMs) / 60000));
  if (mins < 60) return "in " + mins + " min";
  const h = Math.floor(mins / 60),
    m = mins % 60;
  return "in " + h + " h" + (m ? " " + m + " min" : "");
}

/** Pure: a ten-cell bar for booked hours against a six-hour day. Red from six hours up. */
function loadBar_(minutes) {
  const cells = Math.min(10, Math.round(minutes / 36));
  const hot = minutes > 360;
  return (
    font_("●".repeat(cells), hot ? THEME.accent2 : THEME.accent) +
    font_("○".repeat(10 - cells), THEME.muted)
  );
}

function timeLabel_(iso) {
  return Utilities.formatDate(
    new Date(iso),
    Session.getScriptTimeZone(),
    "h:mm a",
  );
}

/** The category an event shows as: its colour in Calendar if it has one, otherwise what the rules say. */
function categoryOf_(ev) {
  return (ev.colorId && categoryForColor_(ev.colorId)) || categorise_(ev);
}

function buildGlanceSection_(load, now) {
  const section = CardService.newCardSection().setHeader(kicker_("Today"));
  const hours = (load.minutes / 60).toFixed(1);
  const val = (v, hot) =>
    "<b>" + font_(v, hot ? THEME.accent2 : THEME.accent) + "</b>";
  section.addWidget(
    CardService.newDecoratedText()
      .setWrapText(true)
      .setText(
        val(String(load.count)) +
          (load.count === 1 ? " meeting · " : " meetings · ") +
          val(hours, load.minutes > 360) +
          " h booked" +
          (load.backToBack
            ? " · " +
              val(String(load.backToBack), load.backToBack >= 3) +
              " back-to-back"
            : ""),
      )
      .setStartIcon(icon_("event")),
  );
  section.addWidget(
    CardService.newTextParagraph().setText(loadBar_(load.minutes)),
  );
  const current = load.meetings.find(
    (ev) =>
      new Date(ev.start.dateTime).getTime() <= now &&
      new Date(ev.end.dateTime).getTime() > now,
  );
  const focus = current || load.next;
  if (focus) {
    const s = new Date(focus.start.dateTime).getTime();
    const f = new Date(focus.end.dateTime).getTime();
    section.addWidget(
      CardService.newDecoratedText()
        .setTopLabel(current ? "NOW" : "NEXT · " + untilLabel_(s, f, now))
        .setText("<b>" + (focus.summary || "Untitled") + "</b>")
        .setBottomLabel(
          timeLabel_(focus.start.dateTime) +
            " – " +
            timeLabel_(focus.end.dateTime),
        )
        .setWrapText(true)
        .setStartIcon(icon_(current ? "play_circle" : "schedule"))
        .setOnClickAction(action_("openEventCard", { eventId: focus.id })),
    );
  } else if (load.count) {
    section.addWidget(
      CardService.newDecoratedText()
        .setText(muted_("That's the last meeting of the day."))
        .setStartIcon(icon_("check_circle")),
    );
  } else {
    section.addWidget(
      CardService.newDecoratedText()
        .setText(muted_("No meetings today."))
        .setStartIcon(icon_("check_circle")),
    );
  }
  return section;
}

const AGENDA_MAX = 8;

function buildAgendaSection_(load, now) {
  if (!load.meetings.length) return null;
  const section = CardService.newCardSection().setHeader(kicker_("Agenda"));
  const cats = cats_();
  load.meetings.slice(0, AGENDA_MAX).forEach((ev) => {
    const cat = categoryOf_(ev);
    const past = new Date(ev.end.dateTime).getTime() <= now;
    const title = ev.summary || "Untitled";
    const mark = cat && cats[cat] ? swatch_(cat) : font_("○", THEME.accent2);
    const others = (ev.attendees || []).filter((a) => !a.self).length;
    section.addWidget(
      CardService.newDecoratedText()
        .setTopLabel(
          timeLabel_(ev.start.dateTime) + " – " + timeLabel_(ev.end.dateTime),
        )
        .setText(mark + "&nbsp;&nbsp;" + (past ? muted_(title) : title))
        .setBottomLabel(
          (cat || "Needs a category") +
            (others
              ? " · " + others + (others === 1 ? " other" : " others")
              : ""),
        )
        .setWrapText(true)
        .setOnClickAction(action_("openEventCard", { eventId: ev.id })),
    );
  });
  if (load.meetings.length > AGENDA_MAX)
    section.addWidget(
      CardService.newTextParagraph().setText(
        muted_("+ " + (load.meetings.length - AGENDA_MAX) + " more today"),
      ),
    );
  return section;
}

/** A nudge when events in the next 30 days have no category yet; null when all is coloured. */
function buildNeedsCategorySection_() {
  let list;
  try {
    list = listUncoloured_(30, 10);
  } catch (err) {
    console.warn("Needs-category check failed", err);
    return null;
  }
  if (!list.length) return null;
  return CardService.newCardSection()
    .setHeader(kicker_("Needs attention"))
    .addWidget(
      CardService.newDecoratedText()
        .setText(
          font_(
            "<b>" + list.length + (list.length === 10 ? "+" : "") + "</b>",
            THEME.accent2,
          ) + " upcoming events have no colour",
        )
        .setBottomLabel("Open About in the ⋮ menu to pick them off")
        .setStartIcon(icon_("label_important"))
        .setWrapText(true),
    );
}

function handleHomeColourNew() {
  const r = colourNewEvents();
  return CardService.newActionResponseBuilder()
    .setNavigation(
      CardService.newNavigation().pushCard(
        resultCard_(
          "Done",
          r
            ? r.changed +
                " event" +
                (r.changed === 1 ? "" : "s") +
                " coloured · " +
                r.scanned +
                " changed since last check"
            : "Another run is in progress. Try again in a minute.",
          "check_circle",
        ),
      ),
    )
    .build();
}

function handleHomeRules() {
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().pushCard(buildRulesCard_()))
    .build();
}

// ───────────────────────── Event panel ─────────────────────────

function onCalendarEventOpen(e) {
  const ctx = e && e.calendar;
  if (!ctx || !ctx.id) {
    // A new, unsaved event: the visitor pass still works; categories need a saved event
    return [
      CardService.newCardBuilder()
        .setHeader(header_("New event", "Save it to set a category"))
        .addSection(buildVisitorPassSection_((ctx && ctx.attendees) || []))
        .addSection(buildLoadSection_())
        .build(),
    ];
  }
  let ev;
  try {
    ev = Calendar.Events.get(CAL_ID, ctx.id);
  } catch (err) {
    return [
      simpleCard_(
        "Meeting Assistant",
        "This event isn't on your primary calendar, so it can't be categorised here.",
      ),
    ];
  }
  return [buildEventCard_(ev, ctx.attendees)];
}

/** Opens an event's panel from a list (e.g. "Needs a category" in About). */
function openEventCard(e) {
  const ev = Calendar.Events.get(CAL_ID, params_(e).eventId);
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().pushCard(buildEventCard_(ev)))
    .build();
}

/** Key attendees (if anyone but you) → category → today. Footer: Apply / Reset side by side. */
function buildEventCard_(ev, ctxAttendees) {
  const p = {
    eventId: ev.id,
    seriesId: ev.recurringEventId || "",
    title: ev.summary || "",
  };
  const footer = CardService.newFixedFooter()
    .setPrimaryButton(
      primaryButton_(
        "Apply",
        action_("handleSetCategory", Object.assign({ mode: "apply" }, p)),
      ),
    )
    .setSecondaryButton(
      secondaryButton_(
        "Reset",
        action_("handleSetCategory", Object.assign({ mode: "reset" }, p)),
      ),
    );

  const card = CardService.newCardBuilder().setHeader(
    header_(ev.summary || "Untitled event", formatWhen_(ev)),
  );
  const attendees = ctxAttendees || ev.attendees || [];
  const people = attendees.filter(
    (a) => !a.self && !a.resource && !isVisitorPass_(a.email),
  );
  const details = buildDetailsSection_(ev, attendees, findClashes_(ev));
  if (details) card.addSection(details);
  const wx = buildEventWeatherSection_(ev);
  if (wx) card.addSection(wx);
  if (people.length) card.addSection(buildAttendeesSection_(people));
  return card
    .addSection(buildCategorySection_(ev))
    .addSection(buildVisitorPassSection_(attendees))
    .addSection(buildLoadSection_())
    .setFixedFooter(footer)
    .build();
}

// ───────────────────────── Event details ─────────────────────────

/** Pure: "45 min", "1 h" or "1 h 30 min" between two ISO times; "" if either is missing. */
function durationLabel_(startIso, endIso) {
  if (!startIso || !endIso) return "";
  const mins = Math.round((new Date(endIso) - new Date(startIso)) / 60000);
  if (!(mins > 0)) return "";
  if (mins < 60) return mins + " min";
  const h = Math.floor(mins / 60),
    m = mins % 60;
  return h + " h" + (m ? " " + m + " min" : "");
}

/** Pure: "4 guests · 2 accepted · 1 declined · 1 awaiting" for the people (not rooms) on an event; "" if none. */
function guestSummary_(attendees) {
  const people = (attendees || []).filter((a) => !a.self && !a.resource);
  if (!people.length) return "";
  const n = (status) =>
    people.filter((a) => (a.responseStatus || "needsAction") === status).length;
  const parts = [people.length + (people.length === 1 ? " guest" : " guests")];
  if (n("accepted")) parts.push(n("accepted") + " accepted");
  if (n("declined")) parts.push(n("declined") + " declined");
  const waiting = n("needsAction") + n("tentative");
  if (waiting) parts.push(waiting + " awaiting");
  return parts.join(" · ");
}

/** Pure: a video-call link from the event, only if it is https; otherwise "". */
function joinUrl_(ev) {
  const points = (ev.conferenceData && ev.conferenceData.entryPoints) || [];
  const video = points.find((p) => p.entryPointType === "video" && p.uri);
  const url = ev.hangoutLink || (video && video.uri) || "";
  return /^https:\/\//.test(url) ? url : "";
}

/** Pure: your other meetings that overlap this one (not declined, not "free", not cancelled). */
function overlapping_(ev, items) {
  if (!ev.start || !ev.start.dateTime || !ev.end) return [];
  const s = new Date(ev.start.dateTime).getTime();
  const f = new Date(ev.end.dateTime).getTime();
  return (items || []).filter(
    (o) =>
      o.id !== ev.id &&
      o.status !== "cancelled" &&
      o.start &&
      o.start.dateTime &&
      o.transparency !== "transparent" &&
      (!o.eventType ||
        o.eventType === "default" ||
        o.eventType === "fromGmail") &&
      myStatus_(o) !== "declined" &&
      new Date(o.start.dateTime).getTime() < f &&
      new Date(o.end.dateTime).getTime() > s,
  );
}

function findClashes_(ev) {
  if (!ev.start || !ev.start.dateTime) return [];
  try {
    const res = Calendar.Events.list(CAL_ID, {
      timeMin: ev.start.dateTime,
      timeMax: ev.end.dateTime,
      singleEvents: true,
      orderBy: "startTime",
      maxResults: 20,
    });
    return overlapping_(ev, res.items || []);
  } catch (err) {
    console.warn("Clash check failed", err);
    return [];
  }
}

function buildDetailsSection_(ev, attendees, clashes) {
  const section = CardService.newCardSection().setHeader(kicker_("Details"));
  let rows = 0;
  const add = (widget) => {
    rows++;
    return section.addWidget(widget);
  };
  if (ev.start && ev.start.date && !ev.start.dateTime)
    add(
      CardService.newDecoratedText()
        .setTopLabel("TIME")
        .setText("All day")
        .setStartIcon(icon_("schedule")),
    );
  if (ev.start && ev.start.dateTime) {
    const length = durationLabel_(ev.start.dateTime, ev.end && ev.end.dateTime);
    add(
      CardService.newDecoratedText()
        .setTopLabel("TIME")
        .setText(
          timeLabel_(ev.start.dateTime) +
            (ev.end && ev.end.dateTime
              ? " – " + timeLabel_(ev.end.dateTime)
              : "") +
            (length ? muted_(" · " + length) : ""),
        )
        .setStartIcon(icon_("schedule")),
    );
  }
  if (ev.location)
    add(
      CardService.newDecoratedText()
        .setTopLabel("WHERE")
        .setText(ev.location)
        .setWrapText(true)
        .setStartIcon(icon_("place")),
    );
  const guests = guestSummary_(attendees);
  if (guests)
    add(
      CardService.newDecoratedText()
        .setTopLabel("GUESTS")
        .setText(guests)
        .setWrapText(true)
        .setStartIcon(icon_("group")),
    );
  (clashes || []).slice(0, 2).forEach((o) =>
    add(
      CardService.newDecoratedText()
        .setTopLabel(font_("CLASHES WITH", THEME.accent2))
        .setText(o.summary || "Untitled")
        .setBottomLabel(
          timeLabel_(o.start.dateTime) + " – " + timeLabel_(o.end.dateTime),
        )
        .setWrapText(true)
        .setStartIcon(icon_("warning"))
        .setOnClickAction(action_("openEventCard", { eventId: o.id })),
    ),
  );
  if ((clashes || []).length > 2)
    add(
      CardService.newTextParagraph().setText(
        muted_("+ " + (clashes.length - 2) + " more clashes"),
      ),
    );
  const url = joinUrl_(ev);
  if (url)
    add(
      CardService.newButtonSet().addButton(
        CardService.newTextButton()
          .setText("Join meeting")
          .setTextButtonStyle(CardService.TextButtonStyle.OUTLINED)
          .setOpenLink(CardService.newOpenLink().setUrl(url)),
      ),
    );
  return rows ? section : null;
}

function buildCategorySection_(ev) {
  const cats = cats_();
  const current = categoryForColor_(ev.colorId);
  const suggested = categorise_(ev);
  const section = CardService.newCardSection().setHeader(kicker_("Category"));

  let status;
  if (myStatus_(ev) === "declined")
    status = muted_("<b>Declined</b> · shown in " + DECLINED_COLOUR);
  else if (current)
    status =
      swatch_(current) +
      "&nbsp;&nbsp;<b>" +
      current +
      "</b> " +
      muted_("· " + cats[current].swatch);
  else if (suggested)
    status =
      font_("<b>Not coloured yet</b>", THEME.accent2) +
      muted_(" · suggested: " + suggested);
  else
    status =
      font_("<b>No rule matches this title</b>", THEME.accent2) +
      muted_(" · pick a category below");
  section.addWidget(
    CardService.newDecoratedText().setText(status).setWrapText(true),
  );

  const dropdown = CardService.newSelectionInput()
    .setType(CardService.SelectionInputType.DROPDOWN)
    .setTitle("Change to")
    .setFieldName("category");
  const selected = current || suggested;
  Object.keys(cats).forEach((cat) =>
    dropdown.addItem(cat + "  ·  " + cats[cat].swatch, cat, cat === selected),
  );
  section.addWidget(dropdown);

  const options = CardService.newSelectionInput()
    .setType(CardService.SelectionInputType.CHECK_BOX)
    .setFieldName("options")
    .addItem(
      "Remember for this title (and titles that start with it)",
      "remember",
      true,
    );
  if (ev.recurringEventId)
    options.addItem("Apply to the whole series", "series", true);
  section.addWidget(options);
  return section;
}

function handleSetCategory(e) {
  const p = params_(e);
  const inputs = (e.commonEventObject && e.commonEventObject.formInputs) || {};
  const read = (name) =>
    inputs[name]
      ? inputs[name].stringInputs.value
      : (e.formInputs && e.formInputs[name]) || [];
  const opts = read("options");
  const target =
    opts.indexOf("series") > -1 && p.seriesId ? p.seriesId : p.eventId;

  let category;
  if (p.mode === "reset") {
    saveTitleOverride_(p.title, null);
    category = categorise_({ summary: p.title });
  } else {
    category = read("category")[0];
    if (opts.indexOf("remember") > -1) saveTitleOverride_(p.title, category);
  }
  if (category) setColor_(target, cats_()[category].colorId);

  const msg = category
    ? category + (target === p.seriesId ? " · whole series" : "")
    : "Reset: no rule matches this title";
  const ev = Calendar.Events.get(CAL_ID, p.eventId);
  return CardService.newActionResponseBuilder()
    .setNotification(CardService.newNotification().setText(msg))
    .setNavigation(CardService.newNavigation().updateCard(buildEventCard_(ev)))
    .build();
}

// ───────────────────────── Campus access (Proxyclick visitor pass) ─────────────────────────

function isVisitorPass_(email) {
  const pass = visitorPassEmail_();
  return !!pass && String(email || "").toLowerCase() === pass;
}

/** Guests from outside your domain (not rooms, not Proxyclick). */
function externalGuests_(attendees) {
  const domain = (
    Session.getActiveUser().getEmail().split("@")[1] || ""
  ).toLowerCase();
  return attendees.filter(
    (a) =>
      a.email &&
      !a.resource &&
      !isVisitorPass_(a.email) &&
      a.email.indexOf("resource.calendar") === -1 &&
      domain &&
      !a.email.toLowerCase().endsWith("@" + domain),
  );
}

function buildVisitorPassSection_(attendees) {
  const section = CardService.newCardSection().setHeader(
    kicker_("Campus access"),
  );
  if (!visitorPassEmail_()) {
    return section.addWidget(
      CardService.newDecoratedText()
        .setWrapText(true)
        .setText(font_("<b>Visitor pass not set up</b>", THEME.accent2))
        .setBottomLabel(
          "Apps Script → Project Settings → Script properties: add VISITOR_PASS_EMAIL",
        )
        .setStartIcon(icon_("badge")),
    );
  }
  const hasPass = attendees.some((a) => isVisitorPass_(a.email));
  const visitors = externalGuests_(attendees);

  if (hasPass) {
    section.addWidget(
      CardService.newDecoratedText()
        .setWrapText(true)
        .setText("<b>" + font_("Visitor pass requested", THEME.accent) + "</b>")
        .setBottomLabel(
          "Proxyclick sends the pass to guests once the invite is saved",
        )
        .setStartIcon(icon_("badge")),
    );
    return section;
  }
  section.addWidget(
    CardService.newDecoratedText()
      .setWrapText(true)
      .setText(
        visitors.length
          ? font_(
              "<b>" +
                visitors.length +
                " outside guest" +
                (visitors.length > 1 ? "s" : "") +
                " · no visitor pass</b>",
              THEME.accent2,
            )
          : "No visitor pass",
      )
      .setBottomLabel(
        "Adds " +
          visitorPassEmail_() +
          " as a guest. Save the event to send it.",
      )
      .setStartIcon(icon_("badge")),
  );
  section.addWidget(
    CardService.newButtonSet().addButton(
      (visitors.length ? primaryButton_ : secondaryButton_)(
        "Add visitor pass",
        action_("handleAddVisitorPass"),
      ),
    ),
  );
  return section;
}

/** Adds Proxyclick to the event that's open in Calendar. You still click Save, so nothing sends without you. */
function handleAddVisitorPass() {
  return CardService.newCalendarEventActionResponseBuilder()
    .addAttendees([visitorPassEmail_()])
    .build();
}

// ───────────────────────── Attendees & emails ─────────────────────────

function buildAttendeesSection_(attendees) {
  const people = attendees.filter(
    (a) =>
      !a.self &&
      !a.resource &&
      a.email &&
      a.email.indexOf("resource.calendar") === -1,
  );
  const rank = (a) =>
    a.organizer ? 0 : a.responseStatus === "accepted" ? 1 : 2; // organiser, accepted, rest
  people.sort((a, b) => rank(a) - rank(b));

  const section = CardService.newCardSection().setHeader(
    kicker_("Key attendees") + " · " + people.length,
  );
  if (people.length > 3)
    section.setCollapsible(true).setNumUncollapsibleWidgets(3);

  people.slice(0, MAX_ATTENDEES).forEach((a) => {
    const profile = getProfile_(a.email, a.displayName);
    const row = CardService.newDecoratedText()
      .setText(
        "<b>" +
          profile.name +
          "</b>" +
          (a.organizer ? font_(" · organiser", THEME.accent) : ""),
      )
      .setBottomLabel([profile.title, a.email].filter(Boolean).join(" · "))
      .setWrapText(true)
      .setButton(
        CardService.newTextButton()
          .setText("Emails")
          .setTextButtonStyle(CardService.TextButtonStyle.OUTLINED)
          .setOnClickAction(
            action_("handleViewEmails", { email: a.email, name: profile.name }),
          ),
      );
    if (profile.photo)
      row.setStartIcon(
        CardService.newIconImage()
          .setIconUrl(profile.photo)
          .setImageCropType(CardService.ImageCropType.CIRCLE),
      );
    else row.setStartIcon(icon_("person"));
    section.addWidget(row);
  });
  if (people.length > MAX_ATTENDEES) {
    section.addWidget(
      CardService.newTextParagraph().setText(
        muted_("+ " + (people.length - MAX_ATTENDEES) + " more not shown"),
      ),
    );
  }
  return section;
}

/** Directory lookup, cached for 6 hours so reopening events is fast. */
function getProfile_(email, fallbackName) {
  const cache = CacheService.getUserCache();
  const hit = cache.get("p:" + email);
  if (hit) return JSON.parse(hit);

  const profile = {
    name: fallbackName || email.split("@")[0],
    title: "",
    photo: "",
  };
  const domain = (
    Session.getActiveUser().getEmail().split("@")[1] || ""
  ).toLowerCase();
  if (domain && email.toLowerCase().endsWith("@" + domain)) {
    try {
      const res = People.People.searchDirectoryPeople({
        query: email,
        readMask: "names,photos,organizations",
        sources: ["DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE"],
        pageSize: 1,
      });
      const person = res.people && res.people[0];
      if (person) {
        if (person.names && person.names[0])
          profile.name = person.names[0].displayName || profile.name;
        if (person.organizations && person.organizations[0])
          profile.title = person.organizations[0].title || "";
        if (person.photos && person.photos[0] && !person.photos[0].default)
          profile.photo = person.photos[0].url || "";
      }
    } catch (err) {
      console.warn("Directory lookup failed for " + email, err);
    }
  }
  cache.put("p:" + email, JSON.stringify(profile), 21600);
  return profile;
}

function handleViewEmails(e) {
  const p = params_(e);
  const email = p.email;
  const section = CardService.newCardSection().setHeader(
    kicker_("Recent threads") + " · " + (p.name || email),
  );
  try {
    const threads =
      Gmail.Users.Threads.list("me", {
        q: "from:" + email + " OR to:" + email,
        maxResults: 6,
      }).threads || [];
    if (!threads.length)
      section.addWidget(
        CardService.newTextParagraph().setText(muted_("No recent threads.")),
      );
    threads.forEach((t) => {
      const thread = Gmail.Users.Threads.get("me", t.id, {
        format: "metadata",
        metadataHeaders: ["Subject"],
      });
      const last = thread.messages[thread.messages.length - 1];
      const subject = (thread.messages[0].payload.headers || []).find(
        (h) => h.name === "Subject",
      );
      const date = Utilities.formatDate(
        new Date(Number(last.internalDate)),
        Session.getScriptTimeZone(),
        "d MMM yyyy",
      );
      section.addWidget(
        CardService.newDecoratedText()
          .setText((subject && subject.value) || "(no subject)")
          .setBottomLabel(
            date +
              " · " +
              thread.messages.length +
              " message" +
              (thread.messages.length > 1 ? "s" : ""),
          )
          .setWrapText(true)
          .setStartIcon(icon_("mail"))
          .setOpenLink(
            CardService.newOpenLink().setUrl(
              "https://mail.google.com/mail/u/0/#all/" + t.id,
            ),
          ),
      );
    });
  } catch (err) {
    console.warn("Gmail lookup failed", err);
    section.addWidget(
      CardService.newTextParagraph().setText(
        font_("Couldn't load emails.", THEME.accent2) +
          " " +
          muted_("Check the Gmail permission."),
      ),
    );
  }
  const card = CardService.newCardBuilder()
    .setHeader(header_("Email history", email))
    .addSection(section)
    .setFixedFooter(
      CardService.newFixedFooter().setPrimaryButton(
        CardService.newTextButton()
          .setText("Open in Gmail")
          .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
          .setBackgroundColor(THEME.accent)
          .setOpenLink(
            CardService.newOpenLink().setUrl(
              "https://mail.google.com/mail/u/0/#search/" +
                encodeURIComponent(email),
            ),
          ),
      ),
    )
    .build();
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().pushCard(card))
    .build();
}

// ───────────────────────── Today ─────────────────────────

function buildLoadSection_() {
  const section = CardService.newCardSection().setHeader(kicker_("Today"));
  let load;
  try {
    load = getTodayLoad_();
  } catch (err) {
    console.error("Today load failed", err);
    return section.addWidget(
      CardService.newTextParagraph().setText(
        font_("Couldn't load today's schedule.", THEME.accent2) +
          "<br>" +
          muted_(String((err && err.message) || err)),
      ),
    );
  }
  const val = (v, hot) =>
    "<b>" + font_(v, hot ? THEME.accent2 : THEME.accent) + "</b>";
  section.addWidget(
    CardService.newDecoratedText()
      .setWrapText(true)
      .setText(
        val(String(load.count)) +
          " meetings · " +
          val((load.minutes / 60).toFixed(1), load.minutes > 360) +
          " h · " +
          val(String(load.backToBack), load.backToBack >= 3) +
          " back-to-back",
      ),
  );
  if (load.next) {
    section.addWidget(
      CardService.newDecoratedText()
        .setTopLabel("NEXT")
        .setText(load.next.summary || "Untitled")
        .setBottomLabel(
          Utilities.formatDate(
            new Date(load.next.start.dateTime),
            Session.getScriptTimeZone(),
            "h:mm a",
          ),
        )
        .setWrapText(true)
        .setStartIcon(icon_("schedule")),
    );
  }
  return section;
}

/** Today's meetings: no declined, "free", all-day, OOO, focus or working-location events. */
function getTodayLoad_() {
  const tz = Session.getScriptTimeZone();
  const day = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  const offset = Utilities.formatDate(new Date(), tz, "XXX");
  const res = Calendar.Events.list(CAL_ID, {
    timeMin: day + "T00:00:00" + offset,
    timeMax: day + "T23:59:59" + offset,
    singleEvents: true,
    orderBy: "startTime",
    maxResults: 100,
  });
  return summariseLoad_(res.items || [], Date.now());
}

/** Pure: meetings, booked minutes (overlaps counted once), back-to-backs and the next meeting. */
function summariseLoad_(items, now) {
  const meetings = items.filter(
    (ev) =>
      ev.status !== "cancelled" &&
      ev.start &&
      ev.start.dateTime &&
      ev.transparency !== "transparent" &&
      (!ev.eventType ||
        ev.eventType === "default" ||
        ev.eventType === "fromGmail") &&
      myStatus_(ev) !== "declined",
  );
  let minutes = 0,
    cursor = 0,
    backToBack = 0,
    prevEnd = 0;
  meetings.forEach((ev) => {
    const s = new Date(ev.start.dateTime).getTime(),
      f = new Date(ev.end.dateTime).getTime();
    if (prevEnd && s <= prevEnd + 5 * 60000) backToBack++;
    prevEnd = Math.max(prevEnd, f);
    const from = Math.max(s, cursor);
    if (f > from) {
      minutes += (f - from) / 60000;
      cursor = f;
    }
  });
  return {
    meetings: meetings,
    count: meetings.length,
    minutes: minutes,
    backToBack: backToBack,
    next:
      meetings.find((ev) => new Date(ev.start.dateTime).getTime() > now) ||
      null,
  };
}

/** Run from the editor to see today's raw numbers. */
function testTodayLoad() {
  console.log(JSON.stringify(getTodayLoad_(), null, 2));
}

function buildLegendSection_() {
  const cats = cats_();
  const section = CardService.newCardSection()
    .setHeader(kicker_("Colour key"))
    .setCollapsible(true)
    .setNumUncollapsibleWidgets(0);
  Object.keys(cats).forEach((k) =>
    section.addWidget(
      CardService.newDecoratedText()
        .setText(swatch_(k) + "&nbsp;&nbsp;" + k)
        .setBottomLabel(cats[k].swatch),
    ),
  );
  section.addWidget(
    CardService.newDecoratedText()
      .setText(
        dot_(GOOGLE_COLOURS[DECLINED_COLOUR].hex) + "&nbsp;&nbsp;Declined",
      )
      .setBottomLabel(DECLINED_COLOUR),
  );
  return section;
}

// ───────────────────────── Weather ─────────────────────────

function weatherRow_(label, headline, detail) {
  return CardService.newDecoratedText()
    .setText("<b>" + headline + "</b> " + label.text)
    .setBottomLabel(detail)
    .setWrapText(true)
    .setStartIcon(icon_(label.icon));
}

function rainText_(pct) {
  return typeof pct === "number" ? pct + "% chance of rain" : "";
}

/** Home: how it is now, today's high and low, and the chance of rain; null when weather is off or unavailable. */
function buildWeatherSection_(now) {
  if (!weatherSettings_().on) return null;
  const fc = getForecast_();
  if (!fc) return buildWeatherProblemSection_();
  const day = pickDay_(fc, now);
  if (!fc.current && !day) return buildWeatherProblemSection_();
  const code = fc.current ? fc.current.code : day.code;
  const headline = formatTemp_(
    fc.current ? fc.current.temp : day.max,
    fc.units,
  );
  const detail = [
    fc.place,
    day
      ? "H " +
        formatTemp_(day.max, fc.units) +
        " · L " +
        formatTemp_(day.min, fc.units)
      : "",
    day ? rainText_(day.rain) : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return CardService.newCardSection()
    .setHeader(kicker_("Weather"))
    .addWidget(weatherRow_(weatherLabel_(code), headline, detail))
    .addWidget(
      CardService.newTextParagraph().setText(muted_(WEATHER_ATTRIBUTION)),
    );
}

/** Home: says why weather is missing, with a button to Settings, instead of silently showing nothing. */
function buildWeatherProblemSection_() {
  return CardService.newCardSection()
    .setHeader(kicker_("Weather"))
    .addWidget(
      CardService.newTextParagraph().setText(
        font_(weatherProblemText_(weatherProblem_), THEME.accent2),
      ),
    )
    .addWidget(
      CardService.newButtonSet().addButton(
        secondaryButton_("Open Settings", action_("handleOpenSettings")),
      ),
    );
}

function handleOpenSettings() {
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().pushCard(buildSettingsCard_()))
    .build();
}

/** Event panel: the forecast for that event's hour (or day, if all day) at your home city; null outside the next 16 days. */
function buildEventWeatherSection_(ev) {
  if (!ev.start || (!ev.start.dateTime && !ev.start.date)) return null;
  const fc = getForecast_();
  if (!fc) return null;
  let label, headline, detail;
  if (ev.start.dateTime) {
    const ms = new Date(ev.start.dateTime).getTime();
    const h = pickHour_(fc, ms);
    if (!h) return null;
    label = weatherLabel_(h.code);
    headline = formatTemp_(h.temp, fc.units);
    detail = [
      fc.place,
      "at " + timeLabel_(ev.start.dateTime),
      rainText_(h.rain),
    ]
      .filter(Boolean)
      .join(" · ");
  } else {
    const d = pickDay_(
      fc,
      new Date(ev.start.date + "T12:00:00Z").getTime() - fc.offset * 1000,
    );
    if (!d) return null;
    label = weatherLabel_(d.code);
    headline =
      "H " +
      formatTemp_(d.max, fc.units) +
      " · L " +
      formatTemp_(d.min, fc.units);
    detail = [fc.place, rainText_(d.rain)].filter(Boolean).join(" · ");
  }
  return CardService.newCardSection()
    .setHeader(kicker_("Weather"))
    .addWidget(weatherRow_(label, headline, detail))
    .addWidget(
      CardService.newTextParagraph().setText(muted_(WEATHER_ATTRIBUTION)),
    );
}

// ───────────────────────── Settings ─────────────────────────

function menuSettings() {
  return universalCard_(buildSettingsCard_());
}

function buildSettingsCard_() {
  const s = weatherSettings_();
  const weather = CardService.newCardSection()
    .setHeader(kicker_("Weather"))
    .addWidget(
      CardService.newTextInput()
        .setFieldName("city")
        .setTitle("Home city")
        .setValue(s.city),
    )
    .addWidget(
      CardService.newSelectionInput()
        .setType(CardService.SelectionInputType.DROPDOWN)
        .setTitle("Temperature")
        .setFieldName("units")
        .addItem("Celsius (°C)", "C", s.units === "C")
        .addItem("Fahrenheit (°F)", "F", s.units === "F"),
    )
    .addWidget(
      CardService.newSelectionInput()
        .setType(CardService.SelectionInputType.SWITCH)
        .setFieldName("weatherOn")
        .addItem("Show weather", "1", s.on),
    )
    .addWidget(
      CardService.newTextParagraph().setText(
        muted_(
          "Only the city name goes to Open-Meteo.com, a free weather service. No event titles, places or guests are sent.",
        ),
      ),
    )
    .addWidget(
      CardService.newButtonSet().addButton(
        primaryButton_("Save weather settings", action_("handleSaveSettings")),
      ),
    );

  const on = automationOn_();
  const pass = visitorPassEmail_();
  const rulesUrl = rulesSheetUrl_();
  const status = CardService.newCardSection()
    .setHeader(kicker_("Status"))
    .addWidget(
      CardService.newDecoratedText()
        .setText("<b>Automation " + (on ? "on" : "off") + "</b>")
        .setBottomLabel(
          on
            ? "New and changed events are coloured within minutes"
            : "Events are only coloured when you ask",
        )
        .setWrapText(true)
        .setStartIcon(icon_(on ? "toggle_on" : "toggle_off"))
        .setButton(
          secondaryButton_(
            on ? "Turn off" : "Turn on",
            action_("handleSettingsAutomation"),
          ),
        ),
    )
    .addWidget(
      CardService.newDecoratedText()
        .setText(
          pass
            ? "<b>Visitor pass set up</b>"
            : font_("<b>Visitor pass not set up</b>", THEME.accent2),
        )
        .setBottomLabel(
          pass
            ? "Set by the add-on owner in Script properties"
            : "The add-on owner sets VISITOR_PASS_EMAIL in Script properties",
        )
        .setWrapText(true)
        .setStartIcon(icon_("badge")),
    )
    .addWidget(
      CardService.newDecoratedText()
        .setText(rulesUrl ? "<b>Your rules Sheet</b>" : "<b>Built-in rules</b>")
        .setBottomLabel(
          rulesUrl
            ? "Edit your categories and keywords in Sheets"
            : "Create your own Sheet to change them",
        )
        .setWrapText(true)
        .setStartIcon(icon_("table_chart"))
        .setButton(secondaryButton_("Rules sheet", action_("handleHomeRules"))),
    );

  return CardService.newCardBuilder()
    .setHeader(header_("Settings", "v" + APP_VERSION))
    .addSection(weather)
    .addSection(status)
    .build();
}

/** Saves the form. A new city is looked up first; if it can't be found the old one is kept and you are told. */
function handleSaveSettings(e) {
  const input = readSettingsInput_(e);
  const cur = weatherSettings_();
  let note = "Saved";
  if (!input.city) input.city = cur.city;
  else if (input.on && input.city !== cur.city && !weatherPlace_(input.city)) {
    note = "Couldn't find " + input.city + ". Check the spelling.";
    input.city = cur.city;
  }
  saveWeatherSettings_(input);
  return CardService.newActionResponseBuilder()
    .setNotification(CardService.newNotification().setText(note))
    .setNavigation(CardService.newNavigation().updateCard(buildSettingsCard_()))
    .build();
}

function handleSettingsAutomation() {
  if (automationOn_()) removeTriggers();
  else installTriggers();
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().updateCard(buildSettingsCard_()))
    .build();
}

// ───────────────────────── Menu (⋮ in the add-on header) ─────────────────────────

function menuRecolour() {
  cleanUpOldTriggers_();
  return universalCard_(buildRecolourCard_(null));
}

/** Progress card for "Recolour events". `progress` is null before the first step. */
function buildRecolourCard_(progress) {
  const section = CardService.newCardSection().setHeader(
    kicker_("Recolour events"),
  );
  if (!progress) {
    section.addWidget(
      CardService.newTextParagraph().setText(
        muted_(
          "Recolours everything from 1 July onwards to the current categories, replacing existing colours. " +
            "Remembered titles are kept. It runs in steps of about 120 events.",
        ),
      ),
    );
    section.addWidget(
      CardService.newButtonSet().addButton(
        primaryButton_(
          "Start",
          action_("handleRecolourStep", {
            token: "",
            scanned: "0",
            changed: "0",
            unmatched: "0",
          }),
        ),
      ),
    );
  } else {
    const done = !progress.next;
    section.addWidget(
      CardService.newDecoratedText()
        .setWrapText(true)
        .setText(
          "<b>" +
            font_(
              done ? "Done" : "In progress…",
              done ? THEME.accent : THEME.accent2,
            ) +
            "</b>",
        )
        .setBottomLabel(
          progress.changed +
            " recoloured · " +
            progress.scanned +
            " checked" +
            (progress.unmatched
              ? " · " + progress.unmatched + " with no rule"
              : ""),
        )
        .setStartIcon(icon_(done ? "check_circle" : "sync")),
    );
    if (!done) {
      section.addWidget(
        CardService.newButtonSet().addButton(
          primaryButton_(
            "Continue",
            action_("handleRecolourStep", {
              token: progress.next,
              scanned: String(progress.scanned),
              changed: String(progress.changed),
              unmatched: String(progress.unmatched),
            }),
          ),
        ),
      );
    }
  }
  return CardService.newCardBuilder()
    .setHeader(header_("Meeting Assistant", "v" + APP_VERSION))
    .addSection(section)
    .build();
}

function handleRecolourStep(e) {
  const p = params_(e);
  const step = recolourStep_(p.token);
  const progress = {
    scanned: Number(p.scanned || 0) + step.scanned,
    changed: Number(p.changed || 0) + step.changed,
    unmatched: Number(p.unmatched || 0) + step.unmatched,
    next: step.next,
  };
  if (!progress.next)
    saveLastRun_("Recolour all", {
      scanned: progress.scanned,
      changed: progress.changed,
      unmatched: new Array(progress.unmatched),
    });
  return CardService.newActionResponseBuilder()
    .setNavigation(
      CardService.newNavigation().updateCard(buildRecolourCard_(progress)),
    )
    .build();
}

function menuColourNew() {
  const r = colourNewEvents();
  return universalCard_(
    resultCard_(
      "Done",
      r
        ? r.changed +
            " event" +
            (r.changed === 1 ? "" : "s") +
            " coloured · " +
            r.scanned +
            " changed since last check"
        : "Another run is in progress. Try again in a minute.",
      "check_circle",
    ),
  );
}

function menuAutomation() {
  const on = automationOn_();
  if (on) removeTriggers();
  else installTriggers();
  return universalCard_(
    resultCard_(
      "Automation " + (on ? "off" : "on"),
      on
        ? "New events will no longer be coloured automatically."
        : "New and changed events are coloured within minutes, plus a 6am daily check.",
      on ? "toggle_off" : "toggle_on",
    ),
  );
}

function menuRules() {
  return universalCard_(buildRulesCard_());
}

function menuAbout() {
  return universalCard_(buildAboutCard_());
}

function buildRulesCard_() {
  const cfg = config_();
  const url = rulesSheetUrl_();
  const section = CardService.newCardSection()
    .setHeader(kicker_("Rules"))
    .addWidget(
      CardService.newDecoratedText()
        .setTopLabel("SOURCE")
        .setWrapText(true)
        .setText(
          cfg.source === "sheet"
            ? "<b>Your rules Sheet</b>"
            : "<b>Built-in defaults</b>",
        )
        .setBottomLabel(
          Object.keys(cfg.categories).length +
            " categories · " +
            cfg.rules.length +
            " rules",
        )
        .setStartIcon(icon_("rule")),
    );
  cfg.warnings
    .slice(0, 5)
    .forEach((w) =>
      section.addWidget(
        CardService.newTextParagraph().setText(font_(w, THEME.accent2)),
      ),
    );

  const buttons = CardService.newButtonSet();
  if (url) {
    buttons.addButton(
      CardService.newTextButton()
        .setText("Open Sheet")
        .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
        .setBackgroundColor(THEME.accent)
        .setOpenLink(CardService.newOpenLink().setUrl(url)),
    );
    buttons.addButton(secondaryButton_("Reload", action_("handleReloadRules")));
  } else {
    buttons.addButton(
      primaryButton_("Create rules Sheet", action_("handleCreateRulesSheet")),
    );
  }
  section.addWidget(buttons);
  section.addWidget(
    CardService.newTextParagraph().setText(
      muted_(
        "The Sheet has a Categories tab (name + colour) and a Rules tab (category + words to match). " +
          "Rules are checked top to bottom.",
      ),
    ),
  );
  return CardService.newCardBuilder()
    .setHeader(header_("Meeting Assistant", "v" + APP_VERSION))
    .addSection(section)
    .build();
}

function handleCreateRulesSheet() {
  createRulesSheet();
  return CardService.newActionResponseBuilder()
    .setNotification(
      CardService.newNotification().setText(
        "Rules Sheet created in your Drive",
      ),
    )
    .setNavigation(CardService.newNavigation().updateCard(buildRulesCard_()))
    .build();
}

function handleReloadRules() {
  reloadRules();
  return CardService.newActionResponseBuilder()
    .setNotification(CardService.newNotification().setText("Rules reloaded"))
    .setNavigation(CardService.newNavigation().updateCard(buildRulesCard_()))
    .build();
}

/** Uncoloured events in the next 30 days, one per series, soonest first. */
function listUncoloured_(days, limit) {
  const start = new Date();
  const end = new Date(Date.now() + (days || 30) * 86400000);
  const seen = {};
  const out = [];
  listRange_(start, end).forEach((ev) => {
    if (out.length >= (limit || 10)) return;
    if (
      ev.colorId ||
      ev.status === "cancelled" ||
      !ev.start ||
      !ev.start.dateTime
    )
      return;
    if (
      ev.eventType &&
      ev.eventType !== "default" &&
      ev.eventType !== "fromGmail"
    )
      return;
    if (myStatus_(ev) === "declined") return;
    const key = ev.recurringEventId || ev.id;
    if (seen[key]) return;
    seen[key] = true;
    out.push(ev);
  });
  return out;
}

function buildAboutCard_() {
  const last = getLastRun_();
  const tz = Session.getScriptTimeZone();
  const cfg = config_();
  const status = CardService.newCardSection()
    .setHeader(kicker_("Status"))
    .addWidget(
      CardService.newDecoratedText()
        .setTopLabel("VERSION")
        .setText("<b>" + font_("v" + APP_VERSION, THEME.accent) + "</b>")
        .setStartIcon(icon_("info")),
    )
    .addWidget(
      CardService.newDecoratedText()
        .setTopLabel("AUTOMATION")
        .setText(
          automationOn_()
            ? "<b>On</b>"
            : font_("<b>Off</b>", THEME.accent2) +
                muted_(" · turn on from the menu"),
        )
        .setStartIcon(icon_("autorenew")),
    )
    .addWidget(
      CardService.newDecoratedText()
        .setTopLabel("LAST RUN")
        .setWrapText(true)
        .setText(
          last
            ? last.job + " · " + last.changed + " coloured of " + last.scanned
            : "Not run yet",
        )
        .setBottomLabel(
          last
            ? Utilities.formatDate(new Date(last.at), tz, "d MMM yyyy, h:mm a")
            : "",
        )
        .setStartIcon(icon_("history")),
    )
    .addWidget(
      CardService.newDecoratedText()
        .setTopLabel("RULES")
        .setWrapText(true)
        .setText(
          cfg.source === "sheet" ? "Your rules Sheet" : "Built-in defaults",
        )
        .setBottomLabel(
          Object.keys(getTitleOverrides_()).length + " remembered titles",
        )
        .setStartIcon(icon_("rule")),
    );

  const todo = CardService.newCardSection();
  let uncoloured = [];
  try {
    uncoloured = listUncoloured_(30, 10);
  } catch (err) {
    console.warn("Uncoloured list failed", err);
  }
  todo.setHeader(
    kicker_("Needs a category") +
      " · " +
      (uncoloured.length >= 10 ? "10+" : uncoloured.length),
  );
  if (!uncoloured.length) {
    todo.addWidget(
      CardService.newTextParagraph().setText(
        muted_("Everything in the next 30 days is coloured."),
      ),
    );
  }
  uncoloured.forEach((ev) =>
    todo.addWidget(
      CardService.newDecoratedText()
        .setText(ev.summary || "Untitled")
        .setBottomLabel(formatWhen_(ev))
        .setWrapText(true)
        .setButton(
          CardService.newTextButton()
            .setText("Set")
            .setTextButtonStyle(CardService.TextButtonStyle.OUTLINED)
            .setOnClickAction(action_("openEventCard", { eventId: ev.id })),
        ),
    ),
  );

  return CardService.newCardBuilder()
    .setHeader(header_("Meeting Assistant", "v" + APP_VERSION))
    .addSection(todo)
    .addSection(status)
    .addSection(buildLegendSection_())
    .build();
}

function resultCard_(title, text, iconName) {
  return CardService.newCardBuilder()
    .setHeader(header_("Meeting Assistant", "v" + APP_VERSION))
    .addSection(
      CardService.newCardSection()
        .addWidget(
          CardService.newDecoratedText()
            .setText("<b>" + title + "</b>")
            .setStartIcon(icon_(iconName)),
        )
        .addWidget(CardService.newTextParagraph().setText(muted_(text))),
    )
    .build();
}

function universalCard_(card) {
  return CardService.newUniversalActionResponseBuilder()
    .displayAddOnCards([card])
    .build();
}
