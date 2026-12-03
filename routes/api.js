const express = require('express');
const multer = require('multer');
const path = require('node:path');
const fs = require('node:fs');
const { getDb } = require('../db/database');
const { getWeatherForCoords, generateRecommendations } = require('../services/weatherService');
const { searchGeocode } = require('../services/geocodeService');
const {
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  setSessionCookie,
  clearSessionCookie,
  getFriendIds,
  requireAuth,
} = require('../services/authService');

const router = express.Router();

const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(__dirname, '..', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    cb(null, `catch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Дозволено завантажувати лише зображення (JPG, PNG, WebP).'));
    }
  },
});

function slugify(str) {
  const map = {
    а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh', з: 'z',
    и: 'y', і: 'i', ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
    р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
    ь: '', ю: 'yu', я: 'ya',
  };
  return String(str || '')
    .toLowerCase()
    .split('')
    .map((ch) => (map[ch] !== undefined ? map[ch] : ch))
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || `vodoima-${Date.now()}`;
}

function maskZoneCoords(lat, lng, seedId) {
  const angle = ((seedId * 137) % 360) * (Math.PI / 180);
  const dLat = 0.0036 * Math.sin(angle);
  const dLng = 0.0052 * Math.cos(angle);
  return {
    lat: Number((lat + dLat).toFixed(4)),
    lng: Number((lng + dLng).toFixed(4)),
  };
}

function formatLocationRow(db, loc) {
  const stats = db
    .prepare(
      `SELECT COUNT(*) AS review_count,
              ROUND(AVG(quality_rating), 1) AS avg_quality,
              ROUND(AVG(quantity_rating), 1) AS avg_quantity
       FROM reviews WHERE location_id = ?`
    )
    .get(loc.id);

  const catchStats = db
    .prepare(`SELECT COUNT(*) AS catch_count FROM catches WHERE location_id = ?`)
    .get(loc.id);

  return {
    ...loc,
    beginner_friendly: Boolean(loc.beginner_friendly),
    boat_recommended: Boolean(loc.boat_recommended),
    is_featured_volyn: Boolean(loc.is_featured_volyn),
    review_count: stats?.review_count || 0,
    avg_quality: stats?.avg_quality || 0,
    avg_quantity: stats?.avg_quantity || 0,
    catch_count: catchStats?.catch_count || 0,
  };
}

// Health check
router.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'fishers-volyn', time: new Date().toISOString() });
});

// ================= AUTHENTICATION =================
router.get('/auth/me', (req, res) => {
  if (!req.user) {
    return res.json({ user: null, friends: [] });
  }
  const db = getDb();
  const friends = db
    .prepare(
      `SELECT u.id, u.display_name, u.email
       FROM friendships f
       JOIN users u ON u.id = f.friend_id
       WHERE f.user_id = ?
       ORDER BY u.display_name ASC`
    )
    .all(req.user.id);

  res.json({ user: req.user, friends });
});

router.post('/auth/register', (req, res) => {
  const db = getDb();
  const { display_name, email, password } = req.body || {};

  const cleanName = String(display_name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const rawPass = String(password || '');

  if (cleanName.length < 2) {
    return res.status(400).json({ error: 'Вкажіть ім’я або позивний (мінімум 2 символи).' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Вкажіть коректну електронну пошту.' });
  }
  if (rawPass.length < 6) {
    return res.status(400).json({ error: 'Пароль має містити щонайменше 6 символів.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    return res.status(409).json({ error: 'Користувач із цією електронною поштою вже зареєстрований.' });
  }

  const now = new Date().toISOString();
  const passHash = hashPassword(rawPass);
  const result = db
    .prepare(`INSERT INTO users (display_name, email, password_hash, created_at) VALUES (?, ?, ?, ?)`)
    .run(cleanName, cleanEmail, passHash, now);

  const userId = Number(result.lastInsertRowid);
  const { token, expires } = createSession(userId);
  setSessionCookie(res, token, expires);

  const user = { id: userId, display_name: cleanName, email: cleanEmail, created_at: now };
  res.status(201).json({ user, friends: [] });
});

router.post('/auth/login', (req, res) => {
  const db = getDb();
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const rawPass = String(password || '');

  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!row || !verifyPassword(rawPass, row.password_hash)) {
    return res.status(401).json({ error: 'Невірна електронна пошта або пароль.' });
  }

  const { token, expires } = createSession(row.id);
  setSessionCookie(res, token, expires);

  const friends = db
    .prepare(
      `SELECT u.id, u.display_name, u.email
       FROM friendships f JOIN users u ON u.id = f.friend_id
       WHERE f.user_id = ?`
    )
    .all(row.id);

  res.json({
    user: {
      id: row.id,
      display_name: row.display_name,
      email: row.email,
      created_at: row.created_at,
    },
    friends,
  });
});

router.post('/auth/logout', (req, res) => {
  destroySession(req);
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.post('/auth/friends', requireAuth, (req, res) => {
  const db = getDb();
  const friendEmail = String(req.body?.email || '').trim().toLowerCase();
  if (!friendEmail) return res.status(400).json({ error: 'Вкажіть email рибалки.' });

  const target = db.prepare('SELECT id, display_name, email FROM users WHERE email = ?').get(friendEmail);
  if (!target) return res.status(404).json({ error: 'Користувача з таким email не знайдено.' });
  if (target.id === req.user.id) return res.status(400).json({ error: 'Неможливо додати себе до списку друзів.' });

  const now = new Date().toISOString();
  db.prepare(`INSERT OR IGNORE INTO friendships (user_id, friend_id, created_at) VALUES (?, ?, ?)`).run(
    req.user.id,
    target.id,
    now
  );
  res.status(201).json({ friend: target });
});

router.delete('/auth/friends/:friendId', requireAuth, (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM friendships WHERE user_id = ? AND friend_id = ?').run(
    req.user.id,
    Number(req.params.friendId)
  );
  res.json({ removed: true });
});

// ================= REGIONS & LOCATIONS =================
router.get('/regions', (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT DISTINCT region FROM locations ORDER BY region ASC').all();
  const regions = rows.map((r) => r.region);
  if (!regions.includes('Волинська область')) regions.unshift('Волинська область');
  res.json({ regions });
});

router.get('/locations', (req, res) => {
  const db = getDb();
  const { region = 'Волинська область', waterType, beginnerOnly, q } = req.query;

  const clauses = [];
  const params = [];

  if (region && region !== 'all' && region !== 'Усі області') {
    clauses.push('region = ?');
    params.push(region);
  }
  if (waterType && waterType !== 'all') {
    clauses.push('water_type = ?');
    params.push(waterType);
  }
  if (beginnerOnly === '1' || beginnerOnly === 'true') {
    clauses.push('beginner_friendly = 1');
  }
  if (q && String(q).trim()) {
    clauses.push('(LOWER(name) LIKE ? OR LOWER(district) LIKE ? OR LOWER(summary) LIKE ?)');
    const like = `%${String(q).trim().toLowerCase()}%`;
    params.push(like, like, like);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM locations ${where} ORDER BY is_featured_volyn DESC, id ASC`)
    .all(...params);

  res.json({ locations: rows.map((r) => formatLocationRow(db, r)) });
});

router.get('/locations/:idOrSlug', (req, res) => {
  const db = getDb();
  const key = req.params.idOrSlug;
  const loc = /^\d+$/.test(key)
    ? db.prepare('SELECT * FROM locations WHERE id = ?').get(Number(key))
    : db.prepare('SELECT * FROM locations WHERE slug = ?').get(key);

  if (!loc) {
    return res.status(404).json({ error: 'Водойму не знайдено.' });
  }

  const reviews = db
    .prepare('SELECT * FROM reviews WHERE location_id = ? ORDER BY visited_at DESC, id DESC')
    .all(loc.id)
    .map((r) => ({ ...r, tags: JSON.parse(r.tags || '[]') }));

  const measurements = db
    .prepare('SELECT * FROM water_measurements WHERE location_id = ? ORDER BY measured_at DESC, id DESC LIMIT 10')
    .all(loc.id);

  const species = db
    .prepare('SELECT id, slug, name_uk, category, min_size_cm, location_slugs FROM fish_species')
    .all()
    .filter((s) => JSON.parse(s.location_slugs || '[]').includes(loc.slug))
    .map(({ location_slugs, ...rest }) => rest);

  res.json({
    location: formatLocationRow(db, loc),
    reviews,
    measurements,
    species,
  });
});

router.post('/locations', requireAuth, (req, res) => {
  const db = getDb();
  const {
    name,
    region = 'Волинська область',
    district,
    water_type = 'озеро',
    lat,
    lng,
    summary,
    access_info,
    restrictions,
    depth_min_m = 1.0,
    depth_max_m = 3.5,
    water_temp_c = 12.0,
    depth_temp_source = 'оцінка',
    current_strength = 'відсутня',
    beginner_friendly = false,
    access_fee = 'Вільний доступ',
    boat_recommended = false,
    tackle_notes,
  } = req.body || {};

  if (!name || !district || lat === undefined || lng === undefined) {
    return res.status(400).json({ error: 'Заповніть назву, район та координати водойми.' });
  }

  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) {
    return res.status(400).json({ error: 'Некоректні координати широти або довготи.' });
  }

  let slug = slugify(name);
  const exists = db.prepare('SELECT id FROM locations WHERE slug = ?').get(slug);
  if (exists) slug = `${slug}-${Date.now().toString().slice(-4)}`;

  const now = new Date().toISOString();
  const resInsert = db
    .prepare(
      `INSERT INTO locations (
        slug, name, region, district, water_type, lat, lng, summary, access_info,
        restrictions, depth_min_m, depth_max_m, water_temp_c, depth_temp_source,
        depth_temp_updated_at, current_strength, beginner_friendly, access_fee,
        boat_recommended, tackle_notes, is_featured_volyn, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      String(name).trim(),
      String(region).trim(),
      String(district).trim(),
      String(water_type).trim(),
      numLat,
      numLng,
      String(summary || `${name} (${region}). Додано учасником спільноти ${req.user.display_name}.`).trim(),
      String(access_info || 'Під’їзд та підходи до берега варто оцінити на місці з урахуванням погоди.').trim(),
      String(
        restrictions ||
          'Діють загальні правила любительського рибальства України: добова норма вилову до 3 кг, сезонні нерестові заборони та обмеження на зимувальних ямах.'
      ).trim(),
      Number(depth_min_m) || 1.0,
      Number(depth_max_m) || 3.5,
      Number(water_temp_c) || 12.0,
      depth_temp_source === 'вимір' ? 'вимір' : 'оцінка',
      now.slice(0, 10),
      current_strength,
      beginner_friendly ? 1 : 0,
      String(access_fee).trim(),
      boat_recommended ? 1 : 0,
      String(
        tackle_notes ||
          `Порада щодо снастей для типу «${water_type}» з урахуванням течії (${current_strength}).`
      ).trim(),
      region === 'Волинська область' ? 1 : 0,
      now
    );

  const created = db.prepare('SELECT * FROM locations WHERE id = ?').get(Number(resInsert.lastInsertRowid));
  res.status(201).json({ location: formatLocationRow(db, created) });
});

router.post('/locations/:id/measurements', requireAuth, (req, res) => {
  const db = getDb();
  const locationId = Number(req.params.id);
  const loc = db.prepare('SELECT * FROM locations WHERE id = ?').get(locationId);
  if (!loc) return res.status(404).json({ error: 'Водойму не знайдено.' });

  const { depth_m, water_temp_c, source_type = 'вимір', notes = '' } = req.body || {};
  const d = Number(depth_m);
  const t = Number(water_temp_c);
  if (!Number.isFinite(d) || d <= 0 || !Number.isFinite(t)) {
    return res.status(400).json({ error: 'Вкажіть коректну глибину (м) і температуру води (°C).' });
  }

  const validSource = source_type === 'вимір' ? 'вимір' : 'оцінка';
  const today = new Date().toISOString().slice(0, 10);

  db.prepare(
    `INSERT INTO water_measurements (location_id, user_id, author_name, depth_m, water_temp_c, source_type, notes, measured_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(locationId, req.user.id, req.user.display_name, d, t, validSource, String(notes).trim(), today);

  db.prepare(
    `UPDATE locations
     SET water_temp_c = ?, depth_temp_source = ?, depth_temp_updated_at = ?,
         depth_max_m = CASE WHEN ? > depth_max_m THEN ? ELSE depth_max_m END
     WHERE id = ?`
  ).run(t, validSource, today, d, d, locationId);

  const updated = db.prepare('SELECT * FROM locations WHERE id = ?').get(locationId);
  const measurements = db
    .prepare('SELECT * FROM water_measurements WHERE location_id = ? ORDER BY measured_at DESC, id DESC LIMIT 10')
    .all(locationId);

  res.status(201).json({ location: formatLocationRow(db, updated), measurements });
});

router.post('/locations/:id/reviews', requireAuth, (req, res) => {
  const db = getDb();
  const locationId = Number(req.params.id);
  const loc = db.prepare('SELECT id FROM locations WHERE id = ?').get(locationId);
  if (!loc) return res.status(404).json({ error: 'Водойму не знайдено.' });

  const { quality_rating, quantity_rating, tags = [], comment = '', visited_at } = req.body || {};

  const q = Number(quality_rating);
  const qty = Number(quantity_rating);
  if (!Number.isInteger(q) || q < 1 || q > 5 || !Number.isInteger(qty) || qty < 1 || qty > 5) {
    return res.status(400).json({ error: 'Оцінки якості та кількості вилову мають бути від 1 до 5.' });
  }
  if (!String(comment).trim()) {
    return res.status(400).json({ error: 'Додайте короткий коментар про виїзд.' });
  }

  const now = new Date().toISOString();
  const visitDate = visited_at || now.slice(0, 10);
  const safeTags = Array.isArray(tags) ? tags.slice(0, 8) : [];

  const result = db
    .prepare(
      `INSERT INTO reviews (location_id, user_id, author_name, quality_rating, quantity_rating, tags, comment, visited_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      locationId,
      req.user.id,
      req.user.display_name,
      q,
      qty,
      JSON.stringify(safeTags),
      String(comment).trim(),
      visitDate,
      now
    );

  const created = db.prepare('SELECT * FROM reviews WHERE id = ?').get(Number(result.lastInsertRowid));
  res.status(201).json({ review: { ...created, tags: safeTags } });
});

router.get('/geocode', async (req, res) => {
  const results = await searchGeocode(req.query.q);
  res.json({ results });
});

// ================= CATCHES & PRIVACY =================
router.get('/catches', (req, res) => {
  const db = getDb();
  const {
    locationId,
    species,
    bait,
    dateFrom,
    dateTo,
    scope = 'all', // 'all' | 'mine' | 'friends'
    beginnerOnly,
  } = req.query;

  const currentUserId = req.user ? req.user.id : null;
  const friendIds = getFriendIds(currentUserId);

  const clauses = [];
  const params = [];

  if (locationId && locationId !== 'all') {
    clauses.push('c.location_id = ?');
    params.push(Number(locationId));
  }
  if (species && species !== 'all') {
    clauses.push('c.species_name = ?');
    params.push(species);
  }
  if (bait && String(bait).trim()) {
    clauses.push('LOWER(c.bait) LIKE ?');
    params.push(`%${String(bait).trim().toLowerCase()}%`);
  }
  if (dateFrom) {
    clauses.push('substr(c.caught_at, 1, 10) >= ?');
    params.push(dateFrom);
  }
  if (dateTo) {
    clauses.push('substr(c.caught_at, 1, 10) <= ?');
    params.push(dateTo);
  }
  if (beginnerOnly === '1' || beginnerOnly === 'true') {
    clauses.push('l.beginner_friendly = 1');
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT c.*, l.name AS location_name, l.slug AS location_slug, l.beginner_friendly
       FROM catches c
       JOIN locations l ON l.id = c.location_id
       ${where}
       ORDER BY c.caught_at DESC, c.id DESC`
    )
    .all(...params);

  const filtered = [];
  for (const row of rows) {
    const isOwner = Boolean(currentUserId && row.user_id === currentUserId);
    const isFriend = Boolean(currentUserId && row.user_id && friendIds.has(row.user_id));

    if (scope === 'mine' && !isOwner) continue;
    if (scope === 'friends' && !isOwner && !(row.privacy === 'friends' && isFriend) && row.privacy !== 'public') {
      continue;
    }

    if (row.privacy === 'private' && !isOwner) continue;
    if (row.privacy === 'friends' && !isOwner && !isFriend) continue;

    let displayLat = row.lat;
    let displayLng = row.lng;
    let coordsMasked = false;

    if (row.privacy === 'zone' && !isOwner) {
      const masked = maskZoneCoords(row.lat, row.lng, row.id);
      displayLat = masked.lat;
      displayLng = masked.lng;
      coordsMasked = true;
    }

    filtered.push({
      ...row,
      lat: displayLat,
      lng: displayLng,
      coords_masked: coordsMasked,
      is_owner: isOwner,
      beginner_friendly: Boolean(row.beginner_friendly),
    });
  }

  res.json({ catches: filtered });
});

router.post('/catches', requireAuth, upload.single('photo'), (req, res) => {
  const db = getDb();
  const body = req.body || {};

  const locationId = Number(body.location_id);
  const loc = db.prepare('SELECT * FROM locations WHERE id = ?').get(locationId);
  if (!loc) {
    return res.status(400).json({ error: 'Оберіть водойму зі списку.' });
  }

  const speciesName = String(body.species_name || '').trim();
  const weightKg = Number(body.weight_kg);
  if (!speciesName || !Number.isFinite(weightKg) || weightKg <= 0) {
    return res.status(400).json({ error: 'Вкажіть вид риби та коректну вагу (кг).' });
  }

  const allowedPrivacy = ['public', 'zone', 'friends', 'private'];
  const privacy = allowedPrivacy.includes(body.privacy) ? body.privacy : 'public';

  const lat = Number.isFinite(Number(body.lat)) && body.lat !== '' ? Number(body.lat) : loc.lat;
  const lng = Number.isFinite(Number(body.lng)) && body.lng !== '' ? Number(body.lng) : loc.lng;

  const now = new Date().toISOString();
  const caughtAt = body.caught_at ? String(body.caught_at) : now.slice(0, 16);
  const photoUrl = req.file ? `/uploads/${req.file.filename}` : body.photo_url || null;

  const result = db
    .prepare(
      `INSERT INTO catches (
        location_id, user_id, species_name, weight_kg, length_cm, count, bait, tackle,
        lat, lng, privacy, author_name, pressure_mmhg, air_temp_c, water_temp_c,
        depth_m, wind_ms, depth_source, notes, photo_url, caught_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      locationId,
      req.user.id,
      speciesName,
      weightKg,
      body.length_cm ? Number(body.length_cm) : null,
      Math.max(1, parseInt(body.count || '1', 10)),
      String(body.bait || 'Не вказано').trim(),
      String(body.tackle || 'Вудка').trim(),
      lat,
      lng,
      privacy,
      req.user.display_name,
      Number(body.pressure_mmhg) || 749,
      Number(body.air_temp_c) || 14.0,
      body.water_temp_c ? Number(body.water_temp_c) : loc.water_temp_c,
      body.depth_m ? Number(body.depth_m) : Number(((loc.depth_min_m + loc.depth_max_m) / 2).toFixed(1)),
      Number(body.wind_ms) || 2.5,
      body.depth_source === 'вимір' ? 'вимір' : 'оцінка',
      String(body.notes || '').trim(),
      photoUrl,
      caughtAt,
      now
    );

  const created = db
    .prepare(
      `SELECT c.*, l.name AS location_name, l.slug AS location_slug
       FROM catches c JOIN locations l ON l.id = c.location_id
       WHERE c.id = ?`
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json({ catchItem: { ...created, is_owner: true, coords_masked: false } });
});

router.delete('/catches/:id', requireAuth, (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, user_id FROM catches WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Запис про улов не знайдено.' });
  if (existing.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Ви можете видаляти лише власні записи.' });
  }
  db.prepare('DELETE FROM catches WHERE id = ?').run(id);
  res.json({ deleted: true, id });
});

router.get('/catches/export', (req, res) => {
  const db = getDb();
  const format = req.query.format === 'csv' ? 'csv' : 'json';
  const currentUserId = req.user ? req.user.id : null;
  const friendIds = getFriendIds(currentUserId);

  const rawRows = db
    .prepare(
      `SELECT c.id, c.user_id, l.name AS location_name, c.species_name, c.weight_kg, c.length_cm, c.count,
              c.bait, c.tackle, c.lat, c.lng, c.privacy, c.author_name, c.pressure_mmhg,
              c.air_temp_c, c.water_temp_c, c.depth_m, c.depth_source, c.wind_ms, c.notes, c.caught_at
       FROM catches c JOIN locations l ON l.id = c.location_id
       ORDER BY c.caught_at DESC`
    )
    .all();

  const rows = rawRows.filter((r) => {
    const isOwner = Boolean(currentUserId && r.user_id === currentUserId);
    const isFriend = Boolean(currentUserId && r.user_id && friendIds.has(r.user_id));
    if (r.privacy === 'private' && !isOwner) return false;
    if (r.privacy === 'friends' && !isOwner && !isFriend) return false;
    return true;
  });

  if (format === 'csv') {
    const headers = [
      'ID', 'Водойма', 'Вид риби', 'Вага (кг)', 'Довжина (см)', 'Кількість',
      'Приманка', 'Снасть', 'Широта', 'Довгота', 'Приватність', 'Автор',
      'Тиск (мм рт. ст.)', 'Темп. повітря (°C)', 'Темп. води (°C)', 'Глибина (м)',
      'Джерело глибини', 'Вітер (м/с)', 'Примітки', 'Дата',
    ];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const lines = [headers.join(',')];
    for (const r of rows) {
      const isOwner = Boolean(currentUserId && r.user_id === currentUserId);
      const coords =
        r.privacy === 'zone' && !isOwner ? maskZoneCoords(r.lat, r.lng, r.id) : { lat: r.lat, lng: r.lng };
      lines.push(
        [
          r.id, r.location_name, r.species_name, r.weight_kg, r.length_cm, r.count,
          r.bait, r.tackle, coords.lat, coords.lng, r.privacy, r.author_name,
          r.pressure_mmhg, r.air_temp_c, r.water_temp_c, r.depth_m, r.depth_source,
          r.wind_ms, r.notes, r.caught_at,
        ]
          .map(escapeCsv)
          .join(',')
      );
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="fishers-journal-volyn.csv"');
    return res.send('\uFEFF' + lines.join('\n'));
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="fishers-journal-volyn.json"');
  return res.json({ exportedAt: new Date().toISOString(), catches: rows });
});

router.post('/catches/import', requireAuth, (req, res) => {
  const db = getDb();
  const items = Array.isArray(req.body?.catches) ? req.body.catches : [];
  if (!items.length) {
    return res.status(400).json({ error: 'Файл імпорту не містить записів у масиві catches.' });
  }

  const defaultLoc = db.prepare('SELECT id, lat, lng, water_temp_c FROM locations ORDER BY id ASC LIMIT 1').get();
  if (!defaultLoc) return res.status(400).json({ error: 'База водойм порожня.' });

  const insertStmt = db.prepare(`
    INSERT INTO catches (
      location_id, user_id, species_name, weight_kg, length_cm, count, bait, tackle,
      lat, lng, privacy, author_name, pressure_mmhg, air_temp_c, water_temp_c,
      depth_m, wind_ms, depth_source, notes, photo_url, caught_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
  `);

  let importedCount = 0;
  const now = new Date().toISOString();

  for (const item of items.slice(0, 100)) {
    if (!item.species_name || !item.weight_kg) continue;
    let locId = defaultLoc.id;
    if (item.location_name) {
      const found = db.prepare('SELECT id FROM locations WHERE name = ?').get(item.location_name);
      if (found) locId = found.id;
    } else if (item.location_id) {
      const found = db.prepare('SELECT id FROM locations WHERE id = ?').get(Number(item.location_id));
      if (found) locId = found.id;
    }

    insertStmt.run(
      locId,
      req.user.id,
      String(item.species_name),
      Number(item.weight_kg) || 0.5,
      item.length_cm ? Number(item.length_cm) : null,
      Math.max(1, parseInt(item.count || '1', 10)),
      String(item.bait || 'Не вказано'),
      String(item.tackle || 'Вудка'),
      Number(item.lat) || defaultLoc.lat,
      Number(item.lng) || defaultLoc.lng,
      ['public', 'zone', 'friends', 'private'].includes(item.privacy) ? item.privacy : 'private',
      req.user.display_name,
      Number(item.pressure_mmhg) || 749,
      Number(item.air_temp_c) || 14,
      item.water_temp_c ? Number(item.water_temp_c) : defaultLoc.water_temp_c,
      item.depth_m ? Number(item.depth_m) : 2.0,
      Number(item.wind_ms) || 2.5,
      item.depth_source === 'вимір' ? 'вимір' : 'оцінка',
      String(item.notes || ''),
      String(item.caught_at || now.slice(0, 16)),
      now
    );
    importedCount++;
  }

  res.json({ importedCount });
});

// ================= SPECIES & WEATHER ANALYTICS =================
router.get('/species', (req, res) => {
  const db = getDb();
  const { category, body_shape, has_barbels, scale_type, locationSlug, q } = req.query;

  const rows = db.prepare('SELECT * FROM fish_species ORDER BY id ASC').all();
  const list = rows
    .map((s) => ({
      ...s,
      has_barbels: Boolean(s.has_barbels),
      location_slugs: JSON.parse(s.location_slugs || '[]'),
    }))
    .filter((s) => {
      if (category && category !== 'all' && s.category !== category) return false;
      if (body_shape && body_shape !== 'all' && s.body_shape !== body_shape) return false;
      if (has_barbels === '1' && !s.has_barbels) return false;
      if (has_barbels === '0' && s.has_barbels) return false;
      if (scale_type && scale_type !== 'all' && s.scale_type !== scale_type) return false;
      if (locationSlug && locationSlug !== 'all' && !s.location_slugs.includes(locationSlug)) return false;
      if (q && String(q).trim()) {
        const needle = String(q).trim().toLowerCase();
        if (
          !s.name_uk.toLowerCase().includes(needle) &&
          !s.identifying_features.toLowerCase().includes(needle) &&
          !s.recommended_baits.toLowerCase().includes(needle)
        ) {
          return false;
        }
      }
      return true;
    });

  res.json({ species: list });
});

router.get('/weather-analytics', async (req, res) => {
  const db = getDb();
  const locationId = req.query.locationId ? Number(req.query.locationId) : null;

  const locations = db
    .prepare('SELECT * FROM locations WHERE region = ? ORDER BY id ASC')
    .all('Волинська область');

  const targetLoc =
    (locationId && db.prepare('SELECT * FROM locations WHERE id = ?').get(locationId)) ||
    locations[0] || { lat: 50.7118, lng: 25.3835 };

  const weather = await getWeatherForCoords(targetLoc.lat, targetLoc.lng);
  const recs = generateRecommendations(weather, locations);

  const catches = db
    .prepare('SELECT pressure_mmhg, weight_kg, count, species_name FROM catches ORDER BY pressure_mmhg ASC')
    .all();

  const bucketMap = new Map();
  for (let p = 735; p <= 762; p += 3) {
    const label = `${p}–${p + 2}`;
    bucketMap.set(label, { label, minP: p, maxP: p + 2, totalWeightKg: 0, totalCount: 0, sessions: 0 });
  }

  for (const c of catches) {
    const p = Number(c.pressure_mmhg) || 749;
    let placed = false;
    for (const bucket of bucketMap.values()) {
      if (p >= bucket.minP && p <= bucket.maxP) {
        bucket.totalWeightKg = Number((bucket.totalWeightKg + Number(c.weight_kg || 0)).toFixed(2));
        bucket.totalCount += Number(c.count || 1);
        bucket.sessions += 1;
        placed = true;
        break;
      }
    }
    if (!placed) {
      const first = p < 735 ? Array.from(bucketMap.values())[0] : Array.from(bucketMap.values()).at(-1);
      first.totalWeightKg = Number((first.totalWeightKg + Number(c.weight_kg || 0)).toFixed(2));
      first.totalCount += Number(c.count || 1);
      first.sessions += 1;
    }
  }

  const pressureBuckets = Array.from(bucketMap.values()).map((b) => ({
    ...b,
    avgWeightKg: b.sessions > 0 ? Number((b.totalWeightKg / b.sessions).toFixed(2)) : 0,
  }));

  res.json({
    weather,
    recommendations: recs,
    pressureBuckets,
    totalCatchesAnalyzed: catches.length,
  });
});

module.exports = router;
