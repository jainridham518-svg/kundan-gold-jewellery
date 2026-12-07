export interface GalleryItem {
  id: string;
  title: string;
  category: 'Gold' | 'Silver' | 'Shop & Showcase' | 'Craftsmanship';
  imageUrl: string;
  caption: string;
  isPlaceholder: boolean;
}

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-storefront',
    title: 'Authentic Kundan Gold Storefront & Signboard',
    category: 'Shop & Showcase',
    imageUrl: '/IMG-20261018-WA0014.jpg',
    caption: 'Official storefront at Sai Chowk, Kalyan West displaying the illuminated maroon कुंदन गोल्ड signboard and BIS Hallmark certificate.',
    isPlaceholder: false,
  },
  {
    id: 'gal-showroom',
    title: 'Authentic Kundan Gold Showroom Interior',
    category: 'Shop & Showcase',
    imageUrl: '/IMG-20261018-WA0013.jpg',
    caption: 'Actual showroom interior at Sai Gaurav C-1, Shop No-7, Kalyan West featuring hallmarked jewellery display counters and consultation lounge.',
    isPlaceholder: false,
  },
  {
    id: 'gal-01',
    title: 'Handcrafted Bridal Gold Necklace Suite',
    category: 'Gold',
    imageUrl: '/assets/products/gold_bridal_choker.webp',
    caption: 'Illustrative design: Intricate 22K gold craftsmanship with traditional antique temple motif detailing.',
    isPlaceholder: true,
  },
  {
    id: 'gal-02',
    title: 'Traditional 925 Silver Payal & Bichiya Collection',
    category: 'Silver',
    imageUrl: '/assets/products/silver_payal_anklet.webp',
    caption: 'Illustrative design: Hallmarked silver ornaments crafted for timeless grace and everyday durability.',
    isPlaceholder: true,
  },
  {
    id: 'gal-03',
    title: 'Sacred Gold & Black Bead Mangalsutra',
    category: 'Gold',
    imageUrl: '/assets/products/gold_mangalsutra.webp',
    caption: 'Illustrative design: Auspicious traditional 22K gold mangalsutra with dual-wati motifs and black beads.',
    isPlaceholder: true,
  },
  {
    id: 'gal-04',
    title: 'Certified 999 Pure Silver Bullion Coin',
    category: 'Silver',
    imageUrl: '/assets/products/silver_coins_bullion.webp',
    caption: 'Illustrative design: Assayed 999 fine silver bullion coins in protective capsules for gifting and investment.',
    isPlaceholder: true,
  },
  {
    id: 'gal-05',
    title: 'Bespoke Gold Setting & Polishing Bench',
    category: 'Craftsmanship',
    imageUrl: '/assets/products/jeweller_craft_bench.webp',
    caption: 'Precision repair, stone resetting, sizing, and high-shine ultrasonic polishing services.',
    isPlaceholder: true,
  },
  {
    id: 'gal-06',
    title: 'Classic 22K Gold Bangle & Kada Array',
    category: 'Gold',
    imageUrl: '/assets/products/gold_kada_bangles.webp',
    caption: 'Illustrative design: Precision diamond-cut and filigree kada bangles crafted in hallmarked 916 gold.',
    isPlaceholder: true,
  },
  {
    id: 'gal-07',
    title: 'Assayed 24K Gold & 999 Silver Coins',
    category: 'Gold',
    imageUrl: '/assets/products/gold_coins_bullion.webp',
    caption: 'Illustrative design: Sealed tamper-proof pure investment coins and bullion bars.',
    isPlaceholder: true,
  },
  {
    id: 'gal-08',
    title: 'Traditional Bridal Gold Nath (Nose Ring)',
    category: 'Gold',
    imageUrl: '/assets/products/gold_nose_ring_nath.webp',
    caption: 'Illustrative design: Maharashtrian bridal gold nath with pearl and gemstone detailing.',
    isPlaceholder: true,
  },
];
