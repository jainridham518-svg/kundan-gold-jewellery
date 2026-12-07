export type MetalType = 'Gold' | 'Silver';

export type GoldPurity = '18K' | '22K' | '24K';
export type SilverPurity = '999' | '925';
export type PurityType = GoldPurity | SilverPurity;

export type GoldCategory =
  | 'Gold Rings'
  | 'Gold Chains'
  | 'Gold Necklaces'
  | 'Gold Earrings'
  | 'Gold Bangles'
  | 'Gold Bracelets'
  | 'Gold Pendants'
  | 'Gold Mangalsutra'
  | 'Gold Nose Rings'
  | 'Gold Coins'
  | 'Gold Bars'
  | 'Gold Idols / Articles';

export type SilverCategory =
  | 'Silver Rings'
  | 'Silver Chains'
  | 'Silver Necklaces'
  | 'Silver Earrings'
  | 'Silver Bangles'
  | 'Silver Bracelets'
  | 'Silver Anklets / Payal'
  | 'Silver Toe Rings / Bichiya'
  | 'Silver Coins'
  | 'Silver Bars'
  | 'Silver Idols'
  | 'Silver Utensils / Articles'
  | 'Silver Pooja Items'
  | 'Silver Gifts'
  | 'Silver Ornaments for Children';

export type ProductCategory = GoldCategory | SilverCategory;

export type CollectionType =
  | "Men's Collection"
  | "Women's Collection"
  | 'Kids Collection'
  | 'Wedding Collection'
  | 'Daily Wear Collection'
  | 'Gold Coins & Bars'
  | 'Silver Coins & Bars';

export interface Product {
  id: string;
  name: string;
  metal: MetalType;
  category: ProductCategory;
  purity: PurityType;
  weight: string;
  weightInGrams: number;
  size?: string;
  description: string;
  images: string[];
  imageAlts?: string[];
  collections: CollectionType[];
  isPlaceholder: boolean;
  isInStock?: boolean;
  makingChargePercent?: number;
  stockQty?: number;
  sku?: string;
}

export interface MetalRateItem {
  purity: string;
  name: string;
  perGram: number | null;
  per10Gram?: number | null;
  perKg?: number | null;
}

export interface TodayRatesData {
  lastUpdated: string;
  rateStatus: 'manually-maintained' | 'unverified';
  sourceNote: string;
  gold: {
    k24: MetalRateItem;
    k22: MetalRateItem;
    k18: MetalRateItem;
  };
  silver: {
    fine999: MetalRateItem;
    sterling925: MetalRateItem;
  };
  disclaimer: string;
}

export interface BookVisitForm {
  name: string;
  phone: string;
  preferredDate: string;
  preferredTime: string;
  interest?: string;
  notes?: string;
}

export interface ProductFilterState {
  metal: 'all' | 'Gold' | 'Silver';
  category: string;
  purity: string;
  collection: string;
  searchQuery: string;
  sortBy: 'featured' | 'weight-asc' | 'weight-desc' | 'name-asc';
}

export type ActivePage =
  | 'home'
  | 'gold'
  | 'silver'
  | 'gold-coins-bars'
  | 'silver-coins-bars'
  | 'mens'
  | 'womens'
  | 'kids'
  | 'wedding'
  | 'daily-wear'
  | 'custom'
  | 'repair-polishing'
  | 'rates'
  | 'about'
  | 'gallery'
  | 'contact'
  | 'visit';

export interface CartItem {
  product: Product;
  quantity: number;
  selectedSize?: string;
}

export interface PlacedOrder {
  orderId: string;
  customerName: string;
  customerPhone: string;
  items: Array<{
    productId: string;
    productName: string;
    metal: string;
    purity: string;
    weightInGrams: number;
    makingChargePercent?: number;
    quantity: number;
    selectedSize: string | null;
    unitEstimatedPrice: number;
    totalEstimatedPrice: number;
  }>;
  totalWeightGrams: number;
  totalEstimatedAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  createdAt: string;
}
