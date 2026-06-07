import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { db } from '../db/index.js';
import { snapshots, holdings } from '../db/schema.js';
import { eq, and, desc } from 'drizzle-orm';

const router = Router();

// ─── GET /api/report/:snapshotId/summary ──────────────────────────────────
router.get('/:snapshotId/summary', authenticate, async (req, res) => {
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

    // Retrieve all holdings for the snapshot
    const rows = await db
      .select()
      .from(holdings)
      .where(eq(holdings.snapshotId, snapshotId));

    let totalMarketValue = 0;
    let totalCostValue = 0;
    const holdingsCount = rows.length;

    // Initialize aggregations by schemeType
    const schemeTypes = {
      equity: { type: 'equity', marketValue: 0, costValue: 0, count: 0 },
      debt: { type: 'debt', marketValue: 0, costValue: 0, count: 0 },
      hybrid: { type: 'hybrid', marketValue: 0, costValue: 0, count: 0 },
      other: { type: 'other', marketValue: 0, costValue: 0, count: 0 },
    };

    // Initialize aggregations by registrar
    const registrars = {
      CAMS: { registrar: 'CAMS', marketValue: 0, count: 0 },
      KFINTECH: { registrar: 'KFINTECH', marketValue: 0, count: 0 },
    };

    for (const row of rows) {
      const mv = parseFloat(row.marketValue) || 0;
      const cv = parseFloat(row.costValue) || 0;

      totalMarketValue += mv;
      totalCostValue += cv;

      // Group schemeType (lowercase, fallback to other)
      let type = (row.schemeType || '').toLowerCase().trim();
      if (!['equity', 'debt', 'hybrid', 'other'].includes(type)) {
        type = 'other';
      }
      schemeTypes[type].marketValue += mv;
      schemeTypes[type].costValue += cv;
      schemeTypes[type].count += 1;

      // Group registrar (uppercase match)
      const reg = (row.registrar || '').toUpperCase().trim();
      if (reg === 'CAMS') {
        registrars.CAMS.marketValue += mv;
        registrars.CAMS.count += 1;
      } else if (reg === 'KFINTECH') {
        registrars.KFINTECH.marketValue += mv;
        registrars.KFINTECH.count += 1;
      }
    }

    const totalGain = totalMarketValue - totalCostValue;
    const totalGainPct = totalCostValue > 0 ? (totalGain / totalCostValue) * 100 : 0;

    const summary = {
      snapshotId,
      reportDate: snapshot.reportDate,
      investorName: snapshot.investorName,
      totalMarketValue,
      totalCostValue,
      totalGain,
      totalGainPct,
      holdingsCount,
      bySchemeType: Object.values(schemeTypes),
      byRegistrar: Object.values(registrars),
    };

    return res.json({
      success: true,
      data: summary,
      error: null,
    });
  } catch (err) {
    console.error('[REPORT SUMMARY] Error:', err);
    return res.status(500).json({ success: false, data: null, error: 'Internal server error.' });
  }
});

// ─── GET /api/report/:snapshotId/holdings ─────────────────────────────────
router.get('/:snapshotId/holdings', authenticate, async (req, res) => {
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

    // Fetch holdings sorted by marketValue DESC
    const rows = await db
      .select()
      .from(holdings)
      .where(eq(holdings.snapshotId, snapshotId))
      .orderBy(desc(holdings.marketValue));

    const result = rows.map((h) => {
      const closingUnits = parseFloat(h.closingUnits) || 0;
      const navPrice = parseFloat(h.navPrice) || 0;
      const marketValue = parseFloat(h.marketValue) || 0;
      const costValue = parseFloat(h.costValue) || 0;
      const gain = marketValue - costValue;
      const gainPct = costValue > 0 ? (gain / costValue) * 100 : 0;

      return {
        id: h.id,
        folioNumber: h.folioNumber,
        isin: h.isin,
        schemeName: h.schemeName,
        amcName: h.amcName,
        schemeType: h.schemeType,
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

    return res.json({
      success: true,
      data: result,
      error: null,
    });
  } catch (err) {
    console.error('[REPORT HOLDINGS] Error:', err);
    return res.status(500).json({ success: false, data: null, error: 'Internal server error.' });
  }
});

// ─── GET /api/report/:snapshotId/export ───────────────────────────────────
router.get('/:snapshotId/export', authenticate, async (req, res) => {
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

    // Fetch holdings
    const rows = await db
      .select()
      .from(holdings)
      .where(eq(holdings.snapshotId, snapshotId))
      .orderBy(desc(holdings.marketValue));

    let totalMarketValue = 0;
    let totalCostValue = 0;
    const holdingsCount = rows.length;

    // Grouping for asset allocation
    const allocationMap = {
      equity: 0,
      debt: 0,
      hybrid: 0,
      other: 0,
    };

    const formattedHoldings = rows.map((h) => {
      const closingUnits = parseFloat(h.closingUnits) || 0;
      const navPrice = parseFloat(h.navPrice) || 0;
      const marketValue = parseFloat(h.marketValue) || 0;
      const costValue = parseFloat(h.costValue) || 0;
      const gain = marketValue - costValue;
      const gainPct = costValue > 0 ? (gain / costValue) * 100 : 0;

      totalMarketValue += marketValue;
      totalCostValue += costValue;

      let type = (h.schemeType || '').toLowerCase().trim();
      if (!['equity', 'debt', 'hybrid', 'other'].includes(type)) {
        type = 'other';
      }
      allocationMap[type] += marketValue;

      return {
        folioNumber: h.folioNumber,
        isin: h.isin,
        schemeName: h.schemeName,
        amcName: h.amcName,
        schemeType: type,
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

    const totalGain = totalMarketValue - totalCostValue;
    const totalGainPct = totalCostValue > 0 ? (totalGain / totalCostValue) * 100 : 0;

    const allocationByType = Object.entries(allocationMap)
      .filter(([_, val]) => val > 0)
      .map(([type, mv]) => ({
        type,
        marketValue: mv,
        percentage: totalMarketValue > 0 ? (mv / totalMarketValue) * 100 : 0,
      }));

    const exportData = {
      exportedAt: new Date().toISOString(),
      app: 'FolioLens',
      snapshot: {
        id: snapshot.id,
        reportDate: snapshot.reportDate,
        investorName: snapshot.investorName,
        investorEmail: snapshot.investorEmail,
        uploadTimestamp: snapshot.uploadTimestamp.toISOString(),
      },
      summary: {
        totalMarketValue,
        totalCostValue,
        totalGain,
        totalGainPct,
        holdingsCount,
      },
      holdings: formattedHoldings,
      allocationByType,
    };

    const dateStr = snapshot.reportDate || new Date().toISOString().split('T')[0];
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="foliolens-${dateStr}.json"`);
    return res.send(JSON.stringify(exportData, null, 2));
  } catch (err) {
    console.error('[REPORT EXPORT] Error:', err);
    return res.status(500).json({ success: false, data: null, error: 'Internal server error.' });
  }
});

// ─── POST /api/report/:snapshotId/update-nav ──────────────────────────────
router.post('/:snapshotId/update-nav', authenticate, async (req, res) => {
  try {
    const snapshotId = parseInt(req.params.snapshotId, 10);
    if (isNaN(snapshotId)) {
      return res.status(400).json({ success: false, data: null, error: 'Invalid snapshot ID.' });
    }

    // 1. Fetch current snapshot & verify ownership
    const [sourceSnapshot] = await db
      .select()
      .from(snapshots)
      .where(and(eq(snapshots.id, snapshotId), eq(snapshots.userId, req.user.id)))
      .limit(1);

    if (!sourceSnapshot) {
      return res.status(404).json({ success: false, data: null, error: 'Snapshot not found.' });
    }

    // 2. Fetch all holdings for this snapshot
    const oldHoldings = await db
      .select()
      .from(holdings)
      .where(eq(holdings.snapshotId, snapshotId));

    if (oldHoldings.length === 0) {
      return res.status(400).json({ success: false, data: null, error: 'No holdings found in the source snapshot to update.' });
    }

    // 3. Fetch latest NAVs from public API for unique ISINs
    const uniqueIsins = [...new Set(oldHoldings.map((h) => h.isin).filter(Boolean))];
    const navMap = new Map();

    await Promise.all(
      uniqueIsins.map(async (isin) => {
        try {
          // Fetch from CapNemo's public API
          const response = await fetch(`https://mf.captnemo.in/nav/${isin}`);
          if (response.ok) {
            const data = await response.json();
            if (data && data.nav !== undefined) {
              navMap.set(isin, {
                navPrice: parseFloat(data.nav),
                navDate: data.date || new Date().toISOString().split('T')[0],
              });
              console.log(`[UPDATE NAV] Fetched NAV for ${isin}: ${data.nav} as of ${data.date}`);
            }
          } else {
            console.warn(`[UPDATE NAV] API returned non-OK status for ISIN ${isin}: ${response.status}`);
          }
        } catch (err) {
          console.warn(`[UPDATE NAV] Error fetching NAV for ISIN ${isin}:`, err.message);
        }
      })
    );

    // 4. Map old holdings to new holdings with updated NAV and calculated marketValue
    const newHoldingsList = oldHoldings.map((h) => {
      const closingUnits = parseFloat(h.closingUnits) || 0;
      const costValue = parseFloat(h.costValue) || 0;
      
      let navPrice = parseFloat(h.navPrice) || 0;
      let navDate = h.navDate;
      
      const latest = navMap.get(h.isin);
      if (latest) {
        navPrice = latest.navPrice;
        navDate = latest.navDate;
      }
      
      const marketValue = closingUnits * navPrice;

      return {
        folioNumber: h.folioNumber,
        isin: h.isin,
        schemeName: h.schemeName,
        schemeNameRaw: h.schemeNameRaw,
        amcName: h.amcName,
        schemeType: h.schemeType,
        registrar: h.registrar,
        costValue: costValue.toFixed(4),
        closingUnits: closingUnits.toFixed(4),
        navDate,
        navPrice: navPrice.toFixed(4),
        marketValue: marketValue.toFixed(4),
      };
    });

    // 5. Compute new snapshot summary fields
    const totalMarketValue = newHoldingsList
      .reduce((sum, h) => sum + parseFloat(h.marketValue), 0)
      .toFixed(4);

    const uniqueFolios = new Set(newHoldingsList.map((h) => h.folioNumber).filter(Boolean));
    const todayStr = new Date().toISOString().split('T')[0];

    // 6. Insert new snapshot
    const [newSnapshot] = await db
      .insert(snapshots)
      .values({
        userId: req.user.id,
        filename: `Updated NAV (from Snapshot #${snapshotId})`,
        reportDate: todayStr,
        investorName: sourceSnapshot.investorName,
        investorEmail: sourceSnapshot.investorEmail,
        totalFolios: uniqueFolios.size,
        totalMarketValue: String(totalMarketValue),
      })
      .returning();

    // 7. Insert new holdings linked to the new snapshot ID
    const rowsToInsert = newHoldingsList.map((h) => ({
      snapshotId: newSnapshot.id,
      ...h,
    }));

    await db.insert(holdings).values(rowsToInsert);

    console.log(`[UPDATE NAV] Successfully created new snapshot #${newSnapshot.id} via NAV update`);

    return res.json({
      success: true,
      data: {
        newSnapshotId: newSnapshot.id,
        message: 'NAV updated successfully and a new snapshot was created.',
      },
      error: null,
    });
  } catch (err) {
    console.error('[UPDATE NAV ERROR]:', err);
    return res.status(500).json({ success: false, data: null, error: 'Internal server error.' });
  }
});

export default router;
