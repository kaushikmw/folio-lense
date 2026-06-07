import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { db } from '../db/index.js';
import { snapshots, holdings } from '../db/schema.js';
import { eq, and, asc } from 'drizzle-orm';

const router = Router();

// ─── GET /api/analytics/timeline ──────────────────────────────────────────
router.get('/timeline', authenticate, async (req, res) => {
  try {
    // Fetch all snapshots for user ordered by report date ASC
    const userSnapshots = await db
      .select()
      .from(snapshots)
      .where(eq(snapshots.userId, req.user.id))
      .orderBy(asc(snapshots.reportDate));

    const timeline = [];

    for (const snap of userSnapshots) {
      // Fetch holdings to calculate total cost value
      const rows = await db
        .select()
        .from(holdings)
        .where(eq(holdings.snapshotId, snap.id));

      let totalMarketValue = parseFloat(snap.totalMarketValue) || 0;
      let totalCostValue = 0;
      const holdingsCount = rows.length;

      // In case totalMarketValue in snapshot table is not populated/fallback
      let computedMarketValue = 0;

      for (const row of rows) {
        computedMarketValue += parseFloat(row.marketValue) || 0;
        totalCostValue += parseFloat(row.costValue) || 0;
      }

      if (totalMarketValue === 0) {
        totalMarketValue = computedMarketValue;
      }

      const totalGain = totalMarketValue - totalCostValue;

      timeline.push({
        snapshotId: snap.id,
        reportDate: snap.reportDate,
        totalMarketValue,
        totalCostValue,
        totalGain,
        holdingsCount,
      });
    }

    return res.json({
      success: true,
      data: timeline,
      error: null,
    });
  } catch (err) {
    console.error('[ANALYTICS TIMELINE] Error:', err);
    return res.status(500).json({ success: false, data: null, error: 'Internal server error.' });
  }
});

export default router;
