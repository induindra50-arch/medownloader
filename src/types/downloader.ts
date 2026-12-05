export type PlatformId =
  | 'youtube'
  | 'instagram'
  | 'pinterest'
  | 'facebook'
  | 'snapchat'
  | 'tiktok'
  | 'kuaishou'
  | 'all';

export interface PlatformInfo {
  id: PlatformId;
  name: string;
  shortLabel: string;
  exampleHint: string;
  directDownloadNote: string;
}

export type ServerId = 'server-1' | 'server-2' | 'server-3' | 'server-4';

export interface ServerItem {
  id: ServerId;
  name: string;
  role: string;
  priority: number;
  configured: boolean;
}

export type ServerCheckStatus = 'idle' | 'checking' | 'online' | 'error';

export interface VideoFormatOption {
  id: string;
  label: string;
  quality: string;
  resolutionHeight?: number | null;
  container: string;
  sizeBytes: number | null;
  downloadUrl: string;
}

export interface VideoAnalysisResult {
  originalUrl: string;
  detectedPlatform: PlatformId;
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

export type DownloadStatus = 'downloading' | 'completed' | 'failed';

export interface SavedVideoItem {
  id: string;
  originalUrl: string;
  title: string;
  platformLabel: string;
  platformId: PlatformId;
  quality: string;
  container: string;
  thumbnailUrl: string | null;
  status: DownloadStatus;
  progress: number;
  downloadedBytes: number;
  totalBytes: number | null;
  errorMessage: string | null;
  blobUrl?: string;
  streamUrl: string;
  serverId: ServerId;
  filename: string;
  createdAt: number;
}

export type ActiveTab = 'home' | 'saved';
export type ActiveView = 'main' | 'privacy';

export const SUPPORTED_PLATFORMS: readonly PlatformInfo[] = [
  {
    id: 'tiktok',
    name: 'TikTok',
    shortLabel: 'TikTok',
    exampleHint: 'https://www.tiktok.com/@.../video/...',
    directDownloadNote: 'Extracts public TikTok video details and available MP4 qualities.',
  },
  {
    id: 'kuaishou',
    name: 'Kuaishou',
    shortLabel: 'Kuaishou',
    exampleHint: 'https://www.kuaishou.com/short-video/...',
    directDownloadNote: 'Extracts publicly accessible Kuaishou and Kwai MP4 video streams.',
  },
  {
    id: 'pinterest',
    name: 'Pinterest',
    shortLabel: 'Pinterest',
    exampleHint: 'https://www.pinterest.com/pin/...',
    directDownloadNote: 'Extracts public pin video streams when exposed without login walls.',
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    shortLabel: 'Snapchat',
    exampleHint: 'https://www.snapchat.com/spotlight/...',
    directDownloadNote: 'Checks public Spotlight metadata and open MP4 streams.',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    shortLabel: 'Instagram',
    exampleHint: 'https://www.instagram.com/reel/...',
    directDownloadNote: 'Inspects publicly accessible reel/post streams where permitted.',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    shortLabel: 'Facebook',
    exampleHint: 'https://www.facebook.com/watch/...',
    directDownloadNote: 'Checks publicly accessible video metadata and open streams.',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    shortLabel: 'YouTube',
    exampleHint: 'https://www.youtube.com/watch?v=...',
    directDownloadNote: 'Inspects official oEmbed metadata; direct downloads follow platform authorization rules.',
  },
  {
    id: 'all',
    name: 'All Videos',
    shortLabel: 'All Videos',
    exampleHint: 'Direct .mp4 / .webm, Archive.org, Wikimedia Commons',
    directDownloadNote: 'Supports direct video links, Internet Archive, Wikimedia Commons, and open HTML5 video pages.',
  },
] as const;
