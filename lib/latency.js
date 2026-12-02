// Latency estimate from great-circle distance.
// Light in fibre travels ~200 km/ms; real routes are longer than the straight line
// (route factor) and add fixed switching overhead. The result is an *estimate*.
const FIBRE_KM_PER_MS = 200;
const ROUTE_FACTOR = 1.6;
const OVERHEAD_MS = 5;

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const rad = d => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function estimateRttMs(from, region) {
  const km = haversineKm(from.lat, from.lon, region.lat, region.lon);
  const oneWay = (km * ROUTE_FACTOR) / FIBRE_KM_PER_MS;
  return Math.round(2 * oneWay + OVERHEAD_MS);
}

module.exports = { haversineKm, estimateRttMs };
