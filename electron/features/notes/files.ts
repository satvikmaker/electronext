import type { Note } from '../../../shared/contract.ts';

/** A note as a Markdown file, the way the importer reads it: the title is the first heading. */
export function toFile({ title, body }: Pick<Note, 'title' | 'body'>): string {
  return title ? `# ${title}\n\n${body}` : body;
}

/** A title as a file name that Windows, macOS and Linux all accept. Empty if nothing is left of it. */
export function toFileName(title: string): string {
  return title
    .replace(/[\\/:*?"<>|\p{Cc}]/gu, '-')
    .slice(0, 100)
    .replace(/^[\s.]+|[\s.]+$/g, '');
}
