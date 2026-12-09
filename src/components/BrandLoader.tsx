import React from 'react';

type BrandLoaderSize = 'xs' | 'sm' | 'md' | 'lg';

interface BrandLoaderProps {
  size?: BrandLoaderSize;
  tone?: 'light' | 'dark';
  /**
   * Contextual status text, for example "Refreshing today's rates…".
   * When a label is given, the loader is announced once as a polite status.
   * When it is omitted, the loader is decorative (use it inside a button
   * that already carries its own accessible text).
   */
  label?: string;
  className?: string;
}

const SIZES: Record<BrandLoaderSize, { width: number; height: number; stroke: number; text: string }> = {
  xs: { width: 28, height: 16, stroke: 1.6, text: 'text-[10px] font-semibold' },
  sm: { width: 40, height: 22, stroke: 2, text: 'text-[11px] font-semibold' },
  md: { width: 60, height: 32, stroke: 2.6, text: 'text-xs font-medium' },
  lg: { width: 108, height: 56, stroke: 3.4, text: 'text-sm font-medium' },
};

/** Horizontal lemniscate: left loop, right loop, crossover at the centre. */
const INFINITY_PATH =
  'M 36 24 C 36 8 8 8 8 24 C 8 40 36 40 36 24 C 36 8 64 8 64 24 C 64 40 36 40 36 24';

export const BrandLoader: React.FC<BrandLoaderProps> = ({
  size = 'sm',
  tone = 'light',
  label,
  className = '',
}) => {
  const dims = SIZES[size];
  const isDark = tone === 'dark';

  const chain = (
    <svg
      className="kg-chain__svg"
      width={dims.width}
      height={dims.height}
      viewBox="0 0 72 48"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path className="kg-chain__base" d={INFINITY_PATH} strokeWidth={dims.stroke} />
      <path
        className="kg-chain__links"
        d={INFINITY_PATH}
        strokeWidth={dims.stroke}
        strokeDasharray="3.2 2.6"
      />
      <path
        className="kg-chain__sweep"
        d={INFINITY_PATH}
        pathLength={100}
        strokeWidth={dims.stroke * 1.2}
        strokeDasharray="12 88"
      />
      <rect
        x="33.5"
        y="21.5"
        width="5"
        height="5"
        rx="0.9"
        transform="rotate(45 36 24)"
        className="kg-chain__clasp"
      />
    </svg>
  );

  if (!label) {
    return (
      <span className={`kg-chain ${isDark ? 'kg-chain--dark' : ''} ${className}`} aria-hidden="true">
        {chain}
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      className={`kg-chain ${isDark ? 'kg-chain--dark' : ''} ${className}`}
    >
      {chain}
      <span className={`kg-chain__label ${dims.text}`}>{label}</span>
    </span>
  );
};
