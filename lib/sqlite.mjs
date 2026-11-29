import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// A deliberately small D1-compatible adapter: production and local use the same SQL.
export function openDatabase(filename) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)');
  for (const migration of ['0000_initial','0001_camera_poc','0002_auth']) if (!db.prepare('SELECT 1 FROM schema_migrations WHERE name=?').get(migration)) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(readFileSync(new URL('../drizzle/'+migration+'.sql', import.meta.url), 'utf8'));
      db.prepare('INSERT INTO schema_migrations VALUES (?)').run(migration);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  function prepare(sql, values = []) {
    return {
      bind(...args) { return prepare(sql, args); },
      async first() { return db.prepare(sql).get(...values) ?? null; },
      async all() { return { results: db.prepare(sql).all(...values) }; },
      async run() { const r = db.prepare(sql).run(...values); return { meta: { changes: Number(r.changes) } }; },
      sql, values
    };
  }
  return { prepare, async batch(statements) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const results = [];
      for (const s of statements) { const r = db.prepare(s.sql).run(...s.values); results.push({ meta: { changes: Number(r.changes) } }); }
      db.exec('COMMIT'); return results;
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }, close() { db.close(); }, backupTo(path) { db.prepare('VACUUM INTO ?').run(path); } };
}
