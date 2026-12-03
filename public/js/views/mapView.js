import { apiRequest, escapeHtml, formatDateUk, buildGoogleMapsRouteUrl } from '../api.js';

const PRIVACY_LABELS = {
  public: 'Публічна точка',
  zone: 'Наближена зона (~400 м)',
  friends: 'Лише для друзів',
  private: 'Приватна точка',
};

let activeMap = null;

export async function renderMapView(root, ctx) {
  const { state, openQuickCatch, showToast } = ctx;
  root.innerHTML = `<p class="loading-box">Завантаження карти виловів...</p>`;

  const [locsData, speciesData] = await Promise.all([
    apiRequest('/api/locations?region=all'),
    apiRequest('/api/species'),
  ]);
  const locations = locsData.locations || [];
  const species = speciesData.species || [];

  root.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Карта виловів Волині</h1>
        <p class="page-desc">
          Інтерактивна карта водойм та зафіксованих уловів із фільтрами й контролем приватності точок (публічні, наближена зона, для друзів, приватні).
        </p>
      </div>
      <button type="button" class="btn btn-accent" id="mapQuickCatchBtn">+ Записати улов</button>
    </div>

    <div class="beginner-hint">
      Підказка: зелені маркери позначають основні водойми Волині, сині - зафіксовані улови. Натисніть на будь-який маркер, щоб побачити снасть, глибину або прокласти маршрут у Google Картах. Клік по порожньому місцю карти дозволяє одразу зафіксувати нову точку.
    </div>

    <form class="toolbar" id="mapFiltersForm">
      <label class="field">
        <span>Режим точок (${state.user ? escapeHtml(state.user.display_name) : 'Гість'})</span>
        <select id="mapScope">
          <option value="all" ${state.mapFilters.scope === 'all' ? 'selected' : ''}>Усі доступні точки</option>
          ${state.user
      ? `<option value="mine" ${state.mapFilters.scope === 'mine' ? 'selected' : ''}>Лише мої місця</option>
                 <option value="friends" ${state.mapFilters.scope === 'friends' ? 'selected' : ''}>Мої та друзів</option>`
      : ''
    }
        </select>
      </label>

      <label class="field senior-hide">
        <span>Водойма</span>
        <select id="mapLocationId">
          <option value="all">Усі водойми</option>
          ${locations
      .map(
        (l) =>
          `<option value="${l.id}" ${String(state.mapFilters.locationId) === String(l.id) ? 'selected' : ''
          }>${escapeHtml(l.name)}</option>`
      )
      .join('')}
        </select>
      </label>

      <label class="field senior-hide">
        <span>Вид риби</span>
        <select id="mapSpecies">
          <option value="all">Усі види</option>
          ${species
      .map(
        (s) =>
          `<option value="${escapeHtml(s.name_uk)}" ${state.mapFilters.species === s.name_uk ? 'selected' : ''
          }>${escapeHtml(s.name_uk)}</option>`
      )
      .join('')}
        </select>
      </label>

      <label class="field senior-hide">
        <span>Приманка</span>
        <input type="text" id="mapBait" value="${escapeHtml(state.mapFilters.bait)}" placeholder="Черв’як, силікон..." />
      </label>

      <label class="field senior-hide">
        <span>Дата від</span>
        <input type="date" id="mapDateFrom" value="${escapeHtml(state.mapFilters.dateFrom)}" />
      </label>

      <label style="display:flex;align-items:center;gap:6px;padding-bottom:8px;font-size:0.9rem;">
        <input type="checkbox" id="mapBeginnerOnly" ${state.mapFilters.beginnerOnly ? 'checked' : ''} />
        Для початківців
      </label>

      <button type="submit" class="btn btn-primary">Фільтрувати</button>
    </form>

    <div id="catchesMap"></div>

    <div class="card mt-md">
      <h2 class="card-title">Пояснення приватності точок та знайдених записів (<span id="mapCatchCount">0</span>)</h2>
      <p class="small text-muted">
        Точки зі статусом «Наближена зона» автоматично зміщуються на сервері в радіусі ~400 м для інших користувачів, щоб зберігати секретність точного місця. Точки «Лише для друзів» бачать ваші додані друзі, а «Приватна» - лише автор після входу в обліковий запис.
      </p>
      <div id="mapCatchList" class="grid-3 mt-sm"></div>
    </div>
  `;

  document.getElementById('mapQuickCatchBtn').addEventListener('click', () => openQuickCatch());

  const loadAndDraw = async () => {
    const scopeVal = state.user ? state.mapFilters.scope : 'all';
    const qs = new URLSearchParams({
      scope: scopeVal,
      locationId: state.mapFilters.locationId,
      species: state.mapFilters.species,
      bait: state.mapFilters.bait,
      dateFrom: state.mapFilters.dateFrom,
      beginnerOnly: state.mapFilters.beginnerOnly ? '1' : '0',
    });

    const { catches } = await apiRequest(`/api/catches?${qs.toString()}`);
    document.getElementById('mapCatchCount').textContent = catches.length;

    const listEl = document.getElementById('mapCatchList');
    if (!catches.length) {
      listEl.innerHTML = '<p class="text-muted small">За обраними фільтрами точок улову немає.</p>';
    } else {
      listEl.innerHTML = catches
        .map(
          (c) => `
          <div class="card" style="padding:12px;">
            <div class="badges-row">
              <span class="badge badge-green">${escapeHtml(c.species_name)}</span>
              <span class="badge">${escapeHtml(PRIVACY_LABELS[c.privacy] || c.privacy)}</span>
            </div>
            <strong>${escapeHtml(c.location_name)}</strong>
            <div class="small mt-sm">
              Вага: <strong class="mono">${c.weight_kg} кг</strong> (${c.count} шт.) · ${escapeHtml(c.bait)}<br/>
              Автор: ${escapeHtml(c.author_name)} · ${formatDateUk(c.caught_at)}
            </div>
            <div class="form-actions mt-sm">
              <a href="${buildGoogleMapsRouteUrl(c.lat, c.lng)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">
                Маршрут у Google Картах
              </a>
            </div>
          </div>
        `
        )
        .join('');
    }

    drawLeafletMap(locations, catches, openQuickCatch, showToast);
  };

  document.getElementById('mapFiltersForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.mapFilters.scope = document.getElementById('mapScope').value;
    const ml = document.getElementById('mapLocationId');
    if (ml) state.mapFilters.locationId = ml.value;
    const ms = document.getElementById('mapSpecies');
    if (ms) state.mapFilters.species = ms.value;
    const mb = document.getElementById('mapBait');
    if (mb) state.mapFilters.bait = mb.value.trim();
    const md = document.getElementById('mapDateFrom');
    if (md) state.mapFilters.dateFrom = md.value;
    state.mapFilters.beginnerOnly = document.getElementById('mapBeginnerOnly').checked;
    loadAndDraw();
  });

  await loadAndDraw();
}

function drawLeafletMap(locations, catches, openQuickCatch, showToast) {
  const mapEl = document.getElementById('catchesMap');
  if (!mapEl) return;

  if (typeof window.L === 'undefined') {
    mapEl.innerHTML = `
      <div style="padding:24px;">
        <strong>Інтерактивна бібліотека карти тимчасово недоступна (немає доступу до CDN OpenStreetMap).</strong>
        <p class="small text-muted mt-sm">Ви можете переглянути всі точки у списку нижче та відкривати кожну з них безпосередньо в Google Картах.</p>
      </div>
    `;
    return;
  }

  if (activeMap) {
    activeMap.remove();
    activeMap = null;
  }

  activeMap = window.L.map('catchesMap').setView([51.15, 24.6], 8);
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 18,
  }).addTo(activeMap);

  const bounds = [];

  locations.forEach((loc) => {
    bounds.push([loc.lat, loc.lng]);
    const marker = window.L.circleMarker([loc.lat, loc.lng], {
      radius: 9,
      color: '#0f291e',
      fillColor: '#173a2c',
      fillOpacity: 0.9,
      weight: 2,
    }).addTo(activeMap);

    marker.bindPopup(`
      <div style="min-width:210px;">
        <strong>${escapeHtml(loc.name)}</strong><br/>
        <span style="font-size:12px;color:#575d52;">${escapeHtml(loc.water_type)} · Глибина ${loc.depth_min_m}–${loc.depth_max_m} м</span><br/>
        <span style="font-size:12px;">Вода: ${loc.water_temp_c} °C (${escapeHtml(loc.depth_temp_source)})</span><br/>
        <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">
          <a href="#locations/${escapeHtml(loc.slug)}">Сторінка водойми</a> |
          <a href="${buildGoogleMapsRouteUrl(loc.lat, loc.lng)}" target="_blank" rel="noopener noreferrer">Google Маршрут</a>
        </div>
      </div>
    `);
  });

  catches.forEach((c) => {
    bounds.push([c.lat, c.lng]);
    const isZone = c.coords_masked;
    const marker = window.L.circleMarker([c.lat, c.lng], {
      radius: isZone ? 12 : 7,
      color: isZone ? '#9c5616' : '#1d4ed8',
      fillColor: isZone ? '#fef3c7' : '#3b82f6',
      fillOpacity: isZone ? 0.55 : 0.85,
      weight: 2,
    }).addTo(activeMap);

    marker.bindPopup(`
      <div style="min-width:210px;">
        <strong>${escapeHtml(c.species_name)} - ${c.weight_kg} кг</strong><br/>
        <span style="font-size:12px;">${escapeHtml(c.location_name)}</span><br/>
        <span style="font-size:12px;">Приманка: ${escapeHtml(c.bait)} (${escapeHtml(c.tackle)})</span><br/>
        <span style="font-size:12px;">Тиск: ${c.pressure_mmhg} мм · Глибина: ${c.depth_m || '-'} м (${escapeHtml(c.depth_source)})</span><br/>
        <span style="font-size:12px;">Приватність: ${escapeHtml(PRIVACY_LABELS[c.privacy] || c.privacy)}</span><br/>
        <div style="margin-top:6px;">
          <a href="${buildGoogleMapsRouteUrl(c.lat, c.lng)}" target="_blank" rel="noopener noreferrer">Прокласти маршрут у Google Картах</a>
        </div>
      </div>
    `);
  });

  if (bounds.length > 1) {
    activeMap.fitBounds(bounds, { padding: [30, 30] });
  }

  activeMap.on('click', (e) => {
    const lat = Number(e.latlng.lat.toFixed(5));
    const lng = Number(e.latlng.lng.toFixed(5));
    showToast(`Обрано точку (${lat}, ${lng}) для запису улову.`);
    openQuickCatch(null, { lat, lng });
  });
}
