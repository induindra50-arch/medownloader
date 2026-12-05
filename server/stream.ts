import { getCachedStreamOptions } from './extractor.ts';
import { assertPublicHttpUrl, safeFetch, sanitizeDownloadFilename } from './security.ts';
import type { ServerEndpointConfig } from './servers.config.ts';

export interface DownloadStreamParams {
  server: ServerEndpointConfig;
  targetUrl: string;
  requestedName: string;
  requestedExt: string;
  isInlinePlay: boolean;
  rangeHeader?: string;
}

export type DownloadStreamResult =
  | {
      ok: true;
      status: number;
      headers: Record<string, string>;
      body: ReadableStream<Uint8Array>;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

/**
 * Infers stateless CDN headers (Referer/User-Agent) when an in-memory analysis cache
 * is unavailable across separate Vercel serverless function instances.
 */
function inferStatelessStreamRequestOptions(
  targetUrl: URL,
  server: ServerEndpointConfig
): { headers: Record<string, string>; userAgent: string } {
  const host = targetUrl.hostname.toLowerCase();

  if (host.includes('wikimedia.org') || host.includes('wikipedia.org')) {
    return {
      headers: {},
      userAgent: 'VidSaveMediaClient/1.0',
    };
  }

  if (
    host.includes('tiktok') ||
    host.includes('muscdn') ||
    host.includes('byteoversea') ||
    host.includes('ibytedtos')
  ) {
    return {
      headers: { Referer: 'https://www.tiktok.com/' },
      userAgent: server.userAgent,
    };
  }

  if (
    host.includes('kuaishou') ||
    host.includes('kwai') ||
    host.includes('yximgs') ||
    host.includes('chenzhongtech')
  ) {
    return {
      headers: { Referer: 'https://www.kuaishou.com/' },
      userAgent: server.userAgent,
    };
  }

  if (host.includes('pinimg.com') || host.includes('pinterest.')) {
    return {
      headers: { Referer: 'https://www.pinterest.com/' },
      userAgent: server.userAgent,
    };
  }

  return {
    headers: {},
    userAgent: server.userAgent,
  };
}

export async function prepareDownloadStream(
  params: DownloadStreamParams
): Promise<DownloadStreamResult> {
  const { server, targetUrl, requestedName, requestedExt, isInlinePlay, rangeHeader } = params;

  if (!targetUrl) {
    return { ok: false, status: 400, error: 'Missing download stream URL.' };
  }

  try {
    const parsedTarget = await assertPublicHttpUrl(targetUrl);
    const cachedStreamOpts = getCachedStreamOptions(targetUrl);
    const statelessDefaults = inferStatelessStreamRequestOptions(parsedTarget, server);

    const upstreamHeaders: Record<string, string> = {
      ...statelessDefaults.headers,
      ...(cachedStreamOpts?.headers ?? {}),
    };
    if (isInlinePlay && rangeHeader) {
      upstreamHeaders.Range = rangeHeader;
    }

    const { response } = await safeFetch(targetUrl, {
      timeoutMs: 55000,
      headers: upstreamHeaders,
      userAgent: cachedStreamOpts?.userAgent ?? statelessDefaults.userAgent,
    });

    if (!response.ok || !response.body) {
      return {
        ok: false,
        status: 502,
        error: `Upstream media host returned HTTP ${response.status}.`,
      };
    }

    const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
    if (
      !contentType.startsWith('video/') &&
      contentType !== 'application/octet-stream' &&
      contentType !== 'application/ogg'
    ) {
      await response.body.cancel();
      return {
        ok: false,
        status: 415,
        error: 'Target URL did not return a valid video stream.',
      };
    }

    const safeNames = sanitizeDownloadFilename(requestedName, requestedExt);
    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Content-Disposition': isInlinePlay
        ? `inline; filename="${safeNames.ascii}"; filename*=UTF-8''${encodeURIComponent(safeNames.utf8)}`
        : `attachment; filename="${safeNames.ascii}"; filename*=UTF-8''${encodeURIComponent(safeNames.utf8)}`,
      'Cache-Control': 'no-store',
    };

    const acceptRanges = response.headers.get('accept-ranges');
    if (acceptRanges) {
      headers['Accept-Ranges'] = acceptRanges;
    }
    const contentRange = response.headers.get('content-range');
    if (contentRange) {
      headers['Content-Range'] = contentRange;
    }
    const contentLength = response.headers.get('content-length');
    if (contentLength && /^\d+$/.test(contentLength)) {
      headers['Content-Length'] = contentLength;
    }

    return {
      ok: true,
      status: response.status === 206 ? 206 : 200,
      headers,
      body: response.body as unknown as ReadableStream<Uint8Array>,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Download stream failed.';
    return { ok: false, status: 400, error: message };
  }
}
