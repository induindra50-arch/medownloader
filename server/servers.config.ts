export type ServerId = 'server-1' | 'server-2' | 'server-3' | 'server-4';

export interface ServerEndpointConfig {
  id: ServerId;
  name: string;
  role: string;
  priority: number;
  builtInPipeline: 'archive' | 'opengraph' | 'primary' | 'mirror';
  userAgent: string;
  timeoutMs: number;
  externalEndpointEnvKey: string;
}

export const SERVER_CONFIGS: readonly ServerEndpointConfig[] = [
  {
    id: 'server-1',
    name: 'Server 1',
    role: 'Primary multi-platform & archive endpoint',
    priority: 1,
    builtInPipeline: 'archive',
    userAgent: 'Mozilla/5.0 (compatible; VidSaveMediaClient/1.0)',
    timeoutMs: 15000,
    externalEndpointEnvKey: 'SERVER_1_ENDPOINT',
  },
  {
    id: 'server-2',
    name: 'Server 2',
    role: 'macOS Chrome OpenGraph & video endpoint',
    priority: 2,
    builtInPipeline: 'opengraph',
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    timeoutMs: 15000,
    externalEndpointEnvKey: 'SERVER_2_ENDPOINT',
  },
  {
    id: 'server-3',
    name: 'Server 3',
    role: 'Windows Chrome media extractor & stream proxy',
    priority: 3,
    builtInPipeline: 'primary',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    timeoutMs: 15000,
    externalEndpointEnvKey: 'SERVER_3_ENDPOINT',
  },
  {
    id: 'server-4',
    name: 'Server 4',
    role: 'Linux Chrome mirror & stream relay endpoint',
    priority: 4,
    builtInPipeline: 'mirror',
    userAgent:
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    timeoutMs: 15000,
    externalEndpointEnvKey: 'SERVER_4_ENDPOINT',
  },
] as const;

export function getServerConfig(serverId: string): ServerEndpointConfig | undefined {
  return SERVER_CONFIGS.find((s) => s.id === serverId);
}

export function getExternalEndpoint(config: ServerEndpointConfig): string | null {
  const raw = process.env[config.externalEndpointEnvKey];
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    return null;
  }
  return null;
}
