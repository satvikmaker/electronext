/** "My App!" → "my-app": safe as a folder, a package, an executable and a link scheme, which starts with a letter. */
export function toSlug(text: string): string {
  const slug = text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return /^\d/.test(slug) ? `app-${slug}` : slug;
}

/** "my-app" → "My App" */
export function toTitle(slug: string): string {
  return slug
    .split(/[-_.\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** What is wrong with an app name, if anything. It ends up in file names on three systems. */
export function checkName(name: string): string | undefined {
  if (!toSlug(name)) return 'Use at least one letter from A to Z, or a digit';
  if (/[\\/:*?"<>|]/.test(name)) return 'Leave out \\ / : * ? " < > |';
  if (name.length > 60) return 'Use at most 60 characters';
  return undefined;
}

export function checkId(id: string): string | undefined {
  const isValid = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/i.test(id);
  return isValid ? undefined : 'Use a reverse domain name, such as com.example.app';
}

export function checkRepository(repository: string): string | undefined {
  return /^[\w-]+\/[\w.-]+$/.test(repository) ? undefined : 'Use owner/name, such as octocat/hello-world';
}
