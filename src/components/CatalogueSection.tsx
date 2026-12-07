import React, { useMemo } from 'react';
import { Search, RotateCcw } from 'lucide-react';
import { Product, ProductFilterState, CollectionType } from '../types.ts';
import { ProductCard } from './ProductCard.tsx';
import { GOLD_CATEGORIES, SILVER_CATEGORIES, ALL_COLLECTIONS } from '../data/productsData.ts';

interface CatalogueSectionProps {
  products: Product[];
  filterState: ProductFilterState;
  onFilterChange: (updates: Partial<ProductFilterState>) => void;
  onSelectProduct: (product: Product) => void;
  onOpenBookVisit: (product?: Product) => void;
  title?: string;
  subtitle?: string;
}

export const CatalogueSection: React.FC<CatalogueSectionProps> = ({
  products,
  filterState,
  onFilterChange,
  onSelectProduct,
  onOpenBookVisit,
  title = 'Jewellery Catalogue',
  subtitle = 'Hallmarked Gold & Silver Pieces · Handcrafted in Kalyan West',
}) => {
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        if (filterState.metal !== 'all' && p.metal !== filterState.metal) return false;
        if (filterState.category && filterState.category !== 'All Categories' && p.category !== filterState.category) {
          return false;
        }
        if (filterState.purity && filterState.purity !== 'All Purities' && p.purity !== filterState.purity) {
          return false;
        }
        if (
          filterState.collection &&
          filterState.collection !== 'All Collections' &&
          !p.collections.includes(filterState.collection as CollectionType)
        ) {
          return false;
        }
        if (filterState.searchQuery.trim()) {
          const q = filterState.searchQuery.toLowerCase().trim();
          const match =
            p.name.toLowerCase().includes(q) ||
            p.id.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.purity.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (filterState.sortBy === 'weight-asc') return a.weightInGrams - b.weightInGrams;
        if (filterState.sortBy === 'weight-desc') return b.weightInGrams - a.weightInGrams;
        if (filterState.sortBy === 'name-asc') return a.name.localeCompare(b.name);
        return 0;
      });
  }, [products, filterState]);

  const activeCategoryList = useMemo(() => {
    if (filterState.metal === 'Gold') return ['All Categories', ...GOLD_CATEGORIES.slice(1)];
    if (filterState.metal === 'Silver') return ['All Categories', ...SILVER_CATEGORIES.slice(1)];
    return ['All Categories', ...GOLD_CATEGORIES.slice(1), ...SILVER_CATEGORIES.slice(1)];
  }, [filterState.metal]);

  const resetFilters = () => {
    onFilterChange({
      metal: 'all',
      category: '',
      purity: '',
      collection: '',
      searchQuery: '',
      sortBy: 'featured',
    });
  };

  const hasActiveFilters =
    filterState.metal !== 'all' ||
    Boolean(filterState.category) ||
    Boolean(filterState.purity) ||
    Boolean(filterState.collection) ||
    Boolean(filterState.searchQuery);

  return (
    <section className="py-12 sm:py-16 bg-[#FAF8F4] border-b border-[#E5DDD0]" id="catalogue">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5DDD0] pb-6">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#7D1922]">
              Certified Jewellery Directory
            </span>
            <h2 className="font-heading text-3xl sm:text-4xl font-semibold text-[#1C1917] mt-1">
              {title}
            </h2>
            <p className="text-xs sm:text-sm text-[#6B635B] mt-1.5 max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          </div>
          <div className="text-xs font-medium text-[#44403C] tabular-nums shrink-0">
            Showing <strong className="text-[#1C1917]">{filteredProducts.length}</strong> of {products.length} designs
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-4 relative">
              <Search className="w-4 h-4 text-[#6B635B] absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="search"
                value={filterState.searchQuery}
                onChange={(e) => onFilterChange({ searchQuery: e.target.value })}
                placeholder="Search ring, mangalsutra, 22K, payal..."
                aria-label="Filter catalogue by keyword"
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md text-[#1C1917] placeholder:text-[#6B635B]"
              />
            </div>

            <div className="lg:col-span-2">
              <select
                value={filterState.metal}
                onChange={(e) => onFilterChange({ metal: e.target.value as any, category: '', purity: '' })}
                aria-label="Filter by metal"
                className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md text-[#1C1917]"
              >
                <option value="all">All Metals</option>
                <option value="Gold">Gold Only</option>
                <option value="Silver">Silver Only</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={filterState.category || 'All Categories'}
                onChange={(e) =>
                  onFilterChange({ category: e.target.value === 'All Categories' ? '' : e.target.value })
                }
                aria-label="Filter by category"
                className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md text-[#1C1917]"
              >
                {activeCategoryList.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={filterState.collection || 'All Collections'}
                onChange={(e) =>
                  onFilterChange({ collection: e.target.value === 'All Collections' ? '' : e.target.value })
                }
                aria-label="Filter by collection"
                className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md text-[#1C1917]"
              >
                <option value="All Collections">All Collections</option>
                {ALL_COLLECTIONS.filter((c) => c !== 'All Collections').map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <select
                value={filterState.sortBy}
                onChange={(e) => onFilterChange({ sortBy: e.target.value as any })}
                aria-label="Sort products"
                className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md text-[#1C1917]"
              >
                <option value="featured">Featured Order</option>
                <option value="weight-asc">Weight: Low to High</option>
                <option value="weight-desc">Weight: High to Low</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
            </div>
          </div>

          {/* Purity Chips + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DDD0]/70">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#6B635B] mr-1">Purity:</span>
              {['All Purities', '24K', '22K', '18K', '999', '925'].map((purity) => {
                const active = (filterState.purity || 'All Purities') === purity;
                return (
                  <button
                    key={purity}
                    type="button"
                    onClick={() => onFilterChange({ purity: purity === 'All Purities' ? '' : purity })}
                    className={`px-2.5 py-1 rounded-sm text-[11px] font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#7D1922] text-[#FAF8F4] border-[#7D1922]'
                        : 'bg-[#FAF8F4] text-[#44403C] border-[#E5DDD0] hover:border-[#B5862A]'
                    }`}
                  >
                    {purity}
                  </button>
                );
              })}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7D1922] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        </div>

        {/* Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-10 text-center space-y-3">
            <p className="font-heading text-xl font-semibold text-[#1C1917]">
              No matching designs found
            </p>
            <p className="text-xs text-[#6B635B] max-w-md mx-auto">
              Try clearing one of your filters or ask our Showroom Assistant for custom-crafted options.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 bg-[#1C1917] text-[#FAF8F4] text-xs font-semibold rounded-md cursor-pointer"
            >
              Show All Designs
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onSelectProduct={onSelectProduct}
                onOpenBookVisit={onOpenBookVisit}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
