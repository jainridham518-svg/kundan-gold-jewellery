import React from 'react';
import {
  ArrowRight,
  Calendar,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { BUSINESS_INFO, getWhatsAppUrl, getStoreOpenStatus } from '../data/businessInfo.ts';
import { ActivePage } from '../types.ts';

interface HeroProps {
  onNavigate: (page: ActivePage, options?: { collection?: string; category?: string; metal?: 'all' | 'Gold' | 'Silver' }) => void;
  onOpenBookVisit: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onNavigate, onOpenBookVisit }) => {
  const whatsappUrl = getWhatsAppUrl(
    'Hello Kundan Gold, I would like to explore your jewellery collection and enquire about today’s rates.'
  );
  const openStatus = getStoreOpenStatus();

  return (
    <section className="bg-[#FAF8F4] border-b border-[#E5DDD0] py-10 sm:py-14 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Editorial Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-2 px-3 py-1 bg-[#FFFFFF] border border-[#E5DDD0] text-[#7D1922] font-semibold tracking-wider uppercase rounded-sm">
                <span className="font-devanagari">कुंदन गोल्ड</span>
                <span className="text-[#D4C8B4]" aria-hidden="true">|</span>
                <span>Kalyan West</span>
              </span>
              <span className="text-[#6B635B] font-medium">
                {openStatus.statusText} &middot; {openStatus.detailText}
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="font-heading text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold text-[#1C1917] leading-[1.08] tracking-tight">
                Hallmarked Gold &amp; Silver,{' '}
                <span className="italic font-normal text-[#7D1922]">Crafted with Honest Weight.</span>
              </h1>
              <p className="text-sm sm:text-base text-[#44403C] max-w-xl leading-relaxed">
                A family-owned jewellery showroom at Sai Chowk, Kalyan West. Browse BIS 916 gold ornaments, 925 &amp; 999 certified silver articles, bespoke bridal sets, and transparent in-store repair and polishing.
              </p>
            </div>

            {/* Disciplined Action Row */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => onNavigate('gold', { metal: 'Gold' })}
                className="inline-flex items-center gap-2 bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] px-6 py-3 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>Browse Gold &amp; Silver</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={onOpenBookVisit}
                className="inline-flex items-center gap-2 bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F4] px-5 py-3 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-[#D4AF61]" />
                <span>Book Showroom Visit</span>
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-[#FFFFFF] hover:bg-[#F3EFE6] text-[#1C1917] border border-[#D4C8B4] px-4.5 py-3 rounded-md text-xs sm:text-sm font-semibold transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#166534]" />
                <span>WhatsApp Desk</span>
              </a>
            </div>

            {/* Quiet Specification Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-[#E5DDD0]">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#865F14] font-semibold">Purity</div>
                <div className="text-xs font-semibold text-[#1C1917] mt-0.5">BIS 18K, 22K &amp; 24K</div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#865F14] font-semibold">Silver</div>
                <div className="text-xs font-semibold text-[#1C1917] mt-0.5">925 Sterling &amp; 999</div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#865F14] font-semibold">Services</div>
                <div className="text-xs font-semibold text-[#1C1917] mt-0.5">Custom &amp; Repair</div>
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#865F14] font-semibold">Showroom</div>
                <div className="text-xs font-semibold text-[#1C1917] mt-0.5">Sai Chowk, Shop 7</div>
              </div>
            </div>
          </div>

          {/* Right Editorial Media Frame — Asymmetric Dual Frame */}
          <div className="lg:col-span-5">
            <div className="bg-[#FFFFFF] p-3 border border-[#E5DDD0] rounded-lg">
              <div className="aspect-[4/3] overflow-hidden rounded-sm bg-[#F3EFE6] relative">
                <img
                  src="/assets/products/bridal_wedding_collection.webp"
                  alt="Handcrafted 22K hallmarked gold bridal choker, jhumkas, and traditional bangles curated by Kundan Gold, Kalyan West"
                  className="w-full h-full object-cover object-center"
                />
              </div>

              <div className="mt-3 pt-3 border-t border-[#E5DDD0] flex items-center justify-between gap-3 px-1">
                <div className="flex items-center gap-2 text-xs text-[#44403C]">
                  <ShieldCheck className="w-4 h-4 text-[#7D1922] shrink-0" />
                  <span>Certified electronic weighing &amp; itemized billing</span>
                </div>
                <button
                  onClick={() => onNavigate('visit')}
                  className="text-xs font-semibold text-[#7D1922] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Directions</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
