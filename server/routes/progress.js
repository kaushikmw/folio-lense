import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { db } from '../db/index.js';
import { snapshots, holdings } from '../db/schema.js';
import { eq, and, desc, lt } from 'drizzle-orm';

const router = Router();

// ─── GET /api/progress/:snapshotId ────────────────────────────────────────
router.get('/:snapshotId', authenticate, async (req, res) => {
  try {
    const snapshotId = parseInt(req.params.snapshotId, 10);
    if (isNaN(snapshotId)) {
      return res.status(400).json({ success: false, data: null, error: 'Invalid snapshot ID.' });
    }

    // 1. Fetch current snapshot & verify ownership
    const [currentSnapshot] = await db
      .select()
      .from(snapshots)
      .where(and(eq(snapshots.id, snapshotId), eq(snapshots.userId, req.user.id)))
      .limit(1);

    if (!currentSnapshot) {
      return res.status(404).json({ success: false, data: null, error: 'Snapshot not found.' });
    }

    // 2. Find previous snapshot
    let previousSnapshot = null;

    if (currentSnapshot.reportDate) {
      const [prev] = await db
        .select()
        .from(snapshots)
        .where(
          and(
            eq(snapshots.userId, req.user.id),
            lt(snapshots.reportDate, currentSnapshot.reportDate)
          )
        )
        .orderBy(desc(snapshots.reportDate))
        .limit(1);
      previousSnapshot = prev || null;
    } else {
      // Fallback: use uploadTimestamp
      const [prev] = await db
        .select()
        .from(snapshots)
        .where(
          and(
            eq(snapshots.userId, req.user.id),
            lt(snapshots.uploadTimestamp, currentSnapshot.uploadTimestamp)
          )
        )
        .orderBy(desc(snapshots.uploadTimestamp))
        .limit(1);
      previousSnapshot = prev || null;
    }

    // 3. Fetch holdings for current snapshot
    const currentHoldings = await db
      .select()
      .from(holdings)
      .where(eq(holdings.snapshotId, currentSnapshot.id));

    // 4. Fetch holdings for previous snapshot (if any)
    let previousHoldings = [];
    if (previousSnapshot) {
      previousHoldings = await db
        .select()
        .from(holdings)
        .where(eq(holdings.snapshotId, previousSnapshot.id));
    }

    const hasComparison = !!previousSnapshot;

    // ── Helper: parse numeric fields ──────────────────────────────
    const pf = (v) => parseFloat(v) || 0;

    // ── 5a. Portfolio Summary ─────────────────────────────────────
    let currentTotalValue = 0;
    let currentTotalCost = 0;
    for (const h of currentHoldings) {
      currentTotalValue += pf(h.marketValue);
      currentTotalCost += pf(h.costValue);
    }

    let previousTotalValue = 0;
    let previousTotalCost = 0;
    for (const h of previousHoldings) {
      previousTotalValue += pf(h.marketValue);
      previousTotalCost += pf(h.costValue);
    }

    const valueChange = currentTotalValue - previousTotalValue;
    const valueChangePct = previousTotalValue !== 0
      ? (valueChange / previousTotalValue) * 100
      : 0;
    const newInvestment = currentTotalCost - previousTotalCost;
    const currentTotalGain = currentTotalValue - currentTotalCost;
    const previousTotalGain = previousTotalValue - previousTotalCost;
    const gainChange = currentTotalGain - previousTotalGain;

    const portfolioSummary = {
      currentTotalValue,
      previousTotalValue,
      valueChange,
      valueChangePct,
      currentTotalCost,
      previousTotalCost,
      newInvestment,
      currentTotalGain,
      previousTotalGain,
      gainChange,
    };

    // ── 5b. Holding Changes ───────────────────────────────────────
    // Build maps keyed by folioNumber|isin
    const compositeKey = (h) => `${h.folioNumber || ''}|${h.isin || ''}`;

    const currentMap = new Map();
    for (const h of currentHoldings) {
      currentMap.set(compositeKey(h), h);
    }

    const previousMap = new Map();
    for (const h of previousHoldings) {
      previousMap.set(compositeKey(h), h);
    }

    const allKeys = new Set([...currentMap.keys(), ...previousMap.keys()]);
    const holdingChanges = [];

    for (const key of allKeys) {
      const cur = currentMap.get(key);
      const prev = previousMap.get(key);

      let status;
      if (cur && prev) {
        status = 'continued';
      } else if (cur && !prev) {
        status = 'new';
      } else {
        status = 'exited';
      }

      let entry;

      if (status === 'continued') {
        const previousUnits = pf(prev.closingUnits);
        const currentUnits = pf(cur.closingUnits);
        const previousValue = pf(prev.marketValue);
        const currentValue = pf(cur.marketValue);
        const previousCost = pf(prev.costValue);
        const currentCost = pf(cur.costValue);
        const vChange = currentValue - previousValue;
        const vChangePct = previousValue !== 0 ? (vChange / previousValue) * 100 : 0;

        entry = {
          status,
          folioNumber: cur.folioNumber,
          isin: cur.isin,
          schemeName: cur.schemeName,
          amcName: cur.amcName,
          schemeType: cur.schemeType,
          previousUnits,
          currentUnits,
          unitsChange: currentUnits - previousUnits,
          previousValue,
          currentValue,
          valueChange: vChange,
          valueChangePct: vChangePct,
          previousCost,
          currentCost,
          costChange: currentCost - previousCost,
        };
      } else if (status === 'new') {
        const currentUnits = pf(cur.closingUnits);
        const currentValue = pf(cur.marketValue);
        const currentCost = pf(cur.costValue);

        entry = {
          status,
          folioNumber: cur.folioNumber,
          isin: cur.isin,
          schemeName: cur.schemeName,
          amcName: cur.amcName,
          schemeType: cur.schemeType,
          previousUnits: null,
          currentUnits,
          unitsChange: null,
          previousValue: null,
          currentValue,
          valueChange: null,
          valueChangePct: null,
          previousCost: null,
          currentCost,
          costChange: null,
        };
      } else {
        // exited
        const previousUnits = pf(prev.closingUnits);
        const previousValue = pf(prev.marketValue);
        const previousCost = pf(prev.costValue);

        entry = {
          status,
          folioNumber: prev.folioNumber,
          isin: prev.isin,
          schemeName: prev.schemeName,
          amcName: prev.amcName,
          schemeType: prev.schemeType,
          previousUnits,
          currentUnits: 0,
          unitsChange: 0 - previousUnits,
          previousValue,
          currentValue: 0,
          valueChange: 0 - previousValue,
          valueChangePct: previousValue !== 0 ? (-previousValue / previousValue) * 100 : 0,
          previousCost,
          currentCost: 0,
          costChange: 0 - previousCost,
        };
      }

      holdingChanges.push(entry);
    }

    // Sort: continued first (by abs(valueChange) DESC), then new, then exited
    const statusOrder = { continued: 0, new: 1, exited: 2 };
    holdingChanges.sort((a, b) => {
      if (statusOrder[a.status] !== statusOrder[b.status]) {
        return statusOrder[a.status] - statusOrder[b.status];
      }
      // Within same status group, sort by abs(valueChange) DESC
      const aVal = Math.abs(a.valueChange ?? 0);
      const bVal = Math.abs(b.valueChange ?? 0);
      return bVal - aVal;
    });

    // ── 5c. Scheme Type Changes ───────────────────────────────────
    const schemeTypeList = ['equity', 'debt', 'hybrid', 'other'];

    const sumByType = (holdingsList) => {
      const map = { equity: 0, debt: 0, hybrid: 0, other: 0 };
      for (const h of holdingsList) {
        let type = (h.schemeType || '').toLowerCase().trim();
        if (!schemeTypeList.includes(type)) type = 'other';
        map[type] += pf(h.marketValue);
      }
      return map;
    };

    const currentByType = sumByType(currentHoldings);
    const previousByType = sumByType(previousHoldings);

    const schemeTypeChanges = schemeTypeList.map((type) => {
      const previousValue = previousByType[type];
      const currentValue = currentByType[type];
      const change = currentValue - previousValue;
      const changePct = previousValue !== 0 ? (change / previousValue) * 100 : 0;
      return { type, previousValue, currentValue, change, changePct };
    });

    // ── 5d. Days Elapsed ──────────────────────────────────────────
    let daysElapsed = null;
    if (
      previousSnapshot &&
      currentSnapshot.reportDate &&
      previousSnapshot.reportDate
    ) {
      const curDate = new Date(currentSnapshot.reportDate);
      const prevDate = new Date(previousSnapshot.reportDate);
      daysElapsed = Math.round((curDate - prevDate) / (1000 * 60 * 60 * 24));
    }

    // ── 6. Response ───────────────────────────────────────────────
    return res.json({
      success: true,
      data: {
        currentSnapshot: {
          id: currentSnapshot.id,
          reportDate: currentSnapshot.reportDate,
          investorName: currentSnapshot.investorName,
        },
        previousSnapshot: previousSnapshot
          ? { id: previousSnapshot.id, reportDate: previousSnapshot.reportDate }
          : null,
        daysElapsed,
        hasComparison,
        portfolioSummary,
        holdingChanges,
        schemeTypeChanges,
      },
      error: null,
    });
  } catch (err) {
    console.error('[PROGRESS] Error:', err);
    return res.status(500).json({ success: false, data: null, error: 'Internal server error.' });
  }
});

export default router;
