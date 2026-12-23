/** What the page, the contract and the importer have to agree on. Free of zod, so the renderer can use it. */

export const maxTitleLength = 300;
export const maxBodyLength = 5_000_000;

/** How many notes the list shows at most. Search finds the others. */
export const maxListed = 500;

/** Extensions of the files that can be imported as notes. */
export const noteExtensions = ['md', 'markdown', 'txt'];

/** What someone typed as one text, as a note: the first line is the title, if it fits. Nothing is cut off. */
export function splitTitle(text: string): { title: string; body: string } {
  const trimmed = text.trim();
  const [first = ''] = trimmed.split('\n', 1);
  const title = first.trim();
  if (title.length > maxTitleLength) return { title: '', body: trimmed };
  return { title, body: trimmed.slice(first.length).trim() };
}
