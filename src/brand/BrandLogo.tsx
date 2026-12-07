import React from 'react';

export interface BrandLogoProps {
  variant?: 'full' | 'compact' | 'monogram';
  tone?: 'light' | 'dark' | 'maroon';
  showDevanagari?: boolean;
  className?: string;
}

/**
 * Vector SVG emblem faithfully derived from Kundan Gold's KG Diamond Monogram
 * and the Kalyan West storefront identity ("कुंदन गोल्ड").
 * Zero raster blur, crisp at every DPI, no decorative gradients.
 */
export const BrandMonogramSVG: React.FC<{
  className?: string;
  goldColor?: string;
  accentColor?: string;
}> = ({ className = 'w-10 h-10', goldColor = '#B5862A', accentColor = '#7D1922' }) => (
  <svg
    viewBox="0 0 120 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Faceted Diamond Crown above the G */}
    <polygon
      points="66,18 90,18 98,28 58,28"
      stroke={goldColor}
      strokeWidth="2.4"
      strokeLinejoin="round"
      fill="none"
    />
    <polygon
      points="58,28 98,28 78,49"
      stroke={goldColor}
      strokeWidth="2.4"
      strokeLinejoin="round"
      fill="none"
    />
    <line x1="70" y1="18" x2="68" y2="28" stroke={goldColor} strokeWidth="1.8" />
    <line x1="86" y1="18" x2="88" y2="28" stroke={goldColor} strokeWidth="1.8" />
    <line x1="68" y1="28" x2="78" y2="49" stroke={goldColor} strokeWidth="1.8" />
    <line x1="88" y1="28" x2="78" y2="49" stroke={goldColor} strokeWidth="1.8" />

    {/* Architectural Serif "K" */}
    <path
      d="M24 23 H39 M31.5 23 V92 M31.5 59 L60 23 M53 23 H67 M41 48 L67 91"
      stroke={goldColor}
      strokeWidth="5.2"
      strokeLinecap="square"
      strokeLinejoin="miter"
    />

    {/* Interlocking Serif "G" */}
    <path
      d="M93 60 C87 50 72 49 62 56 C52 63 51 81 61 89 C70 96 86 95 94 88 V74 H80"
      stroke={goldColor}
      strokeWidth="5"
      strokeLinecap="square"
      strokeLinejoin="round"
    />

    {/* Signature Calligraphic Base Arc */}
    <path
      d="M14 97 C36 84 62 114 98 95"
      stroke={accentColor}
      strokeWidth="3.2"
      strokeLinecap="round"
    />
  </svg>
);

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'compact',
  tone = 'light',
  showDevanagari = true,
  className = '',
}) => {
  const isDarkSurface = tone === 'dark' || tone === 'maroon';
  const primaryText = isDarkSurface ? 'text-[#FAF8F4]' : 'text-[#1C1917]';
  const secondaryText = isDarkSurface ? 'text-[#E5DDD0]' : 'text-[#6B635B]';
  const devanagariText = isDarkSurface ? 'text-[#FAF8F4]' : 'text-[#7D1922]';
  const goldStroke = isDarkSurface ? '#D4AF61' : '#B5862A';
  const accentStroke = tone === 'maroon' ? '#FAF8F4' : isDarkSurface ? '#D4AF61' : '#7D1922';

  if (variant === 'monogram') {
    return (
      <div className={`inline-flex items-center justify-center ${className}`}>
        <BrandMonogramSVG className="w-9 h-9" goldColor={goldStroke} accentColor={accentStroke} />
      </div>
    );
  }

  if (variant === 'full') {
    return (
      <div className={`inline-flex flex-col items-center text-center select-none ${className}`}>
        <BrandMonogramSVG className="w-16 h-16 mb-1" goldColor={goldStroke} accentColor={accentStroke} />
        <div className={`font-serif-crest text-xl sm:text-2xl font-semibold tracking-[0.18em] ${primaryText}`}>
          KUNDAN GOLD
        </div>
        {showDevanagari && (
          <div className={`font-devanagari text-xs font-semibold tracking-wide mt-0.5 ${devanagariText}`}>
            कुंदन गोल्ड
          </div>
        )}
        <div className="flex items-center gap-2.5 w-48 my-1.5">
          <span className="h-px flex-1 bg-[#B5862A]/60" />
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" aria-hidden="true">
            <polygon points="5,5 19,5 22,10 12,21 2,10" stroke={goldStroke} strokeWidth="1.8" />
            <line x1="2" y1="10" x2="22" y2="10" stroke={goldStroke} strokeWidth="1.5" />
          </svg>
          <span className="h-px flex-1 bg-[#B5862A]/60" />
        </div>
        <div className={`text-[10px] tracking-[0.22em] uppercase font-medium ${secondaryText}`}>
          Purity &middot; Timeless Beauty
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 text-left select-none ${className}`}>
      <div
        className={`w-10 h-10 sm:w-11 sm:h-11 rounded-md border flex items-center justify-center shrink-0 ${
          isDarkSurface
            ? 'bg-[#241E1B] border-[#B5862A]/40'
            : 'bg-[#FAF8F4] border-[#E5DDD0]'
        }`}
      >
        <BrandMonogramSVG className="w-8 h-8 sm:w-9 sm:h-9" goldColor={goldStroke} accentColor={accentStroke} />
      </div>
      <div className="flex flex-col leading-none">
        <div className="flex items-baseline gap-2">
          <span className={`font-serif-crest text-lg sm:text-xl font-semibold tracking-[0.12em] ${primaryText}`}>
            KUNDAN GOLD
          </span>
          {showDevanagari && (
            <span className={`font-devanagari text-xs font-semibold hidden sm:inline ${devanagariText}`}>
              कुंदन गोल्ड
            </span>
          )}
        </div>
        <span className={`text-[10px] tracking-[0.2em] uppercase font-medium mt-1 ${secondaryText}`}>
          Purity &middot; Timeless Beauty
        </span>
      </div>
    </div>
  );
};
