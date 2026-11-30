/**
 * Severe-weather notifications. Uses Capacitor Local Notifications on Android,
 * and the browser Notification API on the web. Duplicates are suppressed per city per day.
 */
import { Capacitor } from "@capacitor/core";

export const isNative = () => {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
};

/** Build the list of active alerts from the structured weather data. */
export function buildAlerts(d) {
  const a = [];
  const t = d.severeAdvisory?.type;
  const p = d.prediction;
  if (t === "tcws" || d.city?.tcwsAlert)
    a.push({ type: "typhoon", title: "Typhoon Warning", body: `${d.city.tcwsAlert || "Tropical cyclone wind signal"} near ${d.city.name}. Check PAGASA.` });
  if (p.floodRisk >= 60)
    a.push({ type: "flood", title: "Flood Warning", body: `High flood risk (${p.floodRisk}%) in ${d.city.name}. Avoid flood-prone roads.` });
  if (p.stormProbability >= 65 || d.conditionText.includes("Thunderstorm"))
    a.push({ type: "thunderstorm", title: "Thunderstorm Alert", body: `Thunderstorm likely in ${d.city.name}. Stay indoors and unplug sensitive devices.` });
  if (p.rainProbability >= 80 || d.conditionText.includes("Heavy"))
    a.push({ type: "heavy-rain", title: "Heavy Rain Alert", body: `Heavy rain expected in ${d.city.name} (${p.rainProbability}% chance). Bring an umbrella.` });
  if (d.heatIndexC >= 42)
    a.push({ type: "heat", title: "Heat Index Warning", body: `Danger-level heat index of ${d.heatIndexC}°C in ${d.city.name}. Hydrate and avoid direct sun.` });
  if (d.maxWindKmh >= 45)
    a.push({ type: "wind", title: "Strong Wind Warning", body: `Gusty winds up to ${d.maxWindKmh} km/h expected in ${d.city.name}. Secure loose objects.` });
  return a;
}

export async function requestNotificationPermission() {
  try {
    if (isNative()) {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      const r = await LocalNotifications.requestPermissions();
      return r.display === "granted";
    }
    if (typeof Notification === "undefined") return false;
    if (Notification.permission === "granted") return true;
    return (await Notification.requestPermission()) === "granted";
  } catch {
    return false;
  }
}

const seenKey = "munora.notified";
const loadSeen = () => { try { return JSON.parse(localStorage.getItem(seenKey) || "{}"); } catch { return {}; } };

export async function sendAlerts(alerts, cityId) {
  const day = new Date().toISOString().slice(0, 10);
  const seen = loadSeen();
  const fresh = alerts.filter((x) => seen[`${day}:${cityId}:${x.type}`] === undefined);
  if (!fresh.length) return 0;
  try {
    if (isNative()) {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      await LocalNotifications.schedule({
        notifications: fresh.map((x, i) => ({ id: Math.floor(Date.now() / 1000) % 1000000 + i, title: x.title, body: x.body })),
      });
    } else if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      fresh.forEach((x) => new Notification(x.title, { body: x.body }));
    } else {
      return 0;
    }
    fresh.forEach((x) => { seen[`${day}:${cityId}:${x.type}`] = 1; });
    localStorage.setItem(seenKey, JSON.stringify(seen));
    return fresh.length;
  } catch {
    return 0;
  }
}
