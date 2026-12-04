import pg from 'pg';

const ssl = { rejectUnauthorized: false };

function client(url) {
  return new pg.Client({ connectionString: url, ssl, connectionTimeoutMillis: 20000 });
}

function redact(err) {
  return String(err?.message || err).replace(/:[^:@/]+@/g, ':***@');
}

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

async function pkColumns(c, table) {
  const r = await c.query(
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

async function columns(c, table) {
  const r = await c.query(
    `select column_name, column_default, is_identity
     from information_schema.columns
     where table_schema = 'public' and table_name = $1
     order by ordinal_position`,
    [table],
  );
  return r.rows;
}

function quoteIdent(name) {
  return `"${String(name).replaceAll('"', '""')}"`;
}

async function mergeTable(src, dst, table) {
  const srcCols = await columns(src, table);
  const dstCols = await columns(dst, table);
  if (!srcCols.length) return { table, skipped: true, reason: 'missing on source' };
  if (!dstCols.length) return { table, skipped: true, reason: 'missing on destination' };

  const dstNames = new Set(dstCols.map((c) => c.column_name));
  const shared = srcCols.map((c) => c.column_name).filter((n) => dstNames.has(n));
  const pks = (await pkColumns(dst, table)).filter((n) => shared.includes(n));
  if (!pks.length) return { table, skipped: true, reason: 'no shared primary key' };

  const insertCols = shared.filter((name) => {
    const col = dstCols.find((c) => c.column_name === name);
    return col?.is_identity !== 'YES';
  });

  const srcCount = Number((await src.query(`select count(*)::bigint as n from public.${quoteIdent(table)}`)).rows[0].n);
  const dstBefore = Number((await dst.query(`select count(*)::bigint as n from public.${quoteIdent(table)}`)).rows[0].n);
  if (srcCount === 0) {
    return { table, source: 0, destBefore: dstBefore, inserted: 0, destAfter: dstBefore };
  }

  const identList = insertCols.map(quoteIdent).join(', ');
  const conflict = pks.map(quoteIdent).join(', ');
  let inserted = 0;
  const page = 200;
  let offset = 0;

  while (offset < srcCount) {
    const rows = (await src.query(
      `select ${identList} from public.${quoteIdent(table)} order by ${pks.map(quoteIdent).join(', ')} limit $1 offset $2`,
      [page, offset],
    )).rows;
    if (!rows.length) break;
    offset += rows.length;

    for (const row of rows) {
      const values = insertCols.map((name) => row[name]);
      const placeholders = values.map((_, i) => `$${i + 1}`).join(', ');
      const sql = `insert into public.${quoteIdent(table)} (${identList}) values (${placeholders}) on conflict (${conflict}) do nothing`;
      const result = await dst.query(sql, values);
      inserted += result.rowCount || 0;
    }
  }

  const dstAfter = Number((await dst.query(`select count(*)::bigint as n from public.${quoteIdent(table)}`)).rows[0].n);
  return { table, source: srcCount, destBefore: dstBefore, inserted, destAfter };
}

const srcUrl = process.env.SRC_URL;
const dstUrl = process.env.DST_URL;
if (!srcUrl || !dstUrl) {
  console.error('SRC_URL and DST_URL are required');
  process.exit(1);
}

const src = client(srcUrl);
const dst = client(dstUrl);
const report = { sourceOk: false, destOk: false, tables: [] };

try {
  await src.connect();
  report.sourceOk = true;
  await dst.connect();
  report.destOk = true;
  await dst.query('begin');
  try {
    for (const table of TABLES) {
      process.stderr.write(`Merging ${table}...\n`);
      report.tables.push(await mergeTable(src, dst, table));
    }
    await dst.query('commit');
    report.committed = true;
  } catch (error) {
    await dst.query('rollback');
    report.committed = false;
    report.error = redact(error);
    throw error;
  }
} catch (error) {
  report.error = redact(error);
} finally {
  try { await src.end(); } catch { /* ignore */ }
  try { await dst.end(); } catch { /* ignore */ }
}

console.log(JSON.stringify(report, null, 2));
if (!report.sourceOk || !report.destOk || report.committed !== true) process.exit(1);
