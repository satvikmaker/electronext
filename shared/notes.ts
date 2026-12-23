/** What the page, the contract and the importer have to agree on. Free of zod, so the renderer can use it. */

export const maxTitleLength = 300;
export const maxBodyLength = 5_000_000;

/** Extensions of the files that can be imported as notes. */
export const noteExtensions = ['md', 'markdown', 'txt'];
