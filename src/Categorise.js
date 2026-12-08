/** Deciding an event's category. */

function getTitleOverrides_() {
  const raw =
    PropertiesService.getUserProperties().getProperty("titleOverrides");
  return raw ? JSON.parse(raw) : {};
}

function saveTitleOverride_(title, category) {
  const map = getTitleOverrides_();
  const key = normaliseTitle_(title);
  if (!key) return;
  if (category) map[key] = category;
  else delete map[key];
  PropertiesService.getUserProperties().setProperty(
    "titleOverrides",
    JSON.stringify(map),
  );
}

function normaliseTitle_(title) {
  return (title || "").toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * A remembered title also covers longer titles that start with it:
 * "edtech impact" matches "EdTech Impact Updates". The longest match wins.
 */
function overrideFor_(title) {
  const map = getTitleOverrides_();
  if (map[title]) return map[title];
  let best = null;
  Object.keys(map).forEach((key) => {
    if (
      title.indexOf(key + " ") === 0 ||
      title.indexOf(key + ":") === 0 ||
      title.indexOf(key + " -") === 0
    ) {
      if (!best || key.length > best.length) best = key;
    }
  });
  return best ? map[best] : null;
}

/** Category for a Calendar API event resource, or null. */
function categorise_(ev) {
  const cats = cats_();
  if (ev.eventType === "outOfOffice" && cats["Personal / OOO"])
    return "Personal / OOO";
  const title = normaliseTitle_(ev.summary);
  const saved = overrideFor_(title);
  if (saved && cats[saved]) return saved;
  for (const [cat, re] of rules_()) if (re.test(title)) return cat;
  return null;
}

function categoryForColor_(colorId) {
  const cats = cats_();
  return Object.keys(cats).find((k) => cats[k].colorId === colorId) || null;
}

function myStatus_(ev) {
  const me = (ev.attendees || []).find((a) => a.self);
  return me ? me.responseStatus : "accepted"; // no attendee list means it's your own event
}

/** Sets an event's colour with no notifications. Works for single instances and series masters. */
function setColor_(eventId, colorId) {
  Calendar.Events.patch({ colorId: colorId }, CAL_ID, eventId, {
    sendUpdates: "none",
  });
}
