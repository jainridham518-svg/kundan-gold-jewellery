import React from 'react';
import { Download, RefreshCw, AlertTriangle, Package, ShoppingBag, Calendar, MessageSquare } from 'lucide-react';
import { apiUrl } from '../lib/api.ts';

interface ErpAnalyticsViewProps {
  data: any;
  loading: boolean;
  onRefresh: () => void;
  onNavigateTab: (tab: string) => void;
}

export const ErpAnalyticsView: React.FC<ErpAnalyticsViewProps> = ({
  data,
  loading,
  onRefresh,
  onNavigateTab,
}) => {
  if (!data) {
    return (
      <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-10 text-center text-xs text-[#6B635B]">
        {loading ? 'Loading live ERP telemetry from SQLite...' : 'No ERP analytics available yet.'}
      </div>
    );
  }

  const {
    kpis,
    ratesSnapshot,
    inventoryByMetalPurity = [],
    inventoryByCategory = [],
    orderStatusCounts = {},
    revenueTimeseries = [],
    lowStockProducts = [],
    chatAnalytics,
  } = data;

  const maxRev = Math.max(1, ...revenueTimeseries.map((d: any) => Number(d.revenue || 0)));
  const maxVal = Math.max(1, ...inventoryByMetalPurity.map((m: any) => Number(m.valuationInr || 0)));

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
            Live Showroom ERP Analytics
          </h2>
          <p className="text-xs text-[#6B635B] mt-0.5">
            Calculated in real time from SQLite inventory, orders, bookings, and RAG chat logs (24K Gold: ₹
            {Number(ratesSnapshot?.gold24k || 0).toLocaleString('en-IN')}/g · 999 Silver: ₹
            {Number(ratesSnapshot?.silver999 || 0).toLocaleString('en-IN')}/g).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={apiUrl('/api/admin/export/orders.csv')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#D4C8B4] bg-[#FFFFFF] hover:bg-[#F3EFE6] rounded-md text-[#1C1917]"
          >
            <Download className="w-3.5 h-3.5 text-[#7D1922]" />
            <span>Orders CSV</span>
          </a>
          <a
            href={apiUrl('/api/admin/export/inventory.csv')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#D4C8B4] bg-[#FFFFFF] hover:bg-[#F3EFE6] rounded-md text-[#1C1917]"
          >
            <Download className="w-3.5 h-3.5 text-[#865F14]" />
            <span>Inventory CSV</span>
          </a>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#1C1917] text-[#FAF8F4] rounded-md cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B635B]">
            Live Inventory Valuation
          </div>
          <div className="text-2xl font-bold text-[#1C1917] tabular-nums">
            ₹{Number(kpis.inventoryValuationInr || 0).toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-[#6B635B] tabular-nums">
            {kpis.totalGoldGrams}g Gold · {kpis.totalSilverGrams}g Silver ({kpis.totalStockUnits} units)
          </div>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B635B]">
            Real Order Revenue
          </div>
          <div className="text-2xl font-bold text-[#7D1922] tabular-nums">
            ₹{Number(kpis.totalRevenue || 0).toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-[#6B635B] tabular-nums">
            {kpis.totalOrders} total orders ({kpis.newOrders} new · {kpis.totalWeightSoldGrams}g booked)
          </div>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B635B]">
            Catalogue &amp; Stock Health
          </div>
          <div className="text-2xl font-bold text-[#1C1917] tabular-nums">
            {kpis.inStockProducts} / {kpis.totalProducts}
          </div>
          <div className="text-xs text-[#6B635B]">
            {kpis.outOfStockProducts} marked out of stock / made-to-order
          </div>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B635B]">
            Visits &amp; Custom Queue
          </div>
          <div className="text-2xl font-bold text-[#1C1917] tabular-nums">
            {kpis.pendingBookings + kpis.pendingInquiries} Pending
          </div>
          <div className="text-xs text-[#6B635B] tabular-nums">
            {kpis.pendingBookings} visit bookings · {kpis.pendingInquiries} custom inquiries
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Daily Revenue Bar Chart (SVG) */}
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading text-lg font-semibold text-[#1C1917]">
                Order Revenue Trend (Real Recorded Orders)
              </h3>
              <p className="text-[11px] text-[#6B635B]">Excludes cancelled orders</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="text-xs font-semibold text-[#7D1922] hover:underline cursor-pointer"
            >
              Manage Orders
            </button>
          </div>

          {revenueTimeseries.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#6B635B] bg-[#FAF8F4] rounded-md border border-[#E5DDD0]">
              No non-cancelled orders recorded yet. Real order totals will chart here automatically as customers reserve or order.
            </div>
          ) : (
            <div className="space-y-2">
              <svg viewBox="0 0 560 170" className="w-full h-44" role="img" aria-label="Order revenue trend chart">
                <line x1="32" y1="140" x2="545" y2="140" stroke="#E5DDD0" strokeWidth="1" />
                {revenueTimeseries.map((pt: any, i: number) => {
                  const slotW = 500 / revenueTimeseries.length;
                  const barW = Math.min(34, slotW * 0.65);
                  const barH = Math.max(4, Math.round((Number(pt.revenue) / maxRev) * 110));
                  const x = 40 + i * slotW + (slotW - barW) / 2;
                  const y = 140 - barH;
                  return (
                    <g key={pt.date}>
                      <rect x={x} y={y} width={barW} height={barH} rx="2" fill="#7D1922" />
                      <text x={x + barW / 2} y="156" textAnchor="middle" fontSize="9" fill="#6B635B">
                        {pt.date.slice(5)}
                      </text>
                      <text x={x + barW / 2} y={Math.max(12, y - 5)} textAnchor="middle" fontSize="9" fill="#1C1917">
                        {pt.orders}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Pipeline Pills */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-3 border-t border-[#E5DDD0]">
            {[
              { key: 'new', label: 'New' },
              { key: 'confirmed', label: 'Confirmed' },
              { key: 'in_crafting', label: 'Crafting' },
              { key: 'ready_for_pickup', label: 'Ready' },
              { key: 'completed', label: 'Completed' },
              { key: 'cancelled', label: 'Cancelled' },
            ].map((s) => (
              <div key={s.key} className="p-2 bg-[#FAF8F4] border border-[#E5DDD0] rounded-sm text-center">
                <div className="text-[10px] text-[#6B635B]">{s.label}</div>
                <div className="text-sm font-bold text-[#1C1917] tabular-nums">
                  {orderStatusCounts[s.key] || 0}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Metal & Purity Breakdown */}
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-lg font-semibold text-[#1C1917]">
              Stock by Metal &amp; Purity
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('products')}
              className="text-xs font-semibold text-[#7D1922] hover:underline cursor-pointer"
            >
              Inventory
            </button>
          </div>

          <div className="space-y-3">
            {inventoryByMetalPurity.map((row: any) => {
              const pct = Math.round((Number(row.valuationInr || 0) / maxVal) * 100);
              return (
                <div key={`${row.metal}-${row.purity}`} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#1C1917]">
                      {row.purity} {row.metal} ({row.productCount} SKUs)
                    </span>
                    <span className="tabular-nums text-[#44403C]">
                      {row.totalGrams}g &middot; ₹{Number(row.valuationInr).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="h-2 bg-[#F3EFE6] rounded-full overflow-hidden">
                    <div
                      className={row.metal === 'Gold' ? 'h-full bg-[#B5862A]' : 'h-full bg-[#6B635B]'}
                      style={{ width: `${Math.max(3, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Top Categories, Low Stock, Chatbot RAG Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Top Categories */}
        <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-[#865F14]" />
            <h3 className="font-heading text-lg font-semibold text-[#1C1917]">Top Categories</h3>
          </div>
          <div className="divide-y divide-[#E5DDD0] text-xs">
            {inventoryByCategory.slice(0, 6).map((c: any) => (
              <div key={c.category} className="py-2 flex items-center justify-between">
                <span className="text-[#1C1917] font-medium truncate pr-2">{c.category}</span>
                <span className="text-[#6B635B] tabular-nums shrink-0">
                  {c.count} items · {c.totalGrams}g
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Low Stock / Made-to-Order Alerts */}
        <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#7D1922]" />
            <h3 className="font-heading text-lg font-semibold text-[#1C1917]">Stock Alerts</h3>
          </div>
          {lowStockProducts.length === 0 ? (
            <p className="text-xs text-[#6B635B]">All catalogue products have healthy stock levels.</p>
          ) : (
            <div className="divide-y divide-[#E5DDD0] text-xs max-h-56 overflow-y-auto">
              {lowStockProducts.map((p: any) => (
                <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-[#1C1917] truncate">{p.name}</div>
                    <div className="text-[10px] text-[#6B635B] font-mono">{p.id}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-sm text-[10px] font-semibold shrink-0 ${
                      !p.isInStock || p.stockQty === 0
                        ? 'bg-[#FEF2F2] text-[#991B1B]'
                        : 'bg-[#FFFBEB] text-[#92400E]'
                    }`}
                  >
                    {!p.isInStock ? 'Out of stock' : `${p.stockQty} left`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Local RAG Chatbot Analytics */}
        <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#7D1922]" />
              <h3 className="font-heading text-lg font-semibold text-[#1C1917]">Local RAG Chatbot</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('kb')}
              className="text-xs font-semibold text-[#7D1922] hover:underline cursor-pointer"
            >
              Manage Docs
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 bg-[#FAF8F4] border border-[#E5DDD0] rounded-sm">
              <div className="text-[10px] text-[#6B635B]">Queries</div>
              <div className="text-sm font-bold tabular-nums">{chatAnalytics?.totalQueries || 0}</div>
            </div>
            <div className="p-2 bg-[#FAF8F4] border border-[#E5DDD0] rounded-sm">
              <div className="text-[10px] text-[#6B635B]">Resolved</div>
              <div className="text-sm font-bold text-[#166534] tabular-nums">
                {chatAnalytics?.resolvedRate ?? 100}%
              </div>
            </div>
            <div className="p-2 bg-[#FAF8F4] border border-[#E5DDD0] rounded-sm">
              <div className="text-[10px] text-[#6B635B]">Docs</div>
              <div className="text-sm font-bold tabular-nums">
                {chatAnalytics?.ragStatus?.activeDocuments || 0}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-[#6B635B]">
            Engine: <strong className="text-[#1C1917]">{chatAnalytics?.ragStatus?.modelId}</strong> (0 external API calls)
          </div>

          {chatAnalytics?.unansweredQueries?.length > 0 && (
            <div className="pt-2 border-t border-[#E5DDD0] space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7D1922]">
                Questions Needing Docs
              </div>
              {chatAnalytics.unansweredQueries.slice(0, 3).map((q: any, i: number) => (
                <div key={i} className="text-[11px] text-[#44403C] truncate">
                  &ldquo;{q.question}&rdquo;
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigateTab('orders')}
          className="p-4 bg-[#FAF8F4] hover:bg-[#F3EFE6] border border-[#E5DDD0] rounded-md flex items-center gap-3 text-left cursor-pointer"
        >
          <ShoppingBag className="w-5 h-5 text-[#7D1922]" />
          <div>
            <div className="text-xs font-semibold text-[#1C1917]">Process Orders</div>
            <div className="text-[11px] text-[#6B635B]">{kpis.newOrders} new reservations waiting</div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('bookings')}
          className="p-4 bg-[#FAF8F4] hover:bg-[#F3EFE6] border border-[#E5DDD0] rounded-md flex items-center gap-3 text-left cursor-pointer"
        >
          <Calendar className="w-5 h-5 text-[#865F14]" />
          <div>
            <div className="text-xs font-semibold text-[#1C1917]">Review Visit Bookings</div>
            <div className="text-[11px] text-[#6B635B]">{kpis.pendingBookings} upcoming consultations</div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('kb')}
          className="p-4 bg-[#FAF8F4] hover:bg-[#F3EFE6] border border-[#E5DDD0] rounded-md flex items-center gap-3 text-left cursor-pointer"
        >
          <MessageSquare className="w-5 h-5 text-[#1C1917]" />
          <div>
            <div className="text-xs font-semibold text-[#1C1917]">Train Local Chatbot</div>
            <div className="text-[11px] text-[#6B635B]">Upload showroom PDFs or FAQs</div>
          </div>
        </button>
      </div>
    </div>
  );
};
