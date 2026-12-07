import React, { useState } from 'react';
import {
  Phone,
  Clock,
  MapPin,
  Search,
  Menu,
  X,
  Calendar,
  ChevronDown,
  ShoppingBag,
  Scale,
} from 'lucide-react';
import { BUSINESS_INFO, getStoreOpenStatus } from '../data/businessInfo.ts';
import { ActivePage } from '../types.ts';
import { useCart } from '../context/CartContext.tsx';
import { BrandLogo } from '../brand/BrandLogo.tsx';
import { InstagramIcon } from './InstagramIcon.tsx';

interface HeaderProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage, options?: { collection?: string; category?: string; metal?: 'all' | 'Gold' | 'Silver' }) => void;
  onOpenBookVisit: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activePage,
  onNavigate,
  onOpenBookVisit,
  searchQuery,
  onSearchChange,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collectionsDropdownOpen, setCollectionsDropdownOpen] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const { totalItems, setIsCartOpen } = useCart();

  const handleNav = (
    page: ActivePage,
    options?: { collection?: string; category?: string; metal?: 'all' | 'Gold' | 'Silver' }
  ) => {
    onNavigate(page, options);
    setMobileMenuOpen(false);
    setCollectionsDropdownOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openStatus = getStoreOpenStatus();

  const navLinkClass = (isActive: boolean) =>
    `px-3 py-2 text-xs font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap border-b-2 ${
      isActive
        ? 'text-[#7D1922] border-[#7D1922]'
        : 'text-[#44403C] border-transparent hover:text-[#1C1917] hover:border-[#D4C8B4]'
    }`;

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FFFFFF] border-b border-[#E5DDD0]">
      {/* Top Heritage Strip */}
      <div className="bg-[#7D1922] text-[#FAF8F4] text-xs py-2 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-y-1 gap-x-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <MapPin className="w-3.5 h-3.5 text-[#D4AF61] shrink-0" />
              <span>Sai Chowk, Kalyan West</span>
            </span>
            <span className="hidden md:flex items-center gap-1.5 text-[#FAF8F4]/85">
              <Clock className="w-3.5 h-3.5 text-[#D4AF61] shrink-0" />
              <span>Tue–Sun: 10:00 AM – 9:00 PM (Mon Closed)</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold bg-[#5E1118] text-[#FAF8F4] border border-[#D4AF61]/30">
              <span
                className={`w-1.5 h-1.5 rounded-full ${openStatus.isOpen ? 'bg-emerald-400' : 'bg-amber-300'}`}
                aria-hidden="true"
              />
              <span>{openStatus.statusText}</span>
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 text-[11px] sm:text-xs font-medium ml-auto">
            <button
              onClick={() => handleNav('rates')}
              className="text-[#FAF8F4] hover:text-[#D4AF61] transition-colors flex items-center gap-1.5 cursor-pointer font-semibold"
            >
              <Scale className="w-3.5 h-3.5 text-[#D4AF61] shrink-0" />
              <span className="underline decoration-[#D4AF61]/70 underline-offset-4">Today's Rates</span>
            </button>
            <span className="text-[#FAF8F4]/30 select-none" aria-hidden="true">|</span>
            <a
              href={BUSINESS_INFO.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-[#FAF8F4]/90 hover:text-[#D4AF61] transition-colors"
              aria-label="Follow Kundan Gold on Instagram (opens in a new tab)"
            >
              <InstagramIcon className="w-3.5 h-3.5 text-[#D4AF61] shrink-0" />
              <span className="hidden sm:inline">@kundan_gold_kalyan</span>
            </a>
            <span className="text-[#FAF8F4]/30 select-none" aria-hidden="true">|</span>
            <a
              href={`tel:${BUSINESS_INFO.phone}`}
              className="flex items-center gap-1.5 text-[#FAF8F4] hover:text-[#D4AF61] transition-colors font-semibold tabular-nums"
            >
              <Phone className="w-3 h-3 text-[#D4AF61] shrink-0" />
              <span>{BUSINESS_INFO.displayPhone}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Header Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between py-3 sm:py-3.5 gap-4">
          <button
            onClick={() => handleNav('home')}
            className="text-left cursor-pointer shrink-0"
            aria-label="Kundan Gold Homepage"
          >
            <BrandLogo variant="compact" tone="light" showDevanagari />
          </button>

          {/* Desktop Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Expandable Search */}
            <div className="hidden md:flex items-center">
              {searchExpanded ? (
                <div className="relative flex items-center">
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      onSearchChange(e.target.value);
                      if (activePage === 'home' && e.target.value.trim()) {
                        onNavigate('gold');
                      }
                    }}
                    placeholder="Search 22K rings, payal, coins..."
                    aria-label="Search jewellery catalogue"
                    className="w-56 lg:w-64 pl-8 pr-8 py-1.5 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md text-[#1C1917] placeholder:text-[#6B635B] focus:outline-none focus:border-[#7D1922]"
                    autoFocus
                  />
                  <Search className="w-3.5 h-3.5 text-[#6B635B] absolute left-2.5 pointer-events-none" />
                  <button
                    onClick={() => {
                      onSearchChange('');
                      setSearchExpanded(false);
                    }}
                    aria-label="Clear search"
                    className="absolute right-2 text-[#6B635B] hover:text-[#1C1917] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setSearchExpanded(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#44403C] hover:text-[#1C1917] border border-[#E5DDD0] rounded-md bg-[#FAF8F4] cursor-pointer transition-colors"
                  aria-label="Open catalogue search"
                >
                  <Search className="w-3.5 h-3.5 text-[#865F14]" />
                  <span className="hidden lg:inline">Search</span>
                </button>
              )}
            </div>

            <button
              onClick={() => setIsCartOpen(true)}
              className="relative inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#1C1917] bg-[#FAF8F4] hover:bg-[#F3EFE6] border border-[#E5DDD0] rounded-md transition-colors cursor-pointer"
              aria-label={`Open reservation bag (${totalItems} items)`}
            >
              <ShoppingBag className="w-4 h-4 text-[#7D1922]" />
              <span className="hidden sm:inline">Bag</span>
              {totalItems > 0 && (
                <span className="bg-[#7D1922] text-[#FAF8F4] text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums leading-none">
                  {totalItems}
                </span>
              )}
            </button>

            <button
              onClick={onOpenBookVisit}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F4] rounded-md transition-colors cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-[#D4AF61]" />
              <span>Book Visit</span>
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-md border border-[#E5DDD0] text-[#1C1917] bg-[#FAF8F4] cursor-pointer"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Desktop Secondary Navigation */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center justify-between border-t border-[#E5DDD0]/80">
          <div className="flex items-center gap-1">
            <button onClick={() => handleNav('home')} className={navLinkClass(activePage === 'home')}>
              Home
            </button>
            <button
              onClick={() => handleNav('gold', { metal: 'Gold', collection: '', category: '' })}
              className={navLinkClass(activePage === 'gold')}
            >
              Gold Jewellery
            </button>
            <button
              onClick={() => handleNav('silver', { metal: 'Silver', collection: '', category: '' })}
              className={navLinkClass(activePage === 'silver')}
            >
              Silver Jewellery
            </button>
            <button
              onClick={() => handleNav('gold-coins-bars', { collection: 'Gold Coins & Bars', metal: 'all', category: '' })}
              className={navLinkClass(activePage === 'gold-coins-bars' || activePage === 'silver-coins-bars')}
            >
              Coins &amp; Bars
            </button>

            {/* Collections Dropdown */}
            <div className="relative">
              <button
                onClick={() => setCollectionsDropdownOpen(!collectionsDropdownOpen)}
                className={`${navLinkClass(['wedding', 'daily-wear', 'womens', 'mens', 'kids'].includes(activePage))} inline-flex items-center gap-1`}
                aria-expanded={collectionsDropdownOpen}
              >
                <span>Collections</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {collectionsDropdownOpen && (
                <div
                  onMouseLeave={() => setCollectionsDropdownOpen(false)}
                  className="absolute left-0 top-full mt-0.5 w-52 bg-[#FFFFFF] border border-[#E5DDD0] rounded-md shadow-lg py-1.5 z-50"
                >
                  {[
                    { page: 'wedding' as ActivePage, label: 'Wedding & Bridal', col: 'Wedding Collection' },
                    { page: 'daily-wear' as ActivePage, label: 'Daily Wear', col: 'Daily Wear Collection' },
                    { page: 'womens' as ActivePage, label: "Women's Collection", col: "Women's Collection" },
                    { page: 'mens' as ActivePage, label: "Men's Collection", col: "Men's Collection" },
                    { page: 'kids' as ActivePage, label: 'Kids & Baby Silver', col: 'Kids Collection' },
                  ].map((item) => (
                    <button
                      key={item.page}
                      onClick={() => handleNav(item.page, { collection: item.col, metal: 'all', category: '' })}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#FAF8F4] hover:text-[#7D1922] transition-colors cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button onClick={() => handleNav('custom')} className={navLinkClass(activePage === 'custom')}>
              Custom Craft
            </button>
            <button onClick={() => handleNav('repair-polishing')} className={navLinkClass(activePage === 'repair-polishing')}>
              Repair &amp; Polish
            </button>
            <button onClick={() => handleNav('rates')} className={navLinkClass(activePage === 'rates')}>
              Today's Rates
            </button>
            <button onClick={() => handleNav('gallery')} className={navLinkClass(activePage === 'gallery')}>
              Gallery
            </button>
            <button onClick={() => handleNav('about')} className={navLinkClass(activePage === 'about')}>
              About
            </button>
            <button onClick={() => handleNav('visit')} className={navLinkClass(activePage === 'visit' || activePage === 'contact')}>
              Visit Us
            </button>
          </div>

          <span className="text-[11px] font-medium text-[#865F14] tracking-wide">
            BIS 916 Hallmarked &middot; 925 / 999 Silver
          </span>
        </nav>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#FFFFFF] border-t border-[#E5DDD0] px-4 py-4 space-y-3">
          <div className="relative">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search jewellery..."
              aria-label="Search jewellery catalogue"
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md text-[#1C1917]"
            />
            <Search className="w-3.5 h-3.5 text-[#6B635B] absolute left-3 top-2.5" />
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
            {[
              { page: 'home' as ActivePage, label: 'Home' },
              { page: 'gold' as ActivePage, label: 'Gold Jewellery', opts: { metal: 'Gold' as const } },
              { page: 'silver' as ActivePage, label: 'Silver Jewellery', opts: { metal: 'Silver' as const } },
              { page: 'gold-coins-bars' as ActivePage, label: 'Gold Coins & Bars', opts: { collection: 'Gold Coins & Bars' } },
              { page: 'silver-coins-bars' as ActivePage, label: 'Silver Coins & Bars', opts: { collection: 'Silver Coins & Bars' } },
              { page: 'wedding' as ActivePage, label: 'Wedding Sets', opts: { collection: 'Wedding Collection' } },
              { page: 'daily-wear' as ActivePage, label: 'Daily Wear', opts: { collection: 'Daily Wear Collection' } },
              { page: 'custom' as ActivePage, label: 'Custom Orders' },
              { page: 'repair-polishing' as ActivePage, label: 'Repair & Polish' },
              { page: 'rates' as ActivePage, label: "Today's Rates" },
              { page: 'gallery' as ActivePage, label: 'Showroom Gallery' },
              { page: 'visit' as ActivePage, label: 'Visit & Map' },
            ].map((item) => (
              <button
                key={item.page}
                onClick={() => handleNav(item.page, item.opts)}
                className={`text-left px-3 py-2.5 rounded-md border cursor-pointer ${
                  activePage === item.page
                    ? 'bg-[#F9EFF0] border-[#7D1922] text-[#7D1922]'
                    : 'bg-[#FAF8F4] border-[#E5DDD0] text-[#1C1917]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
