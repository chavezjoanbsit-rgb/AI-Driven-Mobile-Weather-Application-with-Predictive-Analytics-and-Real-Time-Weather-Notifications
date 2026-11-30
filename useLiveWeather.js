import { useEffect, useState } from "react";
import { fetchOpenMeteo, fetchNasaRainfall30d } from "./liveWeather.js";

/** Fetches live Open-Meteo (+ NASA POWER) data for coordinates; refreshes every 15 minutes. */
export function useLiveWeather(coords) {
  const [state, setState] = useState({ live: null, nasa: null, status: "loading" });
  const lat = coords?.[0], lon = coords?.[1];

  useEffect(() => {
    if (lat == null || lon == null) { setState({ live: null, nasa: null, status: "offline" }); return; }
    let cancelled = false;
    setState((s) => ({ ...s, status: "loading" }));
    const load = async () => {
      const [live, nasa] = await Promise.all([fetchOpenMeteo(lat, lon), fetchNasaRainfall30d(lat, lon)]);
      if (cancelled) return;
      setState({ live, nasa, status: live ? "live" : "offline" });
    };
    load();
    const id = setInterval(load, 15 * 60 * 1000);
    return () => { cancelled = true; clearInterval(id); };
  }, [lat, lon]);

  return state;
}
