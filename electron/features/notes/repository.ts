import type Database from 'better-sqlite3';
import type { NewNote, Note, NoteChange, NoteSummary } from '../../../shared/contract.ts';
import { IpcError } from '../../../shared/ipc.ts';
import { maxListed } from '../../../shared/notes.ts';

interface NoteRow {
  id: number;
  title: string;
  body: string;
  pinned: 0 | 1;
  created_at: number;
  updated_at: number;
}

type SummaryRow = Pick<NoteRow, 'id' | 'title' | 'pinned' | 'updated_at'> & { excerpt: string };

const excerptLength = 140;

/** All SQL for notes. Nothing outside this file knows how they are stored. */
export function createNotesRepository(db: Database.Database) {
  const selectOne = db.prepare<[number], NoteRow>('SELECT * FROM notes WHERE id = ?');
  const selectAll = db.prepare<[], SummaryRow>(`
    SELECT id, title, pinned, updated_at, substr(body, 1, ${excerptLength * 2}) AS excerpt
    FROM notes ORDER BY pinned DESC, updated_at DESC LIMIT ${maxListed}
  `);
  const search = db.prepare<[string], SummaryRow>(`
    SELECT notes.id, notes.title, notes.pinned, notes.updated_at,
           snippet(notes_search, 1, '', '', '…', 18) AS excerpt
    FROM notes_search JOIN notes ON notes.id = notes_search.rowid
    WHERE notes_search MATCH ?
    ORDER BY bm25(notes_search, 8, 1) LIMIT ${maxListed}
  `);
  const searchInside = db.prepare<{ words: string }, SummaryRow>(`
    SELECT id, title, pinned, updated_at,
           substr(body, max(instr(lower(body), json_extract(@words, '$[0]')) - 20, 1), ${excerptLength * 2}) AS excerpt
    FROM notes
    WHERE NOT EXISTS (
      SELECT 1 FROM json_each(@words) WHERE instr(lower(title), value) = 0 AND instr(lower(body), value) = 0
    )
    ORDER BY pinned DESC, updated_at DESC LIMIT ${maxListed}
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

  function find(words: string[]): SummaryRow[] {
    if (words.length === 0) return selectAll.all();
    if (words.some((word) => unspaced.test(word))) return searchInside.all({ words: JSON.stringify(words) });
    return search.all(toMatchExpression(words));
  }

  return {
    list(query: string): NoteSummary[] {
      const words = toWords(query);
      return find(words).map(toSummary);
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
      // Pinning a note is not an edit, so the date stays as it was.
      const edited = next.title !== current.title || next.body !== current.body;
      update.run(next.title, next.body, next.pinned, edited ? Date.now() : current.updated_at, id);
      return toNote(row(id));
    },

    remove(id: number): void {
      if (remove.run(id).changes === 0) throw new IpcError('NOT_FOUND', `There is no note ${id}`);
    },
  };
}

/** Scripts that put no spaces between words. The index sees a whole sentence as one word there. */
const unspaced = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Thai}\p{sc=Lao}\p{sc=Khmer}\p{sc=Myanmar}]/u;

/** Accents can be characters of their own, and in some scripts so are vowels: `\p{M}`. */
function toWords(query: string): string[] {
  return query.normalize().toLowerCase().match(/[\p{L}\p{M}\p{N}_]+/gu) ?? [];
}

/**
 * An FTS5 query for notes with all of the words. Every word is quoted, because an
 * unquoted `NOT` is query syntax, and the last one matches as a prefix.
 */
function toMatchExpression(words: string[]): string {
  return `${words.map((word) => `"${word}"`).join(' ')}*`;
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
