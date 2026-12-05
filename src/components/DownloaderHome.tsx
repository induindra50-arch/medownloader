import { useEffect, useRef, useState, type FormEvent, type MouseEvent as ReactMouseEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Download,
  ExternalLink,
  Film,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  SUPPORTED_PLATFORMS,
  type PlatformId,
  type ServerCheckStatus,
  type ServerId,
  type ServerItem,
  type VideoAnalysisResult,
  type VideoFormatOption,
} from '../types/downloader';

interface DownloaderHomeProps {
  urlInput: string;
  onUrlChange: (value: string) => void;
  selectedPlatform: PlatformId;
  onSelectPlatform: (platform: PlatformId) => void;
  servers: ServerItem[];
  selectedServerId: ServerId;
  serverStatus: ServerCheckStatus;
  serverError: string | null;
  onSelectServer: (serverId: ServerId) => void;
  isAnalyzing: boolean;
  analysisError: string | null;
  analysisResult: VideoAnalysisResult | null;
  onClear: () => void;
  onPasteUrl: (pastedText: string) => void;
  onPrepareDownloadAd?: () => void;
  onAnalyze: () => Promise<void>;
  onConfirmDownload: (analysis: VideoAnalysisResult, format: VideoFormatOption) => void;
  activeDownloadUrls: Set<string>;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null || bytes <= 0) return 'Size unknown';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${Math.round(kb)} KB`;
}

function formatDuration(seconds: number | null): string | null {
  if (!seconds || seconds <= 0) return null;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function DownloaderHome({
  urlInput,
  onUrlChange,
  servers,
  selectedServerId,
  serverStatus,
  serverError,
  onSelectServer,
  isAnalyzing,
  analysisError,
  analysisResult,
  onClear,
  onPasteUrl,
  onPrepareDownloadAd,
  onAnalyze,
  onConfirmDownload,
  activeDownloadUrls,
}: DownloaderHomeProps) {
  const [selectedFormatId, setSelectedFormatId] = useState<string | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);
  const [isServerMenuOpen, setIsServerMenuOpen] = useState(false);
  const [isPasting, setIsPasting] = useState(false);
  const [pasteHint, setPasteHint] = useState<
    'pasted' | 'empty' | 'blocked-iframe' | 'blocked-denied' | 'blocked-https' | 'blocked-unavailable' | null
  >(null);
  const serverMenuRef = useRef<HTMLDivElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const isPastingRef = useRef(false);
  const lastClickAnalyzeAtRef = useRef(0);

  useEffect(() => {
    setSelectedFormatId(analysisResult?.formats[0]?.id ?? null);
    setThumbFailed(false);
  }, [analysisResult]);

  useEffect(() => {
    if (!isServerMenuOpen) return;

    function handleOutsideClick(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null;
      if (target && serverMenuRef.current && !serverMenuRef.current.contains(target)) {
        setIsServerMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsServerMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isServerMenuOpen]);

  const activeServer = servers.find((s) => s.id === selectedServerId) ?? servers[0];

  const activeFormat: VideoFormatOption | null =
    analysisResult && analysisResult.formats.length > 0
      ? analysisResult.formats.find((f) => f.id === selectedFormatId) ?? analysisResult.formats[0]
      : null;

  function triggerDownloadAnalyze() {
    if (isAnalyzing) return;
    setPasteHint(null);
    setThumbFailed(false);
    setSelectedFormatId(null);
    void onAnalyze();
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (Date.now() - lastClickAnalyzeAtRef.current < 500) {
      return;
    }
    triggerDownloadAnalyze();
  }

  async function handlePasteClick(e: ReactMouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (isPastingRef.current) return;

    const extractCleanClipboardValue = (raw: string): string => {
      const trimmed = raw.trim();
      if (!trimmed) return '';
      const embeddedUrl = trimmed.match(/https?:\/\/[^\s<>"']+/i);
      if (embeddedUrl) return embeddedUrl[0];
      if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(trimmed)) {
        return `https://${trimmed}`;
      }
      return trimmed;
    };

    const policy = (
      document as unknown as {
        featurePolicy?: { allowsFeature?: (name: string) => boolean };
        permissionsPolicy?: { allowsFeature?: (name: string) => boolean };
      }
    ).featurePolicy ??
      (
        document as unknown as {
          permissionsPolicy?: { allowsFeature?: (name: string) => boolean };
        }
      ).permissionsPolicy;

    const clipboardBlockedByPolicy = policy?.allowsFeature?.('clipboard-read') === false;

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      urlInputRef.current?.focus();
      setPasteHint('blocked-https');
      return;
    }

    isPastingRef.current = true;
    setIsPasting(true);

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const readPromise = navigator.clipboard.readText();

        // Only pre-focus synchronously when iframe Permissions-Policy already disables clipboard-read
        if (clipboardBlockedByPolicy) {
          urlInputRef.current?.focus();
        }

        const rawText = await readPromise;
        const cleaned = extractCleanClipboardValue(rawText);
        if (!cleaned) {
          setPasteHint('empty');
          urlInputRef.current?.focus();
          return;
        }

        onPasteUrl(cleaned);
        setPasteHint('pasted');
        return;
      }

      // Legacy fallback for browsers without navigator.clipboard.readText
      let fallbackText = '';
      try {
        const ta = document.createElement('textarea');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.top = '0';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus({ preventScroll: true });
        ta.select();
        const ok = document.execCommand('paste');
        fallbackText = ok ? ta.value : '';
        document.body.removeChild(ta);
      } catch {
        fallbackText = '';
      }

      const cleanedFallback = extractCleanClipboardValue(fallbackText);
      if (cleanedFallback) {
        onPasteUrl(cleanedFallback);
        setPasteHint('pasted');
        return;
      }

      urlInputRef.current?.focus();
      setPasteHint('blocked-unavailable');
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      const errMessage = err instanceof Error ? err.message : '';
      const inIframe = typeof window !== 'undefined' && window.self !== window.top;
      const isPolicyError =
        clipboardBlockedByPolicy ||
        /permissions[- ]policy/i.test(errMessage) ||
        (inIframe && (errName === 'NotAllowedError' || errName === 'SecurityError'));

      let permissionDenied = errName === 'NotAllowedError' || errName === 'SecurityError';
      if (!permissionDenied && navigator.permissions && typeof navigator.permissions.query === 'function') {
        try {
          const perm = await navigator.permissions.query({ name: 'clipboard-read' as PermissionName });
          if (perm.state === 'denied') {
            permissionDenied = true;
          }
        } catch {
          // Safari / Firefox do not support querying 'clipboard-read'
        }
      }

      urlInputRef.current?.focus();
      if (isPolicyError) {
        setPasteHint('blocked-iframe');
      } else if (permissionDenied) {
        setPasteHint('blocked-denied');
      } else {
        setPasteHint('blocked-unavailable');
      }
    } finally {
      isPastingRef.current = false;
      setIsPasting(false);
    }
  }

  const isSelectedFormatDownloading =
    activeFormat ? activeDownloadUrls.has(activeFormat.downloadUrl) : false;

  return (
    <div className="w-full px-3 sm:px-6 pt-4 pb-10">
      {/* Primary Downloader Bento Surface */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-[#DCE5DE] shadow-[0_4px_20px_rgba(10,25,16,0.05)]">
        <form onSubmit={handleSubmit} className="w-full" noValidate>
          {/* Large URL Input Field */}
          <div>
            <label htmlFor="video-url-input" className="sr-only">
              Video URL
            </label>
            <input
              ref={urlInputRef}
              id="video-url-input"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={urlInput}
              onChange={(e) => {
                setPasteHint(null);
                onUrlChange(e.target.value);
              }}
              onPaste={() => setPasteHint(null)}
              placeholder="Paste video link here..."
              className="w-full h-[52px] px-4 rounded-2xl border border-[#CED9D1] bg-[#FAFBF9] text-[15px] sm:text-base text-[#0D1C13] placeholder:text-[#7B8E82] focus:outline-none focus:bg-white focus:border-[#16A34A] focus:ring-2 focus:ring-[#22C55E]/20 transition-all"
            />
          </div>

          {pasteHint && (
            <div
              role={pasteHint === 'pasted' ? 'status' : 'alert'}
              className={`mt-2 px-3 py-2 rounded-xl border text-xs font-medium leading-relaxed flex flex-wrap items-center justify-between gap-2 ${
                pasteHint === 'pasted'
                  ? 'bg-[#E6F4EA] border-[#B7DFC1] text-[#0B1911]'
                  : pasteHint === 'empty'
                  ? 'bg-[#F4F7F4] border-[#DCE5DE] text-[#0D1C13]'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <span>
                {pasteHint === 'pasted' && 'Link pasted into the box.'}
                {pasteHint === 'empty' &&
                  'Your clipboard is empty. Copy a video link first, then tap Paste.'}
                {pasteHint === 'blocked-iframe' && (
                  <>
                    This preview frame blocks automatic clipboard access. Use your phone&apos;s manual Paste option in the box above, or{' '}
                    <a
                      href={typeof window !== 'undefined' ? window.location.href : '/'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-bold text-[#15803D]"
                    >
                      open in new tab
                    </a>{' '}
                    over HTTPS for 1-tap Paste.
                  </>
                )}
                {pasteHint === 'blocked-denied' &&
                  "Clipboard permission was denied. Please use your phone's manual Paste option: tap and hold inside the box above, then tap Paste (or Ctrl+V)."}
                {pasteHint === 'blocked-https' &&
                  "Automatic clipboard paste requires HTTPS. Please open this site over HTTPS or use your phone's manual Paste option in the box above."}
                {pasteHint === 'blocked-unavailable' &&
                  "Clipboard access is unavailable in this browser. Please use your phone's manual Paste option: tap and hold inside the box above, then tap Paste (or Ctrl+V)."}
              </span>
              {(pasteHint === 'blocked-denied' ||
                pasteHint === 'blocked-https' ||
                pasteHint === 'blocked-unavailable' ||
                pasteHint === 'blocked-iframe') && (
                <button
                  type="button"
                  onClick={() => {
                    urlInputRef.current?.focus();
                    urlInputRef.current?.select();
                  }}
                  className="text-xs font-bold underline text-[#0B1911] cursor-pointer shrink-0"
                >
                  Focus Box
                </button>
              )}
            </div>
          )}

          {/* Small Clear Button aligned to the right directly under input */}
          <div className="flex justify-end mt-2.5">
            <button
              type="button"
              onClick={() => {
                setPasteHint(null);
                setThumbFailed(false);
                setSelectedFormatId(null);
                onClear();
              }}
              className="min-h-[38px] min-w-[76px] px-4 py-1.5 rounded-xl bg-[#EFF4F0] hover:bg-[#E1EAE3] border border-[#D4E0D6] active:scale-[0.98] text-[#0D1C13] font-display font-semibold text-[13px] tracking-tight transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#16A34A]"
            >
              Clear
            </button>
          </div>

          {/* Paste and Download Primary Action Buttons */}
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4 mt-3">
            <button
              type="button"
              aria-busy={isPasting}
              onClick={(e) => void handlePasteClick(e)}
              className="min-h-[52px] px-4 py-3 rounded-2xl bg-[#0B1911] hover:bg-[#13291C] border border-[#0B1911] shadow-[0_4px_14px_rgba(11,25,17,0.22)] active:scale-[0.99] text-white font-display font-bold text-[17px] sm:text-[18px] flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#22C55E]"
            >
              {isPasting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin shrink-0 text-[#4ADE80]" />
                  <span className="text-[15px] sm:text-[17px]">Pasting...</span>
                </>
              ) : (
                <>
                  <ClipboardPaste className="w-5 h-5 stroke-[2.2] shrink-0 hidden sm:inline text-[#4ADE80]" />
                  <span>Paste</span>
                </>
              )}
            </button>

            <button
              type="submit"
              data-download-trigger="true"
              disabled={isAnalyzing}
              onPointerDown={() => {
                if (!isAnalyzing) {
                  onPrepareDownloadAd?.();
                }
              }}
              onTouchStart={() => {
                if (!isAnalyzing) {
                  onPrepareDownloadAd?.();
                }
              }}
              onClick={() => {
                lastClickAnalyzeAtRef.current = Date.now();
                triggerDownloadAnalyze();
              }}
              className="min-h-[52px] px-4 py-3 rounded-2xl bg-[#0B1911] hover:bg-[#13291C] border border-[#0B1911] shadow-[0_4px_14px_rgba(11,25,17,0.22)] active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed text-white font-display font-bold text-[17px] sm:text-[18px] flex items-center justify-center gap-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#22C55E]"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin shrink-0 text-[#4ADE80]" />
                  <span className="text-[15px] sm:text-[17px]">Checking...</span>
                </>
              ) : (
                <>
                  <Download className="w-5 h-5 stroke-[2.2] shrink-0 hidden sm:inline text-[#4ADE80]" />
                  <span>Download</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Collapsible Server Selection Row — shows only the active server until tapped */}
        <div className="mt-4 pt-3.5 border-t border-[#EDF2EE]">
          <div className="flex items-center gap-2.5">
            <span className="font-display font-semibold text-[14px] text-[#4B5F53] whitespace-nowrap">
              Select server:
            </span>

            <div ref={serverMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsServerMenuOpen((prev) => !prev)}
                aria-expanded={isServerMenuOpen}
                aria-haspopup="listbox"
                aria-label={`Selected server: ${activeServer?.name ?? 'Server 1'}. Tap to switch servers.`}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-[14px] font-display font-bold text-[#0B1911] bg-[#E8F3EA] hover:bg-[#DCEADC] border border-[#C6DEC8] whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#16A34A]"
              >
                <span>{activeServer?.name ?? 'Server 1'}</span>
                {serverStatus === 'checking' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#16A34A]" aria-label="Checking server" />
                ) : (
                  <ChevronDown
                    className={`w-4 h-4 text-[#16A34A] transition-transform duration-150 ${
                      isServerMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                )}
              </button>

              <AnimatePresence>
                {isServerMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    role="listbox"
                    aria-label="Available servers"
                    className="absolute left-0 top-full mt-1.5 w-64 bg-white rounded-2xl border border-[#DCE5DE] shadow-[0_14px_34px_rgba(10,22,15,0.14)] py-1.5 z-30"
                  >
                    {servers.map((srv) => {
                      const isSelected = srv.id === selectedServerId;
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            onSelectServer(srv.id);
                            setIsServerMenuOpen(false);
                          }}
                          className={`w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#E6F4EA] text-[#0B1911]'
                              : 'text-[#0D1C13] hover:bg-[#F3F7F4]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-display font-bold text-sm leading-tight">{srv.name}</div>
                            <div className="text-[11px] text-[#5A6D61] truncate">{srv.role}</div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-[#16A34A] shrink-0" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Real Server Status / Unavailable Feedback */}
          <AnimatePresence mode="wait">
            {serverStatus === 'error' && serverError && (
              <motion.div
                key="server-error"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                role="alert"
                className="mt-3 p-3 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-medium">{serverError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectServer(selectedServerId)}
                  className="text-xs font-semibold text-red-700 hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Retry
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Validation or Extraction Error Alert */}
      <AnimatePresence mode="wait">
        {analysisError && (
          <motion.div
            key="analysis-error"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            role="alert"
            className="mt-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-800"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{analysisError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fetched Video Details & Quality Selector */}
      <AnimatePresence mode="wait">
        {analysisResult && (
          <motion.section
            key={analysisResult.originalUrl + analysisResult.serverId}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            aria-label="Video information"
            className="mt-4 p-4 sm:p-5 rounded-3xl border border-[#DCE5DE] bg-white shadow-[0_4px_20px_rgba(10,25,16,0.05)]"
          >
            <div className="flex flex-col sm:flex-row gap-4">
              {/* Thumbnail with resilient fallback */}
              <div className="w-full sm:w-44 aspect-video rounded-2xl border border-[#E2EAE4] overflow-hidden bg-[#EFF4F0] shrink-0 flex items-center justify-center">
                {analysisResult.thumbnailUrl && !thumbFailed ? (
                  <img
                    src={`/api/thumbnail?url=${encodeURIComponent(analysisResult.thumbnailUrl)}`}
                    alt={analysisResult.title}
                    referrerPolicy="no-referrer"
                    onError={() => setThumbFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#EFF4F0] to-[#DCEADC] flex flex-col items-center justify-center text-[#4B5F53] p-2 text-center">
                    <Film className="w-7 h-7 mb-1 text-[#5A6D61]" />
                    <span className="text-[11px] font-medium truncate max-w-full">
                      {analysisResult.detectedPlatformLabel}
                    </span>
                  </div>
                )}
              </div>

              {/* Metadata & Controls */}
              <div className="flex-1 min-w-0">
                <h2 className="font-display font-bold text-base text-[#0D1C13] leading-snug line-clamp-2">
                  {analysisResult.title}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#5A6D61]">
                  <span>{analysisResult.detectedPlatformLabel}</span>
                  {analysisResult.author && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate max-w-[180px]">{analysisResult.author}</span>
                    </>
                  )}
                  {formatDuration(analysisResult.durationSeconds) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDuration(analysisResult.durationSeconds)}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{analysisResult.serverName}</span>
                </div>

                {analysisResult.downloadable && analysisResult.formats.length > 0 ? (
                  <div className="mt-3.5">
                    <p className="text-xs font-semibold text-[#0D1C13] mb-2">
                      Available Qualities ({analysisResult.formats.length}):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {analysisResult.formats.map((fmt) => {
                        const isPicked = activeFormat?.id === fmt.id;
                        return (
                          <button
                            key={fmt.id}
                            type="button"
                            onClick={() => setSelectedFormatId(fmt.id)}
                            className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
                              isPicked
                                ? 'border-[#0B1911] bg-[#0B1911] text-white'
                                : 'border-[#D4E0D6] bg-[#F4F7F4] text-[#0D1C13] hover:border-[#16A34A]'
                            }`}
                          >
                            <span>{fmt.quality}</span>
                            <span aria-hidden="true">·</span>
                            <span>{fmt.container.toUpperCase()}</span>
                            {fmt.sizeBytes !== null && fmt.sizeBytes > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums text-[11px] opacity-80">
                                  {formatBytes(fmt.sizeBytes)}
                                </span>
                              </>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {activeFormat && (
                      <div className="mt-3.5">
                        <button
                          type="button"
                          disabled={isSelectedFormatDownloading}
                          onClick={() => onConfirmDownload(analysisResult, activeFormat)}
                          className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] border border-[#15803D] shadow-[0_4px_12px_rgba(22,163,74,0.25)] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            {isSelectedFormatDownloading
                              ? 'Download in progress...'
                              : `Save ${activeFormat.quality} (${activeFormat.container.toUpperCase()})`}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-3 p-3.5 rounded-2xl bg-[#F4F7F4] border border-[#DCE5DE] text-xs text-[#3C4F43] leading-relaxed">
                    <p className="font-display font-bold text-[#0D1C13] mb-1">Direct Download Restricted</p>
                    <p>{analysisResult.limitationReason}</p>
                    <div className="mt-2.5 pt-2 border-t border-[#DCE5DE] flex flex-wrap items-center gap-3">
                      <a
                        href={analysisResult.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-[#15803D] font-semibold hover:underline"
                      >
                        <span>Open Original Video</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* How to Use Section - soft sage mint surface echoing reference card */}
      <section
        aria-labelledby="how-to-use-heading"
        className="mt-5 p-4 sm:p-5 rounded-3xl border border-[#C9DEC9] bg-[#E0ECE1] text-[#0D1C13]"
      >
        <h2
          id="how-to-use-heading"
          className="font-display font-bold text-[15px] text-[#0B1911] mb-2"
        >
          How to Use:
        </h2>
        <ol className="text-[13px] sm:text-[13.5px] leading-[1.7] text-[#283B2F] space-y-0.5 pl-0 list-none">
          <li>1. Select the app from the platform selector.</li>
          <li>2. Open the video you want to download and tap &quot;Share&quot;.</li>
          <li>3. Select &quot;Copy Link&quot; to copy the video URL.</li>
          <li>4. Paste the copied link into our website&apos;s input box.</li>
          <li>5. Tap &quot;Download&quot;, choose your preferred quality, and save your video!</li>
        </ol>
      </section>

      {/* Quiet platform hint for authorized formats */}
      <p className="mt-4 px-1 text-[12px] text-[#5A6D61]">
        {SUPPORTED_PLATFORMS.find((p) => p.id === 'all')?.directDownloadNote}
      </p>
    </div>
  );
}
