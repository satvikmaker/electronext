import type Database from 'better-sqlite3';
import type { Note, NoteSummary } from '../../../shared/contract.ts';
import { IpcError } from '../../../shared/ipc.ts';

interface NoteRow {
  id: number;
  title: string;
  body: string;
  pinned: 0 | 1;
  created_at: number;
  updated_at: number;
}

type SummaryRow = Pick<NoteRow, 'id' | 'title' | 'pinned' | 'updated_at'> & { excerpt: string };

export interface NewNote {
  title?: string | undefined;
  body?: string | undefined;
}

export interface NoteChange extends NewNote {
  id: number;
  pinned?: boolean | undefined;
}

const excerptLength = 140;
const maxResults = 500;

/** All SQL for notes. Nothing outside this file knows how they are stored. */
export function createNotesRepository(db: Database.Database) {
  const selectOne = db.prepare<[number], NoteRow>('SELECT * FROM notes WHERE id = ?');
  const selectAll = db.prepare<[], SummaryRow>(`
    SELECT id, title, pinned, updated_at, substr(body, 1, ${excerptLength * 2}) AS excerpt
    FROM notes ORDER BY pinned DESC, updated_at DESC LIMIT ${maxResults}
  `);
  const search = db.prepare<[string], SummaryRow>(`
    SELECT notes.id, notes.title, notes.pinned, notes.updated_at,
           snippet(notes_search, 1, '', '', '…', 18) AS excerpt
    FROM notes_search JOIN notes ON notes.id = notes_search.rowid
    WHERE notes_search MATCH ?
    ORDER BY bm25(notes_search, 8, 1) LIMIT ${maxResults}
  `);
  const insert = db.prepare<[string, string, number, number]>(
    'INSERT INTO notes (title, body, created_at, updated_at) VALUES (?, ?, ?, ?)',
  );
  const update = db.prepare<[string, string, 0 | 1, number, number]>(
    'UPDATE notes SET title = ?, body = ?, pinned = ?, updated_at = ? WHERE id = ?',
  );
  const remove = db.prepare<[number]>('DELETE FROM notes WHERE id = ?');

  function row(id: number): NoteRow {
    const found = selectOne.get(id);
    if (!found) throw new IpcError('NOT_FOUND', `There is no note ${id}`);
    return found;
  }

  function create({ title = '', body = '' }: NewNote): Note {
    const now = Date.now();
    const { lastInsertRowid } = insert.run(title, body, now, now);
    return toNote(row(Number(lastInsertRowid)));
  }

  return {
    list(query: string): NoteSummary[] {
      const match = toMatchExpression(query);
      return (match ? search.all(match) : selectAll.all()).map(toSummary);
    },

    get: (id: number): Note => toNote(row(id)),

    create,

    createMany: db.transaction((notes: NewNote[]): number => {
      for (const note of notes) create(note);
      return notes.length;
    }),

    update({ id, title, body, pinned }: NoteChange): Note {
      const current = row(id);
      const next = {
        title: title ?? current.title,
        body: body ?? current.body,
        pinned: pinned === undefined ? current.pinned : pinned ? (1 as const) : (0 as const),
      };
      // Pinning a note is not an edit, so it keeps its place in the list.
      const edited = next.title !== current.title || next.body !== current.body;
      update.run(next.title, next.body, next.pinned, edited ? Date.now() : current.updated_at, id);
      return toNote(row(id));
    },

    remove(id: number): void {
      if (remove.run(id).changes === 0) throw new IpcError('NOT_FOUND', `There is no note ${id}`);
    },
  };
}

/**
 * Turn what someone typed into an FTS5 query. Every word is quoted, because an
 * unquoted `"`, `-` or `NOT` is query syntax, and the last one matches as a prefix.
 */
function toMatchExpression(query: string): string | null {
  const words = query.match(/[\p{L}\p{N}_]+/gu);
  return words ? `${words.map((word) => `"${word}"`).join(' ')}*` : null;
}

function toSummary({ updated_at, pinned, excerpt, ...rest }: SummaryRow): NoteSummary {
  return {
    ...rest,
    pinned: pinned === 1,
    updatedAt: updated_at,
    excerpt: excerpt.replace(/[#>*_`\s]+/g, ' ').trim().slice(0, excerptLength),
  };
}

function toNote({ body, created_at, ...rest }: NoteRow): Note {
  return { ...toSummary({ ...rest, excerpt: body.slice(0, excerptLength * 2) }), body, createdAt: created_at };
}
