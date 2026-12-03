import { apiRequest, escapeHtml } from './api.js';
import { renderLocationsView } from './views/locationsView.js';
import { renderMapView } from './views/mapView.js';
import { renderJournalView } from './views/journalView.js';
import { renderWeatherView } from './views/weatherView.js';
import { renderLibraryView } from './views/libraryView.js';

const QUICK_SPECIES = [
  'Карась сріблястий',
  'Щука звичайна',
  'Окунь звичайний',
  'Лящ (підлящик)',
  'Плітка (плотва)',
  'Короп (сазан)',
  'Судак звичайний',
  'Линок',
];

const state = {
  mode: localStorage.getItem('fishers_mode') || 'standard',
  user: null,
  friends: [],
  locationFilters: {
    region: 'Волинська область',
    waterType: 'all',
    beginnerOnly: false,
    q: '',
  },
  mapFilters: {
    scope: 'all',
    locationId: 'all',
    species: 'all',
    bait: '',
    dateFrom: '',
    beginnerOnly: false,
  },
  journalScope: 'all',
  weatherLocationId: null,
  speciesFilters: {
    category: 'all',
    body_shape: 'all',
    has_barbels: 'all',
    scale_type: 'all',
    locationSlug: 'all',
    q: '',
  },
  quickCatchCoords: null,
};

function applyMode(mode) {
  state.mode = mode;
  localStorage.setItem('fishers_mode', mode);
  document.body.classList.remove('mode-senior', 'mode-beginner');
  if (mode === 'senior') document.body.classList.add('mode-senior');
  if (mode === 'beginner') document.body.classList.add('mode-beginner');

  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
}

function showToast(message, isError = false) {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${isError ? 'error' : ''}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3800);
}

function parseRoute() {
  const raw = window.location.hash.replace(/^#/, '').trim();
  if (!raw) return { view: 'locations', subRoute: null };
  const [view, ...rest] = raw.split('/');
  return { view, subRoute: rest.length ? rest.join('/') : null };
}

function renderAuthBar() {
  const bar = document.getElementById('authBar');
  if (!bar) return;

  if (state.user) {
    bar.innerHTML = `
      <span class="auth-user-pill">${escapeHtml(state.user.display_name)}</span>
      <button type="button" class="btn btn-outline btn-sm" id="openAccountBtn">Кабінет та друзі (${state.friends.length})</button>
      <button type="button" class="btn btn-outline btn-sm" id="logoutBtn">Вийти</button>
    `;
    document.getElementById('openAccountBtn').addEventListener('click', openAccountModal);
    document.getElementById('logoutBtn').addEventListener('click', async () => {
      await apiRequest('/api/auth/logout', { method: 'POST' });
      state.user = null;
      state.friends = [];
      state.mapFilters.scope = 'all';
      state.journalScope = 'all';
      renderAuthBar();
      showToast('Ви вийшли з облікового запису.');
      route();
    });
  } else {
    bar.innerHTML = `
      <button type="button" class="btn btn-primary btn-sm" id="openLoginBtn">Увійти</button>
      <button type="button" class="btn btn-outline btn-sm" id="openRegisterBtn">Реєстрація</button>
    `;
    document.getElementById('openLoginBtn').addEventListener('click', () => openAuthModal('login'));
    document.getElementById('openRegisterBtn').addEventListener('click', () => openAuthModal('register'));
  }
}

function openAuthModal(tab = 'login') {
  const modal = document.getElementById('authModal');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const tabLoginBtn = document.getElementById('tabLoginBtn');
  const tabRegisterBtn = document.getElementById('tabRegisterBtn');
  const title = document.getElementById('authModalTitle');

  document.getElementById('loginError').classList.add('hidden');
  document.getElementById('registerError').classList.add('hidden');

  if (tab === 'register') {
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    tabLoginBtn.classList.remove('active');
    tabRegisterBtn.classList.add('active');
    title.textContent = 'Реєстрація нового рибалки';
  } else {
    registerForm.classList.add('hidden');
    loginForm.classList.remove('hidden');
    tabRegisterBtn.classList.remove('active');
    tabLoginBtn.classList.add('active');
    title.textContent = 'Вхід до облікового запису';
  }

  modal.classList.remove('hidden');
}

function closeAuthModal() {
  document.getElementById('authModal').classList.add('hidden');
}

function openAccountModal() {
  if (!state.user) return openAuthModal('login');
  const modal = document.getElementById('accountModal');
  const body = document.getElementById('accountModalBody');

  body.innerHTML = `
    <div class="meta-grid mb-sm">
      <div class="meta-item">
        <span class="meta-label">Ім’я рибалки</span>
        <span class="meta-value">${escapeHtml(state.user.display_name)}</span>
      </div>
      <div class="meta-item">
        <span class="meta-label">Електронна пошта</span>
        <span class="meta-value">${escapeHtml(state.user.email)}</span>
      </div>
    </div>

    <h3 class="card-title mt-md">Коло друзів для спільних точок</h3>
    <p class="small text-muted">
      Користувачі з цього списку зможуть бачити ваші точки улову з рівнем приватності «Лише для друзів».
    </p>

    <form id="addFriendForm" class="form-row mt-sm mb-sm">
      <label class="field">
        <span>Email друга (наприклад, serhiy@volynfish.ua)</span>
        <input type="email" id="friendEmailInput" required placeholder="serhiy@volynfish.ua" />
      </label>
      <button type="submit" class="btn btn-primary" style="align-self:flex-end;">Додати</button>
    </form>

    <div class="stack mt-sm">
      ${
        state.friends.length
          ? state.friends
              .map(
                (f) => `
            <div class="alert alert-info" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div><strong>${escapeHtml(f.display_name)}</strong> <span class="small mono">(${escapeHtml(f.email)})</span></div>
              <button type="button" class="btn btn-danger btn-sm remove-friend-btn" data-id="${f.id}">Видалити</button>
            </div>
          `
              )
              .join('')
          : '<p class="small text-muted">Список друзів поки порожній.</p>'
      }
    </div>
  `;

  body.querySelector('#addFriendForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('friendEmailInput').value.trim();
    try {
      const res = await apiRequest('/api/auth/friends', { method: 'POST', body: { email } });
      state.friends.push(res.friend);
      renderAuthBar();
      openAccountModal();
      showToast(`Додано до друзів: ${res.friend.display_name}`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  body.querySelectorAll('.remove-friend-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.dataset.id);
      await apiRequest(`/api/auth/friends/${id}`, { method: 'DELETE' });
      state.friends = state.friends.filter((f) => f.id !== id);
      renderAuthBar();
      openAccountModal();
      showToast('Видалено зі списку друзів.');
    });
  });

  modal.classList.remove('hidden');
}

function closeAccountModal() {
  document.getElementById('accountModal').classList.add('hidden');
}

async function openQuickCatch(presetLocationId = null, coords = null) {
  if (!state.user) {
    showToast('Увійдіть або зареєструйтеся, щоб записати улов у журнал.', true);
    openAuthModal('login');
    return;
  }

  state.quickCatchCoords = coords;
  const modal = document.getElementById('quickCatchModal');
  const locSelect = document.getElementById('qcLocation');
  const chipsContainer = document.getElementById('qcSpeciesChips');
  const speciesInput = document.getElementById('qcSpeciesInput');
  const errBox = document.getElementById('qcError');

  errBox.classList.add('hidden');
  errBox.textContent = '';

  try {
    const data = await apiRequest('/api/locations?region=all');
    const locs = data.locations || [];
    locSelect.innerHTML = locs
      .map(
        (l) =>
          `<option value="${l.id}" ${
            presetLocationId && Number(presetLocationId) === l.id ? 'selected' : ''
          }>${escapeHtml(l.name)}</option>`
      )
      .join('');
  } catch (err) {
    showToast(err.message, true);
    return;
  }

  chipsContainer.innerHTML = QUICK_SPECIES.map(
    (name) => `<button type="button" class="chip-btn" data-species="${escapeHtml(name)}">${escapeHtml(name)}</button>`
  ).join('');

  chipsContainer.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      chipsContainer.querySelectorAll('.chip-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      speciesInput.value = btn.dataset.species;
    });
  });

  if (!speciesInput.value) {
    speciesInput.value = QUICK_SPECIES[0];
    chipsContainer.querySelector('.chip-btn')?.classList.add('active');
  }

  modal.classList.remove('hidden');
}

function closeQuickCatch() {
  document.getElementById('quickCatchModal').classList.add('hidden');
  state.quickCatchCoords = null;
}

async function route() {
  const { view, subRoute } = parseRoute();
  const root = document.getElementById('appRoot');

  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('active', link.dataset.nav === view);
  });

  const ctx = {
    subRoute,
    state,
    showToast,
    openQuickCatch,
    openAuthModal,
  };

  try {
    switch (view) {
      case 'map':
        await renderMapView(root, ctx);
        break;
      case 'journal':
        await renderJournalView(root, ctx);
        break;
      case 'weather':
        await renderWeatherView(root, ctx);
        break;
      case 'library':
        await renderLibraryView(root, ctx);
        break;
      case 'locations':
      default:
        await renderLocationsView(root, ctx);
        break;
    }
  } catch (err) {
    root.innerHTML = `<div class="alert alert-error">Помилка завантаження розділу: ${escapeHtml(err.message)}</div>`;
  }
}

async function initApp() {
  applyMode(state.mode);
  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyMode(btn.dataset.mode);
    });
  });

  // Fetch current session user
  try {
    const me = await apiRequest('/api/auth/me');
    state.user = me.user;
    state.friends = me.friends || [];
  } catch {
    state.user = null;
    state.friends = [];
  }
  renderAuthBar();

  // Auth Modal bindings
  document.getElementById('closeAuthModalBtn').addEventListener('click', closeAuthModal);
  document.getElementById('authModal').addEventListener('click', (e) => {
    if (e.target.id === 'authModal') closeAuthModal();
  });
  document.getElementById('tabLoginBtn').addEventListener('click', () => openAuthModal('login'));
  document.getElementById('tabRegisterBtn').addEventListener('click', () => openAuthModal('register'));

  document.getElementById('fillDemoLoginBtn').addEventListener('click', () => {
    document.getElementById('loginEmail').value = 'oleksandr@volynfish.ua';
    document.getElementById('loginPassword').value = 'volyn2026';
  });

  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('loginError');
    errEl.classList.add('hidden');
    const fd = new FormData(e.target);
    try {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email: fd.get('email'), password: fd.get('password') },
      });
      state.user = res.user;
      state.friends = res.friends || [];
      closeAuthModal();
      renderAuthBar();
      showToast(`Вітаємо, ${state.user.display_name}.`);
      route();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('registerError');
    errEl.classList.add('hidden');
    const fd = new FormData(e.target);
    try {
      const res = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: {
          display_name: fd.get('display_name'),
          email: fd.get('email'),
          password: fd.get('password'),
        },
      });
      state.user = res.user;
      state.friends = res.friends || [];
      closeAuthModal();
      renderAuthBar();
      showToast(`Акаунт «${state.user.display_name}» створено.`);
      route();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  // Account Modal bindings
  document.getElementById('closeAccountModalBtn').addEventListener('click', closeAccountModal);
  document.getElementById('accountModal').addEventListener('click', (e) => {
    if (e.target.id === 'accountModal') closeAccountModal();
  });

  // Quick Catch Modal bindings
  document.getElementById('quickLogHeaderBtn').addEventListener('click', () => openQuickCatch());
  document.getElementById('closeQuickCatchBtn').addEventListener('click', closeQuickCatch);
  document.getElementById('quickCatchModal').addEventListener('click', (e) => {
    if (e.target.id === 'quickCatchModal') closeQuickCatch();
  });

  document.getElementById('quickCatchForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const errBox = document.getElementById('qcError');
    errBox.classList.add('hidden');

    const fd = new FormData(form);
    if (state.quickCatchCoords) {
      fd.set('lat', String(state.quickCatchCoords.lat));
      fd.set('lng', String(state.quickCatchCoords.lng));
    }

    try {
      await apiRequest('/api/catches', {
        method: 'POST',
        body: fd,
      });
      form.reset();
      closeQuickCatch();
      showToast('Улов успішно збережено в журнал.');
      route();
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
    }
  });

  window.addEventListener('hashchange', route);
  route();
}

document.addEventListener('DOMContentLoaded', initApp);
