const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOCALE = { USD: 'en-US', INR: 'en-IN', EUR: 'de-DE', GBP: 'en-GB' };
const fmt = (n, cur) => new Intl.NumberFormat(LOCALE[cur] || 'en-US', { style: 'currency', currency: cur, maximumFractionDigits: n < 10 ? 2 : 0 }).format(n);
const FIELDS = ['service', 'sku', 'currency', 'count', 'city', 'residency', 'wp', 'wl', 'wc'];
const SAVE_KEY = 'region-selector.saved';
let options, geo = null, last = null;

async function init() {
  options = await (await fetch('/api/options')).json();
  const fill = (id, list) => ($(id).innerHTML = list.map(o => `<option value="${o.id}">${esc(o.label)}</option>`).join(''));
  fill('service', options.services); fill('residency', options.residency); fill('city', options.cities);
  $('residency').value = 'india';
  syncSkus();
  renderSaved();
  if (location.hash.length > 1) { applyHash(); run(); }
}

function syncSkus() {
  const svc = options.services.find(s => s.id === $('service').value);
  $('sku-list').innerHTML = svc.examples.map(e => `<option value="${esc(e)}">`).join('');
  $('sku').value = svc.examples[0];
}

function setVal(id, v) {
  const el = $(id);
  if (el.tagName === 'SELECT' && ![...el.options].some(o => o.value === v)) return;
  el.value = v;
  if ($('o-' + id)) $('o-' + id).textContent = v;
}

function applyHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (p.has('service')) { setVal('service', p.get('service')); syncSkus(); }
  FIELDS.slice(1).forEach(id => p.has(id) && setVal(id, p.get(id)));
  const m = document.querySelector(`[name=mode][value="${p.get('mode')}"]`);
  if (m) m.checked = true;
}

function shareParams() {
  const p = new URLSearchParams();
  FIELDS.forEach(id => p.set(id, $(id).value.trim()));
  p.set('mode', document.querySelector('[name=mode]:checked').value);
  return p;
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

$('form').addEventListener('submit', e => { e.preventDefault(); run(); });

async function run() {
  $('err').hidden = true;
  const sp = shareParams();
  history.replaceState(null, '', '#' + sp);
  const params = new URLSearchParams(sp);
  if (geo) { params.set('lat', geo.lat); params.set('lon', geo.lon); params.delete('city'); }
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
}

const cityName = () => (geo ? 'your location' : options.cities.find(c => c.id === $('city').value).label);

function render(data) {
  const { results, query, pricedRegions } = data;
  $('empty').hidden = true;
  if (!results.length) {
    $('out').hidden = true;
    return showError(`No region meets that residency rule for this SKU (${pricedRegions} regions have a price). Try "Preferred" or a different SKU.`);
  }
  last = { data, city: cityName() };
  $('out').hidden = false;
  const cur = query.currency, best = results[0], n = query.count;
  const resLabel = options.residency.find(r => r.id === query.residency).label;

  $('notice').hidden = cur === query.requestedCurrency;
  $('notice').textContent = `Azure returned prices in ${cur}, not ${query.requestedCurrency}, so every amount below is in ${cur}.`;

  $('top').innerHTML = `
    <span class="badge">Best match</span>
    <h2>${esc(best.name)}</h2>
    <p class="place">${esc(best.place)}, ${esc(best.country)}</p>
    <dl class="stats">
      <div><dt>Per month (${cur})</dt><dd>${fmt(best.price, cur)}</dd></div>
      <div><dt>Per year (${cur})</dt><dd>${fmt(best.price * 12, cur)}</dd></div>
      <div><dt>Est. latency</dt><dd>${best.latencyMs} ms</dd></div>
      <div><dt>Residency</dt><dd class="${best.compliant ? 'ok' : 'no'}">${best.compliant ? 'Meets rule' : 'Outside rule'}</dd></div>
      <div><dt>Score</dt><dd>${(best.total * 100).toFixed(0)} / 100</dd></div>
    </dl>
    <p class="sum">${n} × ${esc(query.sku)}, from ${esc(last.city)}. Rule: ${esc(resLabel)}.</p>`;

  $('list').innerHTML = results.map((r, i) => `
    <li class="row ${i === 0 ? 'best' : ''}">
      <span class="rank">${i + 1}</span>
      <span class="name"><b>${esc(r.name)}</b><span>${esc(r.place)}, ${esc(r.country)}</span>
        ${r.compliant ? '' : '<span class="out-tag">Outside residency rule</span>'}</span>
      <span class="bar" title="Score ${(r.total * 100).toFixed(0)} / 100">
        <span class="bar-fill" style="width:${(r.total * 100).toFixed(1)}%">
          <span class="seg-price" style="width:${r.total ? r.parts.price / r.total * 100 : 0}%"></span>
          <span class="seg-latency" style="width:${r.total ? r.parts.latency / r.total * 100 : 0}%"></span>
          <span class="seg-compliance" style="width:${r.total ? r.parts.compliance / r.total * 100 : 0}%"></span>
        </span></span>
      <span class="num">${fmt(r.price, cur)}<small>${cur} per month</small></span>
      <span class="num lat">${r.latencyMs} ms<small>est. RTT</small></span>
    </li>`).join('');
}

/* Actions: save, share, CSV */
const flash = (btn, text) => { const o = btn.textContent; btn.textContent = text; setTimeout(() => (btn.textContent = o), 1500); };
const loadSaved = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || []; } catch { return []; } };
const storeSaved = list => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(list.slice(0, 12))); } catch { /* storage blocked */ } };

$('save').addEventListener('click', e => {
  if (!last) return;
  const { query, results } = last.data, b = results[0];
  storeSaved([{ hash: location.hash.slice(1), region: `${b.name} (${b.place})`, sku: query.sku, n: query.count,
    city: last.city, price: fmt(b.price, query.currency), cur: query.currency }, ...loadSaved()]);
  renderSaved(); flash(e.target, 'Saved');
});
$('share').addEventListener('click', async e => {
  try { await navigator.clipboard.writeText(location.href); flash(e.target, 'Link copied'); }
  catch { prompt('Copy this link:', location.href); }
});
$('csv').addEventListener('click', () => {
  if (!last) return;
  const { query, results } = last.data;
  const rows = [['Rank', 'Region', 'Location', 'Country', `Price per month (${query.currency})`, 'Latency ms', 'Meets residency', 'Score']]
    .concat(results.map((r, i) => [i + 1, r.name, r.place, r.country, r.price.toFixed(2), r.latencyMs, r.compliant ? 'yes' : 'no', (r.total * 100).toFixed(0)]));
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: `regions-${query.sku}.csv` });
  a.click(); URL.revokeObjectURL(a.href);
});

function renderSaved() {
  const list = loadSaved();
  $('saved').hidden = !list.length;
  $('saved-list').innerHTML = list.map((s, i) => `
    <li><div class="info"><b>${esc(s.region)}</b><span>${s.n} × ${esc(s.sku)} · from ${esc(s.city)} · ${esc(s.price)} ${s.cur}/month</span></div>
      <button type="button" class="ghost" data-open="${i}">Open</button>
      <button type="button" class="ghost del" data-del="${i}">Remove</button></li>`).join('');
}
$('saved-list').addEventListener('click', e => {
  const list = loadSaved(), t = e.target;
  if (t.dataset.open !== undefined) { geo = null; location.hash = list[t.dataset.open].hash; applyHash(); run(); $('tool').scrollIntoView(); }
  if (t.dataset.del !== undefined) { list.splice(t.dataset.del, 1); storeSaved(list); renderSaved(); }
});

init().catch(() => showError('Could not load the app options. Refresh the page.'));
