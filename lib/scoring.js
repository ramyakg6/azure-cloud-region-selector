// score = w_price * priceScore + w_latency * latencyScore + w_compliance * complianceFit
// priceScore / latencyScore are min-max normalised across candidates (cheapest / fastest = 1).

function normaliseWeights({ price = 1, latency = 1, compliance = 1 } = {}) {
  const w = [price, latency, compliance].map(v => (Number.isFinite(+v) && +v >= 0 ? +v : 0));
  const sum = w.reduce((a, b) => a + b, 0) || 1;
  return { price: w[0] / sum, latency: w[1] / sum, compliance: w[2] / sum };
}

function lowerIsBetter(value, min, max) {
  if (max === min) return 1;
  return 1 - (value - min) / (max - min);
}

/**
 * candidates: [{ id, price, latencyMs, compliant }]
 * mode: 'strict' drops non-compliant regions; 'preferred' keeps them but scores compliance 0.
 */
function rank(candidates, weights, mode = 'strict') {
  const pool = mode === 'strict' ? candidates.filter(c => c.compliant) : candidates;
  if (pool.length === 0) return [];

  const w = normaliseWeights(weights);
  const prices = pool.map(c => c.price);
  const lats = pool.map(c => c.latencyMs);
  const [pMin, pMax] = [Math.min(...prices), Math.max(...prices)];
  const [lMin, lMax] = [Math.min(...lats), Math.max(...lats)];

  return pool
    .map(c => {
      const priceScore = lowerIsBetter(c.price, pMin, pMax);
      const latencyScore = lowerIsBetter(c.latencyMs, lMin, lMax);
      const complianceScore = c.compliant ? 1 : 0;
      const parts = {
        price: w.price * priceScore,
        latency: w.latency * latencyScore,
        compliance: w.compliance * complianceScore,
      };
      return { ...c, scores: { priceScore, latencyScore, complianceScore }, parts,
               total: parts.price + parts.latency + parts.compliance };
    })
    .sort((a, b) => b.total - a.total || a.price - b.price);
}

module.exports = { rank, normaliseWeights };
