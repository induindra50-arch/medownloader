import { assertPublicHttpUrl, safeFetch } from './security.ts';
import { getExternalEndpoint, type ServerEndpointConfig } from './servers.config.ts';

export type SupportedPlatformId =
  | 'youtube'
  | 'instagram'
  | 'pinterest'
  | 'facebook'
  | 'snapchat'
  | 'tiktok'
  | 'kuaishou'
  | 'all';

export interface VideoFormatOption {
  id: string;
  label: string;
  quality: string;
  resolutionHeight: number | null;
  container: string;
  sizeBytes: number | null;
  downloadUrl: string;
}

export interface VideoAnalysisResult {
  originalUrl: string;
  detectedPlatform: SupportedPlatformId;
  detectedPlatformLabel: string;
  title: string;
  author: string | null;
  thumbnailUrl: string | null;
  durationSeconds: number | null;
  downloadable: boolean;
  limitationReason: string | null;
  formats: VideoFormatOption[];
  serverId: string;
  serverName: string;
}

export class ServerUnavailableError extends Error {
  readonly statusCode = 503;
  constructor(message: string) {
    super(message);
    this.name = 'ServerUnavailableError';
  }
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  copy: '©',
  reg: '®',
  trade: '™',
  middot: '·',
  bull: '•',
  times: '×',
  divide: '÷',
  laquo: '«',
  raquo: '»',
  euro: '€',
  pound: '£',
  yen: '¥',
};

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      if (Number.isNaN(code) || code < 0 || code > 0x10ffff) return _match;
      try {
        return String.fromCodePoint(code);
      } catch {
        return _match;
      }
    })
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = Number.parseInt(dec, 10);
      if (Number.isNaN(code) || code < 0 || code > 0x10ffff) return _match;
      try {
        return String.fromCodePoint(code);
      } catch {
        return _match;
      }
    })
    .replace(/&([a-zA-Z]+);/g, (match, name: string) => {
      const lower = name.toLowerCase();
      return lower in NAMED_HTML_ENTITIES ? NAMED_HTML_ENTITIES[lower] : match;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function unescapeJsonStringLiteral(input: string): string {
  if (!input) return '';
  const decoded = input
    .replace(/\\\//g, '/')
    .replace(/\\u([0-9a-fA-F]{4})/g, (_m, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16))
    );
  return decodeHtmlEntities(decoded);
}

export function normalizeInputUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export function detectPlatformFromUrl(urlStr: string): { id: SupportedPlatformId; label: string } {
  let host = '';
  try {
    host = new URL(urlStr).hostname.toLowerCase();
  } catch {
    return { id: 'all', label: 'Web Video' };
  }

  if (
    host === 'youtu.be' ||
    host.endsWith('.youtu.be') ||
    host === 'youtube.com' ||
    host.endsWith('.youtube.com') ||
    host.endsWith('.youtube-nocookie.com')
  ) {
    return { id: 'youtube', label: 'YouTube' };
  }
  if (
    host === 'instagram.com' ||
    host.endsWith('.instagram.com') ||
    host === 'instagr.am'
  ) {
    return { id: 'instagram', label: 'Instagram' };
  }
  if (
    host === 'pin.it' ||
    host.includes('pinterest.') ||
    host.endsWith('.pinimg.com')
  ) {
    return { id: 'pinterest', label: 'Pinterest' };
  }
  if (
    host === 'facebook.com' ||
    host.endsWith('.facebook.com') ||
    host === 'fb.watch' ||
    host === 'fb.com' ||
    host.endsWith('.fb.com')
  ) {
    return { id: 'facebook', label: 'Facebook' };
  }
  if (host === 'snapchat.com' || host.endsWith('.snapchat.com')) {
    return { id: 'snapchat', label: 'Snapchat' };
  }
  if (
    host === 'tiktok.com' ||
    host.endsWith('.tiktok.com') ||
    host === 'vm.tiktok.com' ||
    host === 'vt.tiktok.com'
  ) {
    return { id: 'tiktok', label: 'TikTok' };
  }
  if (
    host === 'kuaishou.com' ||
    host.endsWith('.kuaishou.com') ||
    host === 'kwai.com' ||
    host.endsWith('.kwai.com') ||
    host === 'kwai.app' ||
    host.endsWith('.kwai.app') ||
    host === 'chenzhongtech.com' ||
    host.endsWith('.chenzhongtech.com') ||
    host === 'kw.ai'
  ) {
    return { id: 'kuaishou', label: 'Kuaishou' };
  }
  if (host === 'archive.org' || host.endsWith('.archive.org')) {
    return { id: 'all', label: 'Internet Archive' };
  }
  if (host.includes('wikimedia.org') || host.includes('wikipedia.org')) {
    return { id: 'all', label: 'Wikimedia Commons' };
  }
  if (host === 'vimeo.com' || host.endsWith('.vimeo.com')) {
    return { id: 'all', label: 'Vimeo' };
  }
  if (host === 'dailymotion.com' || host.endsWith('.dailymotion.com') || host === 'dai.ly') {
    return { id: 'all', label: 'Dailymotion' };
  }
  return { id: 'all', label: 'Direct / Web Video' };
}

function getExtensionFromUrlOrMime(urlStr: string, mime?: string | null): string {
  if (mime) {
    const cleanMime = mime.toLowerCase().split(';')[0].trim();
    if (cleanMime === 'video/mp4') return 'mp4';
    if (cleanMime === 'video/webm') return 'webm';
    if (cleanMime === 'video/quicktime') return 'mov';
    if (cleanMime === 'video/ogg' || cleanMime === 'application/ogg') return 'ogv';
  }
  const cleanPath = urlStr.split(/[?#]/)[0].toLowerCase();
  const match = cleanPath.match(/\.(mp4|webm|mov|m4v|ogv)$/);
  if (match) return match[1];
  return 'mp4';
}

function normalizeResolutionLabel(
  height: number | null,
  fallbackText?: string
): { quality: string; height: number | null } {
  if (height && Number.isFinite(height) && height > 0) {
    if (height >= 2160) return { quality: '4K', height: 2160 };
    if (height >= 1440) return { quality: '1440p', height: 1440 };
    if (height >= 1080) return { quality: '1080p', height: 1080 };
    if (height >= 720) return { quality: '720p', height: 720 };
    if (height >= 480) return { quality: '480p', height: 480 };
    if (height >= 360) return { quality: '360p', height: 360 };
    if (height >= 240) return { quality: '240p', height: 240 };
    if (height >= 144) return { quality: '144p', height: 144 };
    return { quality: `${Math.round(height)}p`, height: Math.round(height) };
  }

  if (fallbackText) {
    const lower = fallbackText.toLowerCase();
    if (/\b4k\b|2160p?/.test(lower)) return { quality: '4K', height: 2160 };
    if (/1440p?/.test(lower)) return { quality: '1440p', height: 1440 };
    if (/1080p?/.test(lower)) return { quality: '1080p', height: 1080 };
    if (/720p?/.test(lower)) return { quality: '720p', height: 720 };
    if (/480p?/.test(lower)) return { quality: '480p', height: 480 };
    if (/360p?/.test(lower)) return { quality: '360p', height: 360 };
    if (/240p?/.test(lower)) return { quality: '240p', height: 240 };
    if (/144p?/.test(lower)) return { quality: '144p', height: 144 };
    if (/\bhd\b|tag=hd|quality_hd/.test(lower)) return { quality: 'HD', height: 720 };
    if (/\bsd\b|tag=sd/.test(lower)) return { quality: 'SD', height: 360 };
  }

  return { quality: 'Original', height: null };
}

function sortFormatsWithMp4Preferred(formats: VideoFormatOption[]): VideoFormatOption[] {
  const unique = new Map<string, VideoFormatOption>();
  for (const fmt of formats) {
    if (!unique.has(fmt.downloadUrl)) {
      unique.set(fmt.downloadUrl, fmt);
    }
  }

  const containerWeight = (c: string): number => {
    const lower = c.toLowerCase();
    if (lower === 'mp4') return 4;
    if (lower === 'm4v') return 3;
    if (lower === 'mov') return 2;
    if (lower === 'webm') return 1;
    return 0;
  };

  return Array.from(unique.values()).sort((a, b) => {
    const cwDiff = containerWeight(b.container) - containerWeight(a.container);
    if (cwDiff !== 0) return cwDiff;
    const hDiff = (b.resolutionHeight ?? 0) - (a.resolutionHeight ?? 0);
    if (hDiff !== 0) return hDiff;
    return (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0);
  });
}

async function readTextLimited(response: Response, maxBytes = 2_500_000): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        chunks.push(value.subarray(0, Math.max(0, value.byteLength - (total - maxBytes))));
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
  }

  return Buffer.concat(chunks).toString('utf8');
}

async function probeVideoHeaders(
  videoUrl: string,
  server: ServerEndpointConfig
): Promise<{ ok: boolean; contentType: string | null; sizeBytes: number | null; finalUrl: string }> {
  try {
    const { response, finalUrl } = await safeFetch(videoUrl, {
      method: 'HEAD',
      timeoutMs: Math.min(server.timeoutMs, 10000),
      userAgent: server.userAgent,
    });
    const ct = response.headers.get('content-type')?.toLowerCase() ?? null;
    const lenRaw = response.headers.get('content-length');
    const sizeBytes = lenRaw && /^\d+$/.test(lenRaw) ? Number(lenRaw) : null;

    if (
      response.ok &&
      ct &&
      (ct.startsWith('video/') || ct === 'application/octet-stream' || ct === 'application/ogg')
    ) {
      return { ok: true, contentType: ct, sizeBytes, finalUrl };
    }

    if (response.status === 405 || response.status === 403 || !ct) {
      const getProbe = await safeFetch(videoUrl, {
        method: 'GET',
        headers: { Range: 'bytes=0-1023' },
        timeoutMs: Math.min(server.timeoutMs, 10000),
        userAgent: server.userAgent,
      });
      const getCt = getProbe.response.headers.get('content-type')?.toLowerCase() ?? null;
      const contentRange = getProbe.response.headers.get('content-range');
      let rangeTotal: number | null = null;
      if (contentRange) {
        const m = contentRange.match(/\/(\d+)$/);
        if (m) rangeTotal = Number(m[1]);
      }
      const getLen = getProbe.response.headers.get('content-length');
      const fallbackLen = getLen && /^\d+$/.test(getLen) ? Number(getLen) : null;
      await getProbe.response.body?.cancel();

      if (
        getProbe.response.ok &&
        getCt &&
        (getCt.startsWith('video/') || getCt === 'application/octet-stream' || getCt === 'application/ogg')
      ) {
        return {
          ok: true,
          contentType: getCt,
          sizeBytes: rangeTotal ?? fallbackLen,
          finalUrl: getProbe.finalUrl,
        };
      }
    }
  } catch {
    // ignore
  }
  return { ok: false, contentType: null, sizeBytes: null, finalUrl: videoUrl };
}

async function analyzeArchiveOrg(urlObj: URL, server: ServerEndpointConfig): Promise<VideoAnalysisResult | null> {
  const match = urlObj.pathname.match(/^\/(?:details|download)\/([^/?#]+)/i);
  if (!match) return null;
  const identifier = decodeURIComponent(match[1]);

  const metaUrl = `https://archive.org/metadata/${encodeURIComponent(identifier)}`;
  const { response } = await safeFetch(metaUrl, {
    timeoutMs: server.timeoutMs,
    userAgent: server.userAgent,
  });
  if (!response.ok) return null;

  const data = (await response.json()) as {
    metadata?: { title?: string; creator?: string | string[] };
    files?: Array<{ name?: string; format?: string; size?: string; height?: string; width?: string; length?: string }>;
  };

  const title = decodeHtmlEntities(data.metadata?.title || identifier);
  const rawCreator = Array.isArray(data.metadata?.creator)
    ? data.metadata?.creator[0] ?? null
    : data.metadata?.creator ?? null;
  const creator = rawCreator ? decodeHtmlEntities(rawCreator) : null;

  const videoFiles = (data.files ?? []).filter((f) => {
    if (!f.name || f.name.includes('.thumbs/')) return false;
    const lower = f.name.toLowerCase();
    return lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.ogv') || lower.endsWith('.mov');
  });

  const rawFormats: VideoFormatOption[] = videoFiles.map((f, idx) => {
    const ext = getExtensionFromUrlOrMime(f.name || 'video.mp4');
    const sizeBytes = f.size && /^\d+$/.test(f.size) ? Number(f.size) : null;
    const parsedHeight = f.height && /^\d+$/.test(f.height) ? Number(f.height) : null;
    const { quality, height } = normalizeResolutionLabel(parsedHeight, `${f.name || ''} ${f.format || ''}`);
    const encodedName = (f.name || '').split('/').map(encodeURIComponent).join('/');
    return {
      id: `archive-${idx}`,
      label: `${quality} ${ext.toUpperCase()}`,
      quality,
      resolutionHeight: height,
      container: ext,
      sizeBytes,
      downloadUrl: `https://archive.org/download/${encodeURIComponent(identifier)}/${encodedName}`,
    };
  });

  const formats = sortFormatsWithMp4Preferred(rawFormats);
  const durationRaw = videoFiles[0]?.length;
  const durationSeconds = durationRaw && !Number.isNaN(Number(durationRaw)) ? Math.round(Number(durationRaw)) : null;

  return {
    originalUrl: urlObj.toString(),
    detectedPlatform: 'all',
    detectedPlatformLabel: 'Internet Archive',
    title,
    author: creator,
    thumbnailUrl: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
    durationSeconds,
    downloadable: formats.length > 0,
    limitationReason:
      formats.length === 0
        ? 'No directly downloadable MP4, WebM, or OGV video files were found in this Internet Archive item.'
        : null,
    formats,
    serverId: server.id,
    serverName: server.name,
  };
}

async function analyzeWikimediaCommons(urlObj: URL, server: ServerEndpointConfig): Promise<VideoAnalysisResult | null> {
  const fileMatch = urlObj.pathname.match(/\/wiki\/(File:[^?#]+)/i) || urlObj.hash.match(/\/media\/(File:[^?#]+)/i);
  if (!fileMatch) return null;

  const fileTitle = decodeURIComponent(fileMatch[1]);
  const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    fileTitle
  )}&prop=videoinfo&viprop=url|size|mime|thumburl|derivatives&viurlwidth=640&format=json`;

  const { response } = await safeFetch(apiUrl, {
    timeoutMs: server.timeoutMs,
    userAgent: 'VidSaveMediaClient/1.0',
  });
  if (!response.ok) return null;

  const data = (await response.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
          videoinfo?: Array<{
            url?: string;
            thumburl?: string;
            size?: number;
            width?: number;
            height?: number;
            duration?: number;
            mime?: string;
            derivatives?: Array<{
              src?: string;
              type?: string;
              width?: number;
              height?: number;
              transcodekey?: string;
            }>;
          }>;
        }
      >;
    };
  };

  const pages = data.query?.pages ? Object.values(data.query.pages) : [];
  const page = pages[0];
  const info = page?.videoinfo?.[0];
  if (!info || !info.url) return null;

  const rawFormats: VideoFormatOption[] = [];

  const origExt = getExtensionFromUrlOrMime(info.url, info.mime);
  const origRes = normalizeResolutionLabel(typeof info.height === 'number' ? info.height : null, info.url);
  rawFormats.push({
    id: 'wikimedia-original',
    label: `${origRes.quality} ${origExt.toUpperCase()}`,
    quality: origRes.quality,
    resolutionHeight: origRes.height,
    container: origExt,
    sizeBytes: typeof info.size === 'number' ? info.size : null,
    downloadUrl: info.url,
  });

  const derivativeCandidates = (info.derivatives ?? []).filter((d) => {
    if (!d.src || !d.type) return false;
    const mimeLower = d.type.toLowerCase();
    return mimeLower.startsWith('video/') && !d.src.endsWith('.mpd') && !d.src.endsWith('.m3u8');
  });

  derivativeCandidates.forEach((d, idx) => {
    const src = d.src!;
    const ext = getExtensionFromUrlOrMime(src, d.type);
    const res = normalizeResolutionLabel(typeof d.height === 'number' ? d.height : null, d.transcodekey || src);
    rawFormats.push({
      id: `wikimedia-deriv-${idx}`,
      label: `${res.quality} ${ext.toUpperCase()}`,
      quality: res.quality,
      resolutionHeight: res.height,
      container: ext,
      sizeBytes: null,
      downloadUrl: src,
    });
  });

  const formats = sortFormatsWithMp4Preferred(rawFormats);

  return {
    originalUrl: urlObj.toString(),
    detectedPlatform: 'all',
    detectedPlatformLabel: 'Wikimedia Commons',
    title: decodeHtmlEntities((page.title || fileTitle).replace(/^File:/, '').replace(/_/g, ' ')),
    author: 'Wikimedia Commons',
    thumbnailUrl: info.thumburl ?? null,
    durationSeconds: info.duration ? Math.round(info.duration) : null,
    downloadable: formats.length > 0,
    limitationReason: null,
    formats,
    serverId: server.id,
    serverName: server.name,
  };
}

function extractYouTubeVideoId(urlObj: URL): string | null {
  const host = urlObj.hostname.toLowerCase();
  if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
    const seg = urlObj.pathname.replace(/^\/+/, '').split('/')[0];
    return /^[A-Za-z0-9_-]{11}$/.test(seg) ? seg : null;
  }

  if (urlObj.pathname.startsWith('/attribution_link')) {
    const nested = urlObj.searchParams.get('u');
    if (nested) {
      try {
        const nestedUrl = new URL(nested, 'https://www.youtube.com');
        const nestedId = extractYouTubeVideoId(nestedUrl);
        if (nestedId) return nestedId;
      } catch {
        // ignore malformed nested attribution URL
      }
    }
  }

  const vParam = urlObj.searchParams.get('v');
  if (vParam && /^[A-Za-z0-9_-]{11}$/.test(vParam)) {
    return vParam;
  }

  const pathMatch = urlObj.pathname.match(/^\/(?:shorts|live|embed|e|v)\/([A-Za-z0-9_-]{11})(?:[/?#]|$)/);
  if (pathMatch) {
    return pathMatch[1];
  }
  return null;
}

function parseIso8601Duration(iso: string | undefined | null): number | null {
  if (!iso) return null;
  const match = iso.trim().match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return null;
  const days = match[1] ? Number.parseInt(match[1], 10) : 0;
  const hours = match[2] ? Number.parseInt(match[2], 10) : 0;
  const minutes = match[3] ? Number.parseInt(match[3], 10) : 0;
  const seconds = match[4] ? Number.parseInt(match[4], 10) : 0;
  const total = days * 86400 + hours * 3600 + minutes * 60 + seconds;
  return total > 0 ? total : null;
}

async function analyzeYouTube(urlObj: URL, server: ServerEndpointConfig): Promise<VideoAnalysisResult> {
  const videoId = extractYouTubeVideoId(urlObj);
  const canonicalUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : urlObj.toString();

  let title = 'YouTube Video';
  let author: string | null = null;
  let thumbnailUrl: string | null = null;
  let durationSeconds: number | null = null;
  let license: string | null = null;
  let dataApiMissingVideo = false;
  let metadataSource = 'YouTube oEmbed';

  // 1. Official YouTube Data API v3 when YOUTUBE_API_KEY is configured
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (apiKey && videoId) {
    try {
      const apiUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status&id=${encodeURIComponent(
        videoId
      )}&key=${encodeURIComponent(apiKey)}`;
      const { response } = await safeFetch(apiUrl, {
        timeoutMs: Math.min(server.timeoutMs, 10000),
        userAgent: server.userAgent,
      });
      if (response.ok) {
        const data = (await response.json()) as {
          items?: Array<{
            snippet?: {
              title?: string;
              channelTitle?: string;
              thumbnails?: Record<string, { url?: string }>;
            };
            contentDetails?: { duration?: string };
            status?: { license?: string; privacyStatus?: string };
          }>;
        };
        const item = data.items?.[0];
        if (!item) {
          dataApiMissingVideo = true;
        } else {
          metadataSource = 'YouTube Data API v3';
          if (item.snippet?.title) title = decodeHtmlEntities(item.snippet.title);
          if (item.snippet?.channelTitle) author = decodeHtmlEntities(item.snippet.channelTitle);
          const thumbs = item.snippet?.thumbnails;
          thumbnailUrl =
            thumbs?.maxres?.url ||
            thumbs?.standard?.url ||
            thumbs?.high?.url ||
            thumbs?.medium?.url ||
            thumbs?.default?.url ||
            null;
          durationSeconds = parseIso8601Duration(item.contentDetails?.duration);
          license = item.status?.license ?? null;
        }
      }
    } catch {
      // fall through to official oEmbed
    }
  }

  // 2. Official YouTube oEmbed API (works for public Watch, Shorts, Live, Embed, and youtu.be URLs)
  let oembedFailedStatus: number | null = null;
  if (!dataApiMissingVideo && (title === 'YouTube Video' || !author || !thumbnailUrl)) {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;
    try {
      const { response } = await safeFetch(oembedUrl, {
        timeoutMs: Math.min(server.timeoutMs, 10000),
        userAgent: server.userAgent,
      });
      if (response.ok) {
        const data = (await response.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
          html?: string;
        };
        if (title === 'YouTube Video') {
          if (data.title) {
            title = decodeHtmlEntities(data.title);
          } else if (data.html) {
            const iframeTitle = data.html.match(/\btitle=["']([^"']+)["']/i)?.[1];
            if (iframeTitle) title = decodeHtmlEntities(iframeTitle);
          }
        }
        if (!author && data.author_name) author = decodeHtmlEntities(data.author_name);
        if (!thumbnailUrl) {
          thumbnailUrl = data.thumbnail_url || (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);
        }
      } else {
        oembedFailedStatus = response.status;
      }
    } catch {
      // fallback defaults
    }
  }

  // 3. Public metadata lookup for duration (and Live channel/title/thumbnail when oEmbed omits them)
  if (
    videoId &&
    !dataApiMissingVideo &&
    oembedFailedStatus !== 404 &&
    (durationSeconds === null || !author || title === 'YouTube Video' || !thumbnailUrl)
  ) {
    try {
      const { response } = await safeFetch(canonicalUrl, {
        headers: {
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        timeoutMs: Math.min(server.timeoutMs, 8000),
        userAgent: server.userAgent,
      });
      if (response.ok) {
        const html = await readTextLimited(response, 1_500_000);
        if (title === 'YouTube Video') {
          const ogTitle = extractMetaContent(html, 'og:title');
          if (ogTitle) title = ogTitle;
        }
        if (!author) {
          const channelMatch =
            html.match(/"ownerChannelName"\s*:\s*"([^"]+)"/)?.[1] ||
            html.match(/"author"\s*:\s*"([^"]+)"/)?.[1] ||
            html.match(/<link[^>]+itemprop=["']name["'][^>]+content=["']([^"']+)["']/i)?.[1];
          if (channelMatch) author = unescapeJsonStringLiteral(channelMatch);
        }
        if (!thumbnailUrl) {
          const ogImg = extractMetaContent(html, 'og:image');
          if (ogImg) thumbnailUrl = ogImg;
        }
        if (durationSeconds === null) {
          const isLiveNow = /"isLiveNow"\s*:\s*true/i.test(html);
          if (!isLiveNow) {
            const lengthSecMatch = html.match(/"lengthSeconds"\s*:\s*"(\d+)"/);
            const approxMsMatch = html.match(/"approxDurationMs"\s*:\s*"(\d+)"/);
            const metaDuration = html.match(/itemprop=["']duration["'][^>]+content=["']([^"']+)["']/i)?.[1];
            if (lengthSecMatch?.[1]) {
              const parsed = Number.parseInt(lengthSecMatch[1], 10);
              if (parsed > 0) durationSeconds = parsed;
            } else if (approxMsMatch?.[1]) {
              const parsed = Math.round(Number.parseInt(approxMsMatch[1], 10) / 1000);
              if (parsed > 0) durationSeconds = parsed;
            } else if (metaDuration) {
              durationSeconds = parseIso8601Duration(metaDuration);
            }
          }
        }
      }
    } catch {
      // ignore optional metadata lookup errors
    }
  }

  let limitationReason: string;
  if (!videoId) {
    limitationReason =
      'This YouTube link does not point to an individual video. Paste a specific Watch, Shorts, Live, Embed, or youtu.be video link.';
  } else if (dataApiMissingVideo || oembedFailedStatus === 404) {
    limitationReason =
      'This YouTube video could not be found, is private, or has been removed.';
  } else if (oembedFailedStatus === 401 || oembedFailedStatus === 403) {
    limitationReason =
      'This YouTube video restricts public metadata access or requires sign-in. Use "Open Original Video" below to watch it on YouTube.';
  } else if (license === 'creativeCommon') {
    limitationReason = `Video details loaded via ${metadataSource} (Creative Commons). Direct YouTube video downloading is unavailable here—use "Open Original Video" below to watch on YouTube.`;
  } else {
    limitationReason = `Video details loaded via ${metadataSource}. Direct YouTube video downloading is currently unavailable under YouTube stream restrictions—use "Open Original Video" below to watch on YouTube.`;
  }

  return {
    originalUrl: urlObj.toString(),
    detectedPlatform: 'youtube',
    detectedPlatformLabel: 'YouTube',
    title,
    author,
    thumbnailUrl,
    durationSeconds,
    downloadable: false,
    limitationReason,
    formats: [],
    serverId: server.id,
    serverName: server.name,
  };
}

async function analyzeVimeoOEmbed(urlObj: URL, server: ServerEndpointConfig): Promise<VideoAnalysisResult> {
  const oembedUrl = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(urlObj.toString())}`;
  let title = 'Vimeo Video';
  let author: string | null = null;
  let thumbnailUrl: string | null = null;
  let durationSeconds: number | null = null;

  try {
    const { response } = await safeFetch(oembedUrl, {
      timeoutMs: Math.min(server.timeoutMs, 10000),
      userAgent: server.userAgent,
    });
    if (response.ok) {
      const data = (await response.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
        duration?: number;
      };
      if (data.title) title = decodeHtmlEntities(data.title);
      if (data.author_name) author = decodeHtmlEntities(data.author_name);
      if (data.thumbnail_url) thumbnailUrl = data.thumbnail_url;
      if (typeof data.duration === 'number') durationSeconds = data.duration;
    }
  } catch {
    // ignore
  }

  return {
    originalUrl: urlObj.toString(),
    detectedPlatform: 'all',
    detectedPlatformLabel: 'Vimeo',
    title,
    author,
    thumbnailUrl,
    durationSeconds,
    downloadable: false,
    limitationReason:
      'Vimeo uses protected player streams that require creator-enabled download links or an authorized Vimeo API token.',
    formats: [],
    serverId: server.id,
    serverName: server.name,
  };
}

function extractMetaContent(html: string, key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patternA = new RegExp(
    `<meta\\b[^>]*\\b(?:property|name)=["']${escaped}["'][^>]*\\bcontent=["']([^"']*)["']`,
    'i'
  );
  const patternB = new RegExp(
    `<meta\\b[^>]*\\bcontent=["']([^"']*)["'][^>]*\\b(?:property|name)=["']${escaped}["']`,
    'i'
  );
  const match = html.match(patternA) || html.match(patternB);
  return match?.[1] ? decodeHtmlEntities(match[1]) : null;
}

function extractTitleTag(html: string): string | null {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match?.[1] ? decodeHtmlEntities(match[1]) : null;
}

interface HtmlVideoCandidate {
  url: string;
  hintText: string;
  heightHint: number | null;
}

function extractVideoCandidatesFromHtml(html: string, baseUrl: string): HtmlVideoCandidate[] {
  const found = new Map<string, HtmlVideoCandidate>();

  const addCandidate = (rawUrl: string, hintText = '', heightHint: number | null = null) => {
    try {
      const cleaned = unescapeJsonStringLiteral(rawUrl);
      if (!cleaned || cleaned.includes('.m3u8') || cleaned.includes('.mpd')) return;
      const resolved = new URL(cleaned, baseUrl).toString();
      if (!found.has(resolved)) {
        found.set(resolved, { url: resolved, hintText, heightHint });
      }
    } catch {
      // ignore
    }
  };

  // 1. OpenGraph & Twitter video meta tags
  const metaKeys = ['og:video:secure_url', 'og:video:url', 'og:video', 'twitter:player:stream'];
  for (const key of metaKeys) {
    const val = extractMetaContent(html, key);
    if (val) addCandidate(val, key);
  }

  // 2. HTML5 <video> and <source> tags
  const tagRegex = /<(?:video|source)\b([^>]+)>/gi;
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(html)) !== null) {
    const attrs = m[1];
    const srcMatch = attrs.match(/\bsrc=["']([^"']+)["']/i);
    if (srcMatch?.[1]) {
      const labelMatch = attrs.match(/\b(?:label|res|size|data-res|data-quality|title)=["']([^"']+)["']/i);
      addCandidate(srcMatch[1], labelMatch?.[1] ?? '');
    }
  }

  // 3. Facebook public video fields (HD and SD native MP4 URLs with unicode escapes)
  const fbHdRegex = /"(?:browser_native_hd_url|playable_url_quality_hd)"\s*:\s*"([^"]+)"/gi;
  while ((m = fbHdRegex.exec(html)) !== null) {
    addCandidate(m[1], 'HD', 720);
  }
  const fbSdRegex = /"(?:browser_native_sd_url|playable_url)"\s*:\s*"([^"]+)"/gi;
  while ((m = fbSdRegex.exec(html)) !== null) {
    addCandidate(m[1], 'SD', 360);
  }

  // 4. Pinterest public video_list entries (e.g. V_720P, V_480P, V_360P)
  const pinVideoRegex = /"V_(\d+P|EXP\d+)"\s*:\s*\{[^}]*"url"\s*:\s*"([^"]+\.mp4[^"]*)"[^}]*(?:"height"\s*:\s*(\d+))?/gi;
  while ((m = pinVideoRegex.exec(html)) !== null) {
    const h = m[3] ? Number.parseInt(m[3], 10) : null;
    addCandidate(m[2], m[1], Number.isNaN(h) ? null : h);
  }

  // 5. Instagram / generic JSON "video_url" or "video_versions"
  const igVideoRegex = /"video_url"\s*:\s*"([^"]+)"/gi;
  while ((m = igVideoRegex.exec(html)) !== null) {
    addCandidate(m[1], 'HD');
  }
  const igVersionRegex = /"video_versions"\s*:\s*\[([^\]]+)\]/gi;
  while ((m = igVersionRegex.exec(html)) !== null) {
    const block = m[1];
    const itemRegex = /"height"\s*:\s*(\d+)[^}]*"url"\s*:\s*"([^"]+)"/gi;
    let im: RegExpExecArray | null;
    while ((im = itemRegex.exec(block)) !== null) {
      const h = Number.parseInt(im[1], 10);
      addCandidate(im[2], `${h}p`, Number.isNaN(h) ? null : h);
    }
  }

  // 5b. Kuaishou & Kwai public video fields (photoUrl, mp4Url, playUrl, mainMvUrls)
  const kuaishouUrlRegex = /"(?:photoUrl|mp4Url|playUrl|videoUrl)"\s*:\s*"([^"]+)"/gi;
  while ((m = kuaishouUrlRegex.exec(html)) !== null) {
    addCandidate(m[1], 'HD', 720);
  }
  const kuaishouMvRegex = /"mainMvUrls"\s*:\s*\[([^\]]+)\]/gi;
  while ((m = kuaishouMvRegex.exec(html)) !== null) {
    const block = m[1];
    const urlItemRegex = /"url"\s*:\s*"([^"]+)"/gi;
    let um: RegExpExecArray | null;
    while ((um = urlItemRegex.exec(block)) !== null) {
      addCandidate(um[1], 'HD', 720);
    }
  }

  // 6. JSON-LD VideoObject
  const jsonLdRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  while ((m = jsonLdRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(m[1]) as Record<string, unknown> | Array<Record<string, unknown>>;
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (typeof item?.contentUrl === 'string') {
          addCandidate(item.contentUrl, typeof item.videoQuality === 'string' ? item.videoQuality : '');
        }
        if (Array.isArray(item?.encoding)) {
          for (const enc of item.encoding) {
            if (enc && typeof enc === 'object' && typeof (enc as Record<string, unknown>).contentUrl === 'string') {
              const rec = enc as Record<string, unknown>;
              addCandidate(
                rec.contentUrl as string,
                typeof rec.videoQuality === 'string' ? rec.videoQuality : ''
              );
            }
          }
        }
      }
    } catch {
      // ignore invalid JSON-LD
    }
  }

  // 7. Generic direct .mp4/.webm/.mov URLs inside HTML/JSON (including \u002F escaped slashes)
  const unescapedForScan = html
    .replace(/\\\//g, '/')
    .replace(/\\u002F/gi, '/')
    .replace(/\\u0025/gi, '%')
    .replace(/\\u0026/gi, '&')
    .replace(/\\u003D/gi, '=')
    .replace(/\\u003F/gi, '?');
  const directMediaRegex = /https:\/\/[^"'\\\s<>]+\.(?:mp4|webm|mov|m4v)(?:\?[^"'\\\s<>]*)?/gi;
  let mediaMatch: RegExpExecArray | null;
  let count = 0;
  while ((mediaMatch = directMediaRegex.exec(unescapedForScan)) !== null && count < 12) {
    addCandidate(mediaMatch[0], mediaMatch[0]);
    count += 1;
  }

  return Array.from(found.values());
}

async function analyzeOpenWebPage(
  urlObj: URL,
  platform: { id: SupportedPlatformId; label: string },
  server: ServerEndpointConfig
): Promise<VideoAnalysisResult> {
  // Check if URL is directly a video stream first
  const headProbe = await probeVideoHeaders(urlObj.toString(), server);
  if (headProbe.ok) {
    const ext = getExtensionFromUrlOrMime(headProbe.finalUrl, headProbe.contentType);
    const filenameTitle = decodeHtmlEntities(
      decodeURIComponent(urlObj.pathname.split('/').pop() || 'Direct Video').replace(/\.[^/.]+$/, '')
    );
    const res = normalizeResolutionLabel(null, urlObj.toString());
    return {
      originalUrl: urlObj.toString(),
      detectedPlatform: platform.id,
      detectedPlatformLabel: platform.label,
      title: filenameTitle || 'Direct Video Stream',
      author: urlObj.hostname,
      thumbnailUrl: null,
      durationSeconds: null,
      downloadable: true,
      limitationReason: null,
      formats: [
        {
          id: 'direct-original',
          label: `${res.quality} ${ext.toUpperCase()}`,
          quality: res.quality,
          resolutionHeight: res.height,
          container: ext,
          sizeBytes: headProbe.sizeBytes,
          downloadUrl: headProbe.finalUrl,
        },
      ],
      serverId: server.id,
      serverName: server.name,
    };
  }

  const { response, finalUrl } = await safeFetch(urlObj.toString(), {
    headers: {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    timeoutMs: server.timeoutMs,
    userAgent: server.userAgent,
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403 || response.status === 404 || response.status === 429) {
      const reason =
        response.status === 404
          ? `${platform.label} returned HTTP 404 (video not found or expired).`
          : `${platform.label} requires authentication or restricted access (HTTP ${response.status}).`;

      return {
        originalUrl: urlObj.toString(),
        detectedPlatform: platform.id,
        detectedPlatformLabel: platform.label,
        title: `${platform.label} Video`,
        author: urlObj.hostname,
        thumbnailUrl: null,
        durationSeconds: null,
        downloadable: false,
        limitationReason: reason,
        formats: [],
        serverId: server.id,
        serverName: server.name,
      };
    }
    throw new Error(`Source page returned HTTP ${response.status}.`);
  }

  const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
  if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
    throw new Error(
      `Unsupported content type (${contentType || 'unknown'}). Provide a direct video link or public video page.`
    );
  }

  const html = await readTextLimited(response);
  const kuaishouCaption = html.match(/"caption"\s*:\s*"([^"]{2,180})"/)?.[1];
  const kuaishouCover = html.match(/"(?:coverUrl|poster)"\s*:\s*"([^"]+)"/)?.[1];
  const kuaishouAuthor = html.match(/"userName"\s*:\s*"([^"]{1,80})"/)?.[1];

  const title =
    extractMetaContent(html, 'og:title') ||
    extractMetaContent(html, 'twitter:title') ||
    (kuaishouCaption ? unescapeJsonStringLiteral(kuaishouCaption) : null) ||
    extractTitleTag(html) ||
    `${platform.label} Video`;
  const thumbnailUrl =
    extractMetaContent(html, 'og:image') ||
    extractMetaContent(html, 'twitter:image') ||
    (kuaishouCover ? unescapeJsonStringLiteral(kuaishouCover) : null) ||
    null;
  const author =
    extractMetaContent(html, 'og:site_name') ||
    (kuaishouAuthor ? unescapeJsonStringLiteral(kuaishouAuthor) : null) ||
    urlObj.hostname;

  const candidates = extractVideoCandidatesFromHtml(html, finalUrl).slice(0, 12);
  const probed = await Promise.all(
    candidates.map(async (candidate, idx) => {
      try {
        await assertPublicHttpUrl(candidate.url);
        const probe = await probeVideoHeaders(candidate.url, server);
        if (!probe.ok) return null;
        const ext = getExtensionFromUrlOrMime(probe.finalUrl, probe.contentType);
        const res = normalizeResolutionLabel(candidate.heightHint, `${candidate.hintText} ${probe.finalUrl}`);
        return {
          id: `web-${idx}`,
          label: `${res.quality} ${ext.toUpperCase()}`,
          quality: res.quality,
          resolutionHeight: res.height,
          container: ext,
          sizeBytes: probe.sizeBytes,
          downloadUrl: probe.finalUrl,
        } satisfies VideoFormatOption;
      } catch {
        return null;
      }
    })
  );

  const validFormats = sortFormatsWithMp4Preferred(
    probed.filter((item): item is VideoFormatOption => item !== null)
  );

  if (validFormats.length === 0) {
    const restrictedPlatformNote =
      platform.id === 'instagram' ||
      platform.id === 'facebook' ||
      platform.id === 'snapchat' ||
      platform.id === 'pinterest' ||
      platform.id === 'kuaishou'
        ? `${platform.label} requires sign-in or does not expose a publicly downloadable video stream on this URL.`
        : 'No publicly accessible MP4, WebM, or MOV video stream was found on this page. The video may require authentication or use protected streaming.';

    return {
      originalUrl: urlObj.toString(),
      detectedPlatform: platform.id,
      detectedPlatformLabel: platform.label,
      title,
      author,
      thumbnailUrl,
      durationSeconds: null,
      downloadable: false,
      limitationReason: restrictedPlatformNote,
      formats: [],
      serverId: server.id,
      serverName: server.name,
    };
  }

  return {
    originalUrl: urlObj.toString(),
    detectedPlatform: platform.id,
    detectedPlatformLabel: platform.label,
    title,
    author,
    thumbnailUrl,
    durationSeconds: null,
    downloadable: true,
    limitationReason: null,
    formats: validFormats,
    serverId: server.id,
    serverName: server.name,
  };
}

interface CachedStreamRequestOptions {
  headers: Record<string, string>;
  userAgent: string;
  expiresAt: number;
}

const STREAM_REQUEST_CACHE = new Map<string, CachedStreamRequestOptions>();
const STREAM_CACHE_TTL_MS = 15 * 60 * 1000;
const STREAM_CACHE_MAX_ENTRIES = 300;

function setCachedStreamOptions(streamUrl: string, headers: Record<string, string>, userAgent: string): void {
  const now = Date.now();
  if (STREAM_REQUEST_CACHE.size >= STREAM_CACHE_MAX_ENTRIES) {
    for (const [key, val] of STREAM_REQUEST_CACHE) {
      if (val.expiresAt <= now || STREAM_REQUEST_CACHE.size >= STREAM_CACHE_MAX_ENTRIES) {
        STREAM_REQUEST_CACHE.delete(key);
        if (STREAM_REQUEST_CACHE.size < STREAM_CACHE_MAX_ENTRIES) break;
      }
    }
  }
  STREAM_REQUEST_CACHE.set(streamUrl, {
    headers,
    userAgent,
    expiresAt: now + STREAM_CACHE_TTL_MS,
  });
}

export function getCachedStreamOptions(
  streamUrl: string
): { headers?: Record<string, string>; userAgent?: string } | null {
  const entry = STREAM_REQUEST_CACHE.get(streamUrl);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    STREAM_REQUEST_CACHE.delete(streamUrl);
    return null;
  }
  return { headers: entry.headers, userAgent: entry.userAgent };
}

async function analyzeTikTok(urlObj: URL, server: ServerEndpointConfig): Promise<VideoAnalysisResult> {
  const fetchTikTokPage = async (ua: string) => {
    const { response, finalUrl } = await safeFetch(urlObj.toString(), {
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      timeoutMs: server.timeoutMs,
      userAgent: ua,
    });
    const setCookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
    const cookieHeader = setCookies.map((c) => c.split(';')[0]).filter(Boolean).join('; ');
    const html = response.ok ? await readTextLimited(response, 2_500_000) : '';
    return { ok: response.ok, status: response.status, finalUrl, cookieHeader, html, ua };
  };

  let page = await fetchTikTokPage(server.userAgent);
  const fallbackUa = 'Mozilla/5.0 (compatible; VidSaveMediaClient/1.0)';
  if (
    (!page.ok || (!page.html.includes('__UNIVERSAL_DATA_FOR_REHYDRATION__') && !page.html.includes('SIGI_STATE'))) &&
    server.userAgent !== fallbackUa
  ) {
    const retry = await fetchTikTokPage(fallbackUa);
    if (retry.ok && (retry.html.includes('__UNIVERSAL_DATA_FOR_REHYDRATION__') || retry.html.includes('SIGI_STATE'))) {
      page = retry;
    }
  }

  if (!page.ok) {
    return {
      originalUrl: urlObj.toString(),
      detectedPlatform: 'tiktok',
      detectedPlatformLabel: 'TikTok',
      title: 'TikTok Video',
      author: 'TikTok',
      thumbnailUrl: null,
      durationSeconds: null,
      downloadable: false,
      limitationReason: `TikTok returned HTTP ${page.status} or restricted public access for this video link.`,
      formats: [],
      serverId: server.id,
      serverName: server.name,
    };
  }

  interface TikTokBitrateEntry {
    GearName?: string;
    Bitrate?: number;
    PlayAddr?: {
      Width?: number;
      Height?: number;
      DataSize?: number | string;
      UrlList?: string[];
    };
  }
  interface TikTokItemStruct {
    desc?: string;
    author?: { nickname?: string; uniqueId?: string };
    video?: {
      duration?: number;
      cover?: string;
      originCover?: string;
      playAddr?: string;
      downloadAddr?: string;
      width?: number;
      height?: number;
      bitrateInfo?: TikTokBitrateEntry[];
    };
  }

  let item: TikTokItemStruct | null = null;
  const rehydMatch = page.html.match(/<script\b[^>]*id=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (rehydMatch?.[1]) {
    try {
      const parsed = JSON.parse(rehydMatch[1]) as {
        ['__DEFAULT_SCOPE__']?: {
          ['webapp.video-detail']?: {
            statusCode?: number;
            itemInfo?: { itemStruct?: TikTokItemStruct };
          };
        };
      };
      item = parsed?.['__DEFAULT_SCOPE__']?.['webapp.video-detail']?.itemInfo?.itemStruct ?? null;
    } catch {
      // ignore malformed JSON
    }
  }

  if (!item) {
    const sigiMatch = page.html.match(/<script\b[^>]*id=["']SIGI_STATE["'][^>]*>([\s\S]*?)<\/script>/i);
    if (sigiMatch?.[1]) {
      try {
        const parsed = JSON.parse(sigiMatch[1]) as { ItemModule?: Record<string, TikTokItemStruct> };
        const firstKey = parsed.ItemModule ? Object.keys(parsed.ItemModule)[0] : undefined;
        if (firstKey && parsed.ItemModule) {
          item = parsed.ItemModule[firstKey];
        }
      } catch {
        // ignore malformed SIGI_STATE
      }
    }
  }

  const title = decodeHtmlEntities(
    item?.desc ||
      extractMetaContent(page.html, 'og:title') ||
      extractTitleTag(page.html) ||
      'TikTok Video'
  );
  const authorRaw =
    item?.author?.nickname ||
    (item?.author?.uniqueId ? `@${item.author.uniqueId}` : null) ||
    extractMetaContent(page.html, 'og:site_name') ||
    'TikTok';
  const author = decodeHtmlEntities(authorRaw);
  const thumbnailUrl =
    item?.video?.originCover ||
    item?.video?.cover ||
    extractMetaContent(page.html, 'og:image') ||
    null;
  const durationSeconds =
    typeof item?.video?.duration === 'number' && item.video.duration > 0
      ? Math.round(item.video.duration)
      : null;

  interface TikTokStreamCandidate {
    url: string;
    quality: string;
    height: number | null;
    sizeHint: number | null;
  }

  const byQuality = new Map<string, TikTokStreamCandidate>();
  const registerCandidate = (url: string | undefined, w?: number, h?: number, gear?: string, sizeHint?: number | string) => {
    if (!url || !url.startsWith('http')) return;
    const minDim = typeof w === 'number' && typeof h === 'number' && w > 0 && h > 0 ? Math.min(w, h) : h ?? null;
    const res = normalizeResolutionLabel(minDim, gear || '');
    const parsedSize =
      typeof sizeHint === 'number'
        ? sizeHint
        : typeof sizeHint === 'string' && /^\d+$/.test(sizeHint)
          ? Number(sizeHint)
          : null;
    const existing = byQuality.get(res.quality);
    if (!existing || (parsedSize ?? 0) > (existing.sizeHint ?? 0)) {
      byQuality.set(res.quality, {
        url,
        quality: res.quality,
        height: res.height,
        sizeHint: parsedSize,
      });
    }
  };

  for (const b of item?.video?.bitrateInfo ?? []) {
    registerCandidate(b.PlayAddr?.UrlList?.[0], b.PlayAddr?.Width, b.PlayAddr?.Height, b.GearName, b.PlayAddr?.DataSize);
  }
  if (byQuality.size === 0) {
    registerCandidate(item?.video?.playAddr, item?.video?.width, item?.video?.height, 'HD');
    registerCandidate(item?.video?.downloadAddr, item?.video?.width, item?.video?.height, 'Original');
  }

  const streamHeaders: Record<string, string> = {
    Referer: 'https://www.tiktok.com/',
  };
  if (page.cookieHeader) {
    streamHeaders.Cookie = page.cookieHeader;
  }

  const probedFormats = await Promise.all(
    Array.from(byQuality.values()).map(async (cand, idx) => {
      try {
        await assertPublicHttpUrl(cand.url);
        const { response, finalUrl } = await safeFetch(cand.url, {
          method: 'HEAD',
          headers: streamHeaders,
          timeoutMs: Math.min(server.timeoutMs, 10000),
          userAgent: page.ua,
        });
        const ct = response.headers.get('content-type')?.toLowerCase() ?? null;
        if (!response.ok || !ct || (!ct.startsWith('video/') && ct !== 'application/octet-stream')) {
          return null;
        }
        const lenRaw = response.headers.get('content-length');
        const sizeBytes = lenRaw && /^\d+$/.test(lenRaw) ? Number(lenRaw) : cand.sizeHint;
        const ext = getExtensionFromUrlOrMime(finalUrl, ct);

        setCachedStreamOptions(finalUrl, streamHeaders, page.ua);
        if (cand.url !== finalUrl) {
          setCachedStreamOptions(cand.url, streamHeaders, page.ua);
        }

        return {
          id: `tiktok-${idx}`,
          label: `${cand.quality} ${ext.toUpperCase()}`,
          quality: cand.quality,
          resolutionHeight: cand.height,
          container: ext,
          sizeBytes: sizeBytes ?? null,
          downloadUrl: finalUrl,
        } satisfies VideoFormatOption;
      } catch {
        return null;
      }
    })
  );

  const formats = sortFormatsWithMp4Preferred(
    probedFormats.filter((f): f is VideoFormatOption => f !== null)
  );

  if (formats.length === 0) {
    return {
      originalUrl: urlObj.toString(),
      detectedPlatform: 'tiktok',
      detectedPlatformLabel: 'TikTok',
      title,
      author,
      thumbnailUrl,
      durationSeconds,
      downloadable: false,
      limitationReason:
        'TikTok requires sign-in or did not expose a publicly downloadable MP4 stream for this video.',
      formats: [],
      serverId: server.id,
      serverName: server.name,
    };
  }

  return {
    originalUrl: urlObj.toString(),
    detectedPlatform: 'tiktok',
    detectedPlatformLabel: 'TikTok',
    title,
    author,
    thumbnailUrl,
    durationSeconds,
    downloadable: true,
    limitationReason: null,
    formats,
    serverId: server.id,
    serverName: server.name,
  };
}

export async function analyzeVideoUrl(rawUrl: string, server: ServerEndpointConfig): Promise<VideoAnalysisResult> {
  const normalized = normalizeInputUrl(rawUrl);
  const urlObj = await assertPublicHttpUrl(normalized);

  const externalEndpoint = getExternalEndpoint(server);
  if (externalEndpoint) {
    let response: Response;
    try {
      const resObj = await safeFetch(`${externalEndpoint}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlObj.toString() }),
        timeoutMs: server.timeoutMs,
        userAgent: server.userAgent,
      });
      response = resObj.response;
    } catch {
      throw new ServerUnavailableError(`${server.name} external endpoint could not be reached.`);
    }
    if (!response.ok) {
      throw new ServerUnavailableError(`${server.name} external endpoint returned HTTP ${response.status}.`);
    }
    const payload = (await response.json()) as VideoAnalysisResult;
    const verifiedFormats: VideoFormatOption[] = [];
    for (let idx = 0; idx < (payload.formats ?? []).length; idx++) {
      const fmt = payload.formats[idx];
      if (!fmt || typeof fmt.downloadUrl !== 'string' || !fmt.downloadUrl.trim()) continue;
      try {
        await assertPublicHttpUrl(fmt.downloadUrl);
      } catch {
        continue;
      }
      const ext = getExtensionFromUrlOrMime(fmt.downloadUrl, fmt.container ? `video/${fmt.container}` : null);
      const resInfo = normalizeResolutionLabel(
        typeof fmt.resolutionHeight === 'number' ? fmt.resolutionHeight : null,
        `${fmt.quality ?? ''} ${fmt.label ?? ''} ${fmt.downloadUrl}`
      );
      verifiedFormats.push({
        id: fmt.id || `ext-${idx}`,
        label: fmt.label || `${resInfo.quality} ${ext.toUpperCase()}`,
        quality: resInfo.quality,
        resolutionHeight: resInfo.height,
        container: ext,
        sizeBytes: typeof fmt.sizeBytes === 'number' && fmt.sizeBytes > 0 ? fmt.sizeBytes : null,
        downloadUrl: fmt.downloadUrl,
      });
    }
    const sortedFormats = sortFormatsWithMp4Preferred(verifiedFormats);
    return {
      ...payload,
      title: decodeHtmlEntities(payload.title || 'Video'),
      author: payload.author ? decodeHtmlEntities(payload.author) : null,
      downloadable: sortedFormats.length > 0,
      formats: sortedFormats,
      serverId: server.id,
      serverName: server.name,
    };
  }

  const platform = detectPlatformFromUrl(urlObj.toString());
  const host = urlObj.hostname.toLowerCase();

  if (host.includes('archive.org')) {
    const archiveRes = await analyzeArchiveOrg(urlObj, server);
    if (archiveRes) return archiveRes;
  }
  if (host.includes('wikimedia.org') || host.includes('wikipedia.org')) {
    const wikiRes = await analyzeWikimediaCommons(urlObj, server);
    if (wikiRes) return wikiRes;
  }
  if (platform.id === 'youtube') {
    return analyzeYouTube(urlObj, server);
  }
  if (platform.id === 'tiktok') {
    return analyzeTikTok(urlObj, server);
  }
  if (host === 'vimeo.com' || host.endsWith('.vimeo.com')) {
    return analyzeVimeoOEmbed(urlObj, server);
  }

  return analyzeOpenWebPage(urlObj, platform, server);
}
