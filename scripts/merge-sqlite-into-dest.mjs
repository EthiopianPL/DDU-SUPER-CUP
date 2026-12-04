import pg from 'pg';
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.DATABASE_URL) {
  const envFile = join(root, '.env');
  if (existsSync(envFile)) {
    for (const line of readFileSync(envFile, 'utf8').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const split = trimmed.indexOf('=');
      if (split < 1) continue;
      const key = trimmed.slice(0, split).trim();
      let value = trimmed.slice(split + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (process.env[key] == null) process.env[key] = value;
    }
  }
}

const sqlitePath = process.env.DDU_DB || join(root, 'data', 'supercup.db');
const dstUrl = process.env.DST_URL || process.env.DATABASE_URL;

const TABLES = [
  'users',
  'competitions',
  'teams',
  'players',
  'matches',
  'sessions',
  'match_squad',
  'manual_stats',
  'news',
  'media',
  'media_assets',
  'match_events',
  'audit_log',
];

function quoteIdent(name) {
  return `"${String(name).replaceAll('"', '""')}"`;
}

async function destColumns(client, table) {
  const r = await client.query(
    `select column_name, is_identity
     from information_schema.columns
     where table_schema = 'public' and table_name = $1
     order by ordinal_position`,
    [table],
  );
  return r.rows;
}

async function destPks(client, table) {
  const r = await client.query(
    `select a.attname
     from pg_index i
     join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
     join pg_class t on t.oid = i.indrelid
     join pg_namespace n on n.oid = t.relnamespace
     where i.indisprimary and n.nspname = 'public' and t.relname = $1
     order by array_position(i.indkey, a.attnum)`,
    [table],
  );
  return r.rows.map((row) => row.attname);
}

function sqliteColumns(db, table) {
  return db.prepare(`pragma table_info(${quoteIdent(table)})`).all().map((row) => row.name);
}

async function mergeTable(sqlite, client, table) {
  const sqliteNames = sqliteColumns(sqlite, table);
  if (!sqliteNames.length) return { table, skipped: true, reason: 'missing in sqlite' };
  const destCols = await destColumns(client, table);
  if (!destCols.length) return { table, skipped: true, reason: 'missing in destination' };

  const destNames = new Set(destCols.map((c) => c.column_name));
  const shared = sqliteNames.filter((name) => destNames.has(name));
  const pks = (await destPks(client, table)).filter((name) => destNames.has(name));
  const insertCols = shared;
  const sourceCount = sqlite.prepare(`select count(*) as n from ${quoteIdent(table)}`).get().n;
  const destBefore = Number((await client.query(`select count(*)::bigint as n from public.${quoteIdent(table)}`)).rows[0].n);

  if (sourceCount === 0) {
    return { table, source: 0, destBefore, inserted: 0, destAfter: destBefore };
  }

  const selectCols = insertCols.map(quoteIdent).join(', ');
  const rows = sqlite.prepare(`select ${selectCols} from ${quoteIdent(table)}`).all();
  let inserted = 0;

  if (table === 'match_events' || table === 'audit_log') {
    const identList = insertCols.map(quoteIdent).join(', ');
    for (const row of rows) {
      const values = insertCols.map((name) => row[name]);
      const placeholders = values.map((_, i) => `$${i + 1}`).join(', ');
      const sql = `insert into public.${quoteIdent(table)} (${identList}) values (${placeholders}) on conflict (id) do nothing`;
      try {
        inserted += (await client.query(sql, values)).rowCount || 0;
      } catch (error) {
        if (error.code !== '23505') throw error;
      }
    }
  } else {
    if (!pks.length || pks.some((pk) => !insertCols.includes(pk))) {
      return { table, skipped: true, reason: 'cannot upsert without shared primary key', source: sourceCount, destBefore };
    }
    const identList = insertCols.map(quoteIdent).join(', ');
    const conflict = pks.map(quoteIdent).join(', ');
    for (const row of rows) {
      const values = insertCols.map((name) => {
        const value = row[name];
        if (Buffer.isBuffer(value)) return value;
        if (value instanceof Uint8Array) return Buffer.from(value);
        return value;
      });
      const placeholders = values.map((_, i) => `$${i + 1}`).join(', ');
      const sql = `insert into public.${quoteIdent(table)} (${identList}) values (${placeholders}) on conflict (${conflict}) do nothing`;
      inserted += (await client.query(sql, values)).rowCount || 0;
    }
  }

  if (table === 'match_events' || table === 'audit_log') {
    await client.query(
      `select setval(pg_get_serial_sequence('public.${table}', 'id'), coalesce((select max(id) from public.${quoteIdent(table)}), 1), true)`,
    );
  }

  const destAfter = Number((await client.query(`select count(*)::bigint as n from public.${quoteIdent(table)}`)).rows[0].n);
  return { table, source: sourceCount, destBefore, inserted, destAfter };
}

const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
const client = new pg.Client({
  connectionString: dstUrl,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 20000,
});

const report = { sqlite: sqlitePath.replace(root, '.'), tables: [] };
await client.connect();
try {
  await client.query('begin');
  for (const table of TABLES) {
    process.stderr.write(`Merging ${table}...\n`);
    report.tables.push(await mergeTable(sqlite, client, table));
  }
  await client.query('commit');
  report.committed = true;
} catch (error) {
  await client.query('rollback');
  report.committed = false;
  report.error = String(error.message);
  throw error;
} finally {
  sqlite.close();
  await client.end();
}

console.log(JSON.stringify(report, null, 2));
