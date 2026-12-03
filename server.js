const express = require('express');
const path = require('path');
const { REGIONS, RESIDENCY, CITIES } = require('./lib/regions');
const { SERVICES } = require('./lib/prices');
const { recommend } = require('./lib/recommend');

const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public')));

// Options for the form.
app.get('/api/options', (_req, res) => {
  res.json({
    services: Object.entries(SERVICES).map(([id, s]) => ({ id, label: s.label, examples: s.examples })),
    residency: Object.entries(RESIDENCY).map(([id, r]) => ({ id, label: r.label })),
    cities: Object.entries(CITIES).map(([id, c]) => ({ id, label: c.label })),
    regionCount: REGIONS.length,
  });
});

app.get('/api/recommend', async (req, res) => {
  try {
    const q = req.query;
    let origin;
    if (q.lat !== undefined && q.lon !== undefined) {
      origin = { lat: +q.lat, lon: +q.lon };
      if (!(Math.abs(origin.lat) <= 90 && Math.abs(origin.lon) <= 180)) throw new Error('Location is out of range');
    } else if (Object.hasOwn(CITIES, q.city)) origin = CITIES[q.city];

    const data = await recommend({
      service: q.service || 'vm',
      sku: String(q.sku || '').trim(),
      currency: String(q.currency || 'USD').toUpperCase(),
      count: q.count,
      residency: q.residency || 'any',
      mode: q.mode === 'preferred' ? 'preferred' : 'strict',
      origin,
      weights: { price: q.wp ?? 1, latency: q.wl ?? 1, compliance: q.wc ?? 1 },
    });
    res.json(data);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Region Selector listening on ${port}`));
}

module.exports = app;
