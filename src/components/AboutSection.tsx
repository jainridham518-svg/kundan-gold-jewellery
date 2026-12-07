import React from 'react';
import { ShieldCheck, Gem, Users, Scale, CheckCircle2, MapPin, Clock } from 'lucide-react';
import showroomInteriorImg from '../assets/images/showroom_interior_1792334522828.jpg';

export const AboutSection: React.FC = () => {
  return (
    <section className="py-14 sm:py-20 bg-[#FFFFFF] border-b border-[#E5DDD0]" id="about-section">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#7D1922]">
                Family-Owned Showroom &middot; Kalyan West
              </span>
              <h2 className="font-heading text-3xl sm:text-4xl font-semibold text-[#1C1917] mt-1">
                About Kundan Gold
              </h2>
            </div>

            <div className="space-y-3 text-sm sm:text-base text-[#44403C] leading-relaxed">
              <p>
                <strong className="text-[#1C1917]">Kundan Gold</strong> is a family-owned jewellery showroom at Sai Chowk, Kalyan West, dedicated to certified BIS hallmarked gold, 925/999 silver ornaments, and honest weight accounting.
              </p>
              <p>
                From daily-wear mangalsutras and baby silver sets to bridal commissions and investment coins, every visitor receives personal guidance with clear, itemized billing.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { icon: ShieldCheck, title: 'Hallmarked Purity', desc: 'Certified 18K, 22K (916), and 24K gold plus 925/999 silver.' },
                { icon: Users, title: 'Honest Accounting', desc: 'Precision electronic weighing in front of you with zero hidden deductions.' },
                { icon: Gem, title: 'Master Karigars', desc: 'Traditional Maharashtrian motifs, filigree, and lightweight daily styles.' },
                { icon: Scale, title: 'Fair Making Charges', desc: 'Transparent making charges tailored for Kalyan families.' },
              ].map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div key={pillar.title} className="p-4 bg-[#FAF8F4] rounded-md border border-[#E5DDD0] space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1917]">
                      <Icon className="w-4 h-4 text-[#7D1922]" />
                      <span>{pillar.title}</span>
                    </div>
                    <p className="text-xs text-[#6B635B] leading-relaxed">{pillar.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1.5 text-xs text-[#44403C] pt-1">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#865F14] shrink-0" />
                <span>Sai Gaurav C-1, Shop No-7, Near Sai Sagar Hotel, Sai Chowk, Kalyan West</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#865F14] shrink-0" />
                <span>
                  Tuesday – Sunday: <strong className="text-[#1C1917]">10:00 AM – 9:00 PM</strong> &middot;{' '}
                  <strong className="text-[#7D1922]">Monday: Closed</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-[#FAF8F4] rounded-lg border border-[#E5DDD0] overflow-hidden">
              <div className="relative aspect-[16/10] bg-[#F3EFE6] border-b border-[#E5DDD0]">
                <img
                  src={showroomInteriorImg}
                  alt="Interior of Kundan Gold showroom at Sai Chowk, Kalyan West showing illuminated gold and silver jewellery counters"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-center"
                />
                <span className="absolute top-3 left-3 bg-[#FFFFFF]/95 border border-[#E5DDD0] text-[#1C1917] text-[10px] font-semibold px-2.5 py-1 rounded-sm">
                  Kalyan West Showroom Interior
                </span>
              </div>

              <div className="p-6 space-y-4">
                <h3 className="font-heading text-xl font-semibold text-[#1C1917]">
                  In-Store Offerings
                </h3>
                <ul className="space-y-2.5 text-xs text-[#44403C]">
                  {[
                    '18K, 22K (916) & 24K BIS hallmarked gold rings, chains, necklaces, and bangles.',
                    '925 sterling silver payal, bichiya, and 999 pure silver coins & pooja articles.',
                    'Custom bridal and heirloom crafting to your preferred weight budget.',
                    'In-store soldering, ring resizing, and ultrasonic polishing.',
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#7D1922] shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Showroom Walkthrough Video */}
        <div className="pt-12 border-t border-[#E5DDD0] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 lg:col-start-2">
            <div className="bg-[#FAF8F4] p-3 rounded-lg border border-[#E5DDD0] max-w-sm mx-auto">
              <div className="aspect-[9/16] max-h-[500px] w-full rounded-sm overflow-hidden bg-[#1C1917]">
                <video
                  controls
                  preload="metadata"
                  poster="/assets/kundan-gold-about-poster.jpg"
                  playsInline
                  aria-label="Walkthrough video inside Kundan Gold showroom in Kalyan West"
                  className="w-full h-full object-cover"
                >
                  <source src="/assets/kundan-gold-about.mp4" type="video/mp4" />
                  Your browser does not support HTML5 video.
                </video>
              </div>
            </div>
          </div>
          <div className="lg:col-span-5 space-y-3">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#7D1922]">
              Showroom Walkthrough
            </span>
            <h3 className="font-heading text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              Inside Our Sai Chowk Store
            </h3>
            <p className="text-sm text-[#44403C] leading-relaxed">
              See our showroom layout, display counters, electronic precision weighing, and personal consultation service before you visit in person.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
