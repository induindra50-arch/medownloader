import { getServerConfig } from '../server/servers.config.ts';
import { prepareDownloadStream } from '../server/stream.ts';

/**
 * Streaming Web Standard download proxy for Vercel.
 * Uses native ReadableStream Response so video files stream directly without hitting
 * the buffered 4.5 MB limit of classic Node (req, res) handlers.
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const serverId = url.searchParams.get('serverId') || '';
  const server = getServerConfig(serverId);

  if (!server) {
    return Response.json({ error: 'Selected server does not exist.' }, { status: 404 });
  }

  const targetUrl = url.searchParams.get('url') || '';
  const requestedName = url.searchParams.get('filename') || 'video';
  const requestedExt = url.searchParams.get('ext') || 'mp4';
  const isInlinePlay = url.searchParams.get('inline') === '1';
  const rangeHeader = request.headers.get('range') || undefined;

  const result = await prepareDownloadStream({
    server,
    targetUrl,
    requestedName,
    requestedExt,
    isInlinePlay,
    rangeHeader,
  });

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  return new Response(result.body, {
    status: result.status,
    headers: result.headers,
  });
}

export async function HEAD(request: Request): Promise<Response> {
  const response = await GET(request);
  if (response.body) {
    await response.body.cancel().catch(() => {});
  }
  return new Response(null, {
    status: response.status,
    headers: response.headers,
  });
}
