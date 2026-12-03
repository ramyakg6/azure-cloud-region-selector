// Azure Retail Prices API client (public, no authentication).
// Docs: https://learn.microsoft.com/rest/api/cost-management/retail-prices/azure-retail-prices
const BASE = 'https://prices.azure.com/api/retail/prices';
const HOURS_PER_MONTH = 730;
const CACHE_TTL_MS = 60 * 60 * 1000;
const MAX_PAGES = 10;
const CURRENCIES = ['USD', 'INR', 'EUR', 'GBP'];

// Each preset says how to find the hourly meter for one service.
const SERVICES = {
  vm: {
    label: 'Virtual Machine (Linux)',
    serviceName: 'Virtual Machines',
    skuField: 'armSkuName',
    examples: ['Standard_B2s', 'Standard_B1s', 'Standard_D2s_v5', 'Standard_D4s_v5', 'Standard_E2s_v5'],
    keep: item => !/windows|spot|low priority/i.test(`${item.productName} ${item.skuName}`),
  },
  appservice: {
    label: 'App Service plan (Linux)',
    serviceName: 'Azure App Service',
    skuField: 'skuName',
    examples: ['B1', 'S1', 'P1 v3', 'P2 v3'],
    keep: item => /linux/i.test(item.productName),
  },
};

const cache = new Map();

function buildUrl(service, sku, currency) {
  const cfg = SERVICES[service];
  const esc = s => s.replace(/'/g, "''");
  const filter =
    `serviceName eq '${esc(cfg.serviceName)}' and ${cfg.skuField} eq '${esc(sku)}' ` +
    `and priceType eq 'Consumption'`;
  const params = new URLSearchParams({ currencyCode: currency, $filter: filter });
  return `${BASE}?${params.toString()}`;
}

// Returns Map<armRegionName, hourlyPrice> using the cheapest matching meter per region.
async function fetchRegionPrices({ service, sku, currency = 'USD', fetchImpl = fetch }) {
  const cfg = Object.hasOwn(SERVICES, service) ? SERVICES[service] : null;
  if (!cfg) throw new Error(`Unknown service "${service}"`);
  if (!/^[A-Za-z0-9 _.\-]{1,64}$/.test(sku)) throw new Error('Invalid SKU name');
  if (!CURRENCIES.includes(currency)) throw new Error('Unsupported currency');

  const key = `${service}|${sku}|${currency}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data;

  const byRegion = new Map();
  let actual = currency; // the currency Azure really priced in
  let url = buildUrl(service, sku, currency);
  for (let page = 0; url && page < MAX_PAGES; page++) {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`Azure Retail Prices API returned ${res.status}`);
    const body = await res.json();
    for (const item of body.Items || []) {
      if (!item.armRegionName || !cfg.keep(item)) continue;
      if (item.currencyCode) actual = item.currencyCode;
      if (!/hour/i.test(item.unitOfMeasure || '') || !(item.retailPrice > 0)) continue;
      const prev = byRegion.get(item.armRegionName);
      if (prev === undefined || item.retailPrice < prev) byRegion.set(item.armRegionName, item.retailPrice);
    }
    url = body.NextPageLink || null;
  }

  if (byRegion.size === 0) throw new Error(`No prices found for "${sku}". Check the SKU name.`);
  byRegion.currency = actual;
  if (cache.size > 200) cache.clear();
  cache.set(key, { at: Date.now(), data: byRegion });
  return byRegion;
}

module.exports = { fetchRegionPrices, SERVICES, CURRENCIES, HOURS_PER_MONTH, buildUrl };
