/** User preferences persisted in localStorage (safe against blocked / missing storage). */
const KEY = "munora.prefs.v1";
export function loadPrefs() {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; }
}
export function savePrefs(patch) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...loadPrefs(), ...patch })); } catch { /* ignore */ }
}
