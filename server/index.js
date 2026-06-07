import 'dotenv/config';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'foliolens-dev-secret-key-987654321';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './db/index.js';
import authRoutes from './routes/auth.js';
import uploadRoutes from './routes/upload.js';
import reportRoutes from './routes/report.js';
import progressRoutes from './routes/progress.js';
import analyticsRoutes from './routes/analytics.js';
import { authenticate } from './middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// CORS configuration (allow process.env.CLIENT_URL and http://localhost:5173)
const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:5173'
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  }
}));

app.use(express.json());

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api', uploadRoutes);
app.use('/api/report', reportRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/analytics', analyticsRoutes);

// Protected routes placeholder
app.get('/api/me', authenticate, (req, res) => {
  res.json({ success: true, data: { user: req.user }, error: null });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok', timestamp: new Date().toISOString() }, error: null });
});

// Express static file serving for client build (production fallback)
app.use(express.static(path.join(__dirname, '../client/dist')));

// Express SPA fallback routing
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '../client/dist/index.html'));
  } else {
    res.status(404).json({ success: false, data: null, error: 'API endpoint not found.' });
  }
});

// Database table creation (auto-migration on startup)
async function initDatabase() {
  try {
    if (!pool) {
      console.log('⚠️  Running in Mock/Demo Mode. Skipping database table initialization.');
      return;
    }
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255),
        display_name VARCHAR(255),
        google_id VARCHAR(255) UNIQUE,
        avatar_url VARCHAR(512),
        created_at TIMESTAMP DEFAULT NOW() NOT NULL
      );

      CREATE TABLE IF NOT EXISTS snapshots (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id),
        filename VARCHAR(512),
        report_date DATE,
        upload_timestamp TIMESTAMP DEFAULT NOW() NOT NULL,
        investor_name VARCHAR(255),
        investor_email VARCHAR(255),
        total_folios INTEGER,
        total_market_value NUMERIC(20, 4)
      );

      CREATE TABLE IF NOT EXISTS holdings (
        id SERIAL PRIMARY KEY,
        snapshot_id INTEGER NOT NULL REFERENCES snapshots(id),
        folio_number VARCHAR(100),
        isin VARCHAR(20),
        scheme_name VARCHAR(512),
        scheme_name_raw VARCHAR(512),
        amc_name VARCHAR(255),
        scheme_type VARCHAR(50),
        registrar VARCHAR(50),
        cost_value NUMERIC(18, 4),
        closing_units NUMERIC(18, 4),
        nav_date DATE,
        nav_price NUMERIC(18, 4),
        market_value NUMERIC(18, 4)
      );
    `);
    console.log('✅ Database tables initialized');

    // Add column if upgrading an existing DB (idempotent)
    await pool.query(`
      ALTER TABLE snapshots ADD COLUMN IF NOT EXISTS total_market_value NUMERIC(20, 4);
    `);
    await pool.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name VARCHAR(255);
    `);
  } catch (err) {
    console.error('❌ Database initialization failed:', err.message);
    console.log('⚠️  Server starting without database — set DATABASE_URL to connect');
  }
}

// Start server
async function start() {
  await initDatabase();
  app.listen(PORT, () => {
    console.log(`🚀 FolioLens API running on http://localhost:${PORT}`);
  });
}

start();
