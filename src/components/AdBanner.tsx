import { useEffect, useState } from 'react';

type BannerVariant = 'mobile' | 'desktop';

/**
 * Responsive Advertisement Banner Slot
 * ------------------------------------
 * Loads ONLY ONE isolated banner iframe per device based on viewport width:
 * - Mobile (< 768px): 320x50 banner
 * - Desktop / Laptop (>= 768px): 728x90 banner
 */
export function AdBanner() {
  const [variant, setVariant] = useState<BannerVariant | null>(null);
  const [adLoadFailed, setAdLoadFailed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      setVariant('mobile');
      return;
    }

    const mediaQuery = window.matchMedia('(min-width: 768px)');
    const syncVariant = () => {
      setAdLoadFailed(false);
      setVariant(mediaQuery.matches ? 'desktop' : 'mobile');
    };

    syncVariant();
    mediaQuery.addEventListener('change', syncVariant);
    return () => {
      mediaQuery.removeEventListener('change', syncVariant);
    };
  }, []);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.data && typeof event.data === 'object' && event.data.type === 'medownloader-banner-error') {
        setAdLoadFailed(true);
      }
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const isDesktop = variant === 'desktop';
  const width = isDesktop ? 728 : 320;
  const height = isDesktop ? 90 : 50;

  return (
    <section
      aria-label="Advertisement banner"
      className="sticky top-0 z-30 w-full bg-[#F6F8F6] py-1.5 px-2"
    >
      <div
        id="ad-banner-slot"
        data-ad-slot={isDesktop ? 'desktop-728x90' : 'mobile-320x50'}
        className="w-full flex items-center justify-center overflow-hidden"
      >
        {variant && !adLoadFailed ? (
          <iframe
            key={variant}
            title="Sponsored Advertisement"
            src={`/ad-banner?variant=${variant}`}
            width={width}
            height={height}
            scrolling="no"
            referrerPolicy="origin"
            className="border-0 block mx-auto max-w-full bg-transparent"
            style={{ width: `${width}px`, height: `${height}px` }}
          />
        ) : (
          <div
            className="flex items-center justify-center text-[#5A6D61] text-[11px] font-medium select-none"
            style={{ width: `${width}px`, maxWidth: '100%', height: `${height}px` }}
          >
            Advertisement
          </div>
        )}
      </div>
    </section>
  );
}
