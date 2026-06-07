/**
 * pdfParserService.js
 *
 * Handles PDF decryption, text extraction, and CAS (Consolidated Account
 * Summary) parsing for KFintech/CAMS Combined Account Summary PDFs.
 *
 * Pipeline:
 *  1. Decrypt password-protected PDF  →  @pdfsmaller/pdf-decrypt  (pure JS)
 *  2. Extract raw text               →  pdf2json  getRawTextContent()
 *  3. Parse header fields             →  regex (report date, name, email)
 *  4. Extract holdings table rows     →  regex anchored on ISIN patterns
 *  5. Enrich each holding             →  clean name, AMC, scheme type
 */

import fs from 'fs';
import PDFParser from 'pdf2json';
import { decryptPDF } from '@pdfsmaller/pdf-decrypt';

// ─── Month lookup for date conversion ────────────────────────────
const MONTHS = {
  JAN: '01', FEB: '02', MAR: '03', APR: '04', MAY: '05', JUN: '06',
  JUL: '07', AUG: '08', SEP: '09', OCT: '10', NOV: '11', DEC: '12',
};

// ─── Known AMC patterns (most-specific first) ────────────────────
const AMC_PATTERNS = [
  { pattern: /Aditya\s+Birla\s+Sun\s+Life/i, name: 'Aditya Birla Sun Life' },
  { pattern: /ICICI\s+Prudential/i,           name: 'ICICI Prudential' },
  { pattern: /Nippon\s+India/i,               name: 'Nippon India' },
  { pattern: /Mirae\s+Asset/i,                name: 'Mirae Asset' },
  { pattern: /Motilal\s+Oswal/i,              name: 'Motilal Oswal' },
  { pattern: /Parag\s+Parikh/i,               name: 'Parag Parikh' },
  { pattern: /Canara\s+Robeco/i,              name: 'Canara Robeco' },
  { pattern: /Franklin\s+Templeton/i,          name: 'Franklin Templeton' },
  { pattern: /Mahindra\s+Manulife/i,           name: 'Mahindra Manulife' },
  { pattern: /Baroda\s+BNP/i,                 name: 'Baroda BNP Paribas' },
  { pattern: /PGIM\s+India/i,                 name: 'PGIM India' },
  { pattern: /Kotak\s+Mahindra/i,             name: 'Kotak Mahindra' },
  { pattern: /JM\s+Financial/i,               name: 'JM Financial' },
  { pattern: /360\s+ONE/i,                    name: '360 ONE' },
  { pattern: /Edelweiss/i,  name: 'Edelweiss' },
  { pattern: /HDFC/i,       name: 'HDFC' },
  { pattern: /SBI/i,        name: 'SBI' },
  { pattern: /Kotak/i,      name: 'Kotak Mahindra' },
  { pattern: /Axis/i,       name: 'Axis' },
  { pattern: /Tata/i,       name: 'Tata' },
  { pattern: /UTI/i,        name: 'UTI' },
  { pattern: /DSP/i,        name: 'DSP' },
  { pattern: /PPFAS/i,      name: 'PPFAS' },
  { pattern: /Sundaram/i,   name: 'Sundaram' },
  { pattern: /Franklin/i,   name: 'Franklin Templeton' },
  { pattern: /HSBC/i,       name: 'HSBC' },
  { pattern: /Bandhan/i,    name: 'Bandhan' },
  { pattern: /Invesco/i,    name: 'Invesco' },
  { pattern: /Quant/i,      name: 'Quant' },
  { pattern: /L&T/i,        name: 'L&T' },
  { pattern: /Groww/i,      name: 'Groww' },
  { pattern: /Navi/i,       name: 'Navi' },
  { pattern: /WhiteOak/i,   name: 'WhiteOak Capital' },
];

// ─── Helpers ─────────────────────────────────────────────────────

/** Strip commas and parse to float */
function parseNumber(str) {
  if (!str) return 0;
  return parseFloat(str.replace(/,/g, ''));
}

/** Convert "DD-MON-YYYY" → ISO "YYYY-MM-DD" */
export function parseDate(dateStr) {
  if (!dateStr) return null;
  const parts = dateStr.split('-');
  if (parts.length !== 3) return null;
  const [day, month, year] = parts;
  const mm = MONTHS[month.toUpperCase()];
  if (!mm) return null;
  return `${year}-${mm}-${day.padStart(2, '0')}`;
}

// ─── 1. Decrypt & Extract Text ──────────────────────────────────

export async function decryptAndExtractText(filePath, password) {
  console.log('[PDF_PARSER] Reading encrypted PDF …');
  const encryptedBytes = fs.readFileSync(filePath);

  console.log('[PDF_PARSER] Decrypting with provided password …');
  let decryptedBytes;
  try {
    decryptedBytes = await decryptPDF(new Uint8Array(encryptedBytes), password);
  } catch (err) {
    console.error('[PDF_PARSER] Decryption error:', err.message);
    throw new Error('INCORRECT_PASSWORD');
  }

  console.log('[PDF_PARSER] Extracting text via pdf2json …');
  return new Promise((resolve, reject) => {
    const pdfParser = new PDFParser(null, 1); // 1 = raw-text mode

    pdfParser.on('pdfParser_dataError', (errData) => {
      console.error('[PDF_PARSER] pdf2json error:', errData.parserError);
      reject(new Error('PDF_PARSE_FAILED'));
    });

    pdfParser.on('pdfParser_dataReady', () => {
      const rawText = pdfParser.getRawTextContent();
      console.log(`[PDF_PARSER] Extracted ${rawText.length} characters`);
      resolve(rawText);
    });

    pdfParser.parseBuffer(Buffer.from(decryptedBytes));
  });
}

// ─── 2. Parse Header ────────────────────────────────────────────

/**
 * Extracts reportDate, investorName, investorEmail from the
 * raw text above the holdings table.
 */
export function parseHeader(rawText) {
  console.log('[PDF_PARSER] Parsing header fields …');

  // --- Report date: "As on DD-Mon-YYYY" ---
  const dateMatch = rawText.match(/As\s+on\s+(\d{2}-[A-Za-z]{3}-\d{4})/i);
  const reportDate = dateMatch ? parseDate(dateMatch[1]) : null;
  console.log(`[PDF_PARSER]   Report date: ${reportDate}`);

  // --- Email: "Email Id: xxx@xxx.com" ---
  const emailMatch = rawText.match(
    /Email\s*(?:Id|ID|Address)?[\s:]+([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})/i,
  );
  const investorEmail = emailMatch ? emailMatch[1] : null;
  console.log(`[PDF_PARSER]   Email: ${investorEmail}`);

  // --- Investor name ---
  // Scan lines in the header section (above "Folio No") for a proper-noun name.
  const headerEnd = rawText.search(/Folio\s*No/i);
  const headerSection = rawText.substring(0, headerEnd > 0 ? headerEnd : 2000);
  const lines = headerSection.split(/\n/);

  const SKIP = /^(consolidated|account|summary|statement|cas|cams|kfintech|folio|isin|scheme|mutual|fund|computer|age|management|pvt|ltd|services|as\s+on|pan|email|mobile|address|nominee|report|period|date|page|generated|nsdl|cdsl|depository|registrar)/i;

  let investorName = null;
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.length < 4 || t.length > 60) continue;
    if (SKIP.test(t)) continue;
    if (/^\d/.test(t) || /@/.test(t) || /[:|;]/.test(t)) continue;

    const words = t.split(/\s+/);
    if (words.length >= 2 && words.length <= 5 && words.every((w) => /^[A-Z]/.test(w))) {
      investorName = t;
      break;
    }
  }
  console.log(`[PDF_PARSER]   Investor name: ${investorName}`);

  return { reportDate, investorName, investorEmail };
}

// ─── 3. Clean Scheme Name ────────────────────────────────────────

/**
 * Strips the alphanumeric prefix code (e.g. "B51-", "118ARGPG-")
 * and the "(Non-Demat)" / "(Non Demat)" suffix.
 */
export function cleanSchemeName(rawName) {
  let name = rawName;
  // Strip prefix code:  B51-  |  118ARGPG-  |  HHO1GR-
  name = name.replace(/^[A-Za-z0-9]+-/, '');
  // Strip "(Non-Demat)" or "(Non Demat)"
  name = name.replace(/\s*\(Non[- ]?Demat\)\s*/gi, '');
  return name.trim();
}

// ─── 4. Extract AMC Name ─────────────────────────────────────────

/**
 * Returns the Asset Management Company name by matching the
 * cleaned scheme name against known patterns, with a generic fallback.
 */
export function extractAmcName(schemeName) {
  for (const { pattern, name } of AMC_PATTERNS) {
    if (pattern.test(schemeName)) return name;
  }
  // Fallback: first phrase before a fund-type keyword
  const m = schemeName.match(
    /^(.+?)\s+(?:Fund|Opportunities|Advantage|Growth|Liquid|Duration|Gilt|Credit|Equity|Debt|Hybrid|ELSS|Flexi|Large|Mid|Small|Cap|Ultra|Short|Balanced|Conservative|Aggressive|Housing|Savings|Arbitrage|Income|Bond|Money|Index)\b/i,
  );
  return m ? m[1].trim() : 'Unknown';
}

// ─── 5. Classify Scheme Type ─────────────────────────────────────

/**
 * Returns "equity" | "debt" | "hybrid" | "other" based on
 * keyword matching against the cleaned scheme name.
 */
export function classifySchemeType(schemeName) {
  const n = schemeName.toLowerCase();

  if (/flexi\s*cap|large\s*cap|mid\s*cap|small\s*cap|multi\s*cap|elss|(?<!\w)equity(?!\w)|focused|value\s+fund|contra|dividend\s+yield|thematic|sectoral|index\s+fund|nifty|sensex/i.test(n))
    return 'equity';

  if (/low\s*duration|liquid|ultra\s*short|credit\s*risk|gilt|(?<!\w)debt(?!\w)|money\s*market|overnight|banking.*psu|corporate\s*bond|short\s*duration|medium\s*duration|long\s*duration|dynamic\s*bond|floater/i.test(n))
    return 'debt';

  if (/balanced\s*advantage|aggressive\s*hybrid|conservative\s*hybrid|dynamic\s*asset|multi\s*asset|equity\s*savings|arbitrage/i.test(n))
    return 'hybrid';

  return 'other';
}

// ─── 6. Extract Holdings Rows ────────────────────────────────────

/**
 * Normalises the raw text (collapse all whitespace) and uses a
 * single regex to capture every holdings row.
 *
 * Row format (space-separated after normalisation):
 *   FolioNo  ISIN  SchemeName  CostValue  ClosingUnits  NAVDate  NAVPrice  MarketValue  Registrar
 */
export function splitPriceAndValue(mergedStr, units) {
  const val = parseFloat(mergedStr);
  if (isNaN(val)) return { price: 0, value: 0 };
  if (units <= 0) return { price: val, value: 0 };

  let bestPrice = val;
  let bestValue = 0;
  let minDiff = Infinity;

  for (let i = 1; i < mergedStr.length; i++) {
    const part1 = mergedStr.substring(0, i);
    const part2 = mergedStr.substring(i);

    if (part1.endsWith('.') || part1.startsWith('.') || part2.endsWith('.') || part2.startsWith('.')) {
      continue;
    }

    const price = parseFloat(part1);
    const value = parseFloat(part2);

    if (isNaN(price) || isNaN(value)) continue;

    const dots1 = (part1.match(/\./g) || []).length;
    const dots2 = (part2.match(/\./g) || []).length;
    if (dots1 > 1 || dots2 > 1) continue;

    const expectedValue = units * price;
    const diff = Math.abs(value - expectedValue);

    if (diff < minDiff) {
      minDiff = diff;
      bestPrice = price;
      bestValue = value;
    }
  }

  return { price: bestPrice, value: bestValue };
}

export function extractHoldingsRows(rawText) {
  console.log('[PDF_PARSER] Extracting holdings rows …');

  // Collapse all whitespace (including newlines) into single spaces
  const normalised = rawText.replace(/\s+/g, ' ').trim();

  // Robust regex that handles registrar-first merged layout
  const ROW_RE =
    /(CAMS|KFINTECH)(\d{5,15})(.+?)(\d+(?:\.\d+)?)\s*(\d{2}-[A-Z]{3}-\d{4})\s*([\d\.]+)\s*(INF[A-Z0-9]{9})\s*(\d+(?:\.\d+)?)/gi;

  const rows = [];
  let m;
  while ((m = ROW_RE.exec(normalised)) !== null) {
    const registrar = m[1].toUpperCase();
    const folioNumber = m[2];
    const schemeNameRaw = m[3].trim();
    const schemeName = cleanSchemeName(schemeNameRaw);
    const closingUnits = parseNumber(m[4]);
    const navDate = parseDate(m[5]);
    const mergedPriceVal = m[6];
    const isin = m[7];
    const costValue = parseNumber(m[8]);

    // Split NAV Price and Market Value programmatically using math expectation
    const { price: navPrice, value: marketValue } = splitPriceAndValue(mergedPriceVal, closingUnits);

    rows.push({
      folioNumber,
      isin,
      schemeNameRaw,
      schemeName,
      amcName: extractAmcName(schemeName),
      schemeType: classifySchemeType(schemeName),
      costValue,
      closingUnits,
      navDate,
      navPrice,
      marketValue,
      registrar,
    });

    console.log(
      `[PDF_PARSER]   Row: folio=${folioNumber}  isin=${isin}  scheme="${schemeName}"  units=${closingUnits}  navPrice=${navPrice}  marketValue=${marketValue}  cost=${costValue}  registrar=${registrar}`,
    );
  }

  console.log(`[PDF_PARSER] Found ${rows.length} holdings rows`);
  return rows;
}

// ─── 7. Main Orchestrator ────────────────────────────────────────

/**
 * Full pipeline: decrypt → extract text → parse header → parse holdings.
 * Returns { header, holdings }.
 */
export async function parseCasPdf(filePath, password) {
  console.log(`[PDF_PARSER] === Starting CAS parse for ${filePath} ===`);

  const rawText  = await decryptAndExtractText(filePath, password);
  const header   = parseHeader(rawText);
  const holdings = extractHoldingsRows(rawText);

  if (holdings.length === 0) {
    throw new Error('PARSE_FAILED');
  }

  console.log('[PDF_PARSER] === Parsing complete ===');
  return { header, holdings };
}
