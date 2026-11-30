/**
 * Live data layer: Open-Meteo (forecast + 7 days history) and NASA POWER (30-day rainfall baseline).
 * Both APIs are free and need no key. Every function fails soft (returns null) so the app falls
 * back to the built-in sample engine when offline.
 */

// WMO weather code -> label + icon names that exist in WeatherIcon.jsx
export function describeWeatherCode(code, isDay = true) {
  const c = Number(code);
  if (c === 0) return { text: isDay ? "Clear Sky" : "Clear Night", icon: isDay ? "sun" : "moon" };
  if (c === 1 || c === 2) return { text: "Partly Cloudy", icon: isDay ? "cloud-sun" : "cloud-moon" };
  if (c === 3) return { text: "Overcast", icon: "cloud" };
  if (c === 45 || c === 48) return { text: "Fog / Mist", icon: "cloud" };
  if (c >= 51 && c <= 57) return { text: "Light Drizzle", icon: "rain" };
  if (c >= 61 && c <= 65) return { text: c === 65 ? "Heavy Rainfall" : "Rain Showers", icon: c === 65 ? "rain-heavy" : "rain" };
  if (c >= 80 && c <= 82) return { text: c === 82 ? "Violent Rain Showers" : "Scattered Showers", icon: "rain-heavy" };
  if (c >= 95) return { text: "Thunderstorm", icon: "cloud-lightning" };
  return { text: "Cloudy", icon: "cloud" };
}

const DIRS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export const degToCompass = (deg) => DIRS[Math.round(((deg % 360) / 22.5)) % 16];

const fmtHour = (iso) => {
  const h = Number(iso.slice(11, 13));
  return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
};
const fmtClock = (iso) => {
  const h = Number(iso.slice(11, 13)), m = iso.slice(14, 16);
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? "AM" : "PM"}`;
};

async function getJson(url, ms = 9000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

export async function fetchOpenMeteo(lat, lon) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m` +
    `&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,pressure_msl,visibility,is_day` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,uv_index_max,sunrise,sunset,wind_speed_10m_max` +
    `&past_days=7&forecast_days=7&timezone=Asia%2FManila&wind_speed_unit=kmh`;
  const j = await getJson(url);
  if (!j || !j.current || !j.hourly || !j.daily) return null;

  const nowKey = j.current.time.slice(0, 13); // "YYYY-MM-DDTHH"
  let startIdx = j.hourly.time.findIndex((t) => t.slice(0, 13) === nowKey);
  if (startIdx < 0) startIdx = 0;
  const hv = (k, i) => j.hourly[k]?.[i];

  const hourly = [];
  for (let i = startIdx; i < Math.min(startIdx + 24, j.hourly.time.length); i++) {
    const tc = Math.round(hv("temperature_2m", i));
    const d = describeWeatherCode(hv("weather_code", i), hv("is_day", i) === 1);
    hourly.push({
      label: hourly.length === 0 ? "Now" : fmtHour(j.hourly.time[i]),
      time: j.hourly.time[i].slice(11, 16),
      tempC: tc,
      tempF: Math.round((tc * 9) / 5 + 32),
      rainChance: Math.round(hv("precipitation_probability", i) ?? 0),
      icon: d.icon,
    });
  }

  // daily arrays include 7 past days first; today is index 7
  const todayIdx = Math.max(0, j.daily.time.findIndex((d) => d === j.current.time.slice(0, 10)));
  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const daily = [];
  for (let i = todayIdx; i < Math.min(todayIdx + 7, j.daily.time.length); i++) {
    const dt = new Date(`${j.daily.time[i]}T12:00:00`);
    const hi = Math.round(j.daily.temperature_2m_max[i]);
    const lo = Math.round(j.daily.temperature_2m_min[i]);
    const rain = Math.round(j.daily.precipitation_probability_max[i] ?? 0);
    const d = describeWeatherCode(j.daily.weather_code[i], true);
    daily.push({
      day: i === todayIdx ? "Today" : dayNames[dt.getDay()],
      date: `${monthNames[dt.getMonth()]} ${dt.getDate()}`,
      condition: d.text, icon: d.icon,
      highC: hi, highF: Math.round((hi * 9) / 5 + 32),
      lowC: lo, lowF: Math.round((lo * 9) / 5 + 32),
      rainChance: rain,
    });
  }

  // Past 7 days of rain + pressure trend (historical inputs for the AI module)
  const past = j.daily.precipitation_sum.slice(0, todayIdx).filter((v) => v != null);
  const pastRainMm = past.reduce((a, b) => a + b, 0);
  const p0 = hv("pressure_msl", startIdx);
  const p6 = hv("pressure_msl", Math.min(startIdx + 6, j.hourly.time.length - 1));
  const next6 = j.hourly.precipitation.slice(startIdx, startIdx + 6).reduce((a, b) => a + (b || 0), 0);
  const next24 = j.hourly.precipitation.slice(startIdx, startIdx + 24).reduce((a, b) => a + (b || 0), 0);
  const tempNow = j.current.temperature_2m;
  const tempPast = hv("temperature_2m", Math.max(0, startIdx - 6));
  const cur = describeWeatherCode(j.current.weather_code, j.current.is_day === 1);
  const vis = hv("visibility", startIdx);

  return {
    source: "Open-Meteo",
    fetchedAt: Date.now(),
    isDay: j.current.is_day === 1,
    tempC: Math.round(tempNow),
    feelsLikeC: Math.round(j.current.apparent_temperature),
    humidity: Math.round(j.current.relative_humidity_2m),
    windKmh: Math.round(j.current.wind_speed_10m),
    windDeg: j.current.wind_direction_10m,
    windDirection: `${degToCompass(j.current.wind_direction_10m)} (${Math.round(j.current.wind_direction_10m)}°)`,
    pressureHpa: Math.round(j.current.pressure_msl),
    visibilityKm: vis != null ? Math.round(vis / 100) / 10 : null,
    uvIndex: Math.round(j.daily.uv_index_max[todayIdx] ?? 0),
    precipProb: Math.round(hv("precipitation_probability", startIdx) ?? 0),
    maxRain24: Math.max(0, ...hourly.map((h) => h.rainChance)),
    highC: Math.round(j.daily.temperature_2m_max[todayIdx]),
    lowC: Math.round(j.daily.temperature_2m_min[todayIdx]),
    maxWind24: Math.round(j.daily.wind_speed_10m_max[todayIdx] ?? j.current.wind_speed_10m),
    sunrise: fmtClock(j.daily.sunrise[todayIdx]),
    sunset: fmtClock(j.daily.sunset[todayIdx]),
    conditionText: cur.text, conditionIcon: cur.icon, weatherCode: j.current.weather_code,
    pressureTrend6h: p0 != null && p6 != null ? Math.round((p6 - p0) * 10) / 10 : 0,
    tempTrend6h: tempPast != null ? Math.round((tempNow - tempPast) * 10) / 10 : 0,
    pastRainMm: Math.round(pastRainMm * 10) / 10,
    rainNext6hMm: Math.round(next6 * 10) / 10,
    rainNext24hMm: Math.round(next24 * 10) / 10,
    hourly, daily,
  };
}

/** NASA POWER: total rainfall (mm) for the last ~30 days (data lags a few days). */
export async function fetchNasaRainfall30d(lat, lon) {
  const end = new Date(Date.now() - 3 * 86400000);
  const start = new Date(end.getTime() - 29 * 86400000);
  const f = (d) => d.toISOString().slice(0, 10).replace(/-/g, "");
  const url =
    `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR&community=RE` +
    `&longitude=${lon}&latitude=${lat}&start=${f(start)}&end=${f(end)}&format=JSON`;
  const j = await getJson(url, 12000);
  const vals = j?.properties?.parameter?.PRECTOTCORR;
  if (!vals) return null;
  const nums = Object.values(vals).filter((v) => typeof v === "number" && v > -900);
  if (!nums.length) return null;
  return { source: "NASA POWER", totalMm: Math.round(nums.reduce((a, b) => a + b, 0)), days: nums.length };
}
