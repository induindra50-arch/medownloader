import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { AdBanner } from './components/AdBanner';
import { DownloaderHome } from './components/DownloaderHome';
import { Header } from './components/Header';
import { PrivacyPolicyPage } from './components/PrivacyPolicyModal';
import { SavedVideos } from './components/SavedVideos';
import {
  initFullPageAdOnce,
  prepareDownloadAdGate,
  triggerDownloadAdIfEligible,
} from './utils/adManager';
import type {
  ActiveTab,
  ActiveView,
  PlatformId,
  SavedVideoItem,
  ServerCheckStatus,
  ServerId,
  ServerItem,
  VideoAnalysisResult,
  VideoFormatOption,
} from './types/downloader';

const SAVED_STORAGE_KEY = 'vidsave_saved_videos_v1';

const DEFAULT_SERVERS: ServerItem[] = [
  { id: 'server-1', name: 'Server 1', role: 'Archive, Wikimedia & oEmbed metadata endpoint', priority: 1, configured: true },
  { id: 'server-2', name: 'Server 2', role: 'OpenGraph & HTML5 video stream inspector', priority: 2, configured: true },
  { id: 'server-3', name: 'Server 3', role: 'Primary media extractor & stream proxy', priority: 3, configured: true },
  { id: 'server-4', name: 'Server 4', role: 'Mobile web mirror & stream relay endpoint', priority: 4, configured: true },
];

function normalizeClientUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const embeddedUrl = trimmed.match(/https?:\/\/[^\s<>"']+/i);
  if (embeddedUrl) return embeddedUrl[0];
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

function detectPlatformClient(urlStr: string): PlatformId | null {
  try {
    const host = new URL(normalizeClientUrl(urlStr)).hostname.toLowerCase();
    if (
      host === 'youtu.be' ||
      host.endsWith('.youtu.be') ||
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host.endsWith('.youtube-nocookie.com')
    ) {
      return 'youtube';
    }
    if (host === 'instagram.com' || host.endsWith('.instagram.com') || host === 'instagr.am') {
      return 'instagram';
    }
    if (host === 'pin.it' || host.includes('pinterest.') || host.endsWith('.pinimg.com')) {
      return 'pinterest';
    }
    if (
      host === 'facebook.com' ||
      host.endsWith('.facebook.com') ||
      host === 'fb.watch' ||
      host === 'fb.com' ||
      host.endsWith('.fb.com')
    ) {
      return 'facebook';
    }
    if (host === 'snapchat.com' || host.endsWith('.snapchat.com')) {
      return 'snapchat';
    }
    if (
      host === 'tiktok.com' ||
      host.endsWith('.tiktok.com') ||
      host === 'vm.tiktok.com' ||
      host === 'vt.tiktok.com'
    ) {
      return 'tiktok';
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
      return 'kuaishou';
    }
    if (
      host === 'archive.org' ||
      host.endsWith('.archive.org') ||
      host.includes('wikimedia.org') ||
      host.includes('wikipedia.org') ||
      host === 'vimeo.com' ||
      host.endsWith('.vimeo.com') ||
      host === 'dailymotion.com' ||
      host.endsWith('.dailymotion.com') ||
      host === 'dai.ly'
    ) {
      return 'all';
    }
    return null;
  } catch {
    return null;
  }
}

function loadPersistedSavedItems(): SavedVideoItem[] {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedVideoItem[];
    if (!Array.isArray(parsed)) return [];
    // Never keep stale "downloading" state across reloads or blob URLs from dead sessions
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          item.status === 'completed' &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          typeof item.streamUrl === 'string' &&
          typeof item.serverId === 'string'
      )
      .map((item) => ({
        ...item,
        blobUrl: undefined,
      }));
  } catch {
    return [];
  }
}

export default function App() {
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformId>('youtube');
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [activeView, setActiveView] = useState<ActiveView>('main');

  const [isHamburgerOpen, setIsHamburgerOpen] = useState(false);
  const [isPlatformMenuOpen, setIsPlatformMenuOpen] = useState(false);

  const [urlInput, setUrlInput] = useState('');
  const [servers, setServers] = useState<ServerItem[]>(DEFAULT_SERVERS);
  const [selectedServerId, setSelectedServerId] = useState<ServerId>('server-1');
  const [serverStatus, setServerStatus] = useState<ServerCheckStatus>('idle');
  const [serverError, setServerError] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<VideoAnalysisResult | null>(null);

  const [savedItems, setSavedItems] = useState<SavedVideoItem[]>(() => loadPersistedSavedItems());
  const [toast, setToast] = useState<{ type: 'info' | 'error'; message: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, type: 'info' | 'error' = 'info') => {
    setToast({ type, message });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3600);
  }, []);

  useEffect(() => {
    initFullPageAdOnce();
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Sync completed items metadata to localStorage
  useEffect(() => {
    try {
      const persistable = savedItems
        .filter((i) => i.status === 'completed')
        .map(({ blobUrl: _unused, ...rest }) => rest);
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // ignore storage quota errors
    }
  }, [savedItems]);

  const checkServerHealth = useCallback(async (serverId: ServerId): Promise<boolean> => {
    setServerStatus('checking');
    setServerError(null);
    try {
      const res = await fetch(`/api/servers/${encodeURIComponent(serverId)}/health`);
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setServerStatus('error');
        setServerError(data.error || 'Selected server is currently unavailable. Please switch to another server.');
        return false;
      }
      setServerStatus('online');
      setServerError(null);
      return true;
    } catch {
      setServerStatus('error');
      setServerError('Unable to reach the selected server. Please try switching to another server.');
      return false;
    }
  }, []);

  // Fetch configured servers from backend and test default Server 1 connection
  useEffect(() => {
    let active = true;
    fetch('/api/servers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { servers?: ServerItem[] } | null) => {
        if (active && data?.servers && data.servers.length > 0) {
          setServers(data.servers);
        }
      })
      .catch(() => {
        // keep defaults if offline
      });
    void checkServerHealth('server-1');
    return () => {
      active = false;
    };
  }, [checkServerHealth]);

  const handleSelectServer = useCallback(
    (serverId: ServerId) => {
      setSelectedServerId(serverId);
      setAnalysisError(null);
      void checkServerHealth(serverId);
    },
    [checkServerHealth]
  );

  const handleUrlChange = useCallback((value: string) => {
    setUrlInput(value);
    setAnalysisError(null);
    const detected = detectPlatformClient(value);
    if (detected) {
      setSelectedPlatform(detected);
    }
  }, []);

  const handleClear = useCallback(() => {
    setUrlInput('');
    setAnalysisError(null);
    setAnalysisResult(null);
  }, []);

  const handlePasteUrl = useCallback(
    (pastedText: string) => {
      handleUrlChange(pastedText);
      showToast('Video link pasted from clipboard.', 'info');
    },
    [handleUrlChange, showToast]
  );

  const handlePrepareDownloadAd = useCallback(() => {
    const normalized = normalizeClientUrl(urlInput);
    if (!normalized) return;
    try {
      const parsed = new URL(normalized);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
      prepareDownloadAdGate();
    } catch {
      // ignore invalid URL
    }
  }, [urlInput]);

  const handleAnalyze = useCallback(async () => {
    const normalized = normalizeClientUrl(urlInput);
    if (!normalized) {
      setAnalysisError('Please paste a video link before tapping Download.');
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(normalized);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Invalid scheme');
      }
    } catch {
      setAnalysisError('Please enter a valid http:// or https:// video link.');
      return;
    }

    if (normalized !== urlInput.trim()) {
      setUrlInput(normalized);
    }

    const detected = detectPlatformClient(normalized);
    if (detected) {
      setSelectedPlatform(detected);
    }

    // Trigger direct ad safely on eligible Download clicks (never blocks download)
    try {
      triggerDownloadAdIfEligible();
    } catch {
      // ignore ad failures
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisResult(null);

    try {
      const res = await fetch(`/api/servers/${encodeURIComponent(selectedServerId)}/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: parsed.toString() }),
      });

      const data = (await res.json()) as VideoAnalysisResult & { error?: string };
      if (!res.ok) {
        if (res.status === 503) {
          setServerStatus('error');
          setServerError(data.error || 'Selected server is unavailable.');
        }
        setAnalysisError(data.error || 'Unable to inspect this video link.');
        return;
      }

      setAnalysisResult(data);
    } catch {
      setAnalysisError('Network error while contacting the server. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  }, [selectedServerId, urlInput]);

  const triggerBrowserSave = useCallback((blobUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const startStreamDownload = useCallback(
    async (item: SavedVideoItem) => {
      const proxyUrl = `/api/servers/${encodeURIComponent(item.serverId)}/download?url=${encodeURIComponent(
        item.streamUrl
      )}&filename=${encodeURIComponent(item.title)}&ext=${encodeURIComponent(item.container)}`;

      try {
        const res = await fetch(proxyUrl);
        if (!res.ok) {
          let errMsg = `Server returned HTTP ${res.status}`;
          try {
            const errJson = (await res.json()) as { error?: string };
            if (errJson.error) errMsg = errJson.error;
          } catch {
            // ignore
          }
          setSavedItems((prev) =>
            prev.map((entry) =>
              entry.id === item.id
                ? { ...entry, status: 'failed', errorMessage: errMsg }
                : entry
            )
          );
          showToast(errMsg, 'error');
          return;
        }

        const totalHeader = res.headers.get('content-length');
        const totalBytes = totalHeader && /^\d+$/.test(totalHeader) ? Number(totalHeader) : null;

        if (!res.body) {
          throw new Error('Browser did not receive a readable video stream.');
        }

        const reader = res.body.getReader();
        const chunks: BlobPart[] = [];
        let downloadedBytes = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            downloadedBytes += value.byteLength;
            const progress = totalBytes
              ? Math.min(99, Math.round((downloadedBytes / totalBytes) * 100))
              : Math.min(95, Math.round(15 + 80 * (1 - Math.exp(-downloadedBytes / (2 * 1024 * 1024)))));

            setSavedItems((prev) =>
              prev.map((entry) =>
                entry.id === item.id
                  ? {
                      ...entry,
                      downloadedBytes,
                      totalBytes: totalBytes ?? entry.totalBytes,
                      progress,
                    }
                  : entry
              )
            );
          }
        }

        const mime = res.headers.get('content-type') || `video/${item.container}`;
        const blob = new Blob(chunks, { type: mime });
        const blobUrl = URL.createObjectURL(blob);

        setSavedItems((prev) =>
          prev.map((entry) =>
            entry.id === item.id
              ? {
                  ...entry,
                  status: 'completed',
                  progress: 100,
                  downloadedBytes,
                  totalBytes: totalBytes ?? downloadedBytes,
                  blobUrl,
                  errorMessage: null,
                }
              : entry
          )
        );

        triggerBrowserSave(blobUrl, item.filename);
        showToast(`Saved "${item.title}" to your device`, 'info');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Download failed.';
        setSavedItems((prev) =>
          prev.map((entry) =>
            entry.id === item.id
              ? { ...entry, status: 'failed', errorMessage: message }
              : entry
          )
        );
        showToast(message, 'error');
      }
    },
    [showToast, triggerBrowserSave]
  );

  const handleConfirmDownload = useCallback(
    (analysis: VideoAnalysisResult, format: VideoFormatOption) => {
      // Prevent duplicate concurrent downloads of the same stream URL
      const alreadyDownloading = savedItems.some(
        (i) => i.streamUrl === format.downloadUrl && i.status === 'downloading'
      );
      if (alreadyDownloading) {
        setActiveTab('saved');
        return;
      }

      const safeFilename = `${
        analysis.title
          .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
          .trim()
          .replace(/\s+/g, '_')
          .slice(0, 60) || 'video'
      }.${format.container}`;

      const newItem: SavedVideoItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        originalUrl: analysis.originalUrl,
        title: analysis.title,
        platformLabel: analysis.detectedPlatformLabel,
        platformId: analysis.detectedPlatform,
        quality: format.quality,
        container: format.container,
        thumbnailUrl: analysis.thumbnailUrl,
        status: 'downloading',
        progress: 0,
        downloadedBytes: 0,
        totalBytes: format.sizeBytes,
        errorMessage: null,
        streamUrl: format.downloadUrl,
        serverId: selectedServerId,
        filename: safeFilename,
        createdAt: Date.now(),
      };

      setSavedItems((prev) => [newItem, ...prev]);
      setActiveTab('saved');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      void startStreamDownload(newItem);
    },
    [savedItems, selectedServerId, startStreamDownload]
  );

  const handleRetryDownload = useCallback(
    (item: SavedVideoItem) => {
      const resetItem: SavedVideoItem = {
        ...item,
        status: 'downloading',
        progress: 0,
        downloadedBytes: 0,
        errorMessage: null,
        blobUrl: undefined,
      };
      setSavedItems((prev) => prev.map((entry) => (entry.id === item.id ? resetItem : entry)));
      void startStreamDownload(resetItem);
    },
    [startStreamDownload]
  );

  const handleRemoveItem = useCallback((id: string) => {
    setSavedItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.blobUrl) {
        URL.revokeObjectURL(target.blobUrl);
      }
      return prev.filter((i) => i.id !== id);
    });
  }, []);

  const handleShareApp = useCallback(async () => {
    const shareData = {
      title: 'medownloader — All-in-One Video Downloader',
      text: 'Fast, lightweight video downloader web app.',
      url: window.location.href,
    };

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('App link copied to clipboard.', 'info');
    } catch {
      showToast('Share link: ' + window.location.href, 'info');
    }
  }, [showToast]);

  const activeDownloadUrls = useMemo(() => {
    return new Set(
      savedItems.filter((i) => i.status === 'downloading').map((i) => i.streamUrl)
    );
  }, [savedItems]);

  const activeDownloadCount = activeDownloadUrls.size;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0A2214] via-[#133B22] to-[#08170E] text-[#0D1C13] sm:py-6 sm:px-4">
      <div className="w-full max-w-3xl mx-auto min-h-screen sm:min-h-[calc(100vh-3rem)] flex flex-col bg-[#F6F8F6] sm:rounded-[28px] sm:border-[5px] sm:border-[#09160E] sm:shadow-[0_24px_60px_rgba(0,0,0,0.45)] overflow-x-clip">
        {/* Top Header */}
        <Header
          selectedPlatform={selectedPlatform}
          onSelectPlatform={(platform) => {
            setSelectedPlatform(platform);
            setActiveView('main');
            setActiveTab('home');
          }}
          isHamburgerOpen={isHamburgerOpen}
          setIsHamburgerOpen={setIsHamburgerOpen}
          isPlatformMenuOpen={isPlatformMenuOpen}
          setIsPlatformMenuOpen={setIsPlatformMenuOpen}
          onShareApp={() => void handleShareApp()}
          onOpenPrivacyPolicy={() => setActiveView('privacy')}
        />

        {/* Sleek Dark Emerald Advertisement Slot */}
        <AdBanner />

        {activeView === 'privacy' ? (
          <PrivacyPolicyPage onBack={() => setActiveView('main')} />
        ) : (
          <main className="flex-1 flex flex-col">
            {/* Home and Saved Navigation Tabs */}
            <nav
              aria-label="Primary sections"
              className="grid grid-cols-2 border-b border-[#E2EAE4] bg-white/70 mt-1"
            >
              <button
                type="button"
                onClick={() => setActiveTab('home')}
                aria-current={activeTab === 'home' ? 'page' : undefined}
                className={`relative min-h-[46px] flex items-center justify-center font-display font-bold text-[17px] sm:text-[18px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#16A34A] ${
                  activeTab === 'home'
                    ? 'text-[#0B1911]'
                    : 'text-[#5A6D61] hover:text-[#0B1911]'
                }`}
              >
                <span>Home</span>
                {activeTab === 'home' && (
                  <motion.span
                    layoutId="active-tab-underline"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute bottom-0 left-4 right-4 h-[3px] rounded-t-full bg-[#16A34A]"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('saved')}
                aria-current={activeTab === 'saved' ? 'page' : undefined}
                className={`relative min-h-[46px] flex items-center justify-center gap-1.5 font-display font-bold text-[17px] sm:text-[18px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#16A34A] ${
                  activeTab === 'saved'
                    ? 'text-[#0B1911]'
                    : 'text-[#5A6D61] hover:text-[#0B1911]'
                }`}
              >
                <span>Saved</span>
                {activeDownloadCount > 0 && (
                  <span className="text-xs font-bold tabular-nums text-[#16A34A]">
                    ({activeDownloadCount})
                  </span>
                )}
                {activeTab === 'saved' && (
                  <motion.span
                    layoutId="active-tab-underline"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute bottom-0 left-4 right-4 h-[3px] rounded-t-full bg-[#16A34A]"
                  />
                )}
              </button>
            </nav>

            {/* Tab Content with Smooth Transition */}
            <AnimatePresence mode="wait" initial={false}>
              {activeTab === 'home' ? (
                <motion.div
                  key="home-panel"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.16 }}
                >
                  <DownloaderHome
                    urlInput={urlInput}
                    onUrlChange={handleUrlChange}
                    selectedPlatform={selectedPlatform}
                    onSelectPlatform={setSelectedPlatform}
                    servers={servers}
                    selectedServerId={selectedServerId}
                    serverStatus={serverStatus}
                    serverError={serverError}
                    onSelectServer={handleSelectServer}
                    isAnalyzing={isAnalyzing}
                    analysisError={analysisError}
                    analysisResult={analysisResult}
                    onClear={handleClear}
                    onPasteUrl={handlePasteUrl}
                    onPrepareDownloadAd={handlePrepareDownloadAd}
                    onAnalyze={handleAnalyze}
                    onConfirmDownload={handleConfirmDownload}
                    activeDownloadUrls={activeDownloadUrls}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="saved-panel"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  transition={{ duration: 0.16 }}
                >
                  <SavedVideos
                    items={savedItems}
                    onTriggerSaveFile={(item) => {
                      if (item.blobUrl) {
                        triggerBrowserSave(item.blobUrl, item.filename);
                      }
                    }}
                    onRetryDownload={handleRetryDownload}
                    onRemoveItem={handleRemoveItem}
                    onGoHome={() => setActiveTab('home')}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </main>
        )}
      </div>

      {/* Floating Notification Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md px-4 py-3 rounded-2xl shadow-[0_12px_30px_rgba(10,22,15,0.22)] border flex items-center gap-2.5 text-sm font-medium bg-[#0B1911] border-[#1E3B28] text-white"
          >
            {toast.type === 'error' ? (
              <Info className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="p-1 text-white/60 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
