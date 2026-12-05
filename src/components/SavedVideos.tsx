import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Film,
  FolderDown,
  Loader2,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { SavedVideoItem } from '../types/downloader';

interface SavedVideosProps {
  items: SavedVideoItem[];
  onTriggerSaveFile: (item: SavedVideoItem) => void;
  onRetryDownload: (item: SavedVideoItem) => void;
  onRemoveItem: (id: string) => void;
  onGoHome: () => void;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null || bytes <= 0) return '0 B';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${Math.round(kb)} KB`;
}

function getPlayableVideoUrl(item: SavedVideoItem): string {
  if (item.blobUrl) return item.blobUrl;
  return `/api/servers/${encodeURIComponent(item.serverId)}/download?url=${encodeURIComponent(
    item.streamUrl
  )}&filename=${encodeURIComponent(item.title)}&ext=${encodeURIComponent(item.container)}&inline=1`;
}

export function SavedVideos({
  items,
  onTriggerSaveFile,
  onRetryDownload,
  onRemoveItem,
  onGoHome,
}: SavedVideosProps) {
  const [previewItem, setPreviewItem] = useState<SavedVideoItem | null>(null);
  const [videoPlaybackError, setVideoPlaybackError] = useState(false);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});

  if (items.length === 0) {
    return (
      <section aria-label="Saved videos" className="px-3 sm:px-6 py-8 text-center">
        <div className="p-6 rounded-3xl border border-[#DCE5DE] bg-white shadow-[0_4px_20px_rgba(10,25,16,0.05)] max-w-md mx-auto">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E0ECE1] border border-[#C9DEC9] flex items-center justify-center text-[#0B1911] mb-3">
            <FolderDown className="w-7 h-7 text-[#15803D]" />
          </div>
          <h2 className="font-display font-bold text-lg text-[#0D1C13]">
            No Saved Videos Yet
          </h2>
          <p className="mt-1.5 text-sm text-[#5A6D61] max-w-sm mx-auto">
            Downloaded videos and active download progress appear here automatically when you start a download.
          </p>
          <button
            type="button"
            onClick={onGoHome}
            className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1911] hover:bg-[#13291C] text-white font-display font-bold text-sm transition-all cursor-pointer"
          >
            Go to Downloader
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Saved videos" className="px-3 sm:px-6 pt-4 pb-10">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-display font-bold text-base text-[#0D1C13]">
          Saved Videos ({items.length})
        </h2>
      </div>

      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const thumbBroken = failedThumbs[item.id];
            return (
              <motion.article
                key={item.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="p-3.5 sm:p-4 rounded-2xl bg-white border border-[#DCE5DE] shadow-[0_2px_10px_rgba(10,25,16,0.04)] flex flex-col sm:flex-row gap-3.5"
              >
                {/* Thumbnail */}
                <div className="w-full sm:w-36 aspect-video rounded-xl border border-[#E2EAE4] overflow-hidden bg-[#EFF4F0] shrink-0 flex items-center justify-center">
                  {item.thumbnailUrl && !thumbBroken ? (
                    <img
                      src={`/api/thumbnail?url=${encodeURIComponent(item.thumbnailUrl)}`}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedThumbs((prev) => ({ ...prev, [item.id]: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#EFF4F0] to-[#DCEADC] flex flex-col items-center justify-center text-[#4B5F53] p-2 text-center">
                      <Film className="w-6 h-6 text-[#5A6D61] mb-0.5" />
                      <span className="text-[11px] font-medium truncate max-w-full">
                        {item.platformLabel}
                      </span>
                    </div>
                  )}
                </div>

                {/* Details + Progress + Actions */}
                <div className="flex-1 min-w-0">
                  <h3 className="font-display font-bold text-[15px] text-[#0D1C13] leading-snug line-clamp-2">
                    {item.title}
                  </h3>

                  {/* Unboxed metadata row */}
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#5A6D61]">
                    <span>{item.platformLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {item.quality} {item.container.toUpperCase()}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-medium">
                      {item.status === 'downloading' && (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#16A34A]" />
                          <span className="text-[#15803D]">Downloading</span>
                        </>
                      )}
                      {item.status === 'completed' && (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                          <span className="text-[#15803D]">Saved</span>
                        </>
                      )}
                      {item.status === 'failed' && (
                        <>
                          <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                          <span className="text-red-700">Failed</span>
                        </>
                      )}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between text-xs text-[#5A6D61] tabular-nums mb-1">
                      <span>
                        {item.status === 'downloading'
                          ? `${formatBytes(item.downloadedBytes)}${
                              item.totalBytes ? ` / ${formatBytes(item.totalBytes)}` : ''
                            }`
                          : item.status === 'completed'
                          ? formatBytes(item.totalBytes ?? item.downloadedBytes)
                          : item.errorMessage || 'Download interrupted'}
                      </span>
                      <span className="font-semibold text-[#0D1C13]">{item.progress}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#E5ECE6] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-150 ${
                          item.status === 'failed'
                            ? 'bg-red-500'
                            : item.status === 'completed'
                            ? 'bg-[#16A34A]'
                            : 'bg-[#22C55E]'
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, item.progress))}%` }}
                      />
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {item.status === 'completed' && (
                      <>
                        {item.blobUrl ? (
                          <button
                            type="button"
                            onClick={() => onTriggerSaveFile(item)}
                            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Save File</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onRetryDownload(item)}
                            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#0B1911] hover:bg-[#13291C] text-white font-display font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-[#4ADE80]" />
                            <span>Download Again</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setVideoPlaybackError(false);
                            setPreviewItem(item);
                          }}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#D4E0D6] bg-[#F4F7F4] hover:bg-[#E7EFE9] text-[#0D1C13] font-display font-semibold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Play</span>
                        </button>
                      </>
                    )}

                    {item.status === 'failed' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onRetryDownload(item)}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#0B1911] hover:bg-[#13291C] text-white font-display font-semibold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[#4ADE80]" />
                          <span>Retry Download</span>
                        </button>
                        <a
                          href={item.originalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D4E0D6] bg-[#F4F7F4] hover:bg-[#E7EFE9] text-[#0D1C13] font-display font-semibold text-xs inline-flex items-center gap-1.5 transition-all"
                        >
                          <span>Open Original</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl text-[#5A6D61] hover:text-red-600 hover:bg-red-50 font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Inline Video Player Modal for Saved Videos */}
      <AnimatePresence>
        {previewItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setPreviewItem(null)}
          >
            <div
              className="w-full max-w-2xl bg-white rounded-2xl overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
                <h3 className="font-display font-bold text-sm text-gray-900 truncate pr-4">
                  {previewItem.title}
                </h3>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Close video player"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="bg-black">
                {videoPlaybackError ? (
                  <div className="p-6 text-center text-white space-y-3">
                    <p className="text-sm text-white/85">
                      This video link may have expired or cannot be streamed directly here.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          const target = previewItem;
                          setPreviewItem(null);
                          setVideoPlaybackError(false);
                          onRetryDownload(target);
                        }}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-display font-bold text-xs cursor-pointer"
                      >
                        Download Again
                      </button>
                      <a
                        href={previewItem.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-display font-semibold text-xs inline-flex items-center gap-1.5"
                      >
                        <span>Open Original</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ) : (
                  <video
                    src={getPlayableVideoUrl(previewItem)}
                    controls
                    autoPlay
                    playsInline
                    onError={() => setVideoPlaybackError(true)}
                    className="w-full max-h-[70vh] mx-auto"
                  />
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
