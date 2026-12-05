import { useEffect, useRef } from 'react';
import {
  ChevronDown,
  ExternalLink,
  LayoutGrid,
  Menu,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SUPPORTED_PLATFORMS, type PlatformId } from '../types/downloader';
import { PlatformLogo, TopRightYouTubeIcon } from './PlatformLogos';

interface HeaderProps {
  selectedPlatform: PlatformId;
  onSelectPlatform: (platform: PlatformId) => void;
  isHamburgerOpen: boolean;
  setIsHamburgerOpen: (open: boolean) => void;
  isPlatformMenuOpen: boolean;
  setIsPlatformMenuOpen: (open: boolean) => void;
  onShareApp: () => void;
  onOpenPrivacyPolicy: () => void;
}

export function Header({
  selectedPlatform,
  onSelectPlatform,
  isHamburgerOpen,
  setIsHamburgerOpen,
  isPlatformMenuOpen,
  setIsPlatformMenuOpen,
  onShareApp,
  onOpenPrivacyPolicy,
}: HeaderProps) {
  const hamburgerContainerRef = useRef<HTMLDivElement>(null);
  const platformContainerRef = useRef<HTMLDivElement>(null);

  const activePlatformInfo =
    SUPPORTED_PLATFORMS.find((p) => p.id === selectedPlatform) ?? SUPPORTED_PLATFORMS[0];

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null;
      if (!target) return;

      if (
        isHamburgerOpen &&
        hamburgerContainerRef.current &&
        !hamburgerContainerRef.current.contains(target)
      ) {
        setIsHamburgerOpen(false);
      }

      if (
        isPlatformMenuOpen &&
        platformContainerRef.current &&
        !platformContainerRef.current.contains(target)
      ) {
        setIsPlatformMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsHamburgerOpen(false);
        setIsPlatformMenuOpen(false);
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
  }, [isHamburgerOpen, isPlatformMenuOpen, setIsHamburgerOpen, setIsPlatformMenuOpen]);

  return (
    <header className="relative z-40 w-full bg-white/95 border-b border-[#E5ECE6] pt-2.5 pb-2 px-3 sm:px-5">
      {/* Main Header Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {/* 1. Hamburger Menu Button */}
          <div ref={hamburgerContainerRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setIsPlatformMenuOpen(false);
                setIsHamburgerOpen(!isHamburgerOpen);
              }}
              aria-label={isHamburgerOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isHamburgerOpen}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#0D1C13] hover:bg-[#EFF4F0] active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#16A34A]"
            >
              {isHamburgerOpen ? <X className="w-6 h-6 stroke-[2.4]" /> : <Menu className="w-6 h-6 stroke-[2.5]" />}
            </button>

            {/* Hamburger Dropdown Menu */}
            {isHamburgerOpen && (
              <div
                role="menu"
                aria-label="Main menu"
                className="absolute left-0 top-full mt-2 w-60 bg-white rounded-2xl shadow-[0_14px_36px_rgba(10,22,15,0.14)] border border-[#DCE5DE] py-2 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsHamburgerOpen(false);
                    setIsPlatformMenuOpen(true);
                  }}
                  className="w-full min-h-[46px] px-4 flex items-center gap-3.5 text-left text-[15px] font-medium text-[#0D1C13] hover:bg-[#F3F7F4] active:bg-[#E7EFE9] transition-colors cursor-pointer"
                >
                  <LayoutGrid className="w-5 h-5 text-[#16A34A] shrink-0" />
                  <span>Change Apps</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsHamburgerOpen(false);
                    onShareApp();
                  }}
                  className="w-full min-h-[46px] px-4 flex items-center gap-3.5 text-left text-[15px] font-medium text-[#0D1C13] hover:bg-[#F3F7F4] active:bg-[#E7EFE9] transition-colors cursor-pointer"
                >
                  <Share2 className="w-5 h-5 text-[#16A34A] shrink-0" />
                  <span>Share App</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsHamburgerOpen(false);
                    onOpenPrivacyPolicy();
                  }}
                  className="w-full min-h-[46px] px-4 flex items-center gap-3.5 text-left text-[15px] font-medium text-[#0D1C13] hover:bg-[#F3F7F4] active:bg-[#E7EFE9] transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-5 h-5 text-[#16A34A] shrink-0" />
                  <span>Privacy Policy</span>
                </button>

                <a
                  href="https://www.instagram.com/me.ideaz"
                  target="_blank"
                  rel="noopener noreferrer"
                  role="menuitem"
                  onClick={() => setIsHamburgerOpen(false)}
                  className="w-full min-h-[46px] px-4 flex items-center justify-between text-left text-[15px] font-medium text-[#0D1C13] hover:bg-[#F3F7F4] active:bg-[#E7EFE9] transition-colors"
                >
                  <span className="flex items-center gap-3.5">
                    <svg className="w-5 h-5 text-[#4B5F53] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                    </svg>
                    <span>Instagram</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#7A8F82]" />
                </a>

                <a
                  href="https://www.youtube.com/@Jhanesh_kumar"
                  target="_blank"
                  rel="noopener noreferrer"
                  role="menuitem"
                  onClick={() => setIsHamburgerOpen(false)}
                  className="w-full min-h-[46px] px-4 flex items-center justify-between text-left text-[15px] font-medium text-[#0D1C13] hover:bg-[#F3F7F4] active:bg-[#E7EFE9] transition-colors"
                >
                  <span className="flex items-center gap-3.5">
                    <svg className="w-5 h-5 text-[#4B5F53] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
                      <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
                    </svg>
                    <span>YouTube</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#7A8F82]" />
                </a>
              </div>
            )}
          </div>

          {/* 2, 3, 4. Circular Platform Logo + Platform Name + Dropdown Arrow */}
          <div ref={platformContainerRef} className="relative min-w-0">
            <button
              type="button"
              onClick={() => {
                setIsHamburgerOpen(false);
                setIsPlatformMenuOpen(!isPlatformMenuOpen);
              }}
              aria-label={`Select platform, currently ${activePlatformInfo.name}`}
              aria-expanded={isPlatformMenuOpen}
              className="min-h-[44px] flex items-center gap-2.5 px-2 py-1 rounded-xl hover:bg-[#EFF4F0] active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#16A34A]"
            >
              <PlatformLogo platform={selectedPlatform} size={36} className="shrink-0" />
              <span className="font-display font-bold text-[16px] sm:text-[17px] text-[#0D1C13] whitespace-nowrap truncate max-w-[125px] sm:max-w-none">
                {activePlatformInfo.name}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#0D1C13] stroke-[2.5] shrink-0 transition-transform duration-150 ${
                  isPlatformMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Platform Selector Dropdown */}
            {isPlatformMenuOpen && (
              <div
                role="listbox"
                aria-label="Supported platforms"
                className="absolute left-0 top-full mt-2 w-64 sm:w-72 bg-white rounded-2xl shadow-[0_14px_36px_rgba(10,22,15,0.14)] border border-[#DCE5DE] py-2 z-50"
              >
                <div className="px-4 py-1.5 text-xs font-medium text-[#5A6D61] border-b border-[#EDF2EE]">
                  Select Video Platform
                </div>
                <div className="py-1 max-h-[65vh] overflow-y-auto">
                  {SUPPORTED_PLATFORMS.map((platform) => {
                    const isSelected = platform.id === selectedPlatform;
                    return (
                      <button
                        key={platform.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onSelectPlatform(platform.id);
                          setIsPlatformMenuOpen(false);
                        }}
                        className={`w-full min-h-[48px] px-4 py-2 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#E6F4EA] text-[#0B1911] font-semibold'
                            : 'text-[#0D1C13] hover:bg-[#F3F7F4]'
                        }`}
                      >
                        <PlatformLogo platform={platform.id} size={30} className="shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[14px] leading-tight whitespace-nowrap truncate">
                            {platform.name}
                          </div>
                          <div className="text-[11px] text-[#5A6D61] font-normal truncate">
                            {platform.id === 'all'
                              ? 'Direct MP4, Archive.org, Wikimedia'
                              : platform.exampleHint}
                          </div>
                        </div>
                        {isSelected && (
                          <span className="text-xs font-semibold text-[#16A34A] shrink-0">Active</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 5 & 6. Top-right clickable YouTube channel button with static "medownloader" text below */}
        <div className="flex flex-col items-end justify-center shrink-0 pr-0.5">
          <a
            href="https://www.youtube.com/@Jhanesh_kumar"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open YouTube channel"
            className="inline-flex items-center justify-center p-1 -m-1 rounded-lg hover:opacity-85 active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#16A34A]"
          >
            <TopRightYouTubeIcon />
          </a>
          <span className="mt-1 font-display font-semibold text-[12px] sm:text-[13px] text-[#5A6D61] whitespace-nowrap leading-none select-none pointer-events-none">
            medownloader
          </span>
        </div>
      </div>
    </header>
  );
}
