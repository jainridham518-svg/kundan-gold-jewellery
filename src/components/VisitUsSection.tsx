import React from 'react';
import {
  MapPin,
  Phone,
  MessageCircle,
  Navigation,
  Clock,
  Calendar,
  ExternalLink,
} from 'lucide-react';
import { InstagramIcon } from './InstagramIcon.tsx';
import { BUSINESS_INFO, getWhatsAppUrl, getStoreOpenStatus } from '../data/businessInfo.ts';
import storefrontExteriorImg from '../assets/images/storefront_exterior_1792334522356.jpg';

interface VisitUsSectionProps {
  onOpenBookVisit: () => void;
}

export const VisitUsSection: React.FC<VisitUsSectionProps> = ({ onOpenBookVisit }) => {
  const generalWhatsApp = getWhatsAppUrl('Hello Kundan Gold, I am planning to visit your shop in Kalyan West.');
  const openStatus = getStoreOpenStatus();

  return (
    <section className="py-14 sm:py-20 bg-[#FAF8F4] border-b border-[#E5DDD0]" id="visit-us">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10 space-y-2">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-[#7D1922]">
            Store Location &amp; Hours
          </span>
          <h2 className="font-heading text-3xl sm:text-4xl font-semibold text-[#1C1917]">
            Visit Kundan Gold in Kalyan West
          </h2>
          <p className="text-xs sm:text-sm text-[#6B635B]">
            Look for the illuminated maroon <span className="font-devanagari font-semibold text-[#7D1922]">कुंदन गोल्ड</span> signboard at Sai Chowk, near Sai Sagar Hotel.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 bg-[#FFFFFF] rounded-lg border border-[#E5DDD0] p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-6">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#7D1922] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-heading text-2xl font-semibold text-[#1C1917]">{BUSINESS_INFO.name}</h3>
                  <address className="not-italic text-xs sm:text-sm text-[#44403C] leading-relaxed mt-1">
                    {BUSINESS_INFO.address.shop}, {BUSINESS_INFO.address.landmark},<br />
                    {BUSINESS_INFO.address.locality} – {BUSINESS_INFO.address.postalCode},<br />
                    {BUSINESS_INFO.address.state}, {BUSINESS_INFO.address.country}
                  </address>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <a
                  href={BUSINESS_INFO.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] text-xs font-semibold px-4 py-2.5 rounded-md transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Get Directions</span>
                </a>
                <a
                  href={`tel:${BUSINESS_INFO.phone}`}
                  className="inline-flex items-center gap-1.5 bg-[#FAF8F4] hover:bg-[#F3EFE6] text-[#1C1917] border border-[#D4C8B4] text-xs font-semibold px-4 py-2.5 rounded-md tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5 text-[#865F14]" />
                  <span>{BUSINESS_INFO.displayPhone}</span>
                </a>
                <a
                  href={generalWhatsApp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-[#FAF8F4] hover:bg-[#F3EFE6] text-[#1C1917] border border-[#D4C8B4] text-xs font-semibold px-4 py-2.5 rounded-md"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#166534]" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href={BUSINESS_INFO.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-[#FAF8F4] hover:bg-[#F3EFE6] text-[#1C1917] border border-[#D4C8B4] text-xs font-semibold px-4 py-2.5 rounded-md"
                >
                  <InstagramIcon className="w-3.5 h-3.5 text-[#7D1922]" />
                  <span>Instagram</span>
                </a>
              </div>

              <div className="pt-5 border-t border-[#E5DDD0] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
                    <Clock className="w-4 h-4 text-[#865F14]" />
                    <span>Showroom Hours</span>
                  </div>
                  <span
                    className={`text-[11px] px-2.5 py-0.5 rounded-sm font-semibold border ${
                      openStatus.isOpen
                        ? 'bg-[#F0FDF4] text-[#166534] border-[#166534]/30'
                        : 'bg-[#F9EFF0] text-[#7D1922] border-[#7D1922]/30'
                    }`}
                  >
                    {openStatus.statusText}
                  </span>
                </div>

                <div className="border border-[#E5DDD0] rounded-md divide-y divide-[#E5DDD0] text-xs">
                  <div className="flex items-center justify-between px-4 py-3 bg-[#FAF8F4]">
                    <span className="font-semibold text-[#1C1917]">Tuesday – Sunday</span>
                    <span className="font-semibold text-[#1C1917] tabular-nums">10:00 AM – 9:00 PM</span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-3 bg-[#FFFFFF]">
                    <span className="font-semibold text-[#1C1917]">Monday</span>
                    <span className="font-semibold text-[#7D1922]">Closed</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#1C1917]">Book a 30-Minute Viewing Slot</div>
                <div className="text-[11px] text-[#6B635B]">Reserve private time with our showroom consultant.</div>
              </div>
              <button
                type="button"
                onClick={onOpenBookVisit}
                className="inline-flex items-center justify-center gap-2 bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F4] text-xs font-semibold px-4 py-2.5 rounded-md cursor-pointer shrink-0"
              >
                <Calendar className="w-3.5 h-3.5 text-[#D4AF61]" />
                <span>Book Visit</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5 flex flex-col">
            <div className="bg-[#FFFFFF] rounded-lg border border-[#E5DDD0] overflow-hidden">
              <div className="relative aspect-[16/10] bg-[#F3EFE6]">
                <img
                  src={storefrontExteriorImg}
                  alt="Kundan Gold storefront exterior at Sai Chowk, Kalyan West showing maroon कुंदन गोल्ड signage and BIS hallmark window display"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-top"
                />
                <span className="absolute top-3 left-3 bg-[#FFFFFF]/95 border border-[#E5DDD0] text-[#1C1917] text-[10px] font-semibold px-2.5 py-1 rounded-sm">
                  Actual Storefront · Sai Chowk
                </span>
              </div>
            </div>

            <div className="bg-[#FFFFFF] rounded-lg border border-[#E5DDD0] overflow-hidden flex-1 flex flex-col min-h-[250px]">
              <div className="px-4 py-2.5 bg-[#FAF8F4] border-b border-[#E5DDD0] flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1C1917]">Kalyan West Map</span>
                <a
                  href={BUSINESS_INFO.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#7D1922] font-semibold hover:underline inline-flex items-center gap-1"
                >
                  <span>Open in Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <iframe
                title="Kundan Gold showroom on Google Maps, Sai Gaurav C-1 Shop No-7, Sai Chowk, Kalyan West"
                width="100%"
                height="100%"
                className="w-full flex-1 border-0 min-h-[210px]"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
                src={`https://www.google.com/maps/embed?origin=mfe&pb=!1m3!2m1!1s${BUSINESS_INFO.coordinates.lat},${BUSINESS_INFO.coordinates.lng}!6i17!3m1!1sen!5m1!1sen`}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
