import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema.js';
import { users, snapshots, holdings } from './schema.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const { Pool } = pg;

// --- Mock In-Memory Database Implementation with JSON persistence ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MEMORY_DB_PATH = path.resolve(__dirname, 'memoryDb.json');

// Flag to indicate if we're using mock in-memory DB
export const useMockDb = !process.env.DATABASE_URL;

let pool = null;
let db = null;

if (!useMockDb) {
  try {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    });
    db = drizzle(pool, { schema });
  } catch (err) {
    console.error('⚠️ Failed to initialize PostgreSQL Pool:', err.message);
    console.log('🔄 Falling back to Mock/Demo Mode.');
    db = createMockDb();
  }
} else {
  console.log('⚠️ DATABASE_URL is missing. Starting in Mock/Demo Mode.');
  db = createMockDb();
  // Initialize/Seed the JSON file on startup
  loadMemoryDb();
}

export { db, pool };

function getTableName(table) {
  if (table === users) return 'users';
  if (table === snapshots) return 'snapshots';
  if (table === holdings) return 'holdings';
  return '';
}

function loadMemoryDb() {
  try {
    if (fs.existsSync(MEMORY_DB_PATH)) {
      const data = fs.readFileSync(MEMORY_DB_PATH, 'utf-8');
      const parsed = JSON.parse(data);
      
      // Convert date strings back to Date objects where necessary
      if (parsed.users) {
        parsed.users.forEach(u => {
          if (u.createdAt) u.createdAt = new Date(u.createdAt);
        });
      }
      if (parsed.snapshots) {
        parsed.snapshots.forEach(s => {
          if (s.uploadTimestamp) s.uploadTimestamp = new Date(s.uploadTimestamp);
        });
      }
      return parsed;
    }
  } catch (err) {
    console.error('⚠️ Failed to load memoryDb.json, using fallback seed data:', err.message);
  }

  // Seed data
  const seedData = {
    users: [],
    snapshots: [],
    holdings: []
  };

  saveMemoryDb(seedData);
  return seedData;
}

function saveMemoryDb(data) {
  try {
    fs.writeFileSync(MEMORY_DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('⚠️ Failed to save memoryDb.json:', err.message);
  }
}

// Map snake_case database column names to camelCase javascript property names
const columnMap = {
  user_id: 'userId',
  report_date: 'reportDate',
  upload_timestamp: 'uploadTimestamp',
  investor_name: 'investorName',
  investor_email: 'investorEmail',
  total_folios: 'totalFolios',
  total_market_value: 'totalMarketValue',
  folio_number: 'folioNumber',
  scheme_name: 'schemeName',
  scheme_name_raw: 'schemeNameRaw',
  amc_name: 'amcName',
  scheme_type: 'schemeType',
  cost_value: 'costValue',
  closing_units: 'closingUnits',
  nav_date: 'navDate',
  nav_price: 'navPrice',
  market_value: 'marketValue',
  password_hash: 'passwordHash',
  google_id: 'googleId',
  avatar_url: 'avatarUrl',
  display_name: 'displayName',
  created_at: 'createdAt',
  snapshot_id: 'snapshotId'
};

function getJsKey(columnName) {
  return columnMap[columnName] || columnName;
}

// Evaluate a Drizzle condition in-memory
function evaluateCondition(cond, item) {
  if (!cond) return true;
  
  if (cond.queryChunks) {
    const hasAnd = cond.queryChunks.some(c => c.value && c.value[0] && c.value[0].includes(' AND '));
    if (hasAnd) {
      const subConds = cond.queryChunks.filter(c => c.constructor.name === 'SQL' || c.queryChunks);
      return subConds.every(sc => evaluateCondition(sc, item));
    }
    
    let columnName = null;
    let operator = '=';
    let paramValue = null;
    
    for (const chunk of cond.queryChunks) {
      if (chunk.constructor.name === 'StringChunk' && chunk.value) {
        const val = chunk.value[0] || '';
        if (val.includes(' = ')) operator = '=';
        else if (val.includes(' < ')) operator = '<';
        else if (val.includes(' > ')) operator = '>';
      } else if (chunk.name) {
        columnName = chunk.name;
      } else if (chunk.constructor.name === 'Param') {
        paramValue = chunk.value;
      } else if (chunk.constructor.name === 'SQL' || chunk.queryChunks) {
        const res = evaluateCondition(chunk, item);
        if (!res) return false;
      }
    }
    
    if (columnName) {
      const jsKey = getJsKey(columnName);
      const itemVal = item[jsKey];
      if (operator === '=') {
        return itemVal == paramValue;
      } else if (operator === '<') {
        return new Date(itemVal) < new Date(paramValue);
      } else if (operator === '>') {
        return new Date(itemVal) > new Date(paramValue);
      }
    }
  }
  return true;
}

// Parse orderBys
function parseSort(sortObj) {
  if (!sortObj || !sortObj.queryChunks) return { field: 'id', dir: 'asc' };
  
  let field = 'id';
  let dir = 'asc';
  
  for (const chunk of sortObj.queryChunks) {
    if (chunk.constructor.name === 'StringChunk' && chunk.value) {
      const val = chunk.value[0] || '';
      if (val.includes(' desc')) dir = 'desc';
    } else if (chunk.name) {
      field = getJsKey(chunk.name);
    }
  }
  
  return { field, dir };
}

// Mock Query Builder class
class MockQuery {
  constructor(client, action, table = null) {
    this.client = client;
    this.action = action;
    this.table = table;
    this.whereCond = null;
    this.orderBys = [];
    this.limitVal = null;
    this.insertValues = null;
    this.updateValues = null;
  }
  
  from(table) {
    this.table = table;
    return this;
  }
  
  where(cond) {
    this.whereCond = cond;
    return this;
  }
  
  orderBy(sort) {
    this.orderBys.push(sort);
    return this;
  }
  
  limit(n) {
    this.limitVal = n;
    return this;
  }
  
  values(vals) {
    this.insertValues = vals;
    return this;
  }
  
  set(vals) {
    this.updateValues = vals;
    return this;
  }
  
  returning() {
    return this;
  }
  
  // Thenable for async/await
  async then(onFulfilled, onRejected) {
    try {
      const result = await this.execute();
      return onFulfilled(result);
    } catch (err) {
      if (onRejected) return onRejected(err);
      throw err;
    }
  }
  
  async execute() {
    const tableName = getTableName(this.table);
    if (!tableName) throw new Error("Unknown table object");
    
    const memoryDb = loadMemoryDb();
    const store = memoryDb[tableName];
    
    if (this.action === 'select') {
      let results = [...store];
      
      if (this.whereCond) {
        results = results.filter(item => evaluateCondition(this.whereCond, item));
      }
      
      if (this.orderBys.length > 0) {
        const { field, dir } = parseSort(this.orderBys[0]);
        results.sort((a, b) => {
          let valA = a[field];
          let valB = b[field];
          
          if (typeof valA === 'string' && typeof valB === 'string') {
            return dir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
          }
          
          valA = parseFloat(valA) || 0;
          valB = parseFloat(valB) || 0;
          return dir === 'asc' ? valA - valB : valB - valA;
        });
      }
      
      if (this.limitVal !== null) {
        results = results.slice(0, this.limitVal);
      }
      
      return results;
    }
    
    if (this.action === 'insert') {
      const valsList = Array.isArray(this.insertValues) ? this.insertValues : [this.insertValues];
      const inserted = [];
      
      for (const val of valsList) {
        const newId = store.length > 0 ? Math.max(...store.map(x => x.id)) + 1 : 1;
        const newItem = {
          id: newId,
          ...val,
          uploadTimestamp: val.uploadTimestamp || new Date(),
          createdAt: val.createdAt || new Date()
        };
        store.push(newItem);
        inserted.push(newItem);
      }
      
      saveMemoryDb(memoryDb);
      return inserted;
    }
    
    if (this.action === 'update') {
      let matches = store;
      if (this.whereCond) {
        matches = store.filter(item => evaluateCondition(this.whereCond, item));
      }
      
      for (const item of matches) {
        Object.assign(item, this.updateValues);
      }
      
      saveMemoryDb(memoryDb);
      return matches;
    }
    
    if (this.action === 'delete') {
      let matches = store;
      if (this.whereCond) {
        matches = store.filter(item => evaluateCondition(this.whereCond, item));
      }
      
      memoryDb[tableName] = store.filter(item => !matches.includes(item));
      saveMemoryDb(memoryDb);
      return matches;
    }
    
    return [];
  }
}

function createMockDb() {
  return {
    select: () => new MockQuery(null, 'select'),
    insert: (table) => new MockQuery(null, 'insert', table),
    update: (table) => new MockQuery(null, 'update', table),
    delete: (table) => new MockQuery(null, 'delete', table)
  };
}
