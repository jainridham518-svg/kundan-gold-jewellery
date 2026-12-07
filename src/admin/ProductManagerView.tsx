import React, { useState } from 'react';
import { Plus, Edit2, Trash2, Upload, X, Search } from 'lucide-react';
import { Product } from '../types.ts';
import { ALL_COLLECTIONS, GOLD_CATEGORIES, SILVER_CATEGORIES } from '../data/productsData.ts';
import { adminFetch } from './adminApi.ts';
import { mediaUrl } from '../lib/api.ts';

interface ProductManagerViewProps {
  products: Product[];
  userRole: 'owner' | 'staff';
  onReload: () => void;
  onNotify: (msg: string) => void;
}

const EXISTING_GALLERY_PATHS = [
  '/assets/products/gold_band_ring.webp',
  '/assets/products/gold_engagement_ring.webp',
  '/assets/products/gold_bridal_choker.webp',
  '/assets/products/gold_temple_necklace.webp',
  '/assets/products/gold_jhumka_earrings.webp',
  '/assets/products/gold_floral_earrings.webp',
  '/assets/products/gold_kada_bangles.webp',
  '/assets/products/gold_link_chain.webp',
  '/assets/products/gold_mangalsutra.webp',
  '/assets/products/gold_nose_ring_nath.webp',
  '/assets/products/gold_pendant_chain.webp',
  '/assets/products/gold_coins_bullion.webp',
  '/assets/products/mens_gold_kada.webp',
  '/assets/products/silver_band_ring.webp',
  '/assets/products/silver_payal_anklet.webp',
  '/assets/products/silver_bichiya_toerings.webp',
  '/assets/products/silver_pooja_diya.webp',
  '/assets/products/silver_coins_bullion.webp',
  '/assets/products/children_nazariya_kada.webp',
];

export const ProductManagerView: React.FC<ProductManagerViewProps> = ({
  products,
  userRole,
  onReload,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [metalFilter, setMetalFilter] = useState<'all' | 'Gold' | 'Silver'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [metal, setMetal] = useState<'Gold' | 'Silver'>('Gold');
  const [category, setCategory] = useState('Gold Rings');
  const [purity, setPurity] = useState('22K');
  const [weight, setWeight] = useState('');
  const [weightInGrams, setWeightInGrams] = useState('5');
  const [size, setSize] = useState('');
  const [sku, setSku] = useState('');
  const [makingChargePercent, setMakingChargePercent] = useState('12');
  const [stockQty, setStockQty] = useState('2');
  const [isInStock, setIsInStock] = useState(true);
  const [description, setDescription] = useState('');
  const [collections, setCollections] = useState<string[]>([]);
  const [images, setImages] = useState<string[]>(['/assets/products/gold_band_ring.webp']);
  const [imageAlts, setImageAlts] = useState<string[]>(['']);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setMetal('Gold');
    setCategory('Gold Rings');
    setPurity('22K');
    setWeight('Crafted to approx. 5g');
    setWeightInGrams('5');
    setSize('');
    setSku('');
    setMakingChargePercent('12');
    setStockQty('2');
    setIsInStock(true);
    setDescription('');
    setCollections(["Women's Collection"]);
    setImages(['/assets/products/gold_band_ring.webp']);
    setImageAlts(['']);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setMetal(p.metal);
    setCategory(p.category);
    setPurity(p.purity);
    setWeight(p.weight);
    setWeightInGrams(String(p.weightInGrams));
    setSize(p.size || '');
    setSku(p.sku || p.id);
    setMakingChargePercent(String(p.makingChargePercent ?? 12));
    setStockQty(String(p.stockQty ?? 1));
    setIsInStock(p.isInStock !== false);
    setDescription(p.description);
    setCollections(p.collections || []);
    setImages(p.images.length > 0 ? p.images : ['/assets/products/gold_band_ring.webp']);
    setImageAlts(p.imageAlts || p.images.map(() => ''));
    setFormError('');
    setModalOpen(true);
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setFormError('');
    try {
      const formData = new FormData();
      Array.from(files).slice(0, 5).forEach((f) => formData.append('images', f));
      const res = await adminFetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image upload failed');

      const newUrls: string[] = data.files.map((f: any) => f.url);
      const newAlts: string[] = data.files.map((f: any) =>
        name ? `${name} — ${purity} ${metal} at Kundan Gold` : f.originalName.replace(/\.[^.]+$/, '')
      );
      setImages((prev) => [...prev, ...newUrls]);
      setImageAlts((prev) => [...prev, ...newAlts]);
      onNotify(`Uploaded ${newUrls.length} image(s) securely.`);
    } catch (err: any) {
      setFormError(err.message || 'Failed to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        metal,
        category,
        purity,
        weight: weight.trim() || `${weightInGrams} g`,
        weightInGrams: Number(weightInGrams),
        size: size.trim() || null,
        sku: sku.trim() || undefined,
        makingChargePercent: Number(makingChargePercent),
        stockQty: Number(stockQty),
        isInStock,
        description: description.trim(),
        collections,
        images: images.filter(Boolean),
        imageAlts: images.map((_, i) => imageAlts[i] || `${name.trim()} — ${purity} ${metal}`),
        isPlaceholder: false,
      };

      const res = await adminFetch(
        editingId ? `/api/admin/products/${encodeURIComponent(editingId)}` : '/api/admin/products',
        {
          method: editingId ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save product');

      setModalOpen(false);
      onNotify(editingId ? `Updated ${name}` : `Added ${name} to live catalogue`);
      onReload();
    } catch (err: any) {
      setFormError(err.message || 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Permanently remove "${p.name}" (${p.id}) from the live catalogue?`)) return;
    const res = await adminFetch(`/api/admin/products/${encodeURIComponent(p.id)}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Delete failed');
      return;
    }
    onNotify(`Removed ${p.id} from live catalogue.`);
    onReload();
  };

  const filtered = products.filter((p) => {
    if (metalFilter !== 'all' && p.metal !== metalFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const categories = metal === 'Gold' ? GOLD_CATEGORIES.slice(1) : SILVER_CATEGORIES.slice(1);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
            Catalogue &amp; Inventory Manager
          </h2>
          <p className="text-xs text-[#6B635B]">
            Changes saved here go live on the public customer storefront immediately.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] text-xs font-semibold px-4 py-2.5 rounded-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#6B635B] absolute left-3 top-2.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SKU, ID, or product name..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
          />
        </div>
        <select
          value={metalFilter}
          onChange={(e) => setMetalFilter(e.target.value as any)}
          className="px-3 py-1.5 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
        >
          <option value="all">All Metals ({products.length})</option>
          <option value="Gold">Gold</option>
          <option value="Silver">Silver</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF8F4] border-b border-[#E5DDD0] text-[#44403C]">
            <tr>
              <th className="py-3 px-4 font-semibold">Item</th>
              <th className="py-3 px-3 font-semibold">Purity / Category</th>
              <th className="py-3 px-3 font-semibold">Weight</th>
              <th className="py-3 px-3 font-semibold">Making</th>
              <th className="py-3 px-3 font-semibold">Stock</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5DDD0]">
            {filtered.map((p) => (
              <tr key={p.id} className="hover:bg-[#FAF8F4]/60">
                <td className="py-3 px-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={mediaUrl(p.images[0])}
                      alt={p.imageAlts?.[0] || p.name}
                      className="w-10 h-10 rounded-sm object-cover border border-[#E5DDD0] shrink-0"
                    />
                    <div>
                      <div className="font-semibold text-[#1C1917]">{p.name}</div>
                      <div className="text-[10px] font-mono text-[#6B635B]">{p.id}</div>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3">
                  <div className="font-semibold text-[#7D1922]">{p.purity} {p.metal}</div>
                  <div className="text-[11px] text-[#6B635B]">{p.category}</div>
                </td>
                <td className="py-3 px-3 tabular-nums font-medium">{p.weightInGrams}g</td>
                <td className="py-3 px-3 tabular-nums">{p.makingChargePercent ?? 12}%</td>
                <td className="py-3 px-3">
                  <span
                    className={`px-2 py-0.5 rounded-sm text-[10px] font-semibold ${
                      p.isInStock !== false && (p.stockQty ?? 1) > 0
                        ? 'bg-[#F0FDF4] text-[#166534]'
                        : 'bg-[#FEF2F2] text-[#991B1B]'
                    }`}
                  >
                    {p.isInStock !== false ? `${p.stockQty ?? 1} in stock` : 'Out of stock'}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="p-1.5 rounded-sm border border-[#E5DDD0] hover:bg-[#FAF8F4] text-[#1C1917] cursor-pointer"
                      aria-label={`Edit ${p.name}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {userRole === 'owner' && (
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="p-1.5 rounded-sm border border-[#E5DDD0] hover:bg-[#FEF2F2] text-[#991B1B] cursor-pointer"
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#1C1917]/65 overflow-y-auto flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl bg-[#FFFFFF] rounded-lg border border-[#E5DDD0] shadow-2xl overflow-hidden my-6">
            <div className="px-6 py-4 bg-[#FAF8F4] border-b border-[#E5DDD0] flex items-center justify-between">
              <h3 className="font-heading text-xl font-semibold text-[#1C1917]">
                {editingId ? `Edit Product (${editingId})` : 'Add New Jewellery Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-md border border-[#E5DDD0] bg-[#FFFFFF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Product Title *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">SKU / Code</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="Auto-generated if empty"
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Metal *</label>
                  <select
                    value={metal}
                    onChange={(e) => {
                      const m = e.target.value as 'Gold' | 'Silver';
                      setMetal(m);
                      setPurity(m === 'Gold' ? '22K' : '925');
                      setCategory(m === 'Gold' ? 'Gold Rings' : 'Silver Rings');
                    }}
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                  >
                    <option value="Gold">Gold</option>
                    <option value="Silver">Silver</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Purity *</label>
                  <select
                    value={purity}
                    onChange={(e) => setPurity(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                  >
                    {metal === 'Gold' ? (
                      <>
                        <option value="24K">24K</option>
                        <option value="22K">22K</option>
                        <option value="18K">18K</option>
                      </>
                    ) : (
                      <>
                        <option value="999">999</option>
                        <option value="925">925</option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Weight (g) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.1"
                    required
                    value={weightInGrams}
                    onChange={(e) => setWeightInGrams(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Making %</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    value={makingChargePercent}
                    onChange={(e) => setMakingChargePercent(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Stock Qty</label>
                  <input
                    type="number"
                    min="0"
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md tabular-nums"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={isInStock}
                      onChange={(e) => setIsInStock(e.target.checked)}
                    />
                    <span>In Stock</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Display Weight Label *</label>
                  <input
                    type="text"
                    required
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    placeholder="e.g. 12.50 g approx."
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Size / Fit Info</label>
                  <input
                    type="text"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="e.g. Size 14 / 18 Inches"
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Collections</label>
                <div className="flex flex-wrap gap-2">
                  {ALL_COLLECTIONS.filter((c) => c !== 'All Collections').map((col) => {
                    const selected = collections.includes(col);
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          setCollections((prev) =>
                            selected ? prev.filter((x) => x !== col) : [...prev, col]
                          )
                        }
                        className={`px-2.5 py-1 rounded-sm border text-[11px] font-semibold cursor-pointer ${
                          selected
                            ? 'bg-[#7D1922] text-[#FAF8F4] border-[#7D1922]'
                            : 'bg-[#FAF8F4] text-[#44403C] border-[#E5DDD0]'
                        }`}
                      >
                        {col}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                />
              </div>

              {/* Image Upload & Alt Text Manager */}
              <div className="p-4 bg-[#FAF8F4] border border-[#E5DDD0] rounded-md space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#1C1917]">
                    Product Photographs &amp; Accessibility Alt Text
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1C1917] text-[#FAF8F4] rounded-sm cursor-pointer font-semibold">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Uploading...' : 'Upload JPG/PNG/WebP'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      className="hidden"
                      onChange={(e) => handleFileUpload(e.target.files)}
                    />
                  </label>
                </div>

                {/* Quick Pick Existing Asset */}
                <div className="flex items-center gap-2">
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        setImages((prev) => [...prev, e.target.value]);
                        setImageAlts((prev) => [...prev, name ? `${name} — ${purity} ${metal}` : '']);
                        e.target.value = '';
                      }
                    }}
                    className="flex-1 px-2.5 py-1.5 bg-[#FFFFFF] border border-[#D4C8B4] rounded-sm"
                  >
                    <option value="">+ Add from existing showroom asset library...</option>
                    {EXISTING_GALLERY_PATHS.map((path) => (
                      <option key={path} value={path}>
                        {path.split('/').pop()}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  {images.map((imgUrl, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-[#FFFFFF] p-2 border border-[#E5DDD0] rounded-sm">
                      <img
                        src={mediaUrl(imgUrl)}
                        alt={imageAlts[idx] || 'Product preview'}
                        className="w-10 h-10 object-cover rounded-sm border border-[#E5DDD0] shrink-0"
                      />
                      <div className="flex-1 space-y-1">
                        <input
                          type="text"
                          value={imgUrl}
                          onChange={(e) => {
                            const copy = [...images];
                            copy[idx] = e.target.value;
                            setImages(copy);
                          }}
                          placeholder="Image path or URL"
                          className="w-full px-2 py-1 text-[11px] bg-[#FAF8F4] border border-[#E5DDD0] rounded-sm font-mono"
                        />
                        <input
                          type="text"
                          value={imageAlts[idx] || ''}
                          onChange={(e) => {
                            const copy = [...imageAlts];
                            copy[idx] = e.target.value;
                            setImageAlts(copy);
                          }}
                          placeholder="Descriptive alt text (e.g. 22K gold floral bridal choker with antique finish)"
                          className="w-full px-2 py-1 text-[11px] bg-[#FAF8F4] border border-[#E5DDD0] rounded-sm"
                        />
                      </div>
                      {images.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setImages(images.filter((_, i) => i !== idx));
                            setImageAlts(imageAlts.filter((_, i) => i !== idx));
                          }}
                          className="p-1 text-[#991B1B] cursor-pointer"
                          aria-label="Remove image"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {formError && <p className="text-xs text-[#991B1B] font-semibold">{formError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-[#D4C8B4] rounded-md font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] rounded-md font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
