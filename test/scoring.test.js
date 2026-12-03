const test = require('node:test');
const assert = require('node:assert');
const { rank, normaliseWeights } = require('../lib/scoring');
const { haversineKm, estimateRttMs } = require('../lib/latency');
const { recommend } = require('../lib/recommend');
const { buildUrl } = require('../lib/prices');

const c = (id, price, latencyMs, compliant = true) => ({ id, price, latencyMs, compliant });

test('weights are normalised to sum to 1', () => {
  const w = normaliseWeights({ price: 2, latency: 1, compliance: 1 });
  assert.ok(Math.abs(w.price + w.latency + w.compliance - 1) < 1e-9);
  assert.strictEqual(w.price, 0.5);
});

test('price-only weighting picks the cheapest region', () => {
  const out = rank([c('a', 100, 10), c('b', 50, 200)], { price: 1, latency: 0, compliance: 0 });
  assert.strictEqual(out[0].id, 'b');
});

test('latency-only weighting picks the fastest region', () => {
  const out = rank([c('a', 100, 10), c('b', 50, 200)], { price: 0, latency: 1, compliance: 0 });
  assert.strictEqual(out[0].id, 'a');
});

test('strict mode removes non-compliant regions; preferred keeps them', () => {
  const list = [c('in', 100, 20, true), c('us', 10, 250, false)];
  assert.deepStrictEqual(rank(list, {}, 'strict').map(r => r.id), ['in']);
  assert.strictEqual(rank(list, {}, 'preferred').length, 2);
});

test('identical values do not divide by zero', () => {
  const out = rank([c('a', 5, 5), c('b', 5, 5)], {});
  assert.ok(out.every(r => Number.isFinite(r.total)));
});

test('distance sanity: Bengaluru to Pune is ~730 km', () => {
  const km = haversineKm(12.97, 77.59, 18.52, 73.86);
  assert.ok(km > 650 && km < 800);
});

test('nearer region has lower estimated latency', () => {
  const blr = { lat: 12.97, lon: 77.59 };
  assert.ok(estimateRttMs(blr, { lat: 13.08, lon: 80.27 }) < estimateRttMs(blr, { lat: 37.37, lon: -79.82 }));
});

test('OData filter escapes quotes', () => {
  assert.ok(decodeURIComponent(buildUrl('vm', "x' or 'a'='a", 'USD').replace(/\+/g, ' ')).includes("x'' or"));
});

test('recommend() ranks mocked Retail Prices API data', async () => {
  const body = { Items: [
    { armRegionName: 'centralindia', retailPrice: 0.10, unitOfMeasure: '1 Hour', productName: 'Virtual Machines Dsv5 Series', skuName: 'D2s v5' },
    { armRegionName: 'centralindia', retailPrice: 0.20, unitOfMeasure: '1 Hour', productName: 'Virtual Machines Dsv5 Series Windows', skuName: 'D2s v5' },
    { armRegionName: 'eastus',       retailPrice: 0.08, unitOfMeasure: '1 Hour', productName: 'Virtual Machines Dsv5 Series', skuName: 'D2s v5' },
    { armRegionName: 'eastus',       retailPrice: 0.02, unitOfMeasure: '1 Hour', productName: 'Virtual Machines Dsv5 Series', skuName: 'D2s v5 Spot' },
  ] };
  const fetchImpl = async () => ({ ok: true, json: async () => body });
  const out = await recommend({
    sku: 'Standard_MOCK_1', residency: 'india', origin: { lat: 12.97, lon: 77.59 }, fetchImpl,
  });
  assert.strictEqual(out.results.length, 1);
  assert.strictEqual(out.results[0].id, 'centralindia');
  assert.ok(Math.abs(out.results[0].hourly - 0.10) < 1e-9); // Windows meter ignored
});

test('reports the currency Azure returned and multiplies by instance count', async () => {
  const body = { Items: [{ armRegionName: 'centralindia', retailPrice: 0.1, unitOfMeasure: '1 Hour',
    productName: 'Virtual Machines Dsv5 Series', skuName: 'D2s v5', currencyCode: 'USD' }] };
  const out = await recommend({ sku: 'Standard_MOCK_2', currency: 'INR', count: 3,
    origin: { lat: 12.97, lon: 77.59 }, fetchImpl: async () => ({ ok: true, json: async () => body }) });
  assert.strictEqual(out.query.currency, 'USD');
  assert.strictEqual(out.query.requestedCurrency, 'INR');
  assert.ok(Math.abs(out.results[0].price - 0.1 * 730 * 3) < 1e-6);
});
