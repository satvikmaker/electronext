import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { protocol } from 'electron';
import { rendererDir, rendererUrl } from './env.ts';
import log from './log.ts';
import { byteRange, mimeType, resolveFile } from './static-files.ts';

const scheme = rendererUrl.protocol.slice(0, -1);
const isServedByApp = scheme === 'app';

/** Must run before the app is ready. */
export function registerScheme(): void {
  if (!isServedByApp) return;
  protocol.registerSchemesAsPrivileged([
    // codeCache keeps V8's compiled output between launches, as it does for https. stream lets
    // <video> and <audio> ask for the part they need.
    { scheme, privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true, stream: true } },
  ]);
}

/** Serve the exported Next.js site from the app bundle. */
export function serveRenderer(): void {
  if (!isServedByApp) return;

  protocol.handle(scheme, async (request) => {
    const file = resolveFile(rendererDir, request.url);
    if (!file) return new Response('Bad request', { status: 400 });

    const contents = await readIfExists(file);
    if (!contents) {
      const page = file.endsWith('.html') ? await readIfExists(path.join(rendererDir, '404.html')) : null;
      return page ? servePage(page, 404) : new Response('Not found', { status: 404 });
    }
    if (file.endsWith('.html')) return servePage(contents, 200);

    const headers = { 'content-type': mimeType(file), 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes' };
    const range = byteRange(request.headers.get('range'), contents.length);
    if (!range) return new Response(contents, { headers });
    const { start, end } = range;
    return new Response(contents.subarray(start, end + 1), {
      status: 206,
      headers: { ...headers, 'content-range': `bytes ${start}-${end}/${contents.length}` },
    });
  });
}

/** Nothing there, a folder, or a file in the place of a folder. */
const missing = new Set<unknown>(['ENOENT', 'EISDIR', 'ENOTDIR']);

async function readIfExists(file: string): Promise<Buffer<ArrayBuffer> | null> {
  try {
    return await readFile(file);
  } catch (error) {
    if (error instanceof Error && 'code' in error && missing.has(error.code)) return null;
    // Electron fails the request, but reports the reason to the console only.
    log.error(`Could not read ${file}:`, error);
    throw error;
  }
}

/**
 * Next.js puts inline scripts in every page. A fresh nonce allows those and
 * nothing an attacker could inject later.
 */
function servePage(html: Buffer<ArrayBuffer>, status: number): Response {
  const nonce = randomBytes(16).toString('base64');
  return new Response(html.toString('utf8').replace(/<script(?=[\s>])/g, `<script nonce="${nonce}"`), {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'x-content-type-options': 'nosniff',
      'content-security-policy': contentSecurityPolicy(nonce),
    },
  });
}

function contentSecurityPolicy(nonce: string): string {
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}'`,
    `style-src 'self'`,
    `img-src 'self' data: blob:`,
    `font-src 'self' data:`,
    // Add the origins your app talks to here.
    `connect-src 'self'`,
    `object-src 'none'`,
    `base-uri 'none'`,
    `form-action 'none'`,
    `frame-ancestors 'none'`,
  ].join('; ');
}
