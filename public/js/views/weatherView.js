import { apiRequest, escapeHtml, formatDateUk } from '../api.js';
import { renderPressureChartSvg } from '../components/chartSvg.js';

export async function renderWeatherView(root, ctx) {
  const { state } = ctx;
  root.innerHTML = `<p class="loading-box">Отримання прогнозу погоди та аналітики тиску...</p>`;

  const [locsData, analytics] = await Promise.all([
    apiRequest('/api/locations?region=Волинська область'),
    apiRequest(
      `/api/weather-analytics${
        state.weatherLocationId ? `?locationId=${encodeURIComponent(state.weatherLocationId)}` : ''
      }`
    ),
  ]);

  const locations = locsData.locations || [];
  const { weather, recommendations, pressureBuckets, totalCatchesAnalyzed } = analytics;
  const cur = weather.current;

  root.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Погода, тиск і рекомендації місць</h1>
        <p class="page-desc">
          Аналіз умов риболовлі у Волинській області, графік залежності уловів від атмосферного тиску та поради під кожну водойму.
        </p>
      </div>
      <label class="field" style="max-width:340px;">
        <span>Точка прогнозу</span>
        <select id="weatherLocSelect">
          ${locations
            .map(
              (l) =>
                `<option value="${l.id}" ${
                  Number(state.weatherLocationId || locations[0]?.id) === l.id ? 'selected' : ''
                }>${escapeHtml(l.name)}</option>`
            )
            .join('')}
        </select>
      </label>
    </div>

    <div class="beginner-hint">
      Підказка: зелений блок нижче одразу підкаже, яку водойму Волині обрати сьогодні, на якій глибині тримати оснастку та які снасті краще підготувати.
    </div>

    <section class="alert alert-info mb-sm">
      <strong>Висновок для швидкого рішення (${recommendations.dayScore}/100):</strong><br/>
      ${escapeHtml(recommendations.beginnerSummary)}
    </section>

    <section class="card mb-sm">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h2 class="card-title" style="margin:0;">Поточні погодні умови</h2>
        <span class="badge">${escapeHtml(weather.source)}</span>
      </div>

      <div class="meta-grid">
        <div class="meta-item">
          <span class="meta-label">Атмосферний тиск</span>
          <span class="meta-value">${cur.pressureMmhg} мм рт. ст. (${cur.pressureHpa} гПа)</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Тенденція тиску</span>
          <span class="meta-value">${escapeHtml(cur.pressureTrend)}</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Температура повітря</span>
          <span class="meta-value">${cur.airTempC} °C</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Вітер</span>
          <span class="meta-value">${escapeHtml(cur.windDirUk)}, ${cur.windSpeedMs} м/с</span>
        </div>
        <div class="meta-item">
          <span class="meta-label">Опади / Хмарність</span>
          <span class="meta-value">${cur.precipitationMm} мм / ${cur.cloudCoverPct}%</span>
        </div>
      </div>

      <p class="small text-muted mt-sm senior-hide">
        Аналітичне зведення: ${escapeHtml(recommendations.proSummary)}
      </p>
    </section>

    <section class="card mb-sm senior-hide">
      <h2 class="card-title">Графік залежності уловів від атмосферного тиску (проаналізовано виїздів: ${totalCatchesAnalyzed})</h2>
      <p class="small text-muted">
        Помаранчевим кольором виділено діапазон тиску, який відповідає поточним умовам (${cur.pressureMmhg} мм рт. ст.).
      </p>
      ${renderPressureChartSvg(pressureBuckets, cur.pressureMmhg)}
    </section>

    <section class="card mb-sm">
      <h2 class="card-title">Прогноз кльову на найближчі дні</h2>
      <div class="grid-3">
        ${(weather.forecastDays || [])
          .map(
            (d) => `
          <div class="card" style="background:var(--surface-alt);">
            <strong>${formatDateUk(d.date)}</strong>
            <div class="badges-row mt-sm">
              <span class="badge ${d.score >= 78 ? 'badge-green' : d.score < 60 ? 'badge-warn' : ''}">
                Індекс клювання: ${d.score}/100
              </span>
            </div>
            <div class="small">
              Температура: <span class="mono">${d.tempMin}..${d.tempMax} °C</span><br/>
              Тиск: <span class="mono">${d.pressureMmhg} мм рт. ст.</span><br/>
              Вітер: <span class="mono">${d.windMs} м/с</span> · Опади: <span class="mono">${d.rainMm} мм</span>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    </section>

    <section class="card">
      <h2 class="card-title">Рейтинг водойм Волині на сьогодні</h2>
      <div class="stack mt-sm">
        ${recommendations.recommendations
          .map(
            (rec, idx) => `
          <article class="card" style="padding:12px;">
            <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center;">
              <div>
                <strong>${idx + 1}. <a href="#locations/${escapeHtml(rec.slug)}">${escapeHtml(rec.name)}</a></strong>
                <span class="badge badge-green" style="margin-left:6px;">${escapeHtml(rec.waterType)}</span>
                ${rec.beginnerFriendly ? '<span class="badge badge-info">Для початківців</span>' : ''}
              </div>
              <span class="badge badge-green mono">Оцінка умов: ${rec.score}/100</span>
            </div>
            <p class="small mt-sm" style="margin-bottom:4px;"><strong>Порада щодо глибини:</strong> ${escapeHtml(rec.depthAdvice)}</p>
            <p class="small" style="margin:0;">
              <strong>Оснастка та умови:</strong> ${escapeHtml(rec.tackleWeatherTip)}
            </p>
          </article>
        `
          )
          .join('')}
      </div>
    </section>
  `;

  document.getElementById('weatherLocSelect').addEventListener('change', (e) => {
    state.weatherLocationId = Number(e.target.value);
    renderWeatherView(root, ctx);
  });
}
