/**
 * parser.test.js
 *
 * Unit tests for the pure parsing functions in pdfParserService.js.
 * Uses Node.js built-in test runner (node --test).
 *
 * Run:  cd server && node --test tests/parser.test.js
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  cleanSchemeName,
  extractAmcName,
  classifySchemeType,
  parseHeader,
  extractHoldingsRows,
  parseDate,
} from '../services/pdfParserService.js';

// ═══════════════════════════════════════════════════════════════════
// Fixture: simulated getRawTextContent() output for a CAS PDF
// ═══════════════════════════════════════════════════════════════════

const SAMPLE_RAW_TEXT = `----------------Page (0) Break----------------
Computer Age Management Services Pvt Ltd
Consolidated Account Summary

Statement for the period 01-Apr-2026 to 03-Jun-2026

As on 03-Jun-2026

Kaushik Mangesh Walsangkar

PAN: XXXXX1234X
Email Id: wkaushik@gmail.com
Mobile: 9876543210

Folio No. ISIN Scheme Name Cost Value (INR) Closing Unit Balance NAV Date Price (INR) Market Value (INR) Registrar

1017565001 INF209K01AJ8 B51-Aditya Birla Sun Life Flexi Cap Fund - Growth-Regular Plan (Non-Demat) 152001 103.6160 02-JUN-2026 1836.75 190316.69 CAMS
1017565001 INF209K01LQ0 B43N-Aditya Birla Sun Life Low Duration Fund - Growth-Regular Plan (Non-Demat) 25000 36.6710 02-JUN-2026 687.0143 25193.5 CAMS
1041498945 INF084M01AB8 B105G-Aditya Birla Sun Life Balanced Advantage Fund - Growth (Non-Demat) 67000 760.9620 02-JUN-2026 108.64 82670.91 CAMS
91014354273 INF754K01285 118ARGPG-Edelweiss Balanced Advantage Fund - Regular Growth (Non Demat) 88000.00 1963.739 02-JUN-2026 51.2600 100661.26 KFINTECH
10567306 INF179KC1AX7 HHO1GR-HDFC Housing Opportunities Regular Growth (Non-Demat) 5000 500 02-JUN-2026 21.1760 10588 CAMS
10567306 INF179K01BE2 H44-HDFC Large Cap Fund - Regular Plan - Growth (formerly HDFC Top 100 Fund) (Non-Demat) 64000 69.3760 02-JUN-2026 1069.7940 74218.03 CAMS

Total Value of Investments : 483448.39
`;

// ═══════════════════════════════════════════════════════════════════
// Raw scheme names from the 6 example rows
// ═══════════════════════════════════════════════════════════════════

const RAW_NAMES = [
  'B51-Aditya Birla Sun Life Flexi Cap Fund - Growth-Regular Plan (Non-Demat)',
  'B43N-Aditya Birla Sun Life Low Duration Fund - Growth-Regular Plan (Non-Demat)',
  'B105G-Aditya Birla Sun Life Balanced Advantage Fund - Growth (Non-Demat)',
  '118ARGPG-Edelweiss Balanced Advantage Fund - Regular Growth (Non Demat)',
  'HHO1GR-HDFC Housing Opportunities Regular Growth (Non-Demat)',
  'H44-HDFC Large Cap Fund - Regular Plan - Growth (formerly HDFC Top 100 Fund) (Non-Demat)',
];

const EXPECTED_CLEAN = [
  'Aditya Birla Sun Life Flexi Cap Fund - Growth-Regular Plan',
  'Aditya Birla Sun Life Low Duration Fund - Growth-Regular Plan',
  'Aditya Birla Sun Life Balanced Advantage Fund - Growth',
  'Edelweiss Balanced Advantage Fund - Regular Growth',
  'HDFC Housing Opportunities Regular Growth',
  'HDFC Large Cap Fund - Regular Plan - Growth (formerly HDFC Top 100 Fund)',
];

// ═══════════════════════════════════════════════════════════════════
// Tests
// ═══════════════════════════════════════════════════════════════════

// ── parseDate ────────────────────────────────────────────────────

describe('parseDate', () => {
  it('converts DD-Mon-YYYY to ISO date', () => {
    assert.equal(parseDate('03-Jun-2026'), '2026-06-03');
    assert.equal(parseDate('02-JUN-2026'), '2026-06-02');
    assert.equal(parseDate('15-DEC-2025'), '2025-12-15');
  });

  it('returns null for invalid input', () => {
    assert.equal(parseDate(null), null);
    assert.equal(parseDate('invalid'), null);
  });
});

// ── cleanSchemeName ──────────────────────────────────────────────

describe('cleanSchemeName', () => {
  RAW_NAMES.forEach((raw, i) => {
    it(`strips prefix and (Non-Demat) from row ${i + 1}`, () => {
      assert.equal(cleanSchemeName(raw), EXPECTED_CLEAN[i]);
    });
  });
});

// ── extractAmcName ───────────────────────────────────────────────

describe('extractAmcName', () => {
  it('extracts "Aditya Birla Sun Life" from ABSL schemes', () => {
    assert.equal(extractAmcName(EXPECTED_CLEAN[0]), 'Aditya Birla Sun Life');
    assert.equal(extractAmcName(EXPECTED_CLEAN[1]), 'Aditya Birla Sun Life');
    assert.equal(extractAmcName(EXPECTED_CLEAN[2]), 'Aditya Birla Sun Life');
  });

  it('extracts "Edelweiss" from Edelweiss schemes', () => {
    assert.equal(extractAmcName(EXPECTED_CLEAN[3]), 'Edelweiss');
  });

  it('extracts "HDFC" from HDFC schemes', () => {
    assert.equal(extractAmcName(EXPECTED_CLEAN[4]), 'HDFC');
    assert.equal(extractAmcName(EXPECTED_CLEAN[5]), 'HDFC');
  });
});

// ── classifySchemeType ───────────────────────────────────────────

describe('classifySchemeType', () => {
  it('classifies Flexi Cap as equity', () => {
    assert.equal(classifySchemeType(EXPECTED_CLEAN[0]), 'equity');
  });

  it('classifies Low Duration as debt', () => {
    assert.equal(classifySchemeType(EXPECTED_CLEAN[1]), 'debt');
  });

  it('classifies Balanced Advantage as hybrid', () => {
    assert.equal(classifySchemeType(EXPECTED_CLEAN[2]), 'hybrid');
    assert.equal(classifySchemeType(EXPECTED_CLEAN[3]), 'hybrid');
  });

  it('classifies Housing Opportunities as other', () => {
    assert.equal(classifySchemeType(EXPECTED_CLEAN[4]), 'other');
  });

  it('classifies Large Cap as equity', () => {
    assert.equal(classifySchemeType(EXPECTED_CLEAN[5]), 'equity');
  });
});

// ── parseHeader ──────────────────────────────────────────────────

describe('parseHeader', () => {
  const header = parseHeader(SAMPLE_RAW_TEXT);

  it('extracts report date as ISO string', () => {
    assert.equal(header.reportDate, '2026-06-03');
  });

  it('extracts investor name', () => {
    assert.equal(header.investorName, 'Kaushik Mangesh Walsangkar');
  });

  it('extracts investor email', () => {
    assert.equal(header.investorEmail, 'wkaushik@gmail.com');
  });
});

// ── extractHoldingsRows ──────────────────────────────────────────

describe('extractHoldingsRows', () => {
  const rows = extractHoldingsRows(SAMPLE_RAW_TEXT);

  it('finds all 6 holdings rows', () => {
    assert.equal(rows.length, 6);
  });

  it('correctly parses Row 1 (ABSL Flexi Cap)', () => {
    const r = rows[0];
    assert.equal(r.folioNumber, '1017565001');
    assert.equal(r.isin, 'INF209K01AJ8');
    assert.equal(r.costValue, 152001);
    assert.equal(r.closingUnits, 103.616);
    assert.equal(r.navDate, '2026-06-02');
    assert.equal(r.navPrice, 1836.75);
    assert.equal(r.marketValue, 190316.69);
    assert.equal(r.registrar, 'CAMS');
    assert.equal(r.schemeType, 'equity');
    assert.equal(r.amcName, 'Aditya Birla Sun Life');
  });

  it('correctly parses Row 2 (ABSL Low Duration — debt)', () => {
    const r = rows[1];
    assert.equal(r.folioNumber, '1017565001');
    assert.equal(r.isin, 'INF209K01LQ0');
    assert.equal(r.costValue, 25000);
    assert.equal(r.schemeType, 'debt');
    assert.equal(r.registrar, 'CAMS');
  });

  it('correctly parses Row 3 (ABSL Balanced Advantage — hybrid)', () => {
    const r = rows[2];
    assert.equal(r.folioNumber, '1041498945');
    assert.equal(r.schemeType, 'hybrid');
    assert.equal(r.marketValue, 82670.91);
  });

  it('correctly parses Row 4 (Edelweiss — KFINTECH)', () => {
    const r = rows[3];
    assert.equal(r.folioNumber, '91014354273');
    assert.equal(r.isin, 'INF754K01285');
    assert.equal(r.registrar, 'KFINTECH');
    assert.equal(r.schemeType, 'hybrid');
    assert.equal(r.amcName, 'Edelweiss');
    assert.equal(r.costValue, 88000);
  });

  it('correctly parses Row 5 (HDFC Housing Opportunities — other)', () => {
    const r = rows[4];
    assert.equal(r.folioNumber, '10567306');
    assert.equal(r.schemeType, 'other');
    assert.equal(r.amcName, 'HDFC');
    assert.equal(r.costValue, 5000);
    assert.equal(r.closingUnits, 500);
    assert.equal(r.marketValue, 10588);
  });

  it('correctly parses Row 6 (HDFC Large Cap with "Top 100" in name)', () => {
    const r = rows[5];
    assert.equal(r.folioNumber, '10567306');
    assert.equal(r.isin, 'INF179K01BE2');
    assert.equal(r.schemeType, 'equity');
    assert.equal(r.amcName, 'HDFC');
    assert.equal(r.costValue, 64000);
    assert.equal(r.navPrice, 1069.794);
    assert.equal(r.marketValue, 74218.03);
    assert.equal(r.registrar, 'CAMS');
    // Verify the cleaned name preserves "(formerly HDFC Top 100 Fund)"
    assert.ok(r.schemeName.includes('formerly HDFC Top 100 Fund'));
  });

  it('handles same folio with multiple schemes', () => {
    // Folio 1017565001 has rows 0 and 1
    assert.equal(rows[0].folioNumber, rows[1].folioNumber);
    assert.notEqual(rows[0].isin, rows[1].isin);

    // Folio 10567306 has rows 4 and 5
    assert.equal(rows[4].folioNumber, rows[5].folioNumber);
    assert.notEqual(rows[4].isin, rows[5].isin);
  });
});
