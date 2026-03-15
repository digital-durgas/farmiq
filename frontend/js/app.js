// ── STATE ──
let currentUser = null;
let profitChartInstance = null;

// ── BOOT ──
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('topbar-date').textContent = new Date().toLocaleDateString('en-IN', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
  const token = API.getToken();
  const user  = API.getUser();
  if (token && user) {
    currentUser = user;
    enterApp();
  } else {
    showPage('page-login');
  }
});

// ── AUTH ──
function showPage(id) {
  document.querySelectorAll('.auth-page').forEach(p => p.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
}

async function doLogin() {
  const email    = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl    = document.getElementById('login-error');
  errEl.classList.add('hidden');
  try {
    const data = await API.post('/auth/login', { email, password });
    API.setToken(data.token);
    API.setUser(data.user);
    currentUser = data.user;
    enterApp();
  } catch (e) {
    errEl.textContent = e.message;
    errEl.classList.remove('hidden');
  }
}

async function doRegister() {
  const name      = document.getElementById('reg-name').value.trim();
  const email     = document.getElementById('reg-email').value.trim();
  const password  = document.getElementById('reg-password').value;
  const phone     = document.getElementById('reg-phone').value.trim();
  const village   = document.getElementById('reg-village').value.trim();
  const district  = document.getElementById('reg-district').value.trim();
  const land_acres = parseFloat(document.getElementById('reg-acres').value) || 0;
  const errEl = document.getElementById('register-error');
  errEl.classList.add('hidden');
  if (!name || !email || !password) { errEl.textContent = 'Please fill all required fields'; errEl.classList.remove('hidden'); return; }
  try {
    const data = await API.post('/auth/register', { name, email, password, phone, village, district, land_acres });
    API.setToken(data.token);
    API.setUser(data.user);
    currentUser = data.user;
    enterApp();
  } catch (e) {
    errEl.textContent = e.message;
    errEl.classList.remove('hidden');
  }
}

function doLogout() {
  API.clearToken();
  currentUser = null;
  document.getElementById('app-shell').classList.add('hidden');
  document.getElementById('auth-wrapper').style.display = '';
  showPage('page-login');
}

function enterApp() {
  document.getElementById('auth-wrapper').style.display = 'none';
  document.getElementById('app-shell').classList.remove('hidden');
  updateSidebar();
  navigate('dashboard');
}

function updateSidebar() {
  if (!currentUser) return;
  document.getElementById('sidebar-name').textContent = currentUser.name;
  document.getElementById('sidebar-role').textContent = currentUser.role === 'admin' ? 'Administrator' : 'Farmer';
  document.getElementById('sidebar-avatar').textContent = currentUser.name.charAt(0).toUpperCase();
  if (currentUser.role === 'admin') {
    document.querySelectorAll('.admin-only').forEach(el => el.classList.remove('hidden'));
  }
}

// ── NAVIGATION ──
const pageTitles = {
  dashboard: 'Dashboard',
  crops:     'Crop Planner',
  fields:    'My Fields',
  weather:   'Weather & Alerts',
  market:    'Market Prices',
  profile:   'My Profile',
  admin:     'Admin Panel',
};

function navigate(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const pageEl = document.getElementById('page-' + page);
  if (pageEl) pageEl.classList.add('active');
  const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (navEl) navEl.classList.add('active');
  document.getElementById('topbar-title').textContent = pageTitles[page] || page;
  loadPage(page);
}

function loadPage(page) {
  switch (page) {
    case 'dashboard': loadDashboard(); break;
    case 'crops':     loadCrops(); break;
    case 'fields':    loadFields(); break;
    case 'weather':   loadWeather(); break;
    case 'market':    loadMarket(); break;
    case 'profile':   loadProfile(); break;
    case 'admin':     loadAdmin(); break;
  }
}

// ── DASHBOARD ──
async function loadDashboard() {
  try {
    const [weatherData, fields, market] = await Promise.all([
      API.get('/weather/alerts'),
      API.get('/fields'),
      API.get('/market'),
    ]);

    // Metrics
    const { current, alerts } = weatherData;
    const totalAcres = fields.reduce((s, f) => s + (f.area_acres || 0), 0);
    document.getElementById('dash-metrics').innerHTML = `
      <div class="metric-card"><div class="metric-label">Temperature</div><div class="metric-value">${current.temp}°C</div><div class="metric-sub">${current.condition}</div></div>
      <div class="metric-card"><div class="metric-label">Humidity</div><div class="metric-value">${current.humidity}%</div><div class="metric-sub">Relative humidity</div></div>
      <div class="metric-card"><div class="metric-label">My Fields</div><div class="metric-value">${fields.length}</div><div class="metric-sub">${totalAcres.toFixed(1)} acres total</div></div>
      <div class="metric-card"><div class="metric-label">Active Alerts</div><div class="metric-value">${alerts.length}</div><div class="metric-sub metric-${alerts.some(a=>a.severity==='critical')?'dn':'up'}">${alerts.some(a=>a.severity==='critical')?'Action needed':'All clear'}</div></div>
    `;

    // Update notif dot
    document.getElementById('notif-dot').style.display = alerts.length ? 'block' : 'none';

    // Weather strip
    document.getElementById('dash-weather-strip').innerHTML = current.forecast.map((d, i) =>
      `<div class="weather-day ${i===0?'today':''}">
        <div class="wd-day">${d.day}</div>
        ${weatherIcon(d.condition)}
        <div class="wd-temp">${d.temp}°</div>
        <div class="wd-rain">${d.rain}mm</div>
      </div>`
    ).join('');

    // Alerts (top 3)
    document.getElementById('dash-alerts-list').innerHTML = alerts.slice(0,3).map(a => alertHTML(a)).join('') ||
      '<div class="empty-state"><p>No active alerts</p></div>';

    // Top crops (quick recommendation)
    const recs = await API.post('/crops/recommend', {});
    document.getElementById('dash-top-crops').innerHTML = recs.slice(0,4).map(c => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border);">
        <div>
          <div style="font-weight:600;font-size:14px;">${c.name}</div>
          <div style="font-size:12px;color:var(--text-muted)">${c.season} · ${c.duration_days} days</div>
        </div>
        <span class="crop-badge ${scoreBadgeClass(c.score)}">Score ${c.score}</span>
      </div>`
    ).join('');

    // Market snapshot (top 4)
    document.getElementById('dash-market-snap').innerHTML = `
      <table class="market-table">
        <thead><tr><th>Crop</th><th>Price</th><th>Change</th><th>Demand</th></tr></thead>
        <tbody>${market.slice(0,4).map(m => `
          <tr>
            <td style="font-weight:600">${m.crop_name}</td>
            <td>₹${m.market_price.toLocaleString('en-IN')}</td>
            <td class="${m.price_change >= 0 ? 'price-up':'price-dn'}">${m.price_change >= 0 ? '+' : ''}₹${m.price_change}</td>
            <td><span class="demand-badge demand-${m.demand.toLowerCase()}">${m.demand}</span></td>
          </tr>`).join('')}
        </tbody>
      </table>`;
  } catch (e) { console.error(e); }
}

// ── CROPS ──
async function loadCrops() {
  const grid = document.getElementById('crops-grid');
  grid.innerHTML = '<div class="loader">Loading recommendations...</div>';
  try {
    const recs = await API.post('/crops/recommend', {});
    grid.innerHTML = recs.map(c => `
      <div class="crop-card">
        <div class="crop-name">${c.name}</div>
        <div class="crop-season">${c.season} · ${c.duration_days} days</div>
        <div class="score-bar-row"><div class="score-bar-lbl">Weather</div><div class="score-bar-bg"><div class="score-bar-fill" style="width:${Math.min(100,c.score)}%;background:${scoreColor(c.score)}"></div></div></div>
        <div class="score-bar-row"><div class="score-bar-lbl">Soil fit</div><div class="score-bar-bg"><div class="score-bar-fill" style="width:${Math.min(100,c.score-5)}%;background:${scoreColor(c.score)}"></div></div></div>
        <div class="score-bar-row"><div class="score-bar-lbl">Market</div><div class="score-bar-bg"><div class="score-bar-fill" style="width:${Math.min(100,c.score+5)}%;background:${scoreColor(c.score)}"></div></div></div>
        <span class="crop-badge ${scoreBadgeClass(c.score)}">Score ${c.score}</span>
        <div style="margin-top:10px;font-size:12px;color:var(--text-muted)">Yield: ${c.avg_yield}</div>
        <div style="font-size:12px;color:var(--text-muted)">Cost: ${c.input_cost}</div>
        ${c.reasons && c.reasons.length ? `<div style="margin-top:8px;font-size:11px;color:var(--green-dark);background:var(--green-bg);padding:6px 8px;border-radius:6px">${c.reasons[0]}</div>` : ''}
      </div>`
    ).join('');
  } catch (e) { grid.innerHTML = `<div class="empty-state"><p>${e.message}</p></div>`; }
}

function openRecommendModal() {
  API.get('/fields').then(fields => {
    const sel = document.getElementById('rec-field-select');
    sel.innerHTML = '<option value="">General recommendation</option>' +
      fields.map(f => `<option value="${f.id}">${f.field_name} (${f.area_acres} acres)</option>`).join('');
  }).catch(() => {});
  openModal('modal-recommend');
}

async function runRecommendation() {
  const field_id = document.getElementById('rec-field-select').value;
  closeModals();
  const grid = document.getElementById('crops-grid');
  grid.innerHTML = '<div class="loader">Analysing your field data...</div>';
  navigate('crops');
  try {
    const recs = await API.post('/crops/recommend', { field_id: field_id || null });
    grid.innerHTML = recs.map(c => `
      <div class="crop-card">
        <div class="crop-name">${c.name}</div>
        <div class="crop-season">${c.season} · ${c.duration_days} days</div>
        <div class="score-bar-row"><div class="score-bar-lbl">Score</div><div class="score-bar-bg"><div class="score-bar-fill" style="width:${c.score}%;background:${scoreColor(c.score)}"></div></div></div>
        <span class="crop-badge ${scoreBadgeClass(c.score)}">Score ${c.score}</span>
        <div style="margin-top:10px;font-size:12px;color:var(--text-muted)">Yield: ${c.avg_yield} · Cost: ${c.input_cost}</div>
        ${c.reasons.slice(0,2).map(r => `<div style="margin-top:4px;font-size:11px;color:var(--text-muted)">• ${r}</div>`).join('')}
      </div>`
    ).join('');
  } catch (e) { grid.innerHTML = `<div class="empty-state"><p>${e.message}</p></div>`; }
}

// ── FIELDS ──
async function loadFields() {
  const grid = document.getElementById('fields-grid');
  grid.innerHTML = '<div class="loader">Loading your fields...</div>';
  try {
    const fields = await API.get('/fields');

    // ── Summary bar ──
    const totalAcres = fields.reduce((s, f) => s + (f.area_acres || 0), 0);
    const withSoil   = fields.filter(f => f.ph).length;
    const withCrop   = fields.filter(f => f.current_crop).length;
    const summaryBar = document.getElementById('fields-summary');
    if (summaryBar) {
      summaryBar.innerHTML = fields.length ? `
        <div class="metric-card"><div class="metric-label">Total Fields</div><div class="metric-value">${fields.length}</div></div>
        <div class="metric-card"><div class="metric-label">Total Area</div><div class="metric-value">${totalAcres.toFixed(1)} ac</div></div>
        <div class="metric-card"><div class="metric-label">With Soil Data</div><div class="metric-value">${withSoil}</div><div class="metric-sub">of ${fields.length} fields</div></div>
        <div class="metric-card"><div class="metric-label">Currently Growing</div><div class="metric-value">${withCrop}</div><div class="metric-sub">active crops</div></div>
      ` : '';
    }

    if (!fields.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1">
          <div style="font-size:48px;margin-bottom:1rem">🌾</div>
          <h3 style="margin-bottom:8px;font-family:'DM Serif Display',serif">No fields added yet</h3>
          <p>Add your farm plots to get personalised crop recommendations</p>
          <button class="btn-primary" style="margin-top:1.25rem" onclick="openFieldModal()">+ Add your first field</button>
        </div>`;
      return;
    }

    grid.innerHTML = fields.map(f => {
      // Soil health score
      let soilHealth = 'No data';
      let soilColor  = 'var(--text-muted)';
      let soilBg     = 'var(--gray-100)';
      if (f.ph) {
        const phOk  = f.ph >= 6.0 && f.ph <= 7.5;
        const nOk   = (f.nitrogen || 0) >= 30;
        const mOk   = (f.moisture || 0) >= 50;
        const score = [phOk, nOk, mOk].filter(Boolean).length;
        if (score === 3) { soilHealth = 'Healthy'; soilColor = 'var(--green-dark)'; soilBg = 'var(--green-bg)'; }
        else if (score === 2) { soilHealth = 'Moderate'; soilColor = 'var(--amber-dark)'; soilBg = 'var(--amber-bg)'; }
        else { soilHealth = 'Needs Work'; soilColor = 'var(--red-dark)'; soilBg = 'var(--red-bg)'; }
      }

      return `
      <div class="field-card" id="fc-${f.id}">
        <div class="field-card-header">
          <div>
            <div class="field-name">${f.field_name}</div>
            <div class="field-area">${f.area_acres} acres</div>
          </div>
          <span style="font-size:11px;font-weight:600;padding:3px 10px;border-radius:20px;background:${soilBg};color:${soilColor}">${soilHealth}</span>
        </div>

        <div class="field-meta">
          ${f.soil_type   ? `<span class="field-tag">${f.soil_type}</span>`   : ''}
          ${f.irrigation  ? `<span class="field-tag">${f.irrigation}</span>`  : ''}
          ${f.current_crop ? `<span class="field-tag" style="background:var(--green-bg);color:var(--green-dark)">🌱 ${f.current_crop}</span>` : '<span class="field-tag">No crop set</span>'}
        </div>

        ${f.ph ? `
        <div class="soil-chips">
          <div class="soil-chip">
            <div class="soil-chip-label">pH</div>
            <div class="soil-chip-val" style="color:${f.ph>=6&&f.ph<=7.5?'var(--green-mid)':'var(--amber-dark)'}">${f.ph}</div>
          </div>
          <div class="soil-chip">
            <div class="soil-chip-label">Nitrogen</div>
            <div class="soil-chip-val" style="color:${(f.nitrogen||0)>=30?'var(--green-mid)':'var(--red)'}">${f.nitrogen != null ? f.nitrogen + ' kg/ha' : '—'}</div>
          </div>
          <div class="soil-chip">
            <div class="soil-chip-label">Phosphorus</div>
            <div class="soil-chip-val">${f.phosphorus != null ? f.phosphorus + ' kg/ha' : '—'}</div>
          </div>
          <div class="soil-chip">
            <div class="soil-chip-label">Potassium</div>
            <div class="soil-chip-val">${f.potassium != null ? f.potassium + ' kg/ha' : '—'}</div>
          </div>
          <div class="soil-chip">
            <div class="soil-chip-label">Moisture</div>
            <div class="soil-chip-val" style="color:${(f.moisture||0)>=50?'var(--green-mid)':'var(--amber-dark)'}">${f.moisture != null ? f.moisture + '%' : '—'}</div>
          </div>
          <div class="soil-chip">
            <div class="soil-chip-label">Organic Matter</div>
            <div class="soil-chip-val">${f.organic_matter != null ? f.organic_matter + '%' : '—'}</div>
          </div>
        </div>` : `
        <div style="background:var(--amber-bg);border-radius:var(--radius);padding:10px 12px;margin:8px 0;font-size:13px;color:var(--amber-dark)">
          ⚠️ No soil test data — add soil data to get crop recommendations
        </div>`}

        <div class="field-actions" style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn-sm" onclick="openSoilModal(${f.id}, '${f.field_name}')">
            ${f.ph ? '🔄 Update Soil' : '+ Add Soil Data'}
          </button>
          <button class="btn-sm" style="background:var(--blue-dark)" onclick="getFieldRecommendation(${f.id}, '${f.field_name}')">
            🌾 Best Crops
          </button>
          <button class="btn-sm" onclick="openEditFieldModal(${f.id},'${f.field_name}',${f.area_acres},'${f.soil_type||''}','${f.irrigation||''}','${f.current_crop||''}')">
            ✏️ Edit
          </button>
          <button class="btn-danger" onclick="deleteField(${f.id})">🗑 Delete</button>
        </div>

        <div id="field-rec-${f.id}" style="display:none;margin-top:10px"></div>
      </div>`;
    }).join('');

  } catch (e) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><p style="color:var(--red-dark)">Error: ${e.message}</p></div>`;
  }
}

// Get recommendation for a specific field inline
async function getFieldRecommendation(fieldId, fieldName) {
  const box = document.getElementById('field-rec-' + fieldId);
  box.style.display = 'block';
  box.innerHTML = '<div style="font-size:13px;color:var(--text-muted);padding:8px 0">Analysing field data...</div>';
  try {
    const recs = await API.post('/crops/recommend', { field_id: fieldId });
    const top3 = recs.slice(0, 3);
    box.innerHTML = `
      <div style="font-size:12px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px">
        Top crops for ${fieldName}
      </div>
      ${top3.map((c, i) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:${i<2?'1px solid var(--border)':'none'}">
          <div>
            <div style="font-size:13px;font-weight:600">${c.name}</div>
            <div style="font-size:11px;color:var(--text-muted)">${c.season} · ${c.avg_yield}</div>
          </div>
          <span class="crop-badge ${scoreBadgeClass(c.score)}">Score ${c.score}</span>
        </div>`).join('')}`;
  } catch(e) {
    box.innerHTML = `<div style="font-size:13px;color:var(--red-dark)">Could not load recommendations</div>`;
  }
}

// Soil data modal
function openSoilModal(fieldId, fieldName) {
  document.getElementById('soil-modal-title').textContent = 'Soil Data — ' + fieldName;
  document.getElementById('sm-field-id').value = fieldId;
  document.getElementById('sm-ph').value = '';
  document.getElementById('sm-n').value  = '';
  document.getElementById('sm-p').value  = '';
  document.getElementById('sm-k').value  = '';
  document.getElementById('sm-om').value = '';
  document.getElementById('sm-moisture').value = '';
  openModal('modal-soil');
}

async function saveSoilData() {
  const fieldId = document.getElementById('sm-field-id').value;
  const errEl   = document.getElementById('soil-modal-error');
  errEl.classList.add('hidden');
  const ph           = parseFloat(document.getElementById('sm-ph').value) || null;
  const nitrogen     = parseFloat(document.getElementById('sm-n').value)  || null;
  const phosphorus   = parseFloat(document.getElementById('sm-p').value)  || null;
  const potassium    = parseFloat(document.getElementById('sm-k').value)  || null;
  const organic_matter = parseFloat(document.getElementById('sm-om').value) || null;
  const moisture     = parseFloat(document.getElementById('sm-moisture').value) || null;
  if (!ph) { errEl.textContent = 'pH is required'; errEl.classList.remove('hidden'); return; }
  try {
    await API.post('/fields/' + fieldId + '/soil', { ph, nitrogen, phosphorus, potassium, organic_matter, moisture });
    closeModals();
    loadFields();
  } catch(e) { errEl.textContent = e.message; errEl.classList.remove('hidden'); }
}

// Edit field modal
function openEditFieldModal(id, name, acres, soil_type, irrigation, current_crop) {
  document.getElementById('ef-id').value         = id;
  document.getElementById('ef-name').value       = name;
  document.getElementById('ef-acres').value      = acres;
  document.getElementById('ef-soil').value       = soil_type;
  document.getElementById('ef-irrigation').value = irrigation;
  document.getElementById('ef-crop').value       = current_crop;
  openModal('modal-edit-field');
}

async function saveEditField() {
  const id         = document.getElementById('ef-id').value;
  const field_name = document.getElementById('ef-name').value.trim();
  const area_acres = parseFloat(document.getElementById('ef-acres').value);
  const soil_type  = document.getElementById('ef-soil').value;
  const irrigation = document.getElementById('ef-irrigation').value;
  const current_crop = document.getElementById('ef-crop').value.trim();
  const errEl = document.getElementById('edit-field-error');
  errEl.classList.add('hidden');
  if (!field_name || !area_acres) { errEl.textContent = 'Name and area required'; errEl.classList.remove('hidden'); return; }
  try {
    await API.put('/fields/' + id, { field_name, area_acres, soil_type, irrigation, current_crop });
    closeModals();
    loadFields();
  } catch(e) { errEl.textContent = e.message; errEl.classList.remove('hidden'); }
}

function openFieldModal() { openModal('modal-field'); }

async function saveField() {
  const errEl = document.getElementById('field-modal-error');
  errEl.classList.add('hidden');
  const field_name   = document.getElementById('fm-name').value.trim();
  const area_acres   = parseFloat(document.getElementById('fm-acres').value);
  const soil_type    = document.getElementById('fm-soil').value;
  const irrigation   = document.getElementById('fm-irrigation').value;
  const current_crop = document.getElementById('fm-crop').value.trim();
  const ph           = parseFloat(document.getElementById('fm-ph').value) || null;
  const nitrogen     = parseFloat(document.getElementById('fm-n').value)  || null;
  const phosphorus   = parseFloat(document.getElementById('fm-p').value)  || null;
  const potassium    = parseFloat(document.getElementById('fm-k').value)  || null;
  const organic_matter = parseFloat(document.getElementById('fm-om').value) || null;
  const moisture     = parseFloat(document.getElementById('fm-moisture').value) || null;

  if (!field_name || !area_acres) { errEl.textContent = 'Field name and area are required'; errEl.classList.remove('hidden'); return; }
  try {
    const res = await API.post('/fields', { field_name, area_acres, soil_type, irrigation, current_crop });
    if (ph !== null) {
      await API.post('/fields/' + res.id + '/soil', { ph, nitrogen, phosphorus, potassium, organic_matter, moisture });
    }
    // clear form
    ['fm-name','fm-acres','fm-crop','fm-ph','fm-n','fm-p','fm-k','fm-om','fm-moisture'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('fm-soil').value = '';
    document.getElementById('fm-irrigation').value = '';
    closeModals();
    loadFields();
  } catch (e) { errEl.textContent = e.message; errEl.classList.remove('hidden'); }
}

async function deleteField(id) {
  if (!confirm('Delete this field and all its soil data?')) return;
  try { await API.delete('/fields/' + id); loadFields(); } catch (e) { alert(e.message); }
}

// ── WEATHER ──
async function loadWeather() {
  try {
    const { current, alerts } = await API.get('/weather/alerts');

    document.getElementById('weather-current').innerHTML = `
      <div class="wc-temp">${current.temp}°C</div>
      <div class="wc-info">
        <div class="wc-condition">${current.condition}</div>
        <div class="wc-sub">Vidarbha Region · Today</div>
        <div class="wc-stats">
          <div class="wc-stat"><strong>${current.humidity}%</strong> Humidity</div>
          <div class="wc-stat"><strong>${current.wind_kmh} km/h</strong> Wind</div>
        </div>
      </div>`;

    document.getElementById('weather-forecast').innerHTML = current.forecast.map((d,i) => `
      <div class="wf-day ${i===0?'today':''}">
        <div class="wf-name">${d.day}</div>
        ${weatherIcon(d.condition)}
        <div class="wf-temp">${d.temp}°</div>
        <div class="wf-rain">${d.rain}mm</div>
        <div style="font-size:11px;color:var(--text-muted)">${d.condition}</div>
      </div>`
    ).join('');

    document.getElementById('all-alerts-list').innerHTML = alerts.length
      ? alerts.map(a => alertHTML(a, currentUser?.role === 'admin')).join('')
      : '<div class="empty-state"><p>No active alerts</p></div>';
  } catch (e) { console.error(e); }
}

// ── MARKET ──
async function loadMarket() {
  try {
    const prices = await API.get('/market');

    // Highlights: highest demand crops
    const high = prices.filter(p => p.demand === 'High').slice(0,3);
    document.getElementById('market-highlights').innerHTML = high.map(p => `
      <div class="metric-card">
        <div class="metric-label">${p.crop_name} (MSP)</div>
        <div class="metric-value">₹${p.msp.toLocaleString('en-IN')}</div>
        <div class="metric-sub metric-${p.price_change>=0?'up':'dn'}">Market: ₹${p.market_price.toLocaleString('en-IN')}</div>
      </div>`
    ).join('');

    document.getElementById('market-table-wrap').innerHTML = `
      <table class="market-table">
        <thead><tr><th>Crop</th><th>MSP</th><th>Market price</th><th>Change</th><th>Demand</th><th>Best mandi</th></tr></thead>
        <tbody>${prices.map(p => `
          <tr>
            <td style="font-weight:600">${p.crop_name}</td>
            <td>₹${p.msp ? p.msp.toLocaleString('en-IN') : '—'}</td>
            <td>₹${p.market_price.toLocaleString('en-IN')}</td>
            <td class="${p.price_change>=0?'price-up':'price-dn'}">${p.price_change>=0?'+':''}₹${p.price_change}</td>
            <td><span class="demand-badge demand-${p.demand.toLowerCase()}">${p.demand}</span></td>
            <td style="color:var(--text-muted)">${p.best_mandi}</td>
          </tr>`).join('')}
        </tbody>
      </table>`;

    // Profit chart
    if (profitChartInstance) { profitChartInstance.destroy(); profitChartInstance = null; }
    const ctx = document.getElementById('profitChart');
    if (ctx) {
      profitChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: prices.map(p => p.crop_name),
          datasets: [
            { label: 'Market price', data: prices.map(p => p.market_price), backgroundColor: '#97C459', borderRadius: 4 },
            { label: 'MSP',          data: prices.map(p => p.msp || 0),    backgroundColor: '#D3D1C7', borderRadius: 4 }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, ticks: { font: { size: 11 } } },
            y: { grid: { color: '#e8e8e4' }, ticks: { callback: v => '₹' + v.toLocaleString('en-IN'), font: { size: 11 } } }
          }
        }
      });
    }
  } catch (e) { console.error(e); }
}

// ── PROFILE ──
async function loadProfile() {
  try {
    const user = await API.get('/auth/me');
    document.getElementById('prof-name').value    = user.name || '';
    document.getElementById('prof-phone').value   = user.phone || '';
    document.getElementById('prof-village').value = user.village || '';
    document.getElementById('prof-district').value= user.district || '';
    document.getElementById('prof-acres').value   = user.land_acres || '';
    document.getElementById('prof-details').innerHTML = `
      <div class="prof-detail-row"><span class="prof-detail-label">Email</span><span>${user.email}</span></div>
      <div class="prof-detail-row"><span class="prof-detail-label">Role</span><span>${user.role}</span></div>
      <div class="prof-detail-row"><span class="prof-detail-label">State</span><span>${user.state || 'Maharashtra'}</span></div>
      <div class="prof-detail-row"><span class="prof-detail-label">Member since</span><span>${new Date(user.created_at).toLocaleDateString('en-IN')}</span></div>
    `;
  } catch (e) { console.error(e); }
}

async function saveProfile() {
  const errEl = document.getElementById('profile-error');
  const okEl  = document.getElementById('profile-success');
  errEl.classList.add('hidden'); okEl.classList.add('hidden');
  try {
    await API.put('/auth/profile', {
      name:       document.getElementById('prof-name').value,
      phone:      document.getElementById('prof-phone').value,
      village:    document.getElementById('prof-village').value,
      district:   document.getElementById('prof-district').value,
      land_acres: parseFloat(document.getElementById('prof-acres').value) || 0,
    });
    okEl.textContent = 'Profile saved successfully!';
    okEl.classList.remove('hidden');
    const user = API.getUser();
    user.name = document.getElementById('prof-name').value;
    API.setUser(user);
    currentUser = user;
    updateSidebar();
  } catch (e) {
    errEl.textContent = e.message;
    errEl.classList.remove('hidden');
  }
}

// ── ADMIN ──
async function loadAdmin() {
  try {
    const [stats, market] = await Promise.all([API.get('/admin/stats'), API.get('/admin/market')]);

    document.getElementById('admin-metrics').innerHTML = `
      <div class="metric-card"><div class="metric-label">Total farmers</div><div class="metric-value">${stats.totalUsers}</div></div>
      <div class="metric-card"><div class="metric-label">Fields registered</div><div class="metric-value">${stats.totalFields}</div></div>
      <div class="metric-card"><div class="metric-label">Active alerts</div><div class="metric-value">${stats.totalAlerts}</div></div>
      <div class="metric-card"><div class="metric-label">Recommendations</div><div class="metric-value">${stats.totalRecs}</div></div>
    `;

    document.getElementById('admin-users-table').innerHTML = `
      <table class="admin-table">
        <thead><tr><th>Name</th><th>District</th><th>Acres</th><th>Joined</th><th></th></tr></thead>
        <tbody>${stats.recentUsers.map(u => `
          <tr>
            <td><div style="font-weight:600">${u.name}</div><div style="font-size:12px;color:var(--text-muted)">${u.email}</div></td>
            <td>${u.district || '—'}</td>
            <td>${u.land_acres}</td>
            <td style="font-size:12px;color:var(--text-muted)">${new Date(u.created_at).toLocaleDateString('en-IN')}</td>
            <td><button class="btn-danger" onclick="adminDeleteUser(${u.id})">Del</button></td>
          </tr>`).join('')}
        </tbody>
      </table>`;

    // Admin alerts with delete
    const { alerts } = await API.get('/weather/alerts');
    document.getElementById('admin-alerts-list').innerHTML = alerts.length
      ? alerts.map(a => alertHTML(a, true)).join('')
      : '<div class="empty-state"><p>No alerts</p></div>';

    // Market management
    document.getElementById('admin-market-table').innerHTML = `
      <table class="admin-table">
        <thead><tr><th>Crop</th><th>MSP</th><th>Market Price</th><th>Change</th><th>Demand</th><th>Mandi</th><th></th></tr></thead>
        <tbody>${market.map(m => `
          <tr>
            <td style="font-weight:600">${m.crop_name}</td>
            <td>₹${m.msp || '—'}</td>
            <td>₹${m.market_price}</td>
            <td class="${m.price_change>=0?'price-up':'price-dn'}">${m.price_change>=0?'+':''}₹${m.price_change}</td>
            <td><span class="demand-badge demand-${m.demand.toLowerCase()}">${m.demand}</span></td>
            <td>${m.best_mandi}</td>
            <td><button class="btn-sm" onclick="openEditMarket(${m.id},'${m.crop_name}',${m.msp||0},${m.market_price},${m.price_change},'${m.demand}','${m.best_mandi}')">Edit</button></td>
          </tr>`).join('')}
        </tbody>
      </table>`;
  } catch (e) { console.error(e); }
}

async function adminDeleteUser(id) {
  if (!confirm('Delete this user and all their data?')) return;
  try { await API.delete('/admin/users/' + id); loadAdmin(); } catch (e) { alert(e.message); }
}

function openAlertModal() { openModal('modal-alert'); }

async function saveAlert() {
  const title    = document.getElementById('al-title').value.trim();
  const message  = document.getElementById('al-message').value.trim();
  const severity = document.getElementById('al-severity').value;
  const district = document.getElementById('al-district').value.trim();
  const valid_until = document.getElementById('al-valid').value;
  if (!title || !message) { alert('Title and message required'); return; }
  try {
    await API.post('/weather/alerts', { title, message, severity, district, valid_until });
    closeModals();
    loadAdmin();
  } catch (e) { alert(e.message); }
}

async function deleteAlert(id) {
  if (!confirm('Delete this alert?')) return;
  try {
    await API.delete('/weather/alerts/' + id);
    loadAdmin();
    loadWeather();
  } catch (e) { alert(e.message); }
}

function openEditMarket(id, name, msp, price, change, demand, mandi) {
  document.getElementById('market-modal-title').textContent = 'Update ' + name;
  document.getElementById('mm-id').value = id;
  document.getElementById('mm-msp').value = msp;
  document.getElementById('mm-price').value = price;
  document.getElementById('mm-change').value = change;
  document.getElementById('mm-demand').value = demand;
  document.getElementById('mm-mandi').value = mandi;
  openModal('modal-market');
}

async function saveMarketPrice() {
  const id = document.getElementById('mm-id').value;
  try {
    await API.put('/market/' + id, {
      msp:          parseFloat(document.getElementById('mm-msp').value),
      market_price: parseFloat(document.getElementById('mm-price').value),
      price_change: parseFloat(document.getElementById('mm-change').value),
      demand:       document.getElementById('mm-demand').value,
      best_mandi:   document.getElementById('mm-mandi').value,
    });
    closeModals();
    loadAdmin();
  } catch (e) { alert(e.message); }
}

// ── MODALS ──
function openModal(id) {
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
}
function closeModals() {
  document.getElementById('modal-overlay').classList.add('hidden');
  document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
}

// ── HELPERS ──
function scoreColor(s) {
  if (s >= 75) return '#639922';
  if (s >= 50) return '#EF9F27';
  return '#E24B4A';
}
function scoreBadgeClass(s) {
  if (s >= 75) return 'badge-high';
  if (s >= 50) return 'badge-med';
  return 'badge-low';
}

function alertHTML(a, showDelete = false) {
  const cls = { critical:'alert-critical', warning:'alert-warning', success:'alert-success', info:'alert-info' }[a.severity] || 'alert-info';
  return `
    <div class="alert-item ${cls}">
      <div class="alert-dot"></div>
      <div style="flex:1">
        <div class="alert-title">${a.title}</div>
        <div class="alert-body">${a.message}</div>
        ${a.district ? `<div class="alert-meta">${a.district} · ${a.valid_until ? 'Until ' + new Date(a.valid_until).toLocaleDateString('en-IN') : ''}</div>` : ''}
        ${showDelete ? `<div class="alert-actions"><button class="alert-delete" onclick="deleteAlert(${a.id})">Delete alert</button></div>` : ''}
      </div>
    </div>`;
}

function weatherIcon(condition) {
  const icons = {
    'Sunny':        `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#EF9F27" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="4.93" y1="4.93" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.07" y2="19.07"/></svg>`,
    'Cloudy':       `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#888780" stroke-width="2"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>`,
    'Rainy':        `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#378ADD" stroke-width="2"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/><line x1="8" y1="19" x2="8" y2="21"/><line x1="12" y1="19" x2="12" y2="21"/><line x1="16" y1="19" x2="16" y2="21"/></svg>`,
    'Partly Cloudy':`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#888780" stroke-width="2"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>`,
  };
  return `<div class="weather-icon-wrap">${icons[condition] || icons['Cloudy']}</div>`;
}