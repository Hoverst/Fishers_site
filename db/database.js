const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DB_DIR = process.env.DB_DIR || path.join(__dirname, '..', 'data');
const DB_PATH = process.env.DB_PATH || path.join(DB_DIR, 'fishers.sqlite');

let dbInstance = null;

function getDb() {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  dbInstance = new DatabaseSync(DB_PATH);
  dbInstance.exec('PRAGMA journal_mode = WAL;');
  dbInstance.exec('PRAGMA foreign_keys = ON;');

  initSchema(dbInstance);
  return dbInstance;
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      display_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS friendships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      friend_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, friend_id)
    );

    CREATE TABLE IF NOT EXISTS locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT 'Волинська область',
      district TEXT NOT NULL,
      water_type TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      summary TEXT NOT NULL,
      access_info TEXT NOT NULL,
      restrictions TEXT NOT NULL,
      depth_min_m REAL NOT NULL,
      depth_max_m REAL NOT NULL,
      water_temp_c REAL NOT NULL,
      depth_temp_source TEXT NOT NULL DEFAULT 'оцінка',
      depth_temp_updated_at TEXT NOT NULL,
      current_strength TEXT NOT NULL DEFAULT 'слабка',
      beginner_friendly INTEGER NOT NULL DEFAULT 0,
      access_fee TEXT NOT NULL DEFAULT 'Вільний доступ',
      boat_recommended INTEGER NOT NULL DEFAULT 0,
      tackle_notes TEXT NOT NULL,
      is_featured_volyn INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS water_measurements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      depth_m REAL NOT NULL,
      water_temp_c REAL NOT NULL,
      source_type TEXT NOT NULL,
      notes TEXT,
      measured_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      quality_rating INTEGER NOT NULL CHECK(quality_rating BETWEEN 1 AND 5),
      quantity_rating INTEGER NOT NULL CHECK(quantity_rating BETWEEN 1 AND 5),
      tags TEXT NOT NULL DEFAULT '[]',
      comment TEXT NOT NULL,
      visited_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS fish_species (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name_uk TEXT NOT NULL,
      latin_name TEXT NOT NULL,
      category TEXT NOT NULL,
      min_size_cm INTEGER NOT NULL DEFAULT 0,
      daily_note TEXT NOT NULL,
      body_shape TEXT NOT NULL,
      has_barbels INTEGER NOT NULL DEFAULT 0,
      scale_type TEXT NOT NULL,
      identifying_features TEXT NOT NULL,
      best_season TEXT NOT NULL,
      preferred_depth TEXT NOT NULL,
      recommended_baits TEXT NOT NULL,
      recommended_tackle TEXT NOT NULL,
      location_slugs TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS catches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      species_name TEXT NOT NULL,
      weight_kg REAL NOT NULL,
      length_cm REAL,
      count INTEGER NOT NULL DEFAULT 1,
      bait TEXT NOT NULL,
      tackle TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      privacy TEXT NOT NULL DEFAULT 'public',
      author_name TEXT NOT NULL,
      pressure_mmhg INTEGER NOT NULL,
      air_temp_c REAL NOT NULL,
      water_temp_c REAL,
      depth_m REAL,
      wind_ms REAL NOT NULL DEFAULT 2.0,
      depth_source TEXT NOT NULL DEFAULT 'оцінка',
      notes TEXT,
      photo_url TEXT,
      caught_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

module.exports = { getDb, DB_PATH };
