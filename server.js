const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const { seedIfEmpty } = require('./db/seed');
const { authMiddleware } = require('./services/authService');
const apiRouter = require('./routes/api');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(__dirname, 'uploads');

app.set('trust proxy', 1);

// Initialize database and seed Volyn locations if empty
seedIfEmpty();

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/api', authMiddleware, apiRouter);

const PUBLIC_DIR = path.join(__dirname, 'public');
app.use(express.static(PUBLIC_DIR));

app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.use((err, _req, res, _next) => {
  const status = err.status || 400;
  res.status(status).json({ error: err.message || 'Внутрішня помилка сервера.' });
});

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Fishers Volyn server running on http://0.0.0.0:${PORT}`);
  });
}

module.exports = app;
