/**
 * AI predictive analytics module (transparent rule-based / weighted-feature model).
 * Inputs: current weather, pressure trend, humidity, wind, temperature trend, rainfall probability,
 * plus historical rainfall (Open-Meteo past 7 days, NASA POWER past 30 days).
 * Outputs: rain / storm / flood risk, heat index and a confidence score.
 * This is an advisory estimate and does NOT replace official PAGASA forecasts.
 */
const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(v)));

export function levelOf(pct) {
  if (pct >= 70) return "High";
  if (pct >= 40) return "Moderate";
  return "Low";
}

export function predictWeatherRisk(i) {
  // i: { precipProb, maxRain24, humidity, windKmh, maxWind24, pressureHpa, pressureTrend6h,
  //      tempTrend6h, pastRainMm, rainNext6hMm, rainNext24hMm, nasaRain30dMm, heatIndexC, isLive,
  //      hasNasa, hasTcws, hasRainAlert }
  const pTrend = i.pressureTrend6h || 0;

  // Rain: forecast probability, boosted by humidity and falling pressure
  const rain = clamp(
    Math.max(i.precipProb, i.maxRain24 * 0.8) + (i.humidity - 75) * 0.35 + (pTrend < -1 ? 8 : 0)
  );

  // Storm: needs high rain chance, strong wind, falling pressure, rapid cooling / heating swing
  const storm = clamp(
    rain * 0.45 + Math.max(0, i.maxWind24 - 25) * 1.1 + (pTrend < -2 ? 18 : pTrend < -1 ? 9 : 0) +
      (i.pressureHpa && i.pressureHpa < 1004 ? 12 : 0) + (i.hasTcws ? 35 : 0) + (i.rainNext6hMm >= 10 ? 10 : 0)
  );

  // Flood: forecast rainfall volume + already saturated ground (history)
  const saturation = Math.min(30, (i.pastRainMm || 0) * 0.6 + (i.nasaRain30dMm || 0) * 0.08);
  const flood = clamp(
    Math.min(60, (i.rainNext24hMm || 0) * 1.5) + saturation + (i.hasRainAlert ? 15 : 0) + (rain >= 80 ? 8 : 0)
  );

  // Confidence: live multi-source data is more reliable; far/unstable conditions lower it
  let conf = i.isLive ? 80 : 55;
  if (i.hasNasa) conf += 4;
  if (Math.abs(pTrend) > 3) conf -= 6;
  if (rain >= 40 && rain <= 60) conf -= 6; // ambiguous middle probabilities
  conf = clamp(conf, 40, 94);

  return {
    rainProbability: rain,
    stormProbability: storm,
    floodRisk: flood,
    floodLevel: levelOf(flood),
    stormLevel: levelOf(storm),
    rainLevel: levelOf(rain),
    heatIndexC: i.heatIndexC,
    confidenceScore: conf,
    confidenceLabel: conf >= 75 ? "High confidence" : conf >= 60 ? "Moderate confidence" : "Low confidence",
    basis: i.isLive
      ? `Live Open-Meteo data${i.hasNasa ? " + NASA POWER rainfall history" : ""}`
      : "Offline sample data (connect to the internet for live analysis)",
  };
}

/** Plain-language recommendations produced from the prediction + conditions. */
export function buildRecommendations(pred, ctx) {
  const r = [];
  if (pred.rainProbability >= 50) r.push("Bring an umbrella.");
  if (ctx.heatIndexC >= 33) r.push("Wear light clothing.", "Drink plenty of water.");
  if (pred.floodRisk >= 40) r.push("Avoid flood-prone roads.");
  if (pred.stormProbability >= 60 || ctx.hasTcws) r.push("Stay indoors during heavy rain or strong wind.");
  if (pred.floodRisk >= 60 || pred.stormProbability >= 70 || ctx.hasTcws) r.push("Prepare emergency kits.");
  if (ctx.uvIndex >= 8) r.push("Use sunscreen and seek shade 11 AM to 3 PM.");
  if (!r.length) r.push("Conditions look calm. Enjoy your day, but keep checking PAGASA.");
  return [...new Set(r)];
}
