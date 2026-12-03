const { REGIONS, RESIDENCY } = require('./regions');
const { estimateRttMs } = require('./latency');
const { rank, normaliseWeights } = require('./scoring');
const { fetchRegionPrices, HOURS_PER_MONTH } = require('./prices');

async function recommend(opts) {
  const {
    service = 'vm', sku, currency = 'USD', residency = 'any', mode = 'strict',
    origin, weights, fetchImpl, count = 1,
  } = opts;
  const n = Math.min(100, Math.max(1, Math.floor(+count) || 1));

  const rule = Object.hasOwn(RESIDENCY, residency) ? RESIDENCY[residency] : null;
  if (!rule) throw new Error('Unknown residency requirement');
  if (!origin || !Number.isFinite(origin.lat) || !Number.isFinite(origin.lon)) {
    throw new Error('A valid origin location is required');
  }

  const prices = await fetchRegionPrices({ service, sku, currency, fetchImpl });
  const candidates = REGIONS
    .filter(r => prices.has(r.id))
    .map(r => ({
      id: r.id, name: r.name, place: r.place, country: r.country,
      hourly: prices.get(r.id),
      price: prices.get(r.id) * HOURS_PER_MONTH * n,
      latencyMs: estimateRttMs(origin, r),
      compliant: rule.test(r),
    }));

  const ranked = rank(candidates, weights, mode);
  return {
    query: { service, sku, currency: prices.currency || currency, requestedCurrency: currency, count: n, residency, mode, origin, weights: normaliseWeights(weights) },
    pricedRegions: candidates.length,
    results: ranked,
  };
}

module.exports = { recommend };
