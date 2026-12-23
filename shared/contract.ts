import { z } from 'zod';
import { call, event } from './ipc.ts';
import { locales, themes, type Settings } from './settings.ts';
// #region example
import { maxBodyLength, maxTitleLength } from './notes.ts';
// #endregion

/**
 * Every message between the renderer and the main process.
 *
 * To add one, describe it here and implement it in electron/features. The
 * renderer can then call `api.<feature>.<name>()`, fully typed. Inputs are
 * validated in the main process before the handler runs.
 *
 * The renderer imports this file for its types only, so zod never reaches it.
 */

const nothing = z.void();
const secretKey = z.string().max(100);

/** Something the user asked for from a menu, a deep link or a shortcut. */
export type AppCommand =
  // #region example
  | { type: 'new-note' }
  | { type: 'open-note'; id: number }
  // #endregion
  | { type: 'navigate'; to: '/' | '/settings' };

interface AppInfo {
  name: string;
  version: string;
  versions: { electron: string; chrome: string; node: string };
}

// #region updater
export type UpdateState =
  | { status: 'unsupported' }
  | { status: 'idle'; checkedAt?: number }
  | { status: 'checking' }
  | { status: 'downloading'; version: string; percent: number }
  | { status: 'ready'; version: string }
  | { status: 'error'; message: string };
// #endregion

// #region example
export interface NoteSummary {
  id: number;
  title: string;
  /** The first line or two of the body, or the part that matched the search. */
  excerpt: string;
  pinned: boolean;
  updatedAt: number;
}

export interface Note extends NoteSummary {
  body: string;
  createdAt: number;
}

export interface ImportProgress {
  done: number;
  total: number;
  /** At the end: how many files were left out, because they are too large or cannot be read. */
  skipped?: number;
}

const id = z.int().positive();
const title = z.string().max(maxTitleLength);
const body = z.string().max(maxBodyLength);
const newNote = z.object({ title: title.optional(), body: body.optional() });
const noteChange = z.object({ id, ...newNote.shape, pinned: z.boolean().optional() });

export type NewNote = z.infer<typeof newNote>;
/** Fields that are left out keep their value. */
export type NoteChange = z.infer<typeof noteChange>;
// #endregion

/** `Settings` is in settings.ts because the renderer must not load zod. `satisfies` keeps the fields in step. */
export const settingsSchema = z.object({
  theme: z.enum(themes),
  locale: z.enum(locales),
  spellcheck: z.boolean(),
  openAtLogin: z.boolean(),
} satisfies Record<keyof Settings, z.ZodType>);

export const contract = {
  app: {
    info: call(nothing).returns<AppInfo>(),
    /** The page has rendered, so its window can be shown. Resolves with the commands that wait for it. */
    ready: call(nothing).returns<AppCommand[]>(),
    reportError: call(
      z.object({
        message: z.string().max(10_000),
        stack: z.string().max(100_000).optional(),
      }),
    ).returns<void>(),
    /** Show a native context menu. Resolves with the chosen id, or null. */
    showMenu: call(
      z.array(
        z.union([
          z.object({ id: z.string(), label: z.string().max(200) }),
          z.literal('separator'),
        ]),
      ).max(50),
    ).returns<string | null>(),
    /** Ask before something that cannot be undone. `action` is the button that does it. */
    confirm: call(z.object({ message: z.string().max(1_000), action: z.string().max(100) })).returns<boolean>(),
    /** There is a command to fetch with `ready`. */
    onCommand: event(),
  },

  settings: {
    update: call(settingsSchema.exactPartial()).returns<Settings>(),
    onChanged: event<Settings>(),
  },

  /** Write-only from the renderer: a secret can be set and removed, never read back. */
  secrets: {
    has: call(secretKey).returns<boolean>(),
    set: call(z.object({ key: secretKey, value: z.string().max(10_000) })).returns<void>(),
    remove: call(secretKey).returns<void>(),
  },

  // #region updater
  updater: {
    state: call(nothing).returns<UpdateState>(),
    check: call(nothing).returns<void>(),
    install: call(nothing).returns<void>(),
    onState: event<UpdateState>(),
  },
  // #endregion

  // #region example
  notes: {
    list: call(z.object({ search: z.string().max(200) })).returns<NoteSummary[]>(),
    get: call(id).returns<Note>(),
    create: call(newNote).returns<Note>(),
    update: call(noteChange).returns<Note>(),
    remove: call(id).returns<void>(),
    /** Ask for a file and write the note to it. False if the user cancelled. */
    exportFile: call(id).returns<boolean>(),
    /** Import Markdown files and folders, given as paths or picked in a dialog. */
    import: call(z.object({ paths: z.array(z.string()).max(10_000).optional() })).returns<number>(),
    openQuickCapture: call(nothing).returns<void>(),
    onChanged: event(),
    /** `done` equals `total` once the notes are stored. Null if the import failed. */
    onImportProgress: event<ImportProgress | null>(),
  },
  // #endregion
} as const;

export type AppContract = typeof contract;
