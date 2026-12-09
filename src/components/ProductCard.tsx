import React from 'react';
import { MessageCircle, ShoppingBag } from 'lucide-react';
import { Product } from '../types.ts';
import { getProductPriceWhatsAppUrl } from '../data/businessInfo.ts';
import { ProductImage } from './ProductImage.tsx';
import { useCart } from '../context/CartContext.tsx';
import { approxMetalValue, formatRupees, useShowroomRates } from '../lib/metalValue.ts';

interface ProductCardProps {
  product: Product;
  onSelectProduct: (product: Product) => void;
  onOpenBookVisit: (product?: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onSelectProduct,
}) => {
  const whatsappUrl = getProductPriceWhatsAppUrl(product.name, product.id);
  const { addToCart } = useCart();
  const rates = useShowroomRates();
  const approxPrice = approxMetalValue(product.weightInGrams, product.metal, product.purity, rates);

  const primaryAlt =
    product.imageAlts?.[0] ||
    `${product.name} — ${product.purity} ${product.metal} ${product.category} (${product.weight}), Kundan Gold Kalyan West`;

  return (
    <article
      id={`product-card-${product.id}`}
      className="bg-[#FFFFFF] rounded-lg border border-[#E5DDD0] hover:border-[#B5862A] transition-colors flex flex-col justify-between overflow-hidden"
    >
      <div>
        <button
          type="button"
          onClick={() => onSelectProduct(product)}
          className="block w-full text-left relative aspect-square bg-[#F3EFE6] border-b border-[#E5DDD0] cursor-pointer focus-visible:outline-none"
          aria-label={`View details for ${product.name}`}
        >
          <ProductImage
            src={product.images[0]}
            alt={primaryAlt}
            category={product.category}
            className="w-full h-full object-cover object-center"
            containerClassName="w-full h-full"
            loading="lazy"
          />

          <span className="absolute top-2.5 left-2.5 bg-[#FFFFFF]/95 text-[#1C1917] text-[10px] font-mono font-semibold px-2 py-0.5 rounded-sm border border-[#E5DDD0]">
            {product.id}
          </span>

          <span className="absolute top-2.5 right-2.5 bg-[#FAF8F4]/95 text-[#7D1922] text-[11px] font-semibold px-2 py-0.5 rounded-sm border border-[#E5DDD0]">
            {product.purity} {product.metal}
          </span>

          {product.isInStock === false && (
            <span className="absolute bottom-2.5 left-2.5 bg-[#1C1917] text-[#FAF8F4] text-[10px] font-semibold px-2 py-0.5 rounded-sm">
              Made to Order
            </span>
          )}
        </button>

        <div className="p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[#865F14] uppercase tracking-wider truncate">
              {product.category}
            </span>
            <span className="text-[#6B635B] tabular-nums shrink-0">
              {product.weightInGrams}g approx.
            </span>
          </div>

          <h3 className="font-heading text-lg font-semibold text-[#1C1917] leading-snug line-clamp-1">
            <button
              type="button"
              onClick={() => onSelectProduct(product)}
              className="text-left hover:text-[#7D1922] transition-colors cursor-pointer"
              title={product.name}
            >
              {product.name}
            </button>
          </h3>

          <p className="text-xs text-[#6B635B] line-clamp-2 leading-relaxed">
            {product.size ? `${product.size} · ` : ''}{product.weight}
          </p>
        </div>
      </div>

      <div className="px-4 pb-4 pt-2 border-t border-[#E5DDD0]/70 space-y-2">
        {approxPrice !== null ? (
          <div>
            <div className="text-base font-semibold text-[#7D1922] tabular-nums tracking-tight">
              Approx {formatRupees(approxPrice)}
            </div>
            <div className="text-[10px] text-[#6B635B] mt-0.5">
              {product.purity} {product.metal} metal value &middot; making charges &amp; GST extra
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-[#6B635B] font-medium">
            Enquire for today&apos;s live showroom rate
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => addToCart(product, 1)}
            disabled={product.isInStock === false}
            className="inline-flex items-center justify-center gap-1.5 bg-[#1C1917] hover:bg-[#292524] disabled:bg-[#D4C8B4] text-[#FAF8F4] text-xs font-semibold py-2 px-2.5 rounded-md transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#D4AF61]" />
            <span>Add to Bag</span>
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 bg-[#FAF8F4] hover:bg-[#F3EFE6] text-[#1C1917] border border-[#D4C8B4] text-xs font-semibold py-2 px-2.5 rounded-md transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#166534]" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </article>
  );
};
