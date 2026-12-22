import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { protocol } from 'electron';
import { rendererDir, rendererUrl } from './env.ts';
import { mimeType, resolveFile } from './static-files.ts';

const scheme = rendererUrl.protocol.slice(0, -1);
const isServedByApp = scheme === 'app';

/** Must run before the app is ready. */
export function registerScheme(): void {
  if (!isServedByApp) return;
  protocol.registerSchemesAsPrivileged([
    // codeCache keeps V8's compiled output between launches, as it does for https.
    { scheme, privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true } },
  ]);
}

/** Serve the exported Next.js site from the app bundle. */
export function serveRenderer(): void {
  if (!isServedByApp) return;

  protocol.handle(scheme, async (request) => {
    const file = resolveFile(rendererDir, request.url);
    if (!file) return new Response('Bad request', { status: 400 });

    let contents: Buffer<ArrayBuffer>;
    try {
      contents = await readFile(file);
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        return new Response('Not found', { status: 404 });
      }
      throw error;
    }

    const headers: Record<string, string> = {
      'content-type': mimeType(file),
      'x-content-type-options': 'nosniff',
    };
    if (!file.endsWith('.html')) return new Response(contents, { headers });

    // Next.js puts inline scripts in every page. A fresh nonce allows those and
    // nothing an attacker could inject later.
    const nonce = randomBytes(16).toString('base64');
    headers['content-security-policy'] = contentSecurityPolicy(nonce);
    const html = contents.toString('utf8').replace(/<script(?=[\s>])/g, `<script nonce="${nonce}"`);
    return new Response(html, { headers });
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
