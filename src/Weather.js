/**
 * Weather for the cards, from Open-Meteo (free, no key). The only thing sent out is your home
 * city's name (or its coordinates). No event titles, locations, guests or account details.
 * Settings live in your own user properties; see buildSettingsCard_ in Cards.js.
 */

const WEATHER_DEFAULT_CITY = "Singapore";
const WEATHER_GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const WEATHER_CACHE_SECONDS = 1800; // 30 minutes
const WEATHER_ATTRIBUTION = "Weather data by Open-Meteo.com";

/** Why the last weather lookup in this run failed: "", "permission", "city", "network" or "service". */
let weatherProblem_ = "";

// ───────────────────────── Settings ─────────────────────────

/** Your weather settings: city, units ("C" or "F") and whether weather is shown. */
function weatherSettings_() {
  const props = PropertiesService.getUserProperties();
  return {
    city: props.getProperty("weatherCity") || WEATHER_DEFAULT_CITY,
    units: props.getProperty("weatherUnits") === "F" ? "F" : "C",
    on: props.getProperty("weatherOn") !== "0",
  };
}

function saveWeatherSettings_(s) {
  const props = PropertiesService.getUserProperties();
  props.setProperty("weatherCity", s.city);
  props.setProperty("weatherUnits", s.units === "F" ? "F" : "C");
  props.setProperty("weatherOn", s.on ? "1" : "0");
}

/** Pure: the settings card's form values from an action event. City is trimmed and capped. */
function readSettingsInput_(e) {
  const inputs =
    (e && e.commonEventObject && e.commonEventObject.formInputs) || {};
  const first = (name) => {
    const f = inputs[name];
    const v = f && f.stringInputs && f.stringInputs.value;
    return v && v.length ? String(v[0]) : "";
  };
  return {
    city: first("city").trim().slice(0, 80),
    units: first("units") === "F" ? "F" : "C",
    on: first("weatherOn") === "1",
  };
}

// ───────────────────────── Pure helpers ─────────────────────────

/** Pure: a plain-words label and a Material icon for a WMO weather code. */
function weatherLabel_(code) {
  const c = Number(code);
  if (c === 0) return { text: "Clear", icon: "wb_sunny" };
  if (c === 1) return { text: "Mostly clear", icon: "wb_sunny" };
  if (c === 2) return { text: "Partly cloudy", icon: "cloud" };
  if (c === 3) return { text: "Overcast", icon: "cloud" };
  if (c === 45 || c === 48) return { text: "Fog", icon: "cloud" };
  if (c >= 51 && c <= 57) return { text: "Drizzle", icon: "water_drop" };
  if (c === 61) return { text: "Light rain", icon: "water_drop" };
  if (c === 63) return { text: "Rain", icon: "water_drop" };
  if (c === 65) return { text: "Heavy rain", icon: "water_drop" };
  if (c === 66 || c === 67)
    return { text: "Freezing rain", icon: "water_drop" };
  if (c >= 71 && c <= 77) return { text: "Snow", icon: "ac_unit" };
  if (c >= 80 && c <= 82) return { text: "Showers", icon: "water_drop" };
  if (c === 85 || c === 86) return { text: "Snow showers", icon: "ac_unit" };
  if (c === 95) return { text: "Thunderstorm", icon: "thunderstorm" };
  if (c === 96 || c === 99)
    return { text: "Thunderstorm, hail", icon: "thunderstorm" };
  return { text: "Weather", icon: "cloud" };
}

/** Pure: "31°C" or "88°F", rounded; "" when there is no number. */
function formatTemp_(value, units) {
  if (typeof value !== "number" || isNaN(value)) return "";
  return Math.round(value) + "°" + (units === "F" ? "F" : "C");
}

/** Pure: the place's local "YYYY-MM-DDTHH:00" and "YYYY-MM-DD" for a moment, given its UTC offset. */
function localKeys_(ms, offsetSeconds) {
  const iso = new Date(ms + (offsetSeconds || 0) * 1000).toISOString();
  return { hour: iso.slice(0, 13) + ":00", day: iso.slice(0, 10) };
}

/** Pure: the forecast for the hour that contains `ms`, or null when it is outside the forecast. */
function pickHour_(fc, ms) {
  if (!fc || !fc.hourly || !fc.hourly.time) return null;
  const i = fc.hourly.time.indexOf(localKeys_(ms, fc.offset).hour);
  if (i < 0) return null;
  return {
    temp: fc.hourly.temp[i],
    code: fc.hourly.code[i],
    rain: fc.hourly.rain[i],
  };
}

/** Pure: the forecast for the day that contains `ms`, or null when it is outside the forecast. */
function pickDay_(fc, ms) {
  if (!fc || !fc.daily || !fc.daily.time) return null;
  const i = fc.daily.time.indexOf(localKeys_(ms, fc.offset).day);
  if (i < 0) return null;
  return {
    code: fc.daily.code[i],
    max: fc.daily.max[i],
    min: fc.daily.min[i],
    rain: fc.daily.rain[i],
  };
}

/** Pure: trims an Open-Meteo forecast response to the few fields the cards use. */
function shapeForecast_(raw, place, units) {
  if (!raw || !raw.hourly || !raw.daily) return null;
  return {
    place: place.name,
    units: units,
    offset: raw.utc_offset_seconds || 0,
    current: raw.current
      ? { temp: raw.current.temperature_2m, code: raw.current.weather_code }
      : null,
    hourly: {
      time: raw.hourly.time,
      temp: raw.hourly.temperature_2m,
      code: raw.hourly.weather_code,
      rain: raw.hourly.precipitation_probability,
    },
    daily: {
      time: raw.daily.time,
      code: raw.daily.weather_code,
      max: raw.daily.temperature_2m_max,
      min: raw.daily.temperature_2m_min,
      rain: raw.daily.precipitation_probability_max,
    },
  };
}

// ───────────────────────── Fetching ─────────────────────────

function fetchJson_(url) {
  try {
    const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) {
      weatherProblem_ = "service";
      return null;
    }
    return JSON.parse(res.getContentText());
  } catch (err) {
    console.warn("Weather request failed", err);
    weatherProblem_ = /permission|authori[sz]|scope/i.test(String(err))
      ? "permission"
      : "network";
    return null;
  }
}

/**
 * Run this once from the Apps Script editor (select "authorize", then Run) to grant the
 * external-request permission. fetchJson_ catches permission errors, so the editor never
 * prompts when you run the add-on's own functions; this one has no try/catch, so it does.
 */
function authorize() {
  const res = UrlFetchApp.fetch(
    "https://geocoding-api.open-meteo.com/v1/search?name=Singapore&count=1",
    { muteHttpExceptions: true },
  );
  console.log("Weather permission OK (HTTP " + res.getResponseCode() + ")");
}

/** Pure: a plain-words reason and fix for a weather problem code. */
function weatherProblemText_(problem) {
  if (problem === "permission")
    return "Needs permission to reach the weather service. Remove and re-install the add-on (or re-authorise it) to approve the new permission.";
  if (problem === "city")
    return "Couldn't find your home city. Check the name in Settings.";
  if (problem === "network")
    return "Couldn't reach the weather service. It will retry the next time you open this.";
  return "The weather service didn't answer. It will retry the next time you open this.";
}

/** Looks a city up by name: {name, lat, lon} or null. Only the city name is sent. */
function geocodeCity_(city) {
  const raw = fetchJson_(
    WEATHER_GEOCODE_URL +
      "?name=" +
      encodeURIComponent(city) +
      "&count=1&language=en&format=json",
  );
  const hit = raw && raw.results && raw.results[0];
  if (!hit || typeof hit.latitude !== "number") return null;
  return {
    name: hit.name + (hit.country ? ", " + hit.country : ""),
    lat: hit.latitude,
    lon: hit.longitude,
  };
}

/** Your home place, from the saved coordinates when the city hasn't changed, else looked up and saved. */
function weatherPlace_(city) {
  const props = PropertiesService.getUserProperties();
  const saved = props.getProperty("weatherPlace");
  if (saved) {
    try {
      const p = JSON.parse(saved);
      if (p.query === city) return p;
    } catch (err) {
      /* re-lookup */
    }
  }
  const found = geocodeCity_(city);
  if (!found) {
    if (!weatherProblem_) weatherProblem_ = "city";
    return null;
  }
  found.query = city;
  props.setProperty("weatherPlace", JSON.stringify(found));
  return found;
}

/** The forecast for your home city, cached for 30 minutes; null when weather is off or unavailable. */
function getForecast_() {
  const s = weatherSettings_();
  if (!s.on) return null;
  const place = weatherPlace_(s.city);
  if (!place) return null;
  const cache = CacheService.getUserCache();
  const key = "wx:" + place.lat + "," + place.lon + ":" + s.units;
  const hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const raw = fetchJson_(
    WEATHER_FORECAST_URL +
      "?latitude=" +
      place.lat +
      "&longitude=" +
      place.lon +
      "&current=temperature_2m,weather_code" +
      "&hourly=temperature_2m,precipitation_probability,weather_code" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
      "&timezone=auto&forecast_days=16&temperature_unit=" +
      (s.units === "F" ? "fahrenheit" : "celsius"),
  );
  const fc = shapeForecast_(raw, place, s.units);
  if (!fc && !weatherProblem_) weatherProblem_ = "service";
  if (fc) cache.put(key, JSON.stringify(fc), WEATHER_CACHE_SECONDS);
  return fc;
}
