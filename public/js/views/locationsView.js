import {
  apiRequest,
  escapeHtml,
  formatDateUk,
  buildGoogleMapsRouteUrl,
  buildGoogleMapsReviewsUrl,
  buildGoogleMapsEmbedUrl,
} from '../api.js';

const QUICK_TAGS = [
  'зручний підхід',
  'підходить для початківців',
  'багато дрібної',
  'рідко клює',
  'потрібен човен',
  'сильна течія',
  'платна',
];

export async function renderLocationsView(root, ctx) {
  const { subRoute, state, showToast, openQuickCatch, openAuthModal } = ctx;

  if (subRoute) {
    return renderLocationDetail(root, subRoute, ctx);
  }

  root.innerHTML = `<p class="loading-box">Завантаження каталогу водойм...</p>`;

  const [regionsData, locationsData] = await Promise.all([
    apiRequest('/api/regions'),
    apiRequest(
      `/api/locations?region=${encodeURIComponent(state.locationFilters.region)}&waterType=${encodeURIComponent(
        state.locationFilters.waterType
      )}&beginnerOnly=${state.locationFilters.beginnerOnly ? '1' : '0'}&q=${encodeURIComponent(
        state.locationFilters.q
      )}`
    ),
  ]);

  const regions = regionsData.regions || ['Волинська область'];
  const locations = locationsData.locations || [];

  root.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Водойми Волинської області (${locations.length})</h1>
        <p class="page-desc">
          Каталог основних рибальських локацій Волині - від стариць Стиру та міського ставка Теремно до Шацьких озер, Прип’яті й Турії. Підходи до берега, глибини, обмеження та навігація.
        </p>
      </div>
      <button type="button" class="btn btn-secondary senior-hide" id="toggleAddLocationBtn">
        + Додати водойму (геопошук)
      </button>
    </div>

    <div class="beginner-hint">
      Порада для початківців: увімкніть фільтр «Лише для початківців» - наприклад, Стариці Стиру біля Підгайців, ставок Теремно або озеро Пісочне мають зручний берег і прості умови лову.
    </div>

    <!-- Add Location via Geosearch Panel -->
    <section id="addLocationPanel" class="card mb-sm hidden">
      <h2 class="card-title">Додати нову водойму через геопошук</h2>
      ${!state.user
      ? `<div class="alert alert-warn">Щоб додати нову водойму до каталогу, будь ласка, <button type="button" class="btn btn-primary btn-sm" id="addLocLoginBtn">увійдіть або зареєструйтеся</button>.</div>`
      : `
      <div class="form-row">
        <label class="field">
          <span>Пошук водойми або населеного пункту в Україні</span>
          <input type="text" id="geoQueryInput" placeholder="Наприклад: Озеро Біле Волинська область" />
        </label>
        <div class="form-actions" style="align-self:flex-end;">
          <button type="button" class="btn btn-primary" id="runGeocodeBtn">Знайти координати</button>
        </div>
      </div>
      <div id="geoResultsBox" class="mt-sm"></div>

      <form id="createLocationForm" class="stack-form mt-md">
        <div class="form-row">
          <label class="field">
            <span>Назва водойми</span>
            <input type="text" name="name" id="newLocName" required placeholder="Наприклад: Озеро Біле" />
          </label>
          <label class="field">
            <span>Область</span>
            <input type="text" name="region" id="newLocRegion" required value="Волинська область" />
          </label>
          <label class="field">
            <span>Район / громада</span>
            <input type="text" name="district" id="newLocDistrict" required placeholder="Ковельський район" />
          </label>
        </div>
        <div class="form-row">
          <label class="field">
            <span>Тип водойми</span>
            <select name="water_type">
              <option value="озеро">Озеро</option>
              <option value="ставок">Ставок</option>
              <option value="річка">Річка</option>
              <option value="стариця">Стариця</option>
            </select>
          </label>
          <label class="field">
            <span>Широта (Lat)</span>
            <input type="number" step="0.00001" name="lat" id="newLocLat" required value="51.55" />
          </label>
          <label class="field">
            <span>Довгота (Lng)</span>
            <input type="number" step="0.00001" name="lng" id="newLocLng" required value="24.50" />
          </label>
          <label class="field">
            <span>Течія</span>
            <select name="current_strength">
              <option value="відсутня">Відсутня</option>
              <option value="слабка">Слабка</option>
              <option value="помірна">Помірна</option>
              <option value="сильна">Сильна</option>
            </select>
          </label>
        </div>
        <label class="field">
          <span>Як заходити та короткий опис</span>
          <textarea name="access_info" rows="2" placeholder="Під’їзд, стан дороги, зручність берега..."></textarea>
        </label>
        <div class="form-actions">
          <label style="display:flex;align-items:center;gap:6px;font-size:0.92rem;">
            <input type="checkbox" name="beginner_friendly" value="1" /> Підходить для початківців
          </label>
          <button type="submit" class="btn btn-primary">Зберегти водойму в каталог</button>
        </div>
      </form>`
    }
    </section>

    <!-- Filters Toolbar -->
    <form class="toolbar" id="locationFilterForm">
      <label class="field">
        <span>Область</span>
        <select name="region" id="filterRegion">
          ${regions
      .map(
        (r) =>
          `<option value="${escapeHtml(r)}" ${state.locationFilters.region === r ? 'selected' : ''
          }>${escapeHtml(r)}</option>`
      )
      .join('')}
          <option value="all" ${state.locationFilters.region === 'all' ? 'selected' : ''}>Усі області</option>
        </select>
      </label>
      <label class="field senior-hide">
        <span>Тип водойми</span>
        <select name="waterType" id="filterWaterType">
          <option value="all">Усі типи</option>
          <option value="стариця" ${state.locationFilters.waterType === 'стариця' ? 'selected' : ''}>Стариця</option>
          <option value="річка" ${state.locationFilters.waterType === 'річка' ? 'selected' : ''}>Річка</option>
          <option value="ставок" ${state.locationFilters.waterType === 'ставок' ? 'selected' : ''}>Ставок</option>
          <option value="озеро" ${state.locationFilters.waterType === 'озеро' ? 'selected' : ''}>Озеро</option>
        </select>
      </label>
      <label class="field">
        <span>Пошук за назвою або районом</span>
        <input type="text" name="q" id="filterSearchQ" value="${escapeHtml(state.locationFilters.q)}" placeholder="Підгайці, Світязь, Теремно..." />
      </label>
      <label style="display:flex;align-items:center;gap:6px;padding-bottom:8px;font-size:0.92rem;">
        <input type="checkbox" id="filterBeginner" ${state.locationFilters.beginnerOnly ? 'checked' : ''} />
        Лише для початківців
      </label>
      <button type="submit" class="btn btn-primary">Застосувати</button>
    </form>

    <!-- Locations List -->
    ${locations.length === 0
      ? `<div class="card"><p>За обраними фільтрами водойм не знайдено.</p></div>`
      : `<div class="grid-2">
            ${locations
        .map(
          (loc) => `
              <article class="card card-featured location-card">
                <div>
                  <div class="badges-row">
                    <span class="badge badge-green">${escapeHtml(loc.water_type)}</span>
                    ${loc.beginner_friendly ? '<span class="badge badge-info">Для початківців</span>' : ''}
                    ${loc.boat_recommended ? '<span class="badge badge-warn">Бажано з човна</span>' : ''}
                    <span class="badge">Джерело: ${escapeHtml(loc.depth_temp_source)}</span>
                  </div>
                  <h2 class="card-title">${escapeHtml(loc.name)}</h2>
                  <p class="text-muted small mb-sm">${escapeHtml(loc.district)} · ${escapeHtml(loc.access_fee)}</p>
                  <p>${escapeHtml(loc.summary)}</p>

                  <div class="meta-grid mt-sm">
                    <div class="meta-item">
                      <span class="meta-label">Глибина</span>
                      <span class="meta-value">${loc.depth_min_m} – ${loc.depth_max_m} м</span>
                    </div>
                    <div class="meta-item">
                      <span class="meta-label">Вода (${escapeHtml(loc.depth_temp_source)})</span>
                      <span class="meta-value">${loc.water_temp_c} °C</span>
                    </div>
                    <div class="meta-item">
                      <span class="meta-label">Якість / Кількість</span>
                      <span class="meta-value">${loc.avg_quality || '-'} / ${loc.avg_quantity || '-'} (${loc.review_count})</span>
                    </div>
                  </div>
                </div>

                <div class="form-actions mt-sm">
                  <a href="#locations/${escapeHtml(loc.slug)}" class="btn btn-primary">Детальніше</a>
                  <a href="${buildGoogleMapsRouteUrl(loc.lat, loc.lng)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
                    Маршрут у Google
                  </a>
                  <button type="button" class="btn btn-secondary btn-sm senior-hide quick-catch-loc-btn" data-loc-id="${loc.id}">
                    + Улов тут
                  </button>
                </div>
              </article>
            `
        )
        .join('')}
          </div>`
    }
  `;

  document.getElementById('locationFilterForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.locationFilters.region = document.getElementById('filterRegion').value;
    const wt = document.getElementById('filterWaterType');
    if (wt) state.locationFilters.waterType = wt.value;
    state.locationFilters.q = document.getElementById('filterSearchQ').value.trim();
    state.locationFilters.beginnerOnly = document.getElementById('filterBeginner').checked;
    renderLocationsView(root, ctx);
  });

  root.querySelectorAll('.quick-catch-loc-btn').forEach((btn) => {
    btn.addEventListener('click', () => openQuickCatch(Number(btn.dataset.locId)));
  });

  const toggleBtn = document.getElementById('toggleAddLocationBtn');
  const addPanel = document.getElementById('addLocationPanel');
  if (toggleBtn && addPanel) {
    toggleBtn.addEventListener('click', () => addPanel.classList.toggle('hidden'));
  }

  const addLocLoginBtn = document.getElementById('addLocLoginBtn');
  if (addLocLoginBtn) {
    addLocLoginBtn.addEventListener('click', () => openAuthModal('login'));
  }

  const runGeoBtn = document.getElementById('runGeocodeBtn');
  if (runGeoBtn) {
    runGeoBtn.addEventListener('click', async () => {
      const q = document.getElementById('geoQueryInput').value.trim();
      const box = document.getElementById('geoResultsBox');
      if (!q) return;
      box.innerHTML = '<p class="text-muted small">Пошук координат...</p>';
      try {
        const data = await apiRequest(`/api/geocode?q=${encodeURIComponent(q)}`);
        const results = data.results || [];
        if (!results.length) {
          box.innerHTML =
            '<p class="alert alert-warn">Не вдалося знайти об’єкт автоматично. Введіть назву та координати вручну нижче.</p>';
          return;
        }
        box.innerHTML = `
          <div class="stack">
            ${results
            .map(
              (item, idx) => `
              <div class="alert alert-info" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
                <div>
                  <strong>${escapeHtml(item.shortName)}</strong> <span class="mono">(${item.lat}, ${item.lng})</span><br/>
                  <span class="small">${escapeHtml(item.displayName)}</span>
                </div>
                <button type="button" class="btn btn-primary btn-sm select-geo-btn" data-idx="${idx}">Обрати</button>
              </div>
            `
            )
            .join('')}
          </div>
        `;
        box.querySelectorAll('.select-geo-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const chosen = results[Number(btn.dataset.idx)];
            document.getElementById('newLocName').value = chosen.shortName;
            document.getElementById('newLocRegion').value = chosen.region;
            document.getElementById('newLocDistrict').value = chosen.district;
            document.getElementById('newLocLat').value = chosen.lat;
            document.getElementById('newLocLng').value = chosen.lng;
            showToast('Координати підставлено у форму.');
          });
        });
      } catch (err) {
        box.innerHTML = `<p class="alert alert-error">${escapeHtml(err.message)}</p>`;
      }
    });
  }

  const createForm = document.getElementById('createLocationForm');
  if (createForm) {
    createForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(createForm);
      const payload = Object.fromEntries(fd.entries());
      payload.beginner_friendly = fd.get('beginner_friendly') === '1';
      try {
        const res = await apiRequest('/api/locations', { method: 'POST', body: payload });
        state.locationFilters.region = res.location.region;
        showToast(`Водойму «${res.location.name}» додано.`);
        renderLocationsView(root, ctx);
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }
}

async function renderLocationDetail(root, slugOrId, ctx) {
  const { state, showToast, openQuickCatch, openAuthModal } = ctx;
  root.innerHTML = `<p class="loading-box">Завантаження даних водойми...</p>`;

  let data;
  try {
    data = await apiRequest(`/api/locations/${encodeURIComponent(slugOrId)}`);
  } catch (err) {
    root.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)} <a href="#locations">Повернутися до каталогу</a></div>`;
    return;
  }

  const { location: loc, reviews, measurements, species } = data;
  const selectedTags = new Set();

  root.innerHTML = `
    <div class="mb-sm">
      <a href="#locations" class="btn btn-outline btn-sm">Назад до списку водойм</a>
    </div>

    <div class="page-header">
      <div>
        <div class="badges-row">
          <span class="badge badge-green">${escapeHtml(loc.water_type)}</span>
          <span class="badge">${escapeHtml(loc.access_fee)}</span>
          ${loc.beginner_friendly ? '<span class="badge badge-info">Підходить для початківців</span>' : ''}
          ${loc.boat_recommended ? '<span class="badge badge-warn">Рекомендована ловля з човна</span>' : ''}
        </div>
        <h1>${escapeHtml(loc.name)}</h1>
        <p class="page-desc">${escapeHtml(loc.district)} · ${escapeHtml(loc.region)} · <span class="mono">${loc.lat}, ${loc.lng}</span></p>
      </div>
      <div class="form-actions">
        <a href="${buildGoogleMapsRouteUrl(loc.lat, loc.lng)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-lg">
          Прокласти маршрут у Google Картах
        </a>
        <button type="button" class="btn btn-accent" id="detailQuickCatchBtn">+ Записати улов тут</button>
      </div>
    </div>

    <div class="beginner-hint">
      Підказка: перед поїздкою ознайомтеся з блоками «Як заходити» та «Обмеження». Натисніть «Прокласти маршрут у Google Картах», щоб одразу відкрити навігацію на телефоні чи ПК.
    </div>

    <div class="grid-2">
      <!-- Left Column -->
      <div class="stack">
        <section class="card">
          <h2 class="card-title">Опис, підхід до води та обмеження</h2>
          <p>${escapeHtml(loc.summary)}</p>
          <p><strong>Як заходити:</strong> ${escapeHtml(loc.access_info)}</p>
          <div class="alert alert-warn mt-sm">
            <strong>Обмеження та правила рибальства:</strong><br/>
            ${escapeHtml(loc.restrictions)}
          </div>
        </section>

        <section class="card">
          <h2 class="card-title">Глибина, температура води та снасті</h2>
          <div class="meta-grid">
            <div class="meta-item">
              <span class="meta-label">Глибина водойми</span>
              <span class="meta-value">${loc.depth_min_m} – ${loc.depth_max_m} м</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Температура води</span>
              <span class="meta-value">${loc.water_temp_c} °C</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Джерело даних</span>
              <span class="meta-value">${escapeHtml(loc.depth_temp_source)} (${formatDateUk(loc.depth_temp_updated_at)})</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Течія</span>
              <span class="meta-value">${escapeHtml(loc.current_strength)}</span>
            </div>
          </div>

          <p class="mt-sm"><strong>Рекомендовані снасті:</strong> ${escapeHtml(loc.tackle_notes)}</p>

          ${state.user
      ? `
          <form id="measurementForm" class="stack-form mt-md senior-hide">
            <strong class="small">Оновити дані (від імені ${escapeHtml(state.user.display_name)}):</strong>
            <div class="form-row">
              <label class="field">
                <span>Глибина (м)</span>
                <input type="number" step="0.1" min="0.2" name="depth_m" required value="${loc.depth_max_m}" />
              </label>
              <label class="field">
                <span>Темп. води (°C)</span>
                <input type="number" step="0.5" name="water_temp_c" required value="${loc.water_temp_c}" />
              </label>
              <label class="field">
                <span>Джерело</span>
                <select name="source_type">
                  <option value="вимір">Реальний вимір (термометр/ехолот)</option>
                  <option value="оцінка">Розрахункова оцінка</option>
                </select>
              </label>
            </div>
            <div class="form-row">
              <label class="field">
                <span>Примітка (ділянка, дистанція)</span>
                <input type="text" name="notes" placeholder="Напр. 15 м від берега на виході зі стариці" />
              </label>
              <button type="submit" class="btn btn-secondary" style="align-self:flex-end;">Зберегти замір</button>
            </div>
          </form>`
      : `<p class="small text-muted mt-sm senior-hide">Щоб додати замір глибини чи температури, <button type="button" class="btn btn-outline btn-sm" id="measLoginBtn">увійдіть в акаунт</button>.</p>`
    }

          ${measurements.length
      ? `<div class="mt-sm senior-hide">
                  <strong class="small">Історія вимірів:</strong>
                  <ul class="small text-muted" style="margin:6px 0 0 18px;padding:0;">
                    ${measurements
        .slice(0, 4)
        .map(
          (m) =>
            `<li>${formatDateUk(m.measured_at)} - ${m.depth_m} м, ${m.water_temp_c} °C (<strong>${escapeHtml(
              m.source_type
            )}</strong>, ${escapeHtml(m.author_name)})${m.notes ? `: ${escapeHtml(m.notes)}` : ''}</li>`
        )
        .join('')}
                  </ul>
                </div>`
      : ''
    }
        </section>
      </div>

      <!-- Right Column -->
      <div class="stack">
        <section class="card">
          <h2 class="card-title">Інтеграція з Google Картами</h2>
          <iframe
            class="gmaps-frame"
            title="Карта водойми ${escapeHtml(loc.name)}"
            src="${buildGoogleMapsEmbedUrl(loc.lat, loc.lng)}"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
          ></iframe>
          <div class="form-actions mt-sm">
            <a href="${buildGoogleMapsRouteUrl(loc.lat, loc.lng)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
              Відкрити маршрут у Google Картах
            </a>
            <a href="${buildGoogleMapsReviewsUrl(loc.name)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
              Відгуки в Google Картах
            </a>
          </div>
        </section>

        <section class="card">
          <h2 class="card-title">Характерні види риби на водоймі</h2>
          ${species.length
      ? `<div class="chip-grid">
                  ${species
        .map(
          (s) =>
            `<a href="#library/${escapeHtml(s.slug)}" class="btn btn-outline btn-sm">${escapeHtml(
              s.name_uk
            )}${s.min_size_cm ? ` (від ${s.min_size_cm} см)` : ''}</a>`
        )
        .join('')}
                </div>`
      : `<p class="text-muted small">Дивіться загальний <a href="#library">довідник риби Волині</a>.</p>`
    }
        </section>

        <section class="card">
          <h2 class="card-title">Оцінки та відгуки рибалок (${loc.review_count})</h2>
          <div class="meta-grid mb-sm">
            <div class="meta-item">
              <span class="meta-label">Середня якість вилову</span>
              <span class="meta-value">${loc.avg_quality || '-'} / 5</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Середня кількість вилову</span>
              <span class="meta-value">${loc.avg_quantity || '-'} / 5</span>
            </div>
          </div>

          ${state.user
      ? `
          <form id="reviewForm" class="stack-form mb-sm" style="border-bottom:1px solid var(--border);padding-bottom:14px;">
            <strong class="small">Залишити відгук (від імені: ${escapeHtml(state.user.display_name)}):</strong>
            <div class="form-row">
              <label class="field">
                <span>Якість вилову (1–5)</span>
                <select name="quality_rating" required>
                  <option value="5">5 - Трофейна / крупна риба</option>
                  <option value="4" selected>4 - Добра риба</option>
                  <option value="3">3 - Середній розмір</option>
                  <option value="2">2 - Переважно дрібна</option>
                  <option value="1">1 - Дуже слабка</option>
                </select>
              </label>
              <label class="field">
                <span>Кількість вилову (1–5)</span>
                <select name="quantity_rating" required>
                  <option value="5">5 - Дуже активний кльов</option>
                  <option value="4" selected>4 - Стабільний улов</option>
                  <option value="3">3 - Помірно</option>
                  <option value="2">2 - Поодинокі покльовки</option>
                  <option value="1">1 - Без улову</option>
                </select>
              </label>
            </div>
            <div>
              <span class="small" style="font-weight:600;">Швидкі теги:</span>
              <div class="chip-grid" id="reviewTagChips">
                ${QUICK_TAGS.map(
        (t) => `<button type="button" class="chip-btn" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</button>`
      ).join('')}
              </div>
            </div>
            <label class="field">
              <span>Коментар про підхід, снасті та кльов</span>
              <textarea name="comment" rows="2" required placeholder="Поділіться враженнями з іншими рибалками..."></textarea>
            </label>
            <button type="submit" class="btn btn-primary">Опублікувати відгук</button>
          </form>`
      : `<div class="alert alert-info mb-sm">Щоб опублікувати відгук і оцінити водойму, <button type="button" class="btn btn-primary btn-sm" id="revLoginBtn">увійдіть або зареєструйтеся</button>.</div>`
    }

          <div class="stack">
            ${reviews.length
      ? reviews
        .map(
          (r) => `
                  <article style="border-bottom:1px solid var(--border);padding-bottom:10px;">
                    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                      <strong>${escapeHtml(r.author_name)}</strong>
                      <span class="small text-muted">${formatDateUk(r.visited_at)}</span>
                    </div>
                    <div class="small mt-sm">
                      Якість: <strong class="mono">${r.quality_rating}/5</strong> · Кількість: <strong class="mono">${r.quantity_rating}/5</strong>
                    </div>
                    ${r.tags && r.tags.length
              ? `<div class="badges-row mt-sm">${r.tags
                .map((t) => `<span class="badge">${escapeHtml(t)}</span>`)
                .join('')}</div>`
              : ''
            }
                    <p style="margin:6px 0 0 0;">${escapeHtml(r.comment)}</p>
                  </article>
                `
        )
        .join('')
      : '<p class="text-muted small">Поки що немає відгуків. Будьте першим!</p>'
    }
          </div>
        </section>
      </div>
    </div>
  `;

  document.getElementById('detailQuickCatchBtn').addEventListener('click', () => openQuickCatch(loc.id));

  document.getElementById('measLoginBtn')?.addEventListener('click', () => openAuthModal('login'));
  document.getElementById('revLoginBtn')?.addEventListener('click', () => openAuthModal('login'));

  root.querySelectorAll('#reviewTagChips .chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tag = btn.dataset.tag;
      if (selectedTags.has(tag)) {
        selectedTags.delete(tag);
        btn.classList.remove('active');
      } else {
        selectedTags.add(tag);
        btn.classList.add('active');
      }
    });
  });

  const revForm = document.getElementById('reviewForm');
  if (revForm) {
    revForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await apiRequest(`/api/locations/${loc.id}/reviews`, {
          method: 'POST',
          body: {
            quality_rating: Number(fd.get('quality_rating')),
            quantity_rating: Number(fd.get('quantity_rating')),
            tags: Array.from(selectedTags),
            comment: fd.get('comment'),
          },
        });
        showToast('Відгук збережено.');
        renderLocationDetail(root, loc.slug, ctx);
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }

  const measForm = document.getElementById('measurementForm');
  if (measForm) {
    measForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(measForm);
      try {
        await apiRequest(`/api/locations/${loc.id}/measurements`, {
          method: 'POST',
          body: {
            depth_m: Number(fd.get('depth_m')),
            water_temp_c: Number(fd.get('water_temp_c')),
            source_type: fd.get('source_type'),
            notes: fd.get('notes'),
          },
        });
        showToast('Дані про глибину та температуру оновлено.');
        renderLocationDetail(root, loc.slug, ctx);
      } catch (err) {
        showToast(err.message, true);
      }
    });
  }
}
