---
title: Database
description: SQLite in the main process, with migrations, full-text search and no compilation.
---

The example stores its notes in SQLite through [better-sqlite3](https://github.com/WiseLibs/better-sqlite3). The database is a file in the user data folder, and only the main process can open it.

A project made with `--blank` does not have these files. Copy `electron/core/database.ts`, `electron/migrations/` and the lines about `better-sqlite3` from [the repository](https://github.com/satvikmaker/electronext).

## Queries live in one file

[`repository.ts`](https://github.com/satvikmaker/electronext/blob/main/electron/features/notes/repository.ts) contains all the SQL for notes. The rest of the app sees functions such as `list`, `get` and `update`, so the page never sends SQL.

```ts
const selectOne = db.prepare<[number], NoteRow>('SELECT * FROM notes WHERE id = ?');
```

`better-sqlite3` is synchronous. That sounds wrong and is right here: a query takes microseconds, and a promise around it would only add work. If one query takes long enough to notice, [move it to a worker](/electronext/guides/workers/).

## Change the schema

Add a file to `electron/migrations/` with the next number:

```sql title="electron/migrations/002_archive.sql"
ALTER TABLE notes ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
```

When the app starts, it runs the files that this database has not seen, in order. Each one runs in a transaction together with the version number, so a crash halfway leaves the database as it was. A gap in the numbers is an error.

Never edit a migration that has been released. People who already ran it will not run it again.

If someone installs an older version of the app again, it refuses to open the database, because it does not know what the newer one changed.

## Search

The example uses FTS5, SQLite's full-text index. Triggers in the first migration keep it in step with the table. What people type is quoted before it reaches SQLite, because an unquoted `"`, `-` or `NOT` is query syntax and would be an error.

The index looks for the beginnings of words. Chinese, Japanese and Thai have no spaces between words, so for text in those scripts the search reads through the notes instead.

## Use another database

Nothing outside `electron/features/notes/` and `electron/core/database.ts` knows about SQLite. To replace it, keep the functions that `createNotesRepository` returns.

If the replacement has a native part, add it in two places: to `external` in `scripts/build-electron.ts`, so that esbuild leaves it alone, and to `files` in `electron-builder.ts`, so that it is packaged. Packages that are only JavaScript need neither.
