import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../server/app.ts';

const app = createApiApp();

interface VercelIncomingMessage extends IncomingMessage {
  body?: unknown;
  _body?: boolean;
  query?: Record<string, string | string[] | undefined>;
}

/**
 * Restores the original rewritten route path passed by vercel.json via `?__route=...`
 * while preserving all real query parameters (e.g., `?url=...`, `?variant=mobile`).
 */
function restoreRewrittenUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl, 'http://localhost');
  const route = parsed.searchParams.get('__route');
  if (!route) {
    return parsed.pathname + parsed.search;
  }

  parsed.searchParams.delete('__route');
  const normalizedRoute = route.startsWith('/') ? route : `/${route}`;
  const remainingQuery = parsed.searchParams.toString();
  return remainingQuery ? `${normalizedRoute}?${remainingQuery}` : normalizedRoute;
}

export default function handler(req: VercelIncomingMessage, res: ServerResponse) {
  const incomingUrl = req.url || '/';
  const restoredUrl = restoreRewrittenUrl(incomingUrl);

  // Prevent direct hits to /api/index without a rewritten target from looping or leaking 200
  const pathname = new URL(restoredUrl, 'http://localhost').pathname;
  if (pathname === '/api/index') {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'API endpoint not found.' }));
    return;
  }

  req.url = restoredUrl;

  // Vercel's Node runtime pre-parses JSON bodies before invoking the handler.
  // Mark `_body = true` so express.json() preserves the already-parsed payload instead of hanging/emptying it.
  if (req.body !== undefined && req._body === undefined) {
    req._body = true;
  }

  return app(req as unknown as Parameters<typeof app>[0], res as unknown as Parameters<typeof app>[1]);
}
