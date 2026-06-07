/**
 * dbIngestionService.js
 *
 * Inserts parsed CAS data (header + holdings) into PostgreSQL
 * via Drizzle ORM.  Every upload creates a NEW snapshot row —
 * previous snapshots are never overwritten.
 */

import { db } from '../db/index.js';
import { snapshots, holdings } from '../db/schema.js';

// ─── Create Snapshot ─────────────────────────────────────────────

/**
 * Inserts a single row into the `snapshots` table.
 * Computes totalFolios from the unique folio numbers in the holdings list.
 *
 * @param {number}   userId       – from JWT
 * @param {string}   filename     – original uploaded filename
 * @param {object}   header       – { reportDate, investorName, investorEmail }
 * @param {object[]} holdingsList – parsed holdings array
 * @returns {object} the newly inserted snapshot row
 */
export async function createSnapshot(userId, filename, header, holdingsList) {
  const uniqueFolios = new Set(holdingsList.map((h) => h.folioNumber));
  const totalMarketValue = holdingsList
    .reduce((sum, h) => sum + (Number(h.marketValue) || 0), 0)
    .toFixed(4);

  const [snapshot] = await db
    .insert(snapshots)
    .values({
      userId,
      filename,
      reportDate:       header.reportDate,
      investorName:     header.investorName,
      investorEmail:    header.investorEmail,
      totalFolios:      uniqueFolios.size,
      totalMarketValue: String(totalMarketValue),
    })
    .returning();

  console.log(`[DB_INGEST] Created snapshot #${snapshot.id}  (${uniqueFolios.size} folios, ₹${totalMarketValue})`);
  return snapshot;
}

// ─── Insert Holdings ─────────────────────────────────────────────

/**
 * Batch-inserts all parsed holdings into the `holdings` table,
 * linked to the given snapshotId.
 *
 * Numeric fields are cast to strings because Drizzle's `numeric`
 * type maps to PostgreSQL NUMERIC which is best fed as text to
 * avoid JavaScript floating-point precision issues.
 *
 * @param {number}   snapshotId
 * @param {object[]} holdingsList
 * @returns {object[]} inserted rows
 */
export async function insertHoldings(snapshotId, holdingsList) {
  if (holdingsList.length === 0) return [];

  const rows = holdingsList.map((h) => ({
    snapshotId,
    folioNumber:   h.folioNumber,
    isin:          h.isin,
    schemeName:    h.schemeName,
    schemeNameRaw: h.schemeNameRaw,
    amcName:       h.amcName,
    schemeType:    h.schemeType,
    registrar:     h.registrar,
    costValue:     String(h.costValue),
    closingUnits:  String(h.closingUnits),
    navDate:       h.navDate,
    navPrice:      String(h.navPrice),
    marketValue:   String(h.marketValue),
  }));

  const inserted = await db.insert(holdings).values(rows).returning();
  console.log(`[DB_INGEST] Inserted ${inserted.length} holdings`);
  return inserted;
}

// ─── Main Orchestrator ───────────────────────────────────────────

/**
 * Creates a snapshot and inserts all holdings in one go.
 * Returns a summary object suitable for the API response.
 *
 * @param {number} userId
 * @param {string} filename
 * @param {object} parsedData – { header, holdings }
 * @returns {{ snapshotId, reportDate, investorName, holdingsCount }}
 */
export async function ingestParsedData(userId, filename, parsedData) {
  const { header, holdings: holdingsList } = parsedData;

  const snapshot         = await createSnapshot(userId, filename, header, holdingsList);
  const insertedHoldings = await insertHoldings(snapshot.id, holdingsList);

  return {
    snapshotId:    snapshot.id,
    reportDate:    header.reportDate,
    investorName:  header.investorName,
    holdingsCount: insertedHoldings.length,
  };
}
