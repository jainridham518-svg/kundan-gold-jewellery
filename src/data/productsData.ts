import { Product } from '../types';

/**
 * Kundan Gold - Illustrative Jewellery Catalogue
 * 
 * IMPORTANT PRODUCT ACCURACY NOTICE:
 * All jewellery images and items in this catalogue represent illustrative design styles
 * and design inspirations. They are NOT confirmed products currently stocked by Kundan Gold.
 * Kundan Gold custom-crafts, resizes, and procures pieces to order according to each customer's
 * preferred weight, dimensions, and hallmarked purities (18K, 22K 916, 24K 999, 925 Silver).
 * Final prices depend on the prevailing bullion market rate on the day of order confirmation.
 * Customers are encouraged to contact Kundan Gold via WhatsApp or visit the showroom in Kalyan West
 * to confirm design feasibility, stock availability, and today's exact quote.
 */

export const PRODUCTS: Product[] = [
  // 1. GOLD RINGS
  {
    id: 'KG-G-RING-01',
    name: 'Classic Handcrafted Gold Band Ring',
    metal: 'Gold',
    category: 'Gold Rings',
    purity: '22K',
    weight: 'Crafted to required weight',
    weightInGrams: 5,
    size: 'Customizable sizes (Indian 8–24)',
    description:
      'Illustrative design style: Handcrafted hallmarked gold band featuring subtle micro-engraved borders and a radiant mirror polish. Crafted to order in your preferred size and weight.',
    images: ['/assets/products/gold_band_ring.webp'],
    collections: ["Women's Collection", "Men's Collection", 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 2. GOLD ENGAGEMENT RINGS
  {
    id: 'KG-G-RING-02',
    name: 'Solitaire Style Gold Engagement Ring',
    metal: 'Gold',
    category: 'Gold Rings',
    purity: '18K',
    weight: 'Crafted to required weight',
    weightInGrams: 4,
    size: 'Customizable sizes (Indian 8–22)',
    description:
      'Illustrative design style: Elegant 18K hallmarked gold engagement ring featuring a prong-set central solitaire motif on a tapered comfort band. Crafted to order.',
    images: ['/assets/products/gold_engagement_ring.webp'],
    collections: ["Women's Collection", 'Wedding Collection'],
    isPlaceholder: true,
  },

  // 3. GOLD BRIDAL CHOKER NECKLACES
  {
    id: 'KG-G-NECK-03',
    name: 'Traditional Floral Motif Gold Choker Necklace',
    metal: 'Gold',
    category: 'Gold Necklaces',
    purity: '22K',
    weight: 'Custom weight according to budget & design',
    weightInGrams: 30,
    size: 'Adjustable zari dori fitting',
    description:
      'Illustrative design style: Traditional 22K (916) hallmarked gold choker necklace showcasing classic floral and filigree motifs. Suitable for weddings and festive occasions.',
    images: [
      '/assets/products/gold_bridal_choker.webp',
      '/assets/products/gold_temple_necklace.webp',
    ],
    collections: ["Women's Collection", 'Wedding Collection'],
    isPlaceholder: true,
  },

  // 4. TEMPLE JEWELLERY NECKLACES
  {
    id: 'KG-G-NECK-04',
    name: 'Antique Temple Jewellery Bridal Necklace Set',
    metal: 'Gold',
    category: 'Gold Necklaces',
    purity: '22K',
    weight: 'Crafted to custom specifications',
    weightInGrams: 45,
    size: 'Traditional necklace length with matching earrings',
    description:
      'Illustrative design style: Grand 22K antique finish temple necklace featuring auspicious Lakshmi motifs, nakshi carvings, and dangling gold beads for brides.',
    images: [
      '/assets/products/gold_temple_necklace.webp',
      '/assets/products/gold_temple_necklace.webp',
    ],
    collections: ["Women's Collection", 'Wedding Collection'],
    isPlaceholder: true,
  },

  // 5. GOLD JHUMKA EARRINGS
  {
    id: 'KG-G-EAR-05',
    name: 'Handcrafted Traditional Gold Jhumka Earrings',
    metal: 'Gold',
    category: 'Gold Earrings',
    purity: '22K',
    weight: 'Crafted to preferred weight',
    weightInGrams: 12,
    size: 'Standard dangle length (customizable)',
    description:
      'Illustrative design style: Intricate 22K gold jhumka earrings featuring floral stud elements, bell-shaped drop pendants, and delicate gold bead hangings with secure screw-back posts.',
    images: [
      '/assets/products/gold_jhumka_earrings.webp',
      '/assets/products/gold_floral_earrings.webp',
    ],
    collections: ["Women's Collection", 'Wedding Collection'],
    isPlaceholder: true,
  },

  // 6. GOLD FLORAL STUD EARRINGS
  {
    id: 'KG-G-EAR-06',
    name: 'Classic Gold Floral Stud & Drop Earrings',
    metal: 'Gold',
    category: 'Gold Earrings',
    purity: '22K',
    weight: 'Crafted to preferred weight',
    weightInGrams: 6,
    size: 'Medium stud size with screw-back',
    description:
      'Illustrative design style: Lightweight 22K hallmarked gold stud earrings designed for everyday sophistication and festive wear.',
    images: ['/assets/products/gold_floral_earrings.webp'],
    collections: ["Women's Collection", 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 7. GOLD BANGLES & KADA
  {
    id: 'KG-G-BANG-07',
    name: 'Traditional Handcrafted Gold Kada Bangles',
    metal: 'Gold',
    category: 'Gold Bangles',
    purity: '22K',
    weight: 'Single or pair crafted to order',
    weightInGrams: 25,
    size: 'Available in sizes 2.2, 2.4, 2.6, 2.8',
    description:
      'Illustrative design style: Traditional 22K (916) hallmarked gold bangles with diamond-cut surface faceting and smooth inner edges for comfortable everyday and festive wear.',
    images: ['/assets/products/gold_kada_bangles.webp'],
    collections: ["Women's Collection", 'Wedding Collection', 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 8. GOLD CHAINS
  {
    id: 'KG-G-CHAIN-08',
    name: 'Classic Solid Gold Link Chain',
    metal: 'Gold',
    category: 'Gold Chains',
    purity: '22K',
    weight: 'Available in multiple gauges & weights',
    weightInGrams: 18,
    size: 'Lengths 18 to 26 inches with sturdy clasp',
    description:
      'Illustrative design style: Timeless 22K hallmarked solid gold rope chain with interlocking polished links and a robust clasp mechanism for secure daily wear.',
    images: ['/assets/products/gold_link_chain.webp'],
    collections: ["Men's Collection", "Women's Collection", 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 9. GOLD PENDANTS & CHAINS
  {
    id: 'KG-G-PEND-09',
    name: 'Elegant Gold Floral Pendant with Chain',
    metal: 'Gold',
    category: 'Gold Pendants',
    purity: '22K',
    weight: 'Crafted to required weight',
    weightInGrams: 8,
    size: '18-inch gold chain with drop pendant',
    description:
      'Illustrative design style: Graceful 22K hallmarked custom gold pendant suspended from a slender chain.',
    images: ['/assets/products/gold_pendant_chain.webp'],
    collections: ["Women's Collection", 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 10. GOLD MANGALSUTRA
  {
    id: 'KG-G-MANG-10',
    name: 'Sacred Gold & Black Bead Mangalsutra',
    metal: 'Gold',
    category: 'Gold Mangalsutra',
    purity: '22K',
    weight: 'Crafted to preferred length & weight',
    weightInGrams: 15,
    size: 'Lengths 16 to 24 inches available',
    description:
      'Illustrative design style: Sacred traditional 22K gold mangalsutra featuring classic gold and ruby-accented pendant strung on black and gold beads.',
    images: ['/assets/products/gold_mangalsutra.webp'],
    collections: ["Women's Collection", 'Wedding Collection', 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 11. GOLD NOSE RING / MAHARASHTRIAN NATH
  {
    id: 'KG-G-NATH-11',
    name: 'Traditional Bridal Gold Nath (Nose Ring)',
    metal: 'Gold',
    category: 'Gold Nose Rings',
    purity: '22K',
    weight: 'Crafted to order',
    weightInGrams: 3,
    size: 'Traditional press-on or pierced clip fitting',
    description:
      'Illustrative design style: Traditional Maharashtrian bridal gold nath crafted with auspicious pearl and stone accents, curved teardrop motif, and fine gold beadwork.',
    images: ['/assets/products/gold_nose_ring_nath.webp'],
    collections: ["Women's Collection", 'Wedding Collection'],
    isPlaceholder: true,
  },

  // 12. 24K GOLD COINS & BARS
  {
    id: 'KG-G-COIN-12',
    name: 'Pure 24K (999) Laxmi Ganesh Gold Coin',
    metal: 'Gold',
    category: 'Gold Coins',
    purity: '24K',
    weight: 'Available in 1g, 2g, 5g, 8g, 10g denominations',
    weightInGrams: 5,
    size: 'Tamper-evident sealed blister pack',
    description:
      'Illustrative design style: Fine 24 Karat (999 purity) gold minted bullion bars and coins for Dhanteras, Diwali, and investment gifting.',
    images: ['/assets/products/gold_coins_bullion.webp'],
    collections: ['Gold Coins & Bars', 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 13. SILVER RINGS
  {
    id: 'KG-S-RING-13',
    name: 'Sterling 925 Silver Engraved Band Ring',
    metal: 'Silver',
    category: 'Silver Rings',
    purity: '925',
    weight: 'Crafted on order in custom sizes',
    weightInGrams: 4,
    size: 'All standard ring sizes available',
    description:
      'Illustrative design style: Refined 925 sterling silver ring featuring a high-lustre anti-tarnish finish with clean handcrafted motif detailing.',
    images: ['/assets/products/silver_band_ring.webp'],
    collections: ["Men's Collection", "Women's Collection", 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 14. SILVER PAYAL (ANKLETS)
  {
    id: 'KG-S-PAYAL-14',
    name: 'Traditional 925 Silver Payal (Anklet Pair)',
    metal: 'Silver',
    category: 'Silver Anklets / Payal',
    purity: '925',
    weight: 'Available in light, medium & bridal gauges',
    weightInGrams: 40,
    size: 'Standard length 10–11 inches with S-clasp',
    description:
      'Illustrative design style: Pair of traditional 925 sterling silver payals featuring delicate intertwined chain work, subtle chiming ghungroo accents, and smooth comfort finish.',
    images: ['/assets/products/silver_payal_anklet.webp'],
    collections: ["Women's Collection", 'Wedding Collection', 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 15. SILVER BICHIYA (TOE RINGS)
  {
    id: 'KG-S-BICH-15',
    name: 'Traditional Handcrafted Silver Bichiya (Toe Ring Pair)',
    metal: 'Silver',
    category: 'Silver Toe Rings / Bichiya',
    purity: '925',
    weight: 'Pair crafted in pure sterling silver',
    weightInGrams: 6,
    size: 'Adjustable free-size band',
    description:
      'Illustrative design style: Handmade 925 sterling silver toe rings (bichiya) with traditional embossed motif detailing and a smooth adjustable band.',
    images: ['/assets/products/silver_bichiya_toerings.webp'],
    collections: ["Women's Collection", 'Wedding Collection', 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 16. SILVER POOJA ITEMS
  {
    id: 'KG-S-POOJA-16',
    name: 'Pure 999 Silver Pooja Diya & Bell Set',
    metal: 'Silver',
    category: 'Silver Pooja Items',
    purity: '999',
    weight: 'Made to order in required weight',
    weightInGrams: 65,
    size: 'Pooja altar size',
    description:
      'Illustrative design style: Sacred pure silver diya and ghanti (bell) set crafted in auspicious 999 silver with detailed carving for daily family prayers and festive ceremonies.',
    images: ['/assets/products/silver_pooja_diya.webp'],
    collections: ['Wedding Collection'],
    isPlaceholder: true,
  },

  // 17. 999 SILVER COINS
  {
    id: 'KG-S-COIN-17',
    name: 'Fine 999 Pure Silver Auspicious Coin',
    metal: 'Silver',
    category: 'Silver Coins',
    purity: '999',
    weight: 'Available in 10g, 20g, 50g, 100g denominations',
    weightInGrams: 20,
    size: 'Sealed protective presentation capsule',
    description:
      'Illustrative design style: Certified 999 fine silver bullion coin embossed with traditional motifs and auspicious blessings for shagun, festive occasions, and corporate gifting.',
    images: ['/assets/products/silver_coins_bullion.webp'],
    collections: ['Silver Coins & Bars', 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 18. MEN'S JEWELLERY - SOLID GOLD KADA
  {
    id: 'KG-M-KADA-18',
    name: "Men's Solid 22K Gold Kada Bracelet",
    metal: 'Gold',
    category: 'Gold Bangles',
    purity: '22K',
    weight: 'Crafted to desired solid or hollow weight',
    weightInGrams: 35,
    size: 'Men\'s wrist sizes (2.6, 2.8, 2.10, 3.0)',
    description:
      "Illustrative design style: Substantial 22K hallmarked gold kada for men featuring a bold masculine profile, high-polish finish, and durable hinge mechanism.",
    images: ['/assets/products/mens_gold_kada.webp'],
    collections: ["Men's Collection", 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 19. CHILDREN'S JEWELLERY - NAZARIYA KADA
  {
    id: 'KG-K-NAZ-19',
    name: "Children's Gold Nazariya & Kada Bangles",
    metal: 'Gold',
    category: 'Gold Bangles',
    purity: '22K',
    weight: 'Lightweight & smooth for delicate skin',
    weightInGrams: 6,
    size: 'Adjustable baby size (0 to 4 years)',
    description:
      "Illustrative design style: Auspicious black-bead nazariya and smooth-edged 22K gold kadas specially crafted with zero sharp points for newborn and toddler safety.",
    images: ['/assets/products/children_nazariya_kada.webp'],
    collections: ['Kids Collection', 'Daily Wear Collection'],
    isPlaceholder: true,
  },

  // 20. WEDDING & BRIDAL SUITE
  {
    id: 'KG-W-SET-20',
    name: 'Grand Royal Bridal Wedding Jewellery Suite',
    metal: 'Gold',
    category: 'Gold Necklaces',
    purity: '22K',
    weight: 'Complete bridal set crafted on consultation',
    weightInGrams: 80,
    size: 'Bridal choker, long haar, jhumkas, and maang tikka',
    description:
      'Illustrative design style: Comprehensive bridal jewellery ensemble combining 22K antique gold choker, long rani haar, matching chandelier jhumkas, and matha patti.',
    images: [
      '/assets/products/bridal_wedding_collection.webp',
      '/assets/products/gold_temple_necklace.webp',
    ],
    collections: ["Women's Collection", 'Wedding Collection'],
    isPlaceholder: true,
  },
];

export const GOLD_CATEGORIES = [
  'All Gold',
  'Gold Rings',
  'Gold Chains',
  'Gold Necklaces',
  'Gold Earrings',
  'Gold Bangles',
  'Gold Bracelets',
  'Gold Pendants',
  'Gold Mangalsutra',
  'Gold Nose Rings',
  'Gold Coins',
  'Gold Bars',
  'Gold Idols / Articles',
];

export const SILVER_CATEGORIES = [
  'All Silver',
  'Silver Rings',
  'Silver Chains',
  'Silver Necklaces',
  'Silver Earrings',
  'Silver Bangles',
  'Silver Bracelets',
  'Silver Anklets / Payal',
  'Silver Toe Rings / Bichiya',
  'Silver Coins',
  'Silver Bars',
  'Silver Idols',
  'Silver Utensils / Articles',
  'Silver Pooja Items',
  'Silver Gifts',
  'Silver Ornaments for Children',
];

export const ALL_COLLECTIONS = [
  "Women's Collection",
  "Men's Collection",
  'Kids Collection',
  'Wedding Collection',
  'Daily Wear Collection',
  'Gold Coins & Bars',
  'Silver Coins & Bars',
];
