import { apiRequest, escapeHtml } from '../api.js';
import { renderFishSvg } from '../components/fishSvg.js';

export async function renderLibraryView(root, ctx) {
  const { subRoute, state } = ctx;
  root.innerHTML = `<p class="loading-box">Завантаження довідника риби...</p>`;

  const [locsData, speciesData] = await Promise.all([
    apiRequest('/api/locations?region=Волинська область'),
    apiRequest(
      `/api/species?category=${encodeURIComponent(state.speciesFilters.category)}&body_shape=${encodeURIComponent(
        state.speciesFilters.body_shape
      )}&has_barbels=${encodeURIComponent(state.speciesFilters.has_barbels)}&scale_type=${encodeURIComponent(
        state.speciesFilters.scale_type
      )}&locationSlug=${encodeURIComponent(state.speciesFilters.locationSlug)}&q=${encodeURIComponent(
        state.speciesFilters.q
      )}`
    ),
  ]);

  const locations = locsData.locations || [];
  const locBySlug = Object.fromEntries(locations.map((l) => [l.slug, l]));
  const speciesList = speciesData.species || [];

  root.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Бібліотека виловів та визначник риби Волині</h1>
        <p class="page-desc">
          Довідник місцевих видів із прив’язкою до водойм Волинської області, мінімально дозволеними розмірами вилову та швидким визначником за ознаками.
        </p>
      </div>
    </div>

    <div class="beginner-hint">
      Підказка для початківців: якщо ви не впевнені, яку рибу спіймали - скористайтеся «Визначником за ознаками» нижче (оберіть форму тіла, вусики та луску), і система відфільтрує можливі види та покаже мінімальний дозволений розмір.
    </div>

    <section class="card mb-sm">
      <h2 class="card-title">Визначник риби за ознаками та прив’язка до водойми</h2>
      <form class="form-row mt-sm" id="speciesFilterForm">
        <label class="field">
          <span>Водойма Волині</span>
          <select id="spLocation">
            <option value="all">Усі водойми</option>
            ${locations
      .map(
        (l) =>
          `<option value="${escapeHtml(l.slug)}" ${state.speciesFilters.locationSlug === l.slug ? 'selected' : ''
          }>${escapeHtml(l.name)}</option>`
      )
      .join('')}
          </select>
        </label>

        <label class="field">
          <span>Форма тіла</span>
          <select id="spShape">
            <option value="all">Будь-яка</option>
            <option value="високе-плоске" ${state.speciesFilters.body_shape === 'високе-плоске' ? 'selected' : ''}>Високе, сплющене з боків</option>
            <option value="веретеноподібне" ${state.speciesFilters.body_shape === 'веретеноподібне' ? 'selected' : ''}>Звичайне (веретеноподібне)</option>
            <option value="витягнуте" ${state.speciesFilters.body_shape === 'витягнуте' ? 'selected' : ''}>Витягнуте (торпедоподібне)</option>
            <option value="придонне-довге" ${state.speciesFilters.body_shape === 'придонне-довге' ? 'selected' : ''}>Довге придонне (широка голова)</option>
          </select>
        </label>

        <label class="field">
          <span>Вусики біля рота</span>
          <select id="spBarbels">
            <option value="all">Не має значення</option>
            <option value="1" ${state.speciesFilters.has_barbels === '1' ? 'selected' : ''}>Є вусики</option>
            <option value="0" ${state.speciesFilters.has_barbels === '0' ? 'selected' : ''}>Без вусиків</option>
          </select>
        </label>

        <label class="field senior-hide">
          <span>Луска</span>
          <select id="spScale">
            <option value="all">Будь-яка</option>
            <option value="крупна" ${state.speciesFilters.scale_type === 'крупна' ? 'selected' : ''}>Крупна луска</option>
            <option value="дрібна" ${state.speciesFilters.scale_type === 'дрібна' ? 'selected' : ''}>Дрібна луска</option>
            <option value="без луски" ${state.speciesFilters.scale_type === 'без луски' ? 'selected' : ''}>Без луски (слиз)</option>
          </select>
        </label>

        <label class="field senior-hide">
          <span>Тип живлення</span>
          <select id="spCategory">
            <option value="all">Усі</option>
            <option value="мирна" ${state.speciesFilters.category === 'мирна' ? 'selected' : ''}>Мирна</option>
            <option value="хижак" ${state.speciesFilters.category === 'хижак' ? 'selected' : ''}>Хижак</option>
            <option value="всеїдна" ${state.speciesFilters.category === 'всеїдна' ? 'selected' : ''}>Всеїдна</option>
          </select>
        </label>

        <label class="field">
          <span>Назва або приманка</span>
          <input type="text" id="spQuery" value="${escapeHtml(state.speciesFilters.q)}" placeholder="Щука, черв’як..." />
        </label>

        <div class="form-actions" style="align-self:flex-end;">
          <button type="submit" class="btn btn-primary">Визначити / Знайти</button>
          <button type="button" class="btn btn-outline" id="spResetBtn">Скинути</button>
        </div>
      </form>
    </section>

    ${!speciesList.length
      ? `<div class="card"><p>За обраними ознаками риб у довіднику не знайдено. Спробуйте скинути частину фільтрів.</p></div>`
      : `<div class="grid-2">
            ${speciesList
        .map((sp) => {
          const isHighlighted = subRoute && subRoute === sp.slug;
          return `
                <article class="card" id="species-${escapeHtml(sp.slug)}" style="${isHighlighted ? 'border:2px solid var(--primary);' : ''
            }">
                  <div class="fish-thumb">${renderFishSvg(sp)}</div>
                  <div class="badges-row">
                    <span class="badge badge-green">${escapeHtml(sp.category)}</span>
                    ${sp.min_size_cm > 0
              ? `<span class="badge badge-warn">Мін. розмір: ${sp.min_size_cm} см</span>`
              : '<span class="badge">Без мін. ліміту розміру</span>'
            }
                    <span class="badge senior-hide">${sp.has_barbels ? 'Є вусики' : 'Без вусиків'}</span>
                    <span class="badge senior-hide">Луска: ${escapeHtml(sp.scale_type)}</span>
                  </div>

                  <h2 class="card-title" style="font-size:1.3rem;">${escapeHtml(sp.name_uk)}</h2>
                  <p class="small text-muted" style="margin-top:-4px;">${escapeHtml(sp.latin_name)}</p>

                  <p><strong>Ознаки:</strong> ${escapeHtml(sp.identifying_features)}</p>
                  <p><strong>Чим і як ловити:</strong> ${escapeHtml(sp.recommended_baits)}. ${escapeHtml(
              sp.recommended_tackle
            )}.</p>
                  <p class="small"><strong>Сезон та глибина:</strong> ${escapeHtml(sp.best_season)} · ${escapeHtml(
              sp.preferred_depth
            )}</p>

                  <div class="alert alert-warn small mt-sm">
                    <strong>Правила вилову:</strong> ${escapeHtml(sp.daily_note)}
                  </div>

                  <div class="mt-sm">
                    <strong class="small">Де водиться (цільові локації):</strong>
                    <div class="chip-grid mt-sm">
                      ${(sp.location_slugs || [])
              .map((slug) => {
                const l = locBySlug[slug];
                return l
                  ? `<a href="#locations/${escapeHtml(slug)}" class="btn btn-outline btn-sm">${escapeHtml(
                    l.name
                  )}</a>`
                  : '';
              })
              .join('')}
                    </div>
                  </div>
                </article>
              `;
        })
        .join('')}
          </div>`
    }
  `;

  document.getElementById('speciesFilterForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.speciesFilters.locationSlug = document.getElementById('spLocation').value;
    state.speciesFilters.body_shape = document.getElementById('spShape').value;
    state.speciesFilters.has_barbels = document.getElementById('spBarbels').value;
    const sc = document.getElementById('spScale');
    if (sc) state.speciesFilters.scale_type = sc.value;
    const cat = document.getElementById('spCategory');
    if (cat) state.speciesFilters.category = cat.value;
    state.speciesFilters.q = document.getElementById('spQuery').value.trim();
    renderLibraryView(root, ctx);
  });

  document.getElementById('spResetBtn').addEventListener('click', () => {
    state.speciesFilters = {
      category: 'all',
      body_shape: 'all',
      has_barbels: 'all',
      scale_type: 'all',
      locationSlug: 'all',
      q: '',
    };
    renderLibraryView(root, ctx);
  });

  if (subRoute) {
    const target = document.getElementById(`species-${subRoute}`);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}
