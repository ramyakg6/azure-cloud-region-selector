const $ = id => document.getElementById(id);
let options, geo = null;

async function init() {
  options = await (await fetch('/api/options')).json();
  $('service').innerHTML = options.services.map(s => `<option value="${s.id}">${s.label}</option>`).join('');
  $('residency').innerHTML = options.residency.map(r => `<option value="${r.id}">${r.label}</option>`).join('');
  $('city').innerHTML = options.cities.map(c => `<option value="${c.id}">${c.label}</option>`).join('');
  $('residency').value = 'india';
  syncSkus();
  $('sku').value = options.services[0].examples[0];
}

function syncSkus() {
  const svc = options.services.find(s => s.id === $('service').value);
  $('sku-list').innerHTML = svc.examples.map(e => `<option value="${e}">`).join('');
  $('sku').value = svc.examples[0];
}

$('service').addEventListener('change', syncSkus);
['wp', 'wl', 'wc'].forEach(id => $(id).addEventListener('input', () => ($('o-' + id).textContent = $(id).value)));

$('locate').addEventListener('click', () => {
  if (!navigator.geolocation) return showError('Your browser does not support location. Pick a city instead.');
  navigator.geolocation.getCurrentPosition(
    p => { geo = { lat: p.coords.latitude, lon: p.coords.longitude }; $('locate').textContent = 'Using your location (select a city to switch back)'; },
    () => showError('Location permission was denied. Pick a city instead.'));
});
$('city').addEventListener('change', () => { geo = null; $('locate').textContent = 'Use my browser location'; });

function showError(msg) { $('err').textContent = msg; $('err').hidden = false; }

const fmt = (n, cur) => new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, maximumFractionDigits: n < 10 ? 2 : 0 }).format(n);

$('form').addEventListener('submit', async e => {
  e.preventDefault();
  $('err').hidden = true;
  const params = new URLSearchParams({
    service: $('service').value, sku: $('sku').value.trim(), currency: $('currency').value,
    residency: $('residency').value, mode: document.querySelector('[name=mode]:checked').value,
    wp: $('wp').value, wl: $('wl').value, wc: $('wc').value,
  });
  if (geo) { params.set('lat', geo.lat); params.set('lon', geo.lon); } else params.set('city', $('city').value);

  $('go').disabled = true; $('go').textContent = 'Fetching live prices…';
  try {
    const res = await fetch('/api/recommend?' + params);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    render(data);
  } catch (err) {
    $('out').hidden = true; showError(err.message);
  } finally {
    $('go').disabled = false; $('go').textContent = 'Find best region';
  }
});

function render(data) {
  const { results, query, pricedRegions } = data;
  $('empty').hidden = true;
  if (!results.length) {
    $('out').hidden = true;
    return showError(`No region meets that residency rule for this SKU (${pricedRegions} regions have a price). Try "Preferred" or a different SKU.`);
  }
  $('out').hidden = false;
  const cur = query.currency, best = results[0];
  const cityLabel = geo ? 'your location' : options.cities.find(c => c.id === $('city').value).label;
  const resLabel = options.residency.find(r => r.id === query.residency).label;
  $('top').innerHTML = `
    <h2>${best.name} (${best.place})</h2>
    <p>${fmt(best.price, cur)} a month for ${query.sku}, about ${best.latencyMs} ms from ${cityLabel},
    ${best.compliant ? `meets “${resLabel}”` : `does not meet “${resLabel}”`}.</p>`;

  $('list').innerHTML = results.map((r, i) => {
    const pct = k => (r.parts[k] * 100).toFixed(1);
    return `<li class="row ${i === 0 ? 'best' : ''}">
      <span class="rank">${i + 1}</span>
      <span class="name"><b>${r.name}</b><span>${r.place}, ${r.country}</span>
        ${r.compliant ? '' : '<span class="out-tag">Outside residency rule</span>'}</span>
      <span class="bar" title="Score ${(r.total * 100).toFixed(0)} / 100">
        <span class="bar-fill" style="width:${(r.total * 100).toFixed(1)}%">
          <span class="seg-price" style="width:${r.total ? (r.parts.price / r.total * 100) : 0}%"></span>
          <span class="seg-latency" style="width:${r.total ? (r.parts.latency / r.total * 100) : 0}%"></span>
          <span class="seg-compliance" style="width:${r.total ? (r.parts.compliance / r.total * 100) : 0}%"></span>
        </span></span>
      <span class="num">${fmt(r.price, cur)}<small>per month</small></span>
      <span class="num lat">${r.latencyMs} ms<small>est. RTT</small></span>
    </li>`;
  }).join('');
}

init().catch(() => showError('Could not load the app options. Refresh the page.'));
