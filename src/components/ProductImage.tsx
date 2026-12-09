import React, { useState, useEffect } from 'react';
import { Gem, ImageOff } from 'lucide-react';
import { mediaUrl } from '../lib/api.ts';

interface ProductImageProps {
  src: string;
  alt: string;
  category?: string;
  className?: string;
  containerClassName?: string;
  loading?: 'lazy' | 'eager';
  onClick?: () => void;
  aspectRatio?: string;
}

/**
 * Four distinct product-image states:
 *  - missing: no photograph has been uploaded for the design yet
 *  - loading: shimmer skeleton, never left running after load or error
 *  - loaded: the real photograph
 *  - error: the file did not load, with an honest fallback
 */
export const ProductImage: React.FC<ProductImageProps> = ({
  src,
  alt,
  category,
  className = 'w-full h-full object-cover object-center',
  containerClassName = '',
  loading = 'lazy',
  onClick,
  aspectRatio = 'aspect-square',
}) => {
  const resolvedSrc = src ? mediaUrl(src) : '';
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');

  useEffect(() => {
    setStatus('loading');
  }, [resolvedSrc]);

  if (!resolvedSrc) {
    return (
      <div
        onClick={onClick}
        role="img"
        aria-label={alt || `${category || 'Jewellery'} photograph not uploaded at Kundan Gold`}
        className={`w-full ${aspectRatio} bg-[#F3EFE6] border border-[#E5DDD0] flex flex-col items-center justify-center p-4 text-center select-none ${containerClassName}`}
      >
        <div className="w-10 h-10 rounded-full bg-[#FFFFFF] border border-[#E5DDD0] flex items-center justify-center text-[#B5862A] mb-2">
          <Gem className="w-5 h-5" />
        </div>
        {category && (
          <span className="text-[10px] uppercase tracking-wider font-semibold text-[#865F14] mb-1">
            {category}
          </span>
        )}
        <span className="font-heading text-sm font-semibold text-[#1C1917]">
          Photograph not uploaded
        </span>
        <span className="text-[11px] text-[#6B635B] mt-1">
          Ask the showroom for a photo of this design
        </span>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div
        onClick={onClick}
        role="img"
        aria-label={alt || `${category || 'Jewellery'} photograph could not load at Kundan Gold`}
        className={`w-full ${aspectRatio} bg-[#F3EFE6] border border-[#E5DDD0] flex flex-col items-center justify-center p-4 text-center select-none ${containerClassName}`}
      >
        <div className="w-10 h-10 rounded-full bg-[#FFFFFF] border border-[#E5DDD0] flex items-center justify-center text-[#865F14] mb-2">
          <ImageOff className="w-5 h-5" />
        </div>
        <span className="font-heading text-sm font-semibold text-[#1C1917]">
          Image could not load
        </span>
        <span className="text-[11px] text-[#6B635B] mt-1">
          Ask the showroom for a photo of this design
        </span>
      </div>
    );
  }

  // Catalogue photos ship a 480w companion file for phones; uploads stay single-source.
  const hasResponsiveVariant =
    resolvedSrc.startsWith('/assets/products/') && resolvedSrc.endsWith('.webp') && !resolvedSrc.includes('-480.webp');

  return (
    <div className={`w-full ${aspectRatio} relative overflow-hidden bg-[#F3EFE6] ${containerClassName}`}>
      {status === 'loading' && <div className="kg-image-skeleton" aria-hidden="true" />}
      <img
        src={resolvedSrc}
        srcSet={
          hasResponsiveVariant
            ? `${resolvedSrc.replace(/\.webp$/, '-480.webp')} 480w, ${resolvedSrc} 900w`
            : undefined
        }
        sizes={hasResponsiveVariant ? '(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 300px' : undefined}
        width={800}
        height={800}
        alt={alt}
        loading={loading}
        decoding="async"
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('error')}
        onClick={onClick}
        className={`${className} transition-opacity duration-300 ${status === 'loaded' ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
};
