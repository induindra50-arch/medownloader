import type { PlatformId } from '../types/downloader';

interface PlatformLogoProps {
  platform: PlatformId;
  size?: number;
  className?: string;
}

export function PlatformLogo({ platform, size = 38, className = '' }: PlatformLogoProps) {
  switch (platform) {
    case 'youtube':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <circle cx="20" cy="20" r="20" fill="#FF0000" />
          <path
            d="M27.8 15.6C27.5 14.5 26.6 13.7 25.5 13.4C23.5 12.9 20 12.9 20 12.9C20 12.9 16.5 12.9 14.5 13.4C13.4 13.7 12.5 14.5 12.2 15.6C11.7 17.6 11.7 20 11.7 20C11.7 20 11.7 22.4 12.2 24.4C12.5 25.5 13.4 26.3 14.5 26.6C16.5 27.1 20 27.1 20 27.1C20 27.1 23.5 27.1 25.5 26.6C26.6 26.3 27.5 25.5 27.8 24.4C28.3 22.4 28.3 20 28.3 20C28.3 20 28.3 17.6 27.8 15.6Z"
            fill="#FFFFFF"
          />
          <path d="M18.3 23.1L23.5 20L18.3 16.9V23.1Z" fill="#FF0000" />
        </svg>
      );

    case 'instagram':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <defs>
            <linearGradient id="igGrad" x1="6" y1="34" x2="34" y2="6" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F58529" />
              <stop offset="35%" stopColor="#DD2A7B" />
              <stop offset="70%" stopColor="#8134AF" />
              <stop offset="100%" stopColor="#515BD4" />
            </linearGradient>
          </defs>
          <circle cx="20" cy="20" r="20" fill="url(#igGrad)" />
          <rect x="11.5" y="11.5" width="17" height="17" rx="5" stroke="#FFFFFF" strokeWidth="2.1" />
          <circle cx="20" cy="20" r="4.1" stroke="#FFFFFF" strokeWidth="2.1" />
          <circle cx="25.2" cy="14.8" r="1.2" fill="#FFFFFF" />
        </svg>
      );

    case 'pinterest':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <circle cx="20" cy="20" r="20" fill="#E60023" />
          <path
            d="M20.3 10.8C14.7 10.8 11.8 14.5 11.8 18.2C11.8 20.1 12.8 22.3 14.4 23C14.7 23.1 14.8 23.1 14.9 22.8L15.3 21.3C15.4 21.1 15.3 21 15.2 20.8C14.7 20.1 14.3 19.1 14.3 17.9C14.3 15 16.5 12.9 19.9 12.9C22.9 12.9 24.8 14.7 24.8 17.4C24.8 20.6 23.2 23 21.1 23C19.9 23 19.1 22 19.4 20.8C19.7 19.4 20.4 17.9 20.4 16.9C20.4 16 19.9 15.3 18.9 15.3C17.7 15.3 16.8 16.5 16.8 18.1C16.8 19.1 17.1 19.8 17.1 19.8L15.7 25.8C15.3 27.4 15.5 29.6 15.6 29.8C15.6 29.9 15.8 30 15.9 29.9C16 29.7 17.4 27.9 17.9 26.2L18.7 23.1C19.1 23.9 20.3 24.6 21.6 24.6C25.4 24.6 28 21.1 28 16.9C28 13.4 24.9 10.8 20.3 10.8Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'facebook':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <circle cx="20" cy="20" r="20" fill="#1877F2" />
          <path
            d="M21.8 30V20.9H24.9L25.4 17.3H21.8V15C21.8 14 22.1 13.3 23.6 13.3H25.5V10.1C25.2 10 24.1 9.9 22.8 9.9C20.1 9.9 18.3 11.5 18.3 14.6V17.3H15.2V20.9H18.3V30H21.8Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'snapchat':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <circle cx="20" cy="20" r="20" fill="#FFFC00" />
          <path
            d="M20 10.8C16.9 10.8 15 13 15 15.7V17.3C14.3 17.6 13.7 17.4 13.4 17.4C12.8 17.4 12.4 17.8 12.4 18.2C12.4 18.7 12.9 19 13.6 19.2C14.3 19.4 14.5 19.8 14.2 20.5C13.6 22 12.3 23.3 10.9 23.7C10.5 23.8 10.3 24.2 10.5 24.5C10.8 25 12 25.3 13 25.5C13.3 25.6 13.5 25.9 13.6 26.3C13.7 26.7 13.9 27 14.4 27C15 27 15.7 26.7 16.8 26.7C17.8 26.7 18.5 27.8 20 27.8C21.5 27.8 22.2 26.7 23.2 26.7C24.3 26.7 25 27 25.6 27C26.1 27 26.3 26.7 26.4 26.3C26.5 25.9 26.7 25.6 27 25.5C28 25.3 29.2 25 29.5 24.5C29.7 24.2 29.5 23.8 29.1 23.7C27.7 23.3 26.4 22 25.8 20.5C25.5 19.8 25.7 19.4 26.4 19.2C27.1 19 27.6 18.7 27.6 18.2C27.6 17.8 27.2 17.4 26.6 17.4C26.3 17.4 25.7 17.6 25 17.3V15.7C25 13 23.1 10.8 20 10.8Z"
            fill="#FFFFFF"
            stroke="#111827"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'tiktok':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <circle cx="20" cy="20" r="20" fill="#0F0F12" />
          <path
            d="M23.6 10.6C24.1 13.1 25.9 15 28.4 15.3V18.4C26.7 18.4 25.1 17.9 23.6 16.9V23.2C23.6 26.8 20.8 29.6 17.2 29.6C13.7 29.6 11 26.8 11 23.2C11 19.6 13.8 16.8 17.4 16.8C17.9 16.8 18.4 16.9 18.8 17V20.2C18.4 20.1 17.9 20 17.5 20C15.6 20 14.2 21.4 14.2 23.2C14.2 25 15.6 26.4 17.4 26.4C19.3 26.4 20.5 25.1 20.5 23V10.6H23.6Z"
            fill="#25F4EE"
            transform="translate(-1,-1)"
          />
          <path
            d="M23.6 10.6C24.1 13.1 25.9 15 28.4 15.3V18.4C26.7 18.4 25.1 17.9 23.6 16.9V23.2C23.6 26.8 20.8 29.6 17.2 29.6C13.7 29.6 11 26.8 11 23.2C11 19.6 13.8 16.8 17.4 16.8C17.9 16.8 18.4 16.9 18.8 17V20.2C18.4 20.1 17.9 20 17.5 20C15.6 20 14.2 21.4 14.2 23.2C14.2 25 15.6 26.4 17.4 26.4C19.3 26.4 20.5 25.1 20.5 23V10.6H23.6Z"
            fill="#FE2C55"
            transform="translate(1,1)"
          />
          <path
            d="M23.6 10.6C24.1 13.1 25.9 15 28.4 15.3V18.4C26.7 18.4 25.1 17.9 23.6 16.9V23.2C23.6 26.8 20.8 29.6 17.2 29.6C13.7 29.6 11 26.8 11 23.2C11 19.6 13.8 16.8 17.4 16.8C17.9 16.8 18.4 16.9 18.8 17V20.2C18.4 20.1 17.9 20 17.5 20C15.6 20 14.2 21.4 14.2 23.2C14.2 25 15.6 26.4 17.4 26.4C19.3 26.4 20.5 25.1 20.5 23V10.6H23.6Z"
            fill="#FFFFFF"
          />
        </svg>
      );

    case 'kuaishou':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <circle cx="20" cy="20" r="20" fill="#FF4906" />
          <circle cx="15.2" cy="14.2" r="3.1" fill="#FFFFFF" />
          <circle cx="22.5" cy="14.2" r="3.1" fill="#FFFFFF" />
          <rect x="11.5" y="18.2" width="13.5" height="9.2" rx="3" fill="#FFFFFF" />
          <path d="M25.5 20.6L29.8 18.2V27.4L25.5 25V20.6Z" fill="#FFFFFF" />
        </svg>
      );

    case 'all':
    default:
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <circle cx="20" cy="20" r="20" fill="#6500FF" />
          <circle cx="20" cy="20" r="9.5" stroke="#FFFFFF" strokeWidth="1.9" />
          <path d="M10.8 20H29.2" stroke="#FFFFFF" strokeWidth="1.6" />
          <ellipse cx="20" cy="20" rx="4.5" ry="9.5" stroke="#FFFFFF" strokeWidth="1.6" />
        </svg>
      );
  }
}

export function TopRightYouTubeIcon() {
  return (
    <svg
      width="30"
      height="21"
      viewBox="0 0 30 21"
      fill="none"
      aria-hidden="true"
      className="select-none pointer-events-none shrink-0"
    >
      <rect width="30" height="21" rx="6" fill="#0B1911" />
      <path d="M12.3 6.4L19.6 10.5L12.3 14.6V6.4Z" fill="#FFFFFF" />
    </svg>
  );
}
