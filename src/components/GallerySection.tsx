import React, { useState } from 'react';
import { X } from 'lucide-react';
import { GALLERY_ITEMS, GalleryItem } from '../data/galleryData.ts';
import { ProductImage } from './ProductImage.tsx';

export const GallerySection: React.FC = () => {
  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const [activeLightboxItem, setActiveLightboxItem] = useState<GalleryItem | null>(null);

  const filterTabs = ['All', 'Shop & Showcase', 'Gold', 'Silver', 'Craftsmanship'];
  const filteredItems = GALLERY_ITEMS.filter((item) =>
    selectedFilter === 'All' ? true : item.category === selectedFilter
  );

  return (
    <section className="py-14 sm:py-20 bg-[#FFFFFF] border-b border-[#E5DDD0]" id="gallery-section">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pb-6 border-b border-[#E5DDD0]">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#7D1922]">
              Showroom &amp; Craft
            </span>
            <h2 className="font-heading text-3xl sm:text-4xl font-semibold text-[#1C1917] mt-1">
              Kundan Gold Gallery
            </h2>
            <p className="text-xs sm:text-sm text-[#6B635B] mt-1">
              Authentic photographs of our Kalyan West showroom alongside illustrative gold and silver designs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {filterTabs.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSelectedFilter(tab)}
                className={`px-3 py-1.5 rounded-sm text-xs font-semibold border transition-colors cursor-pointer ${
                  selectedFilter === tab
                    ? 'bg-[#7D1922] text-[#FAF8F4] border-[#7D1922]'
                    : 'bg-[#FAF8F4] text-[#44403C] border-[#E5DDD0] hover:border-[#B5862A]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveLightboxItem(item)}
              className="text-left bg-[#FAF8F4] rounded-lg overflow-hidden border border-[#E5DDD0] hover:border-[#B5862A] transition-colors cursor-pointer flex flex-col"
            >
              <div className="aspect-[4/3] w-full bg-[#F3EFE6] relative border-b border-[#E5DDD0]">
                <ProductImage
                  src={item.imageUrl}
                  alt={`${item.title} — ${item.caption}`}
                  category={item.category}
                  className="w-full h-full object-cover"
                  containerClassName="w-full h-full"
                  aspectRatio="aspect-[4/3]"
                  loading="lazy"
                />
                {!item.isPlaceholder && (
                  <span className="absolute top-2.5 left-2.5 bg-[#7D1922] text-[#FAF8F4] text-[10px] font-semibold px-2 py-0.5 rounded-sm">
                    Authentic Showroom
                  </span>
                )}
              </div>
              <div className="p-3.5 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#865F14]">
                  {item.category}
                </div>
                <h3 className="font-heading text-base font-semibold text-[#1C1917] line-clamp-1">
                  {item.title}
                </h3>
                <p className="text-[11px] text-[#6B635B] line-clamp-2 leading-relaxed">
                  {item.caption}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {activeLightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.title}
          className="fixed inset-0 z-50 bg-[#1C1917]/80 flex items-center justify-center p-4"
          onClick={() => setActiveLightboxItem(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-[#FFFFFF] rounded-lg overflow-hidden border border-[#E5DDD0]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveLightboxItem(null)}
              aria-label="Close gallery lightbox"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-md bg-[#FAF8F4] border border-[#E5DDD0] flex items-center justify-center text-[#1C1917] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="aspect-[16/10] bg-[#FAF8F4]">
              <img
                src={activeLightboxItem.imageUrl}
                alt={`${activeLightboxItem.title} — ${activeLightboxItem.caption}`}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="p-5 border-t border-[#E5DDD0]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7D1922]">
                {activeLightboxItem.category}
              </div>
              <h3 className="font-heading text-2xl font-semibold text-[#1C1917] mt-0.5">
                {activeLightboxItem.title}
              </h3>
              <p className="text-xs text-[#6B635B] mt-1">{activeLightboxItem.caption}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
