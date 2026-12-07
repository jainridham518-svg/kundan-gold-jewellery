import React from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { getRepairPolishingWhatsAppUrl, BUSINESS_INFO } from '../data/businessInfo.ts';

export const RepairPolishingSection: React.FC = () => {
  const services = [
    {
      title: 'Gold Jewellery Repair',
      description: 'Broken chain soldering, clasp repairs, mangalsutra black-bead wire re-threading, and lock replacements.',
      tag: 'Gold Care',
    },
    {
      title: 'Gold Polishing & Ultrasonic Clean',
      description: 'Restores showroom lustre to tarnished or oxidized gold jewellery without metal loss.',
      tag: 'Restoration',
    },
    {
      title: 'Silver Jewellery Repair',
      description: 'Payal link soldering, ghungroo reattachment, kada straightening, and bichiya sizing.',
      tag: 'Silver Care',
    },
    {
      title: 'Silver Anti-Tarnish Polish',
      description: 'Safe ultrasonic cleaning and polishing for silver ornaments, pooja thalis, and idols.',
      tag: 'Restoration',
    },
    {
      title: 'Ring Resizing & Stone Setting',
      description: 'Exact finger sizing adjustments and secure prong tightening for loose gemstones.',
      tag: 'Fine Adjustment',
    },
  ];

  return (
    <section className="py-14 sm:py-20 bg-[#FAF8F4] border-b border-[#E5DDD0]" id="repair-polishing">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10 space-y-2">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-[#7D1922]">
            In-Store Workshop
          </span>
          <h2 className="font-heading text-3xl sm:text-4xl font-semibold text-[#1C1917]">
            Jewellery Repair &amp; Polishing Services
          </h2>
          <p className="text-xs sm:text-sm text-[#6B635B] leading-relaxed">
            Prompt, transparent restoration and resizing performed at our Kalyan West showroom.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {services.map((item) => (
            <div
              key={item.title}
              className="bg-[#FFFFFF] rounded-lg border border-[#E5DDD0] p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#865F14]">
                  {item.tag}
                </span>
                <h3 className="font-heading text-xl font-semibold text-[#1C1917]">{item.title}</h3>
                <p className="text-xs text-[#6B635B] leading-relaxed">{item.description}</p>
              </div>

              <a
                href={getRepairPolishingWhatsAppUrl(item.title)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 bg-[#FAF8F4] hover:bg-[#F3EFE6] text-[#1C1917] border border-[#D4C8B4] text-xs font-semibold py-2.5 px-3 rounded-md transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#166534]" />
                <span>Enquire via WhatsApp</span>
              </a>
            </div>
          ))}

          <div className="bg-[#1C1917] text-[#FAF8F4] rounded-lg border border-[#1C1917] p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#D4AF61]">
                On-The-Spot Inspection
              </span>
              <h3 className="font-heading text-xl font-semibold text-[#FAF8F4]">
                Visit Our Workshop Desk
              </h3>
              <p className="text-xs text-[#E5DDD0] leading-relaxed">
                Bring your ornament to Sai Gaurav C-1, Shop No-7, Sai Chowk for an immediate weight check and repair estimate.
              </p>
            </div>
            <a
              href={`tel:${BUSINESS_INFO.phone}`}
              className="inline-flex items-center justify-center gap-2 bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] text-xs font-semibold py-2.5 px-3 rounded-md transition-colors tabular-nums"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Call {BUSINESS_INFO.displayPhone}</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
