import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

/**
 * Open the database and bring it up to date.
 *
 * Migrations are the .sql files in electron/migrations, run once each in order
 * of their number. `user_version` records the last one applied, in the same
 * transaction, so an interrupted upgrade starts again from where it stopped.
 */
export function openDatabase(file: string, migrationsDir: string): Database.Database {
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');

  const current = db.pragma('user_version', { simple: true }) as number;
  for (const migration of readMigrations(migrationsDir)) {
    if (migration.version <= current) continue;
    db.transaction(() => {
      db.exec(migration.sql);
      db.pragma(`user_version = ${migration.version}`);
    })();
  }
  return db;
}

function readMigrations(dir: string): { version: number; sql: string }[] {
  const migrations = readdirSync(dir)
    .filter((name) => name.endsWith('.sql'))
    .map((name) => ({ version: Number.parseInt(name, 10), sql: readFileSync(path.join(dir, name), 'utf8'), name }))
    .toSorted((a, b) => a.version - b.version);

  migrations.forEach(({ version, name }, index) => {
    if (version !== index + 1) throw new Error(`Migration ${name} should be number ${index + 1}`);
  });
  return migrations;
}
