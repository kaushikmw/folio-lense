import { pgTable, serial, varchar, timestamp, integer, numeric, date } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  username: varchar('username', { length: 255 }).unique().notNull(),
  displayName: varchar('display_name', { length: 255 }),
  googleId: varchar('google_id', { length: 255 }).unique(),
  avatarUrl: varchar('avatar_url', { length: 512 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const snapshots = pgTable('snapshots', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id).notNull(),
  filename: varchar('filename', { length: 512 }),
  reportDate: date('report_date'),
  uploadTimestamp: timestamp('upload_timestamp').defaultNow().notNull(),
  investorName: varchar('investor_name', { length: 255 }),
  investorEmail: varchar('investor_email', { length: 255 }),
  totalFolios: integer('total_folios'),
  totalMarketValue: numeric('total_market_value', { precision: 20, scale: 4 }),
});

export const holdings = pgTable('holdings', {
  id: serial('id').primaryKey(),
  snapshotId: integer('snapshot_id').references(() => snapshots.id).notNull(),
  folioNumber: varchar('folio_number', { length: 100 }),
  isin: varchar('isin', { length: 20 }),
  schemeName: varchar('scheme_name', { length: 512 }),
  schemeNameRaw: varchar('scheme_name_raw', { length: 512 }),
  amcName: varchar('amc_name', { length: 255 }),
  schemeType: varchar('scheme_type', { length: 50 }),
  registrar: varchar('registrar', { length: 50 }),
  costValue: numeric('cost_value', { precision: 18, scale: 4 }),
  closingUnits: numeric('closing_units', { precision: 18, scale: 4 }),
  navDate: date('nav_date'),
  navPrice: numeric('nav_price', { precision: 18, scale: 4 }),
  marketValue: numeric('market_value', { precision: 18, scale: 4 }),
});
