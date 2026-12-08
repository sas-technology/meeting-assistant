/** Recolouring, incremental sync and triggers. */

/**
 * The colour an event should have, or null to leave it alone.
 * Declined events recede to Graphite; everything else follows its category.
 */
function targetColour_(ev) {
  if (ev.status === 'cancelled' || ev.eventType === 'workingLocation' || ev.eventType === 'focusTime') return null;
  if (myStatus_(ev) === 'declined') return { colorId: GOOGLE_COLOURS[DECLINED_COLOUR].colorId, category: 'Declined' };
  const cat = categorise_(ev);
  return cat ? { colorId: cats_()[cat].colorId, category: cat } : null;
}

/**
 * Colours a batch of events. overwrite=true recolours everything; false only fills in uncoloured events.
 * Recurring instances are coloured once at the series level, except declined ones (just that instance).
 */
function colourEvents_(items, overwrite) {
  const doneSeries = {};
  const unmatched = new Set();
  let changed = 0;

  items.forEach(ev => {
    if (!overwrite && ev.colorId) return;
    const t = targetColour_(ev);
    if (!t) {
      const plain = ev.status !== 'cancelled' && (!ev.eventType || ev.eventType === 'default' || ev.eventType === 'fromGmail');
      if (plain && ev.summary) unmatched.add(ev.summary);
      return;
    }
    if (ev.colorId === t.colorId) return;

    const declined = t.category === 'Declined';
    const target = (!declined && ev.recurringEventId) || ev.id;
    if (doneSeries[target]) return;
    try {
      setColor_(target, t.colorId);
      changed++;
    } catch (err) {
      // A series master you can't edit (one-off "series" from outside organisers): colour the instance instead
      if (target !== ev.id) {
        try { setColor_(ev.id, t.colorId); changed++; } catch (err2) { console.warn('Skipped: ' + ev.summary, err2); }
      } else {
        console.warn('Skipped: ' + ev.summary, err);
      }
    }
    if (target !== ev.id) doneSeries[target] = true;
  });
  return { scanned: items.length, changed: changed, unmatched: Array.from(unmatched) };
}

/** Every event instance in a date range. */
function listRange_(start, end) {
  const items = [];
  let pageToken;
  do {
    const res = Calendar.Events.list(CAL_ID, {
      timeMin: start.toISOString(), timeMax: end.toISOString(),
      singleEvents: true, maxResults: 250, pageToken: pageToken,
    });
    Array.prototype.push.apply(items, res.items || []);
    pageToken = res.nextPageToken;
  } while (pageToken);
  return items;
}

/**
 * Only the events that changed since the last run, using Calendar's sync token.
 * The first run (or an expired token) looks back 7 days and stores a fresh token.
 */
function listChanges_() {
  const props = PropertiesService.getUserProperties();
  const token = props.getProperty('syncToken');
  const items = [];
  let pageToken, nextSyncToken;
  try {
    do {
      const opts = { maxResults: 250, pageToken: pageToken, showDeleted: false };
      if (token) opts.syncToken = token;
      else opts.timeMin = new Date(Date.now() - 7 * 86400000).toISOString();
      const res = Calendar.Events.list(CAL_ID, opts);
      Array.prototype.push.apply(items, res.items || []);
      pageToken = res.nextPageToken;
      nextSyncToken = res.nextSyncToken;
    } while (pageToken);
  } catch (err) {
    if (token && /sync token|410|full sync/i.test(String(err && err.message || err))) {
      props.deleteProperty('syncToken'); // expired: start again with a full sync
      return listChanges_();
    }
    throw err;
  }
  return { items: items, nextSyncToken: nextSyncToken, full: !token };
}

function saveLastRun_(job, result) {
  PropertiesService.getUserProperties().setProperty('lastRun', JSON.stringify({
    job: job, at: new Date().toISOString(), scanned: result.scanned, changed: result.changed, unmatched: result.unmatched.length,
  }));
}

function getLastRun_() {
  const raw = PropertiesService.getUserProperties().getProperty('lastRun');
  return raw ? JSON.parse(raw) : null;
}

/** 1 July of the current school year. */
function schoolYearStart_(now) {
  now = now || new Date();
  const year = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return new Date(year + '-07-01T00:00:00+08:00');
}

// ───────────────────────── Jobs (runnable from the editor) ─────────────────────────

/** Recolour everything from 1 July to 12 months ahead, overriding existing colours. */
function backfillSchoolYear() {
  const end = new Date(); end.setFullYear(end.getFullYear() + 1);
  const result = colourEvents_(listRange_(schoolYearStart_(), end), true);
  console.log('Scanned ' + result.scanned + ', recoloured ' + result.changed);
  if (result.unmatched.length) console.log('No rule matched:\n- ' + result.unmatched.join('\n- '));
  saveLastRun_('Recolour all', result);
  return result;
}

/** Automatic: colour only what changed since last time (uncoloured events only). */
function colourNewEvents() {
  const lock = LockService.getUserLock();
  if (!lock.tryLock(1000)) return null;
  try {
    const changes = listChanges_();
    const result = colourEvents_(changes.items, false);
    if (changes.nextSyncToken) PropertiesService.getUserProperties().setProperty('syncToken', changes.nextSyncToken);
    if (changes.full || result.changed) saveLastRun_(changes.full ? 'First sync' : 'New events', result);
    return result;
  } finally {
    lock.releaseLock();
  }
}

// ───────────────────────── Triggers ─────────────────────────

const AUTO_HANDLERS = ['colourNewEvents'];

/** Colour on every calendar change, plus a 6am daily safety net. */
function installTriggers() {
  removeTriggers();
  ScriptApp.newTrigger('colourNewEvents').forUserCalendar(Session.getActiveUser().getEmail()).onEventUpdated().create();
  ScriptApp.newTrigger('colourNewEvents').timeBased().everyDays(1).atHour(6).create();
  console.log('Triggers installed.');
}

function removeTriggers() {
  ScriptApp.getProjectTriggers()
    .filter(t => AUTO_HANDLERS.indexOf(t.getHandlerFunction()) > -1)
    .forEach(t => ScriptApp.deleteTrigger(t));
}

function automationOn_() {
  return ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'colourNewEvents');
}

/** Runs a function once in the background, a few seconds from now (card actions time out at 30s). */
function runInBackground_(fn) {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === fn).forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger(fn).timeBased().after(5 * 1000).create();
}

function recolourJob() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'recolourJob').forEach(t => ScriptApp.deleteTrigger(t));
  backfillSchoolYear();
}

/** See or clear the titles you've overridden from the add-on. */
function listTitleOverrides() { console.log(JSON.stringify(getTitleOverrides_(), null, 2)); }
function clearTitleOverrides() { PropertiesService.getUserProperties().deleteProperty('titleOverrides'); }
