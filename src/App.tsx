import React, { useState, useEffect } from 'react';
import {
  ChevronRight,
  ArrowRight,
  ShieldCheck,
  Gem,
  Award,
  MessageCircle,
  Phone,
  Home as HomeIcon,
  Coins,
  Crown,
  Sparkles,
} from 'lucide-react';
import { Header } from './components/Header.tsx';
import { BottomActionBar } from './components/BottomActionBar.tsx';
import { Hero } from './components/Hero.tsx';
import { TodayRatesWidget } from './components/TodayRatesWidget.tsx';
import { CatalogueSection } from './components/CatalogueSection.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { BookVisitModal } from './components/BookVisitModal.tsx';
import { CustomJewellerySection } from './components/CustomJewellerySection.tsx';
import { RepairPolishingSection } from './components/RepairPolishingSection.tsx';
import { GallerySection } from './components/GallerySection.tsx';
import { AboutSection } from './components/AboutSection.tsx';
import { VisitUsSection } from './components/VisitUsSection.tsx';
import { Footer } from './components/Footer.tsx';
import { CartModal } from './components/CartModal.tsx';
import { ConciergeChatWidget } from './components/ConciergeChatWidget.tsx';
import { CartProvider } from './context/CartContext.tsx';

import { PRODUCTS } from './data/productsData.ts';
import { Product, ActivePage, ProductFilterState } from './types.ts';
import { BUSINESS_INFO, getWhatsAppUrl } from './data/businessInfo.ts';
import { apiUrl } from './lib/api.ts';

const ROUTABLE_PAGES: ActivePage[] = [
  'gold',
  'silver',
  'gold-coins-bars',
  'silver-coins-bars',
  'mens',
  'womens',
  'kids',
  'wedding',
  'daily-wear',
  'custom',
  'repair-polishing',
  'rates',
  'about',
  'gallery',
  'contact',
  'visit',
];

function pageFromHash(hash: string): ActivePage | null {
  const key = hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (!key || key.startsWith('product/')) return null;
  return (ROUTABLE_PAGES as string[]).includes(key) ? (key as ActivePage) : null;
}

function productIdFromHash(hash: string): string | null {
  const match = hash.match(/^#\/?product\/([^?]+)/i);
  return match ? decodeURIComponent(match[1]) : null;
}

const PAGE_SEO: Record<ActivePage, { title: string; description: string }> = {
  home: {
    title: 'Kundan Gold | Hallmarked Gold & Silver Jewellery in Kalyan West',
    description:
      'Discover BIS hallmarked gold jewellery and 925/999 silver jewellery at Kundan Gold in Kalyan West. Browse rings, chains, necklaces, bangles, coins, and bespoke designs.',
  },
  gold: {
    title: 'Hallmarked Gold Jewellery in Kalyan West | Kundan Gold',
    description: 'Explore certified 18K, 22K (916), and 24K hallmarked gold jewellery at Kundan Gold in Kalyan West.',
  },
  silver: {
    title: '925 Sterling & 999 Pure Silver Jewellery in Kalyan West | Kundan Gold',
    description: 'Shop fine 925 sterling silver payal, bichiya, pooja thalis, and 999 silver articles in Kalyan West.',
  },
  'gold-coins-bars': {
    title: '24K Pure Gold Coins & Bars in Kalyan West | Kundan Gold',
    description: 'Purchase certified 24K (999) gold coins and minted bars at Kundan Gold in Kalyan West.',
  },
  'silver-coins-bars': {
    title: '999 Fine Silver Coins & Bars in Kalyan West | Kundan Gold',
    description: 'Buy certified 999 pure silver coins and bars at Kundan Gold in Kalyan West.',
  },
  wedding: {
    title: 'Bridal & Wedding Gold Jewellery in Kalyan West | Kundan Gold',
    description: 'Traditional bridal jewellery sets, 22K chokers, and Maharashtrian naths at Kundan Gold, Kalyan West.',
  },
  'daily-wear': {
    title: 'Daily Wear Gold & Silver Jewellery in Kalyan West | Kundan Gold',
    description: 'Lightweight daily wear gold rings, chains, and sterling silver ornaments at Kundan Gold.',
  },
  mens: {
    title: "Men's Gold & Silver Jewellery in Kalyan West | Kundan Gold",
    description: "Men's gold chains, kada bracelets, and signet rings crafted at Kundan Gold Kalyan West.",
  },
  womens: {
    title: "Women's Gold & Silver Jewellery in Kalyan West | Kundan Gold",
    description: "Women's jhumkas, bridal necklaces, mangalsutras, bangles, and payals at Kundan Gold Kalyan West.",
  },
  kids: {
    title: 'Kids & Baby Jewellery & Silver Articles in Kalyan West | Kundan Gold',
    description: 'Traditional nazariya bangles and pure 999 silver baby feeding sets at Kundan Gold Kalyan West.',
  },
  custom: {
    title: 'Custom Jewellery Crafting in Kalyan West | Kundan Gold',
    description: 'Bespoke gold and silver jewellery crafted to your exact weight and purity at Kundan Gold.',
  },
  'repair-polishing': {
    title: 'Jewellery Repair, Resizing & Polishing in Kalyan West | Kundan Gold',
    description: 'Gold and silver soldering, ring resizing, and ultrasonic polishing at Kundan Gold Kalyan West.',
  },
  rates: {
    title: "Today's Gold & Silver Rates in Kalyan West | Kundan Gold",
    description: "View today's indicative gold and silver rates at Kundan Gold Kalyan West.",
  },
  about: {
    title: 'About Kundan Gold | Family-Owned Jewellers in Kalyan West',
    description: 'Learn about Kundan Gold, a family-owned jewellery showroom at Sai Chowk, Kalyan West.',
  },
  gallery: {
    title: 'Showroom & Jewellery Gallery | Kundan Gold Kalyan West',
    description: 'Photo tour of Kundan Gold showroom and handcrafted jewellery at Sai Chowk, Kalyan West.',
  },
  contact: {
    title: 'Visit Kundan Gold | Location & Hours in Kalyan West',
    description: 'Visit Kundan Gold at Sai Gaurav C-1, Shop No-7, Sai Chowk, Kalyan West.',
  },
  visit: {
    title: 'Visit Kundan Gold | Location & Hours in Kalyan West',
    description: 'Visit Kundan Gold at Sai Gaurav C-1, Shop No-7, Sai Chowk, Kalyan West.',
  },
};

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>(() => pageFromHash(window.location.hash) || 'home');
  const [pendingProductId, setPendingProductId] = useState<string | null>(() => productIdFromHash(window.location.hash));
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isBookVisitOpen, setIsBookVisitOpen] = useState(false);
  const [bookVisitPreselectedProduct, setBookVisitPreselectedProduct] = useState<Product | null>(null);
  const [catalogueProducts, setCatalogueProducts] = useState<Product[]>(PRODUCTS);

  useEffect(() => {
    fetch(apiUrl('/api/products'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.products?.length > 0) {
          setCatalogueProducts(data.products);
        }
      })
      .catch(() => {});
  }, []);

  // Deep links: #gold, #rates, #gallery, #product/<id> survive reloads, and back/forward works.
  useEffect(() => {
    const onHistoryChange = () => {
      const productId = productIdFromHash(window.location.hash);
      if (productId) {
        setPendingProductId(productId);
        return;
      }
      setSelectedProduct(null);
      const page = pageFromHash(window.location.hash);
      if (page) setActivePage(page);
    };
    window.addEventListener('popstate', onHistoryChange);
    window.addEventListener('hashchange', onHistoryChange);
    return () => {
      window.removeEventListener('popstate', onHistoryChange);
      window.removeEventListener('hashchange', onHistoryChange);
    };
  }, []);

  useEffect(() => {
    if (!pendingProductId) return;
    const match = catalogueProducts.find((p) => p.id === pendingProductId);
    if (match) {
      setSelectedProduct(match);
      setPendingProductId(null);
    }
  }, [pendingProductId, catalogueProducts]);

  useEffect(() => {
    const seo = PAGE_SEO[activePage] || PAGE_SEO.home;
    document.title = seo.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', seo.description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', seo.title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', seo.description);
  }, [activePage]);

  const [filterState, setFilterState] = useState<ProductFilterState>({
    metal: 'all',
    category: '',
    purity: '',
    collection: '',
    searchQuery: '',
    sortBy: 'featured',
  });

  const handleNavigate = (
    page: ActivePage,
    options?: { collection?: string; category?: string; metal?: 'all' | 'Gold' | 'Silver' }
  ) => {
    setActivePage(page);
    if (typeof window !== 'undefined') {
      const target = page === 'home' ? window.location.pathname + window.location.search : `#${page}`;
      if (window.location.hash !== (page === 'home' ? '' : `#${page}`)) {
        window.history.pushState({ page }, '', target);
      }
    }
    setFilterState((prev) => ({
      ...prev,
      metal: options?.metal !== undefined ? options.metal : prev.metal,
      collection: options?.collection !== undefined ? options.collection : prev.collection,
      category: options?.category !== undefined ? options.category : prev.category,
    }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProduct = (product: Product) => {
    setSelectedProduct(product);
    window.history.pushState({ product: product.id }, '', `#product/${product.id}`);
  };

  const closeProduct = () => {
    setSelectedProduct(null);
    window.history.pushState({}, '', activePage === 'home' ? window.location.pathname + window.location.search : `#${activePage}`);
  };

  const handleOpenBookVisit = (product?: Product) => {
    setBookVisitPreselectedProduct(product || null);
    setIsBookVisitOpen(true);
  };

  const handleFilterUpdate = (updates: Partial<ProductFilterState>) => {
    setFilterState((prev) => ({ ...prev, ...updates }));
  };

  const getPageTitle = (page: ActivePage): string => {
    const titles: Record<ActivePage, string> = {
      home: 'Home',
      gold: 'Gold Jewellery',
      silver: 'Silver Jewellery',
      'gold-coins-bars': 'Gold Coins & Bars',
      'silver-coins-bars': 'Silver Coins & Bars',
      mens: "Men's Collection",
      womens: "Women's Collection",
      kids: 'Kids Collection',
      wedding: 'Wedding Collection',
      'daily-wear': 'Daily Wear Collection',
      custom: 'Custom Jewellery',
      'repair-polishing': 'Repair & Polishing',
      rates: "Today's Gold & Silver Rates",
      about: 'About Kundan Gold',
      gallery: 'Showroom Gallery',
      contact: 'Visit Us & Contact',
      visit: 'Visit Us & Contact',
    };
    return titles[page] || 'Home';
  };

  const collectionsStrip = [
    { page: 'wedding' as ActivePage, col: 'Wedding Collection', title: 'Wedding', sub: 'Bridal Chokers & Nath', icon: Crown },
    { page: 'daily-wear' as ActivePage, col: 'Daily Wear Collection', title: 'Daily Wear', sub: 'Rings & Light Chains', icon: Gem },
    { page: 'womens' as ActivePage, col: "Women's Collection", title: "Women's", sub: 'Jhumkas & Mangalsutra', icon: Award },
    { page: 'mens' as ActivePage, col: "Men's Collection", title: "Men's", sub: 'Chains & Kada', icon: ShieldCheck },
    { page: 'kids' as ActivePage, col: 'Kids Collection', title: 'Kids & Baby', sub: 'Nazariya & Silver Sets', icon: Sparkles },
    { page: 'gold-coins-bars' as ActivePage, col: 'Gold Coins & Bars', title: 'Coins & Bars', sub: '24K & 999 Bullion', icon: Coins },
  ];

  return (
    <CartProvider>
      <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1C1917] overflow-x-hidden w-full relative">
        <Header
          activePage={activePage}
          onNavigate={handleNavigate}
          onOpenBookVisit={() => handleOpenBookVisit()}
          searchQuery={filterState.searchQuery}
          onSearchChange={(query) => handleFilterUpdate({ searchQuery: query })}
        />

        <main className="flex-1 w-full">
          {activePage !== 'home' && (
            <nav aria-label="Breadcrumb" className="bg-[#FFFFFF] border-b border-[#E5DDD0] py-3 px-4 sm:px-6 lg:px-8">
              <div className="max-w-7xl mx-auto flex items-center gap-2 text-xs text-[#6B635B]">
                <button
                  type="button"
                  onClick={() => handleNavigate('home', { metal: 'all', collection: '', category: '' })}
                  className="flex items-center gap-1 hover:text-[#1C1917] cursor-pointer"
                >
                  <HomeIcon className="w-3.5 h-3.5 text-[#7D1922]" />
                  <span>Home</span>
                </button>
                <ChevronRight className="w-3.5 h-3.5" />
                <span className="font-semibold text-[#1C1917]">{getPageTitle(activePage)}</span>
              </div>
            </nav>
          )}

          {activePage === 'home' && (
            <div>
              <Hero onNavigate={handleNavigate} onOpenBookVisit={() => handleOpenBookVisit()} />

              <section className="py-12 sm:py-16 bg-[#FAF8F4] border-b border-[#E5DDD0]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <TodayRatesWidget />
                </div>
              </section>

              {/* Curated Collections Strip */}
              <section className="py-12 sm:py-16 bg-[#FFFFFF] border-b border-[#E5DDD0]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                    <div>
                      <span className="text-[11px] font-semibold text-[#7D1922] tracking-widest uppercase">
                        Curated by Occasion
                      </span>
                      <h2 className="font-heading text-3xl font-semibold text-[#1C1917] mt-1">
                        Explore Collections
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNavigate('gold', { metal: 'Gold', collection: '', category: '' })}
                      className="text-xs font-semibold text-[#7D1922] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>View Full Catalogue</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                    {collectionsStrip.map((c) => {
                      const Icon = c.icon;
                      return (
                        <button
                          key={c.page}
                          type="button"
                          onClick={() => handleNavigate(c.page, { collection: c.col, metal: 'all', category: '' })}
                          className="bg-[#FAF8F4] hover:border-[#B5862A] rounded-lg border border-[#E5DDD0] p-4 text-left transition-colors cursor-pointer space-y-2"
                        >
                          <Icon className="w-5 h-5 text-[#7D1922]" />
                          <div>
                            <div className="font-heading text-base font-semibold text-[#1C1917]">{c.title}</div>
                            <div className="text-[11px] text-[#6B635B]">{c.sub}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              <CatalogueSection
                products={catalogueProducts}
                filterState={filterState}
                onFilterChange={handleFilterUpdate}
                onSelectProduct={openProduct}
                onOpenBookVisit={handleOpenBookVisit}
                title="Kundan Gold Jewellery Catalogue"
                subtitle="Browse hallmarked 18K, 22K & 24K Gold and 925 & 999 Silver pieces. Reserve online or request today's confirmed price via WhatsApp."
              />

              <CustomJewellerySection />
              <RepairPolishingSection />
              <GallerySection />
              <AboutSection />
              <VisitUsSection onOpenBookVisit={() => handleOpenBookVisit()} />
            </div>
          )}

          {activePage === 'gold' && (
            <CatalogueSection
              products={catalogueProducts}
              filterState={{ ...filterState, metal: 'Gold' }}
              onFilterChange={handleFilterUpdate}
              onSelectProduct={openProduct}
              onOpenBookVisit={handleOpenBookVisit}
              title="Gold Jewellery Collection"
              subtitle="18K, 22K (916), and 24K BIS hallmarked gold rings, chains, necklaces, earrings, bangles, and mangalsutras."
            />
          )}

          {activePage === 'silver' && (
            <CatalogueSection
              products={catalogueProducts}
              filterState={{ ...filterState, metal: 'Silver' }}
              onFilterChange={handleFilterUpdate}
              onSelectProduct={openProduct}
              onOpenBookVisit={handleOpenBookVisit}
              title="Silver Jewellery & Articles"
              subtitle="925 sterling silver payals, bichiya, chains, and 999 pure silver pooja thalis, idols, and baby gifts."
            />
          )}

          {activePage === 'gold-coins-bars' && (
            <CatalogueSection
              products={catalogueProducts}
              filterState={{ ...filterState, collection: 'Gold Coins & Bars' }}
              onFilterChange={handleFilterUpdate}
              onSelectProduct={openProduct}
              onOpenBookVisit={handleOpenBookVisit}
              title="Gold Coins & Bullion Bars"
              subtitle="24K pure minted gold coins and sealed investment bars."
            />
          )}

          {activePage === 'silver-coins-bars' && (
            <CatalogueSection
              products={catalogueProducts}
              filterState={{ ...filterState, collection: 'Silver Coins & Bars' }}
              onFilterChange={handleFilterUpdate}
              onSelectProduct={openProduct}
              onOpenBookVisit={handleOpenBookVisit}
              title="Silver Coins & Bullion Bars"
              subtitle="999 purity fine silver bars and Laxmi-Ganesh coins."
            />
          )}

          {activePage === 'mens' && (
            <CatalogueSection
              products={catalogueProducts}
              filterState={{ ...filterState, collection: "Men's Collection" }}
              onFilterChange={handleFilterUpdate}
              onSelectProduct={openProduct}
              onOpenBookVisit={handleOpenBookVisit}
              title="Men's Jewellery Collection"
              subtitle="Solid 22K gold chains, signet rings, kada bracelets, and 925 sterling silver links."
            />
          )}

          {activePage === 'womens' && (
            <CatalogueSection
              products={catalogueProducts}
              filterState={{ ...filterState, collection: "Women's Collection" }}
              onFilterChange={handleFilterUpdate}
              onSelectProduct={openProduct}
              onOpenBookVisit={handleOpenBookVisit}
              title="Women's Jewellery Collection"
              subtitle="Earrings, chokers, bangles, mangalsutras, payals, and daily pendants."
            />
          )}

          {activePage === 'kids' && (
            <CatalogueSection
              products={catalogueProducts}
              filterState={{ ...filterState, collection: 'Kids Collection' }}
              onFilterChange={handleFilterUpdate}
              onSelectProduct={openProduct}
              onOpenBookVisit={handleOpenBookVisit}
              title="Kids & Baby Collection"
              subtitle="Nazariya bangles, baby-safe smooth gold kadas, and 999 pure silver vati & chamach sets."
            />
          )}

          {activePage === 'wedding' && (
            <CatalogueSection
              products={catalogueProducts}
              filterState={{ ...filterState, collection: 'Wedding Collection' }}
              onFilterChange={handleFilterUpdate}
              onSelectProduct={openProduct}
              onOpenBookVisit={handleOpenBookVisit}
              title="Wedding & Bridal Collection"
              subtitle="22K choker sets, Maharashtrian naths, bridal payals, and auspicious silver pooja thalis."
            />
          )}

          {activePage === 'daily-wear' && (
            <CatalogueSection
              products={catalogueProducts}
              filterState={{ ...filterState, collection: 'Daily Wear Collection' }}
              onFilterChange={handleFilterUpdate}
              onSelectProduct={openProduct}
              onOpenBookVisit={handleOpenBookVisit}
              title="Daily Wear Collection"
              subtitle="Durable 18K and 22K gold rings, delicate chains, and sterling silver wear."
            />
          )}

          {activePage === 'rates' && (
            <div className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
              <TodayRatesWidget />
              <div className="bg-[#FFFFFF] p-6 sm:p-8 rounded-lg border border-[#E5DDD0] space-y-4">
                <h3 className="font-heading text-2xl font-semibold text-[#1C1917]">
                  How Metal Rates Work at Kundan Gold
                </h3>
                <p className="text-xs sm:text-sm text-[#44403C] leading-relaxed">
                  Gold and silver market prices fluctuate daily. Your showroom invoice separates exact gross weight, net precious metal weight, prevailing daily rate, agreed making charges, and 3% GST with zero hidden deductions.
                </p>
                <div className="flex flex-wrap gap-3">
                  <a
                    href={getWhatsAppUrl("Hello Kundan Gold, I'd like to ask about today's live rate and making charges.")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] px-4 py-2.5 rounded-md text-xs font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Enquire on WhatsApp</span>
                  </a>
                  <a
                    href={`tel:${BUSINESS_INFO.phone}`}
                    className="inline-flex items-center gap-2 bg-[#FAF8F4] text-[#1C1917] border border-[#D4C8B4] px-4 py-2.5 rounded-md text-xs font-semibold tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#865F14]" />
                    <span>Call {BUSINESS_INFO.displayPhone}</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          {activePage === 'custom' && (
            <div>
              <CustomJewellerySection />
              <CatalogueSection
                products={catalogueProducts.slice(0, 4)}
                filterState={filterState}
                onFilterChange={handleFilterUpdate}
                onSelectProduct={openProduct}
                onOpenBookVisit={handleOpenBookVisit}
                title="Design Inspirations For Custom Orders"
                subtitle="Use any design below as a starting reference for custom weight or stone setting."
              />
            </div>
          )}

          {activePage === 'repair-polishing' && (
            <div>
              <RepairPolishingSection />
              <VisitUsSection onOpenBookVisit={() => handleOpenBookVisit()} />
            </div>
          )}

          {activePage === 'gallery' && <GallerySection />}

          {activePage === 'about' && (
            <div>
              <AboutSection />
              <VisitUsSection onOpenBookVisit={() => handleOpenBookVisit()} />
            </div>
          )}

          {(activePage === 'contact' || activePage === 'visit') && (
            <VisitUsSection onOpenBookVisit={() => handleOpenBookVisit()} />
          )}
        </main>

        <CartModal />

        <ProductDetailModal
          product={selectedProduct}
          onClose={closeProduct}
          onOpenBookVisit={(p) => handleOpenBookVisit(p)}
        />

        <BookVisitModal
          isOpen={isBookVisitOpen}
          onClose={() => {
            setIsBookVisitOpen(false);
            setBookVisitPreselectedProduct(null);
          }}
          selectedProduct={bookVisitPreselectedProduct}
        />

        <ConciergeChatWidget
          allProducts={catalogueProducts}
          onSelectProduct={openProduct}
        />

        <Footer onNavigate={handleNavigate} onOpenBookVisit={() => handleOpenBookVisit()} />
        <BottomActionBar onOpenBookVisit={() => handleOpenBookVisit()} />
      </div>
    </CartProvider>
  );
}
