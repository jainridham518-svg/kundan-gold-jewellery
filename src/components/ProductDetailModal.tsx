import React, { useState } from 'react';
import {
  X,
  MessageCircle,
  Phone,
  Calendar,
  ShieldCheck,
  Scale,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
} from 'lucide-react';
import { Product } from '../types.ts';
import { BUSINESS_INFO, getProductPriceWhatsAppUrl } from '../data/businessInfo.ts';
import { ProductImage } from './ProductImage.tsx';
import { useCart } from '../context/CartContext.tsx';
import { approxMetalValue, formatRupees, useShowroomRates } from '../lib/metalValue.ts';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onOpenBookVisit: (product: Product) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onOpenBookVisit,
}) => {
  const rates = useShowroomRates();

  if (!product) return null;

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const { addToCart } = useCart();
  const approxPrice = approxMetalValue(product.weightInGrams, product.metal, product.purity, rates);
  const whatsappUrl = getProductPriceWhatsAppUrl(product.name, product.id);
  const currentAlt =
    product.imageAlts?.[activeImageIndex] ||
    `${product.name} — ${product.purity} ${product.metal} ${product.category} (${product.weight}) at Kundan Gold`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-[#1C1917]/65 flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-[#FFFFFF] rounded-lg border border-[#E5DDD0] shadow-xl overflow-hidden my-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-md bg-[#FAF8F4] hover:bg-[#F3EFE6] border border-[#E5DDD0] flex items-center justify-center text-[#1C1917] cursor-pointer"
          aria-label="Close product details"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 max-h-[86vh] overflow-y-auto">
          {/* Image Gallery */}
          <div className="md:col-span-6 p-6 bg-[#FAF8F4] border-b md:border-b-0 md:border-r border-[#E5DDD0] flex flex-col justify-between">
            <div className="relative aspect-square rounded-md overflow-hidden bg-[#FFFFFF] border border-[#E5DDD0] mb-4">
              <ProductImage
                src={product.images[activeImageIndex] || product.images[0]}
                alt={currentAlt}
                category={product.category}
                className="w-full h-full object-cover"
                containerClassName="w-full h-full"
              />

              {product.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIndex((prev) => (prev === 0 ? product.images.length - 1 : prev - 1))
                    }
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md bg-[#FFFFFF]/95 border border-[#E5DDD0] flex items-center justify-center text-[#1C1917] cursor-pointer"
                    aria-label="Previous photograph"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIndex((prev) => (prev === product.images.length - 1 ? 0 : prev + 1))
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md bg-[#FFFFFF]/95 border border-[#E5DDD0] flex items-center justify-center text-[#1C1917] cursor-pointer"
                    aria-label="Next photograph"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {product.images.length > 1 && (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {product.images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    aria-label={`View image ${idx + 1} of ${product.name}`}
                    className={`w-14 h-14 rounded-sm overflow-hidden border shrink-0 cursor-pointer ${
                      activeImageIndex === idx ? 'border-[#7D1922] ring-1 ring-[#7D1922]' : 'border-[#E5DDD0]'
                    }`}
                  >
                    <ProductImage
                      src={img}
                      alt={product.imageAlts?.[idx] || `${product.name} thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-semibold px-2 py-0.5 bg-[#FAF8F4] border border-[#E5DDD0] rounded-sm text-[#1C1917]">
                  {product.id}
                </span>
                <span className="font-semibold text-[#7D1922] uppercase tracking-wider">
                  {product.purity} {product.metal}
                </span>
                <span className="text-[#6B635B]">&middot; {product.category}</span>
              </div>

              <h2 id="product-modal-title" className="font-heading text-2xl sm:text-3xl font-semibold text-[#1C1917] leading-tight">
                {product.name}
              </h2>

              <p className="text-xs sm:text-sm text-[#44403C] leading-relaxed">
                {product.description}
              </p>

              {approxPrice !== null && (
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-xl font-semibold text-[#7D1922] tabular-nums tracking-tight">
                    Approx {formatRupees(approxPrice)}
                  </span>
                  <span className="text-[11px] text-[#6B635B]">
                    {product.purity} {product.metal} metal value &middot; making charges &amp; GST extra
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 p-4 bg-[#FAF8F4] border border-[#E5DDD0] rounded-md text-xs">
                <div>
                  <div className="text-[#6B635B] flex items-center gap-1">
                    <Scale className="w-3.5 h-3.5 text-[#865F14]" />
                    <span>Indicative Weight</span>
                  </div>
                  <div className="font-semibold text-[#1C1917] mt-0.5 tabular-nums">
                    {product.weightInGrams}g ({product.weight})
                  </div>
                </div>
                <div>
                  <div className="text-[#6B635B] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#7D1922]" />
                    <span>Certification</span>
                  </div>
                  <div className="font-semibold text-[#1C1917] mt-0.5">
                    {product.metal === 'Gold' ? `BIS ${product.purity} Hallmarked` : `${product.purity} Certified Silver`}
                  </div>
                </div>
                {product.size && (
                  <div className="col-span-2 pt-2 border-t border-[#E5DDD0]">
                    <span className="text-[#6B635B]">Sizing: </span>
                    <span className="font-semibold text-[#1C1917]">{product.size}</span>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-[#6B635B] leading-relaxed">
                {BUSINESS_INFO.pricingDisclaimer}
              </p>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-[#E5DDD0]">
              <button
                type="button"
                onClick={() => {
                  addToCart(product, 1);
                  onClose();
                }}
                disabled={product.isInStock === false}
                className="w-full flex items-center justify-center gap-2 bg-[#1C1917] hover:bg-[#292524] disabled:bg-[#D4C8B4] text-[#FAF8F4] py-3 px-4 rounded-md text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
              >
                <ShoppingBag className="w-4 h-4 text-[#D4AF61]" />
                <span>{product.isInStock === false ? 'Currently Made to Order' : 'Add to Reservation Bag'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] py-2.5 px-3 rounded-md text-xs font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Enquire Price</span>
                </a>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBookVisit(product);
                  }}
                  className="flex items-center justify-center gap-1.5 bg-[#FAF8F4] hover:bg-[#F3EFE6] text-[#1C1917] border border-[#D4C8B4] py-2.5 px-3 rounded-md text-xs font-semibold cursor-pointer transition-colors"
                >
                  <Calendar className="w-4 h-4 text-[#7D1922]" />
                  <span>Book Viewing</span>
                </button>
              </div>

              <a
                href={`tel:${BUSINESS_INFO.phone}`}
                className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-[#44403C] hover:text-[#7D1922] py-1.5"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call Showroom: {BUSINESS_INFO.displayPhone}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
