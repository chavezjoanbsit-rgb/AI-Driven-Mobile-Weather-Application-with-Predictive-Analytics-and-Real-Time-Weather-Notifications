/**
 * Approximate coordinates [lat, lon] for every city / barangay id in the database.
 * Used for GPS "nearest city" matching and for live Open-Meteo / NASA POWER requests.
 */
export const CITY_COORDS = {
  manila: [14.5995, 120.9842], muntinlupa: [14.4081, 121.0415],
  "muntinlupa-alabang": [14.4180, 121.0400], "muntinlupa-ayala-alabang": [14.4190, 121.0270],
  "muntinlupa-tunasan": [14.3640, 121.0510], "muntinlupa-putatan": [14.3930, 121.0430],
  "muntinlupa-poblacion": [14.3830, 121.0450], "muntinlupa-sucat": [14.4500, 121.0490],
  "quezon-city": [14.6760, 121.0437], makati: [14.5547, 121.0244], taguig: [14.5176, 121.0509],
  pasig: [14.5764, 121.0851], pasay: [14.5378, 121.0014], paranaque: [14.4793, 121.0198],
  "las-pinas": [14.4445, 120.9939], baguio: [16.4023, 120.5960], tagaytay: [14.1153, 120.9621],
  angeles: [15.1450, 120.5887], "san-fernando-pampanga": [15.0286, 120.6898],
  antipolo: [14.5886, 121.1761], "batangas-city": [13.7565, 121.0583], calamba: [14.2117, 121.1653],
  lucena: [13.9373, 121.6170], naga: [13.6218, 123.1948], legazpi: [13.1391, 123.7438],
  laoag: [18.1978, 120.5936], vigan: [17.5747, 120.3869], tuguegarao: [17.6132, 121.7270],
  banaue: [16.9181, 121.0593], "puerto-princesa": [9.7392, 118.7353], "el-nido": [11.1784, 119.3930],
  basco: [20.4487, 121.9702], cebu: [10.3157, 123.8854], mandaue: [10.3236, 123.9223],
  "lapu-lapu": [10.3103, 123.9494], iloilo: [10.7202, 122.5621], bacolod: [10.6765, 122.9509],
  dumaguete: [9.3068, 123.3054], tacloban: [11.2543, 124.9600], tagbilaran: [9.6500, 123.8540],
  "roxas-city": [11.5853, 122.7511], boracay: [11.9674, 121.9248], davao: [7.1907, 125.4553],
  "cagayan-de-oro": [8.4542, 124.6319], "general-santos": [6.1164, 125.1716],
  zamboanga: [6.9214, 122.0790], iligan: [8.2280, 124.2452], butuan: [8.9475, 125.5406],
  siargao: [9.8482, 126.0458], "cotabato-city": [7.2231, 124.2452], malaybalay: [8.1575, 125.1278],
};

export function getCoords(cityId) {
  return CITY_COORDS[cityId] || null;
}

function haversineKm(a, b) {
  const R = 6371, rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Returns { id, distanceKm } of the closest known place to [lat, lon]. */
export function nearestCityId(lat, lon) {
  let best = null;
  for (const [id, c] of Object.entries(CITY_COORDS)) {
    const d = haversineKm([lat, lon], c);
    if (!best || d < best.distanceKm) best = { id, distanceKm: d };
  }
  return best;
}
