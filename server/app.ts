import express from 'express';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { analyzeVideoUrl, ServerUnavailableError } from './extractor.ts';
import { assertPublicHttpUrl, safeFetch } from './security.ts';
import { getExternalEndpoint, getServerConfig, SERVER_CONFIGS } from './servers.config.ts';
import { prepareDownloadStream } from './stream.ts';

export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  // List configured extraction servers without exposing private endpoint secrets
  app.get('/api/servers', (_req, res) => {
    const servers = SERVER_CONFIGS.map((s) => ({
      id: s.id,
      name: s.name,
      role: s.role,
      priority: s.priority,
      configured: true,
    }));
    res.json({ servers });
  });

  // Real server health check endpoint
  app.get('/api/servers/:serverId/health', async (req, res) => {
    const server = getServerConfig(req.params.serverId);
    if (!server) {
      res.status(404).json({ ok: false, error: 'Server not found.' });
      return;
    }

    const externalEndpoint = getExternalEndpoint(server);
    if (externalEndpoint) {
      try {
        const { response } = await safeFetch(`${externalEndpoint}/health`, { timeoutMs: 5000 });
        if (!response.ok) {
          res.status(503).json({
            ok: false,
            serverId: server.id,
            error: `${server.name} upstream returned HTTP ${response.status}.`,
          });
          return;
        }
        res.json({ ok: true, serverId: server.id, name: server.name, mode: 'external', checkedAt: Date.now() });
        return;
      } catch {
        res.status(503).json({
          ok: false,
          serverId: server.id,
          error: `${server.name} external endpoint is unreachable.`,
        });
        return;
      }
    }

    res.json({
      ok: true,
      serverId: server.id,
      name: server.name,
      mode: server.builtInPipeline,
      checkedAt: Date.now(),
    });
  });

  // Analyze URL and extract real available formats or platform limitations
  app.post('/api/servers/:serverId/analyze', async (req, res) => {
    const server = getServerConfig(req.params.serverId);
    if (!server) {
      res.status(404).json({ error: 'Selected server does not exist.' });
      return;
    }

    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    if (!rawUrl.trim()) {
      res.status(400).json({ error: 'Please paste a video link before tapping Download.' });
      return;
    }

    try {
      const result = await analyzeVideoUrl(rawUrl, server);
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to analyze this video link.';
      const statusCode = err instanceof ServerUnavailableError ? 503 : 400;
      res.status(statusCode).json({ error: message });
    }
  });

  // Stream real video bytes from verified media URL (local Express & Node fallback)
  app.get('/api/servers/:serverId/download', async (req, res) => {
    const server = getServerConfig(req.params.serverId);
    if (!server) {
      res.status(404).json({ error: 'Selected server does not exist.' });
      return;
    }

    const targetUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const requestedName = typeof req.query.filename === 'string' ? req.query.filename : 'video';
    const requestedExt = typeof req.query.ext === 'string' ? req.query.ext : 'mp4';
    const isInlinePlay = req.query.inline === '1';
    const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;

    const result = await prepareDownloadStream({
      server,
      targetUrl,
      requestedName,
      requestedExt,
      isInlinePlay,
      rangeHeader,
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    try {
      res.status(result.status);
      for (const [k, v] of Object.entries(result.headers)) {
        res.setHeader(k, v);
      }
      const nodeStream = Readable.fromWeb(result.body as unknown as import('node:stream/web').ReadableStream);
      await pipeline(nodeStream, res);
    } catch (err) {
      if (!res.headersSent) {
        const message = err instanceof Error ? err.message : 'Download stream failed.';
        res.status(400).json({ error: message });
      } else {
        res.end();
      }
    }
  });

  // SSRF-safe thumbnail proxy for preview images
  app.get('/api/thumbnail', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl) {
      res.status(400).end();
      return;
    }

    try {
      const parsedThumb = await assertPublicHttpUrl(rawUrl);
      const isWikimedia =
        parsedThumb.hostname.toLowerCase().includes('wikimedia.org') ||
        parsedThumb.hostname.toLowerCase().includes('wikipedia.org');
      const { response } = await safeFetch(rawUrl, {
        timeoutMs: 8000,
        userAgent: isWikimedia ? 'VidSaveMediaClient/1.0' : undefined,
      });
      const ct = response.headers.get('content-type')?.toLowerCase() ?? '';
      if (!response.ok || !response.body || !ct.startsWith('image/')) {
        await response.body?.cancel();
        res.status(404).end();
        return;
      }

      res.setHeader('Content-Type', ct);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      const nodeStream = Readable.fromWeb(response.body as unknown as import('node:stream/web').ReadableStream);
      await pipeline(nodeStream, res);
    } catch {
      if (!res.headersSent) {
        res.status(404).end();
      }
    }
  });

  // Isolated responsive banner ad frame (prevents document.write blocking & parent click hijacking)
  app.get(['/ad-banner', '/api/ad-banner'], (req, res) => {
    const isDesktop = req.query.variant === 'desktop';
    const key = isDesktop ? '90fceed7a5884933703d08e819e99018' : '034f91c2727dd3259917e3577f6876f3';
    const width = isDesktop ? 728 : 320;
    const height = isDesktop ? 90 : 50;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        overflow: hidden;
        background: transparent;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    </style>
  </head>
  <body>
    <script>
      atOptions = {
        'key' : '${key}',
        'format' : 'iframe',
        'height' : ${height},
        'width' : ${width},
        'params' : {}
      };
    </script>
    <script
      data-cfasync="false"
      src="https://bellnewyork.org/22/${key}"
      onerror="try{window.parent.postMessage({type:'medownloader-banner-error'},'*')}catch(e){}"
    ></script>
  </body>
</html>`);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
