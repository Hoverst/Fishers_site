import { apiRequest, escapeHtml, formatDateUk, buildGoogleMapsRouteUrl } from '../api.js';

const PRIVACY_LABELS = {
  public: 'Публічна',
  zone: 'Зона (~400 м)',
  friends: 'Для друзів',
  private: 'Приватна',
};

export async function renderJournalView(root, ctx) {
  const { state, openQuickCatch, showToast, openAuthModal } = ctx;
  root.innerHTML = `<p class="loading-box">Завантаження журналу уловів...</p>`;

  const scopeVal = state.user ? state.journalScope : 'all';
  const data = await apiRequest(`/api/catches?scope=${encodeURIComponent(scopeVal)}`);
  const catches = data.catches || [];

  const totalWeight = catches.reduce((sum, c) => sum + Number(c.weight_kg || 0), 0).toFixed(2);
  const totalCount = catches.reduce((sum, c) => sum + Number(c.count || 1), 0);

  root.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Журнал уловів</h1>
        <p class="page-desc">
          Особистий та спільний облік виїздів: види риби, вага, приманка, погодні параметри, контроль приватності та експорт у JSON/CSV.
        </p>
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-accent btn-lg" id="journalQuickCatchBtn">+ Швидко записати улов</button>
      </div>
    </div>

    <div class="beginner-hint">
      Підказка: увійдіть в обліковий запис та натискайте «+ Швидко записати улов» - достатньо обрати водойму, вид риби та вагу, щоб зберегти виїзд разом із погодними умовами.
    </div>

    <div class="grid-3 mb-sm">
      <div class="card">
        <span class="meta-label">Записів у вибірці</span>
        <div class="meta-value" style="font-size:1.5rem;">${catches.length}</div>
      </div>
      <div class="card">
        <span class="meta-label">Загальна вага улову</span>
        <div class="meta-value" style="font-size:1.5rem;">${totalWeight} кг</div>
      </div>
      <div class="card">
        <span class="meta-label">Сумарно екземплярів</span>
        <div class="meta-value" style="font-size:1.5rem;">${totalCount} шт.</div>
      </div>
    </div>

    <div class="toolbar">
      <label class="field">
        <span>Показувати записи (${state.user ? escapeHtml(state.user.display_name) : 'Гість'})</span>
        <select id="journalScopeSelect">
          <option value="all" ${scopeVal === 'all' ? 'selected' : ''}>Усі доступні виїзди</option>
          ${state.user
      ? `<option value="mine" ${scopeVal === 'mine' ? 'selected' : ''}>Лише мої улови</option>
                 <option value="friends" ${scopeVal === 'friends' ? 'selected' : ''}>Мої та друзів</option>`
      : ''
    }
        </select>
      </label>

      <div class="form-actions senior-hide">
        <a href="/api/catches/export?format=csv" class="btn btn-outline">Експорт CSV (Excel)</a>
        <a href="/api/catches/export?format=json" class="btn btn-outline">Експорт JSON</a>
        ${state.user
      ? `<label class="btn btn-secondary" style="cursor:pointer;">
                Імпорт JSON
                <input type="file" id="importJsonInput" accept=".json,application/json" style="display:none;" />
              </label>`
      : `<button type="button" class="btn btn-secondary" id="journalImportLoginBtn">Увійти для імпорту</button>`
    }
      </div>
    </div>

    ${!catches.length
      ? `<div class="card"><p>У вибраному режимі поки немає записів. Натисніть «+ Швидко записати улов», щоб додати перший виїзд.</p></div>`
      : `<div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Водойма</th>
                  <th>Вид та вага</th>
                  <th>Приманка / снасть</th>
                  <th class="senior-hide">Умови (тиск / глибина)</th>
                  <th>Приватність / Автор</th>
                  <th>Дії</th>
                </tr>
              </thead>
              <tbody>
                ${catches
        .map(
          (c) => `
                  <tr>
                    <td class="mono">${formatDateUk(c.caught_at)}</td>
                    <td>
                      <a href="#locations/${escapeHtml(c.location_slug)}"><strong>${escapeHtml(c.location_name)}</strong></a>
                      ${c.photo_url
              ? `<div class="mt-sm"><img src="${escapeHtml(c.photo_url)}" alt="Фото улову" class="catch-photo-thumb" /></div>`
              : ''
            }
                    </td>
                    <td>
                      <strong>${escapeHtml(c.species_name)}</strong><br/>
                      <span class="mono">${c.weight_kg} кг</span> (${c.count} шт.)${c.length_cm ? `, ${c.length_cm} см` : ''}
                    </td>
                    <td>
                      ${escapeHtml(c.bait)}<br/>
                      <span class="small text-muted">${escapeHtml(c.tackle)}</span>
                    </td>
                    <td class="senior-hide small">
                      Тиск: <span class="mono">${c.pressure_mmhg}</span> мм рт. ст.<br/>
                      Глибина: <span class="mono">${c.depth_m || '-'}</span> м (${escapeHtml(c.depth_source)})<br/>
                      Вода: <span class="mono">${c.water_temp_c || '-'}</span> °C
                    </td>
                    <td>
                      <span class="badge">${escapeHtml(PRIVACY_LABELS[c.privacy] || c.privacy)}</span><br/>
                      <span class="small text-muted">${escapeHtml(c.author_name)}</span>
                    </td>
                    <td>
                      <div class="form-actions">
                        <a href="${buildGoogleMapsRouteUrl(c.lat, c.lng)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">
                          Маршрут
                        </a>
                        ${c.is_owner
              ? `<button type="button" class="btn btn-danger btn-sm delete-catch-btn" data-id="${c.id}">Видалити</button>`
              : ''
            }
                      </div>
                    </td>
                  </tr>
                `
        )
        .join('')}
              </tbody>
            </table>
          </div>`
    }
  `;

  document.getElementById('journalQuickCatchBtn').addEventListener('click', () => openQuickCatch());
  document.getElementById('journalImportLoginBtn')?.addEventListener('click', () => openAuthModal('login'));

  document.getElementById('journalScopeSelect').addEventListener('change', (e) => {
    state.journalScope = e.target.value;
    renderJournalView(root, ctx);
  });

  root.querySelectorAll('.delete-catch-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Видалити цей запис із журналу?')) return;
      try {
        await apiRequest(`/api/catches/${btn.dataset.id}`, { method: 'DELETE' });
        showToast('Запис видалено.');
        renderJournalView(root, ctx);
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  const importInput = document.getElementById('importJsonInput');
  if (importInput) {
    importInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const payload = Array.isArray(parsed) ? { catches: parsed } : parsed;
        const res = await apiRequest('/api/catches/import', {
          method: 'POST',
          body: payload,
        });
        showToast(`Імпортовано записів: ${res.importedCount}.`);
        renderJournalView(root, ctx);
      } catch (err) {
        showToast(`Помилка імпорту JSON: ${err.message}`, true);
      }
    });
  }
}
