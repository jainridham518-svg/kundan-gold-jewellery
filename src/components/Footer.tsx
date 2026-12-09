import React from 'react';
import { MapPin, Phone, MessageCircle, ArrowUp } from 'lucide-react';
import { InstagramIcon } from './InstagramIcon.tsx';
import { BUSINESS_INFO, getWhatsAppUrl } from '../data/businessInfo.ts';
import { ActivePage } from '../types.ts';
import { BrandLogo } from '../brand/BrandLogo.tsx';

interface FooterProps {
  onNavigate: (page: ActivePage, options?: { collection?: string; category?: string; metal?: 'all' | 'Gold' | 'Silver' }) => void;
  onOpenBookVisit: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, onOpenBookVisit }) => {
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  const generalWhatsApp = getWhatsAppUrl('Hello Kundan Gold, I would like to enquire about your jewellery and rates.');

  return (
    <footer className="bg-[#181412] text-[#FAF8F4] pt-14 pb-32 lg:pb-12 border-t border-[#2E2723]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-[#2E2723]">
          <div className="lg:col-span-4 space-y-4">
            <BrandLogo variant="compact" tone="dark" showDevanagari />

            <p className="text-xs text-[#D4C8B4] leading-relaxed max-w-sm">
              Family-owned jewellery showroom at Sai Chowk, Kalyan West. Dedicated to BIS 916 hallmarked gold, 925/999 silver, transparent weight accounting, and bespoke craftsmanship.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href={generalWhatsApp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] text-xs font-semibold px-3.5 py-2 rounded-md transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
              <a
                href={`tel:${BUSINESS_INFO.phone}`}
                className="inline-flex items-center gap-1.5 bg-[#241E1B] hover:bg-[#2F2723] text-[#FAF8F4] border border-[#3E352F] text-xs font-semibold px-3.5 py-2 rounded-md tabular-nums"
              >
                <Phone className="w-3.5 h-3.5 text-[#D4AF61]" />
                <span>{BUSINESS_INFO.displayPhone}</span>
              </a>
              <a
                href={BUSINESS_INFO.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow Kundan Gold on Instagram"
                className="inline-flex items-center gap-1.5 bg-[#241E1B] hover:bg-[#2F2723] text-[#FAF8F4] border border-[#3E352F] text-xs font-semibold px-3.5 py-2 rounded-md"
              >
                <InstagramIcon className="w-3.5 h-3.5 text-[#D4AF61]" />
                <span>Instagram</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h4 className="font-serif-crest text-xs font-semibold text-[#D4AF61] uppercase tracking-widest">
              Catalogue
            </h4>
            <ul className="space-y-2 text-xs text-[#D4C8B4]">
              {[
                { label: 'Gold Jewellery (18K, 22K, 24K)', page: 'gold' as ActivePage, opts: { metal: 'Gold' as const } },
                { label: 'Silver Jewellery (925 & 999)', page: 'silver' as ActivePage, opts: { metal: 'Silver' as const } },
                { label: 'Gold Coins & Bars', page: 'gold-coins-bars' as ActivePage, opts: { collection: 'Gold Coins & Bars' } },
                { label: 'Silver Coins & Bars', page: 'silver-coins-bars' as ActivePage, opts: { collection: 'Silver Coins & Bars' } },
                { label: 'Wedding & Bridal Sets', page: 'wedding' as ActivePage, opts: { collection: 'Wedding Collection' } },
              ].map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.page, link.opts)}
                    className="hover:text-[#FAF8F4] transition-colors cursor-pointer text-left"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h4 className="font-serif-crest text-xs font-semibold text-[#D4AF61] uppercase tracking-widest">
              Showroom
            </h4>
            <ul className="space-y-2 text-xs text-[#D4C8B4]">
              <li>
                <button type="button" onClick={() => onNavigate('rates')} className="hover:text-[#FAF8F4] cursor-pointer">
                  Today&apos;s Gold &amp; Silver Rates
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('custom')} className="hover:text-[#FAF8F4] cursor-pointer">
                  Custom Jewellery
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('repair-polishing')} className="hover:text-[#FAF8F4] cursor-pointer">
                  Repair &amp; Polishing
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#FAF8F4] cursor-pointer">
                  About Us
                </button>
              </li>
              <li>
                <button type="button" onClick={onOpenBookVisit} className="hover:text-[#FAF8F4] cursor-pointer">
                  Book Consultation
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h4 className="font-serif-crest text-xs font-semibold text-[#D4AF61] uppercase tracking-widest">
              Address &amp; Timings
            </h4>
            <div className="text-xs text-[#D4C8B4] space-y-2 leading-relaxed">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#D4AF61] shrink-0 mt-0.5" />
                <span>{BUSINESS_INFO.address.full}</span>
              </div>
              <div>
                Tue – Sun: 10:00 AM – 9:00 PM<br />
                Monday: Closed
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[#A89F91]">
          <p>&copy; {new Date().getFullYear()} Kundan Gold, Kalyan West. All rights reserved.</p>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 text-[#D4AF61] hover:text-[#FAF8F4] cursor-pointer"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
};
