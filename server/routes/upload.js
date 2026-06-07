/**
 * upload.js  —  routes for CAS PDF upload and snapshot listing
 *
 * POST /api/upload      – upload & parse a password-protected CAS PDF
 * GET  /api/snapshots   – list all snapshots for the authenticated user
 */

import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { authenticate } from '../middleware/auth.js';
import { parseCasPdf } from '../services/pdfParserService.js';
import { ingestParsedData } from '../services/dbIngestionService.js';
import { db } from '../db/index.js';
import { snapshots, holdings } from '../db/schema.js';
import { eq, and, desc } from 'drizzle-orm';

const router = Router();

// ─── Resolve __dirname for ESM ───────────────────────────────────
const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '..', 'uploads');

// Ensure the uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// ─── Multer configuration ────────────────────────────────────────

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ts = Date.now();
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${ts}-${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype === 'application/pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed.'), false);
    }
  },
});

// ─── Helper: delete temp file silently ───────────────────────────
function cleanupFile(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log('[UPLOAD] Temp file deleted:', filePath);
    }
  } catch { /* ignore */ }
}

// ─── POST /api/upload ────────────────────────────────────────────

router.post(
  '/upload',
  authenticate,
  // Wrap multer so we can catch its errors (file-too-large, wrong type)
  (req, res, next) => {
    upload.single('pdfFile')(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        const msg =
          err.code === 'LIMIT_FILE_SIZE'
            ? 'File size exceeds the 20 MB limit.'
            : err.message;
        return res.status(400).json({ success: false, data: null, error: msg });
      }
      if (err) {
        return res.status(400).json({ success: false, data: null, error: err.message });
      }
      next();
    });
  },
  async (req, res) => {
    const filePath = req.file?.path;

    try {
      // --- Validate inputs ---
      if (!req.file) {
        return res
          .status(400)
          .json({ success: false, data: null, error: 'No PDF file provided.' });
      }

      const { pdfPassword } = req.body;
      if (!pdfPassword) {
        cleanupFile(filePath);
        return res
          .status(400)
          .json({ success: false, data: null, error: 'PDF password is required.' });
      }


      const parsedData = await parseCasPdf(filePath, pdfPassword);

      // --- Persist to database ---
      const result = await ingestParsedData(
        req.user.id,
        req.file.originalname,
        parsedData,
      );

      // --- Cleanup temp file ---
      cleanupFile(filePath);

      return res.status(201).json({ success: true, data: result, error: null });
    } catch (err) {
      cleanupFile(filePath);

      if (err.message === 'INCORRECT_PASSWORD') {
        return res
          .status(400)
          .json({ success: false, data: null, error: 'Incorrect PDF password.' });
      }

      if (err.message === 'PARSE_FAILED' || err.message === 'PDF_PARSE_FAILED') {
        return res.status(422).json({
          success: false,
          data: null,
          error:
            'Could not parse CAS format. Ensure this is a KFintech/CAMS Combined Account Summary.',
        });
      }

      console.error('[UPLOAD] Unexpected error:', err);
      return res
        .status(500)
        .json({ success: false, data: null, error: 'Internal server error.' });
    }
  },
);

// ─── GET /api/snapshots ──────────────────────────────────────────

router.get('/snapshots', authenticate, async (_req, res) => {
  try {
    const userSnapshots = await db
      .select()
      .from(snapshots)
      .where(eq(snapshots.userId, _req.user.id))
      .orderBy(desc(snapshots.uploadTimestamp));

    return res.json({
      success: true,
      data: userSnapshots.map((s) => ({
        id:               s.id,
        filename:         s.filename,
        reportDate:       s.reportDate,
        uploadTimestamp:  s.uploadTimestamp,
        investorName:     s.investorName,
        investorEmail:    s.investorEmail,
        totalFolios:      s.totalFolios,
        totalMarketValue: s.totalMarketValue,
      })),
      error: null,
    });
  } catch (err) {
    console.error('[SNAPSHOTS] Error:', err);
    return res
      .status(500)
      .json({ success: false, data: null, error: 'Internal server error.' });
  }
});

// ─── GET /api/snapshots/export-all ────────────────────────────────────────
router.get('/snapshots/export-all', authenticate, async (req, res) => {
  try {
    const userSnapshots = await db
      .select()
      .from(snapshots)
      .where(eq(snapshots.userId, req.user.id))
      .orderBy(desc(snapshots.reportDate));

    const result = [];

    for (const snap of userSnapshots) {
      const rows = await db
        .select()
        .from(holdings)
        .where(eq(holdings.snapshotId, snap.id))
        .orderBy(desc(holdings.marketValue));

      const formattedHoldings = rows.map((h) => {
        const closingUnits = parseFloat(h.closingUnits) || 0;
        const navPrice = parseFloat(h.navPrice) || 0;
        const marketValue = parseFloat(h.marketValue) || 0;
        const costValue = parseFloat(h.costValue) || 0;
        const gain = marketValue - costValue;
        const gainPct = costValue > 0 ? (gain / costValue) * 100 : 0;

        return {
          folioNumber: h.folioNumber,
          isin: h.isin,
          schemeName: h.schemeName,
          amcName: h.amcName,
          schemeType: (h.schemeType || 'other').toLowerCase().trim(),
          registrar: h.registrar,
          closingUnits,
          navPrice,
          navDate: h.navDate,
          marketValue,
          costValue,
          gain,
          gainPct,
        };
      });

      const totalMarketValue = parseFloat(snap.totalMarketValue) || 0;
      let totalCostValue = 0;
      formattedHoldings.forEach((h) => {
        totalCostValue += h.costValue;
      });
      const totalGain = totalMarketValue - totalCostValue;
      const totalGainPct = totalCostValue > 0 ? (totalGain / totalCostValue) * 100 : 0;

      result.push({
        snapshot: {
          id: snap.id,
          filename: snap.filename,
          reportDate: snap.reportDate,
          uploadTimestamp: snap.uploadTimestamp.toISOString(),
          investorName: snap.investorName,
          investorEmail: snap.investorEmail,
          totalFolios: snap.totalFolios,
        },
        summary: {
          totalMarketValue,
          totalCostValue,
          totalGain,
          totalGainPct,
          holdingsCount: formattedHoldings.length,
        },
        holdings: formattedHoldings,
      });
    }

    const dateStr = new Date().toISOString().split('T')[0];
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="foliolens-all-snapshots-${dateStr}.json"`);
    return res.send(JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('[SNAPSHOTS EXPORT ALL] Error:', err);
    return res.status(500).json({ success: false, data: null, error: 'Internal server error.' });
  }
});

// ─── DELETE /api/snapshots/:snapshotId ────────────────────────────────────
router.delete('/snapshots/:snapshotId', authenticate, async (req, res) => {
  try {
    const snapshotId = parseInt(req.params.snapshotId, 10);
    if (isNaN(snapshotId)) {
      return res.status(400).json({ success: false, data: null, error: 'Invalid snapshot ID.' });
    }

    // Verify snapshot belongs to req.user.id
    const [snapshot] = await db
      .select()
      .from(snapshots)
      .where(and(eq(snapshots.id, snapshotId), eq(snapshots.userId, req.user.id)))
      .limit(1);

    if (!snapshot) {
      return res.status(404).json({ success: false, data: null, error: 'Snapshot not found.' });
    }

    // Delete associated holdings first (to prevent foreign key violations)
    await db
      .delete(holdings)
      .where(eq(holdings.snapshotId, snapshotId));

    // Delete the snapshot itself
    await db
      .delete(snapshots)
      .where(eq(snapshots.id, snapshotId));

    console.log(`[DELETE SNAPSHOT] Deleted snapshot #${snapshotId} and all its holdings`);

    return res.json({
      success: true,
      data: { message: 'Snapshot and all its holdings deleted successfully.' },
      error: null,
    });
  } catch (err) {
    console.error('[DELETE SNAPSHOT] Error:', err);
    return res.status(500).json({ success: false, data: null, error: 'Internal server error.' });
  }
});

export default router;
