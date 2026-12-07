import { db } from './db.ts';
import { PRODUCTS } from '../src/data/productsData.ts';

export function buildDescriptiveAlt(p: {
  name: string;
  metal: string;
  purity: string;
  category: string;
  weightInGrams: number;
}): string {
  return `${p.name} — ${p.purity} ${p.metal} ${p.category} (approx. ${p.weightInGrams}g), Kundan Gold Kalyan West`;
}

export function seedProductsIfEmpty() {
  const countRow = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
  if (countRow.count === 0) {
    console.log(`[Seed] Products table empty. Pre-seeding ${PRODUCTS.length} catalogue items...`);
    const insertStmt = db.prepare(`
      INSERT INTO products (
        id, name, metal, category, purity, weight, weight_in_grams, size,
        description, images, image_alts, collections, is_placeholder, is_in_stock,
        making_charge_percent, stock_qty, sku, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertMany = db.transaction((items: typeof PRODUCTS) => {
      for (const item of items) {
        const imgs = item.images || [];
        const alts = imgs.map((_, idx) =>
          idx === 0
            ? buildDescriptiveAlt(item)
            : `${item.name} alternate view ${idx + 1} — ${item.purity} ${item.metal} at Kundan Gold`
        );
        const defaultMaking = item.category.includes('Coins') || item.category.includes('Bars') ? 4.5 : item.metal === 'Gold' ? 12.0 : 15.0;
        insertStmt.run(
          item.id,
          item.name,
          item.metal,
          item.category,
          item.purity,
          item.weight,
          item.weightInGrams,
          item.size || null,
          item.description,
          JSON.stringify(imgs),
          JSON.stringify(alts),
          JSON.stringify(item.collections || []),
          item.isPlaceholder ? 1 : 0,
          1,
          defaultMaking,
          3,
          item.id,
          new Date().toISOString()
        );
      }
    });

    insertMany(PRODUCTS);
    console.log(`[Seed] Successfully seeded ${PRODUCTS.length} products into SQLite.`);
  }
}
