import path from 'node:path';

const mimeTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wasm': 'application/wasm',
};

export function mimeType(file: string): string {
  return mimeTypes[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
}

/**
 * Map a URL to a file inside `root`, or null if it points outside.
 *
 * The check runs on the final path. A URL parser removes `..` but leaves `%2f`
 * alone, so `/..%2f..%2fetc/passwd` only becomes a traversal once it is decoded.
 */
export function resolveFile(root: string, url: string): string | null {
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(url).pathname);
  } catch {
    return null;
  }
  if (pathname.includes('\0')) return null;

  // `trailingSlash` in next.config makes every page a folder with an index.html.
  const relative = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
  const file = path.join(root, path.extname(relative) ? relative : `${relative}/index.html`);
  return file.startsWith(path.resolve(root) + path.sep) ? file : null;
}

/** The first and last byte that a `Range` header asks for, or null to send everything. */
export function byteRange(header: string | null, size: number): { start: number; end: number } | null {
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(header ?? '') ?? [];
  if (!from && !to) return null;
  // `bytes=-500` is the last 500 bytes.
  const start = from ? Number(from) : Math.max(size - Number(to), 0);
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  return start <= end ? { start, end } : null;
}
