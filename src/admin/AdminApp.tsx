import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Package,
  ShoppingBag,
  Calendar,
  TrendingUp,
  BookOpen,
  Shield,
  LogOut,
  MessageCircle,
  Lock,
} from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo.tsx';
import { adminFetch, setCsrfToken } from './adminApi.ts';
import { ErpAnalyticsView } from './ErpAnalyticsView.tsx';
import { ProductManagerView } from './ProductManagerView.tsx';
import { KnowledgeBaseView } from './KnowledgeBaseView.tsx';
import { SecurityView } from './SecurityView.tsx';
import { Product } from '../types.ts';
import { openWhatsApp } from '../data/businessInfo.ts';

type AdminTab = 'overview' | 'products' | 'orders' | 'bookings' | 'rates' | 'kb' | 'security';

interface AuthUser {
  username: string;
  role: 'owner' | 'staff';
  displayName: string;
  totpEnabled: boolean;
}

export const AdminApp: React.FC = () => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  // Login & 2FA state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // ERP state
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState('');
  const [erpData, setErpData] = useState<any>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [orderQuery, setOrderQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [bookings, setBookings] = useState<any[]>([]);
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [ratesForm, setRatesForm] = useState({
    gold24kBuy: 8650,
    gold24kSell: 8450,
    silverFine999Buy: 98.5,
    silverFine999Sell: 96.5,
    useLiveApi: true,
    markupPercent: 0,
  });
  const [loadingTab, setLoadingTab] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 4500);
  };

  const checkMe = async () => {
    setCheckingSession(true);
    try {
      const res = await adminFetch('/api/admin/me');
      if (res.ok) {
        const data = await res.json();
        setCsrfToken(data.csrfToken || '');
        setUser(data.user);
      } else {
        setUser(null);
        setCsrfToken('');
      }
    } catch {
      setUser(null);
    } finally {
      setCheckingSession(false);
    }
  };

  useEffect(() => {
    checkMe();
  }, []);

  const loadTabData = async (tab: AdminTab) => {
    if (!user) return;
    setLoadingTab(true);
    try {
      if (tab === 'overview') {
        const res = await adminFetch('/api/admin/erp-analytics');
        if (res.ok) setErpData(await res.json());
      } else if (tab === 'products') {
        const res = await adminFetch('/api/admin/products');
        if (res.ok) setProducts((await res.json()).products || []);
      } else if (tab === 'orders') {
        const res = await adminFetch('/api/admin/orders');
        if (res.ok) setOrders((await res.json()).orders || []);
      } else if (tab === 'bookings') {
        const [bRes, iRes] = await Promise.all([
          adminFetch('/api/admin/bookings'),
          adminFetch('/api/admin/inquiries'),
        ]);
        if (bRes.ok) setBookings((await bRes.json()).bookings || []);
        if (iRes.ok) setInquiries((await iRes.json()).inquiries || []);
      } else if (tab === 'rates') {
        const res = await adminFetch('/api/admin/rates');
        if (res.ok) {
          const r = (await res.json()).rates;
          if (r) {
            setRatesForm({
              gold24kBuy: Number(r.gold_24k_buy || 8650),
              gold24kSell: Number(r.gold_24k_sell || 8450),
              silverFine999Buy: Number(r.silver_fine999_buy || 98.5),
              silverFine999Sell: Number(r.silver_fine999_sell || 96.5),
              useLiveApi: Boolean(r.use_live_api),
              markupPercent: Number(r.markup_percent || 0),
            });
          }
        }
      }
    } finally {
      setLoadingTab(false);
    }
  };

  useEffect(() => {
    if (user) loadTabData(activeTab);
  }, [user, activeTab]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await adminFetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');

      if (data.requiresTotp) {
        setChallengeToken(data.challengeToken);
        setPassword('');
        return;
      }

      setCsrfToken(data.csrfToken || '');
      setUser(data.user);
      setPassword('');
    } catch (err: any) {
      setAuthError(err.message || 'Sign in failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleTotpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await adminFetch('/api/admin/login/verify-totp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeToken, code: totpCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '2FA verification failed');

      setCsrfToken(data.csrfToken || '');
      setUser(data.user);
      setChallengeToken(null);
      setTotpCode('');
    } catch (err: any) {
      setAuthError(err.message || 'Invalid 2FA code');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await adminFetch('/api/admin/logout', { method: 'POST' });
    setCsrfToken('');
    setUser(null);
  };

  const visibleOrders = orders.filter((o) => {
    if (orderStatusFilter !== 'all' && o.order_status !== orderStatusFilter) return false;
    const query = orderQuery.trim().toLowerCase();
    if (!query) return true;
    return [o.id, o.customer_name, o.customer_phone, o.customer_email]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(query);
  });

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center text-xs text-[#6B635B]">
        Verifying isolated showroom session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-7 sm:p-8 space-y-6">
          <div className="flex flex-col items-center">
            <BrandLogo variant="full" tone="light" showDevanagari />
            <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 bg-[#FAF8F4] border border-[#E5DDD0] rounded-sm text-[11px] font-semibold text-[#7D1922]">
              <Lock className="w-3.5 h-3.5" />
              <span>Private Showroom ERP Vault</span>
            </div>
          </div>

          {!challengeToken ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">Staff / Owner Username</label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md text-[#1C1917]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">Password</label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md text-[#1C1917]"
                />
              </div>
              {authError && (
                <div className="p-2.5 bg-[#FEF2F2] border border-[#991B1B]/30 rounded-md text-[#991B1B] font-medium">
                  {authError}
                </div>
              )}
              <button
                type="submit"
                disabled={authBusy}
                className="w-full bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] py-2.5 rounded-md font-semibold cursor-pointer transition-colors"
              >
                {authBusy ? 'Authenticating...' : 'Sign In to Showroom ERP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleTotpSubmit} className="space-y-4 text-xs">
              <div className="p-3 bg-[#FAF8F4] border border-[#E5DDD0] rounded-md text-[#44403C]">
                Two-Factor Authentication is active. Enter your 6-digit Authenticator code or a one-time recovery code.
              </div>
              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">6-Digit Code / Recovery Code</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="123456"
                  className="w-full px-3 py-2.5 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md font-mono text-center text-base tracking-widest"
                />
              </div>
              {authError && (
                <div className="p-2.5 bg-[#FEF2F2] border border-[#991B1B]/30 rounded-md text-[#991B1B] font-medium">
                  {authError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setChallengeToken(null);
                    setAuthError('');
                  }}
                  className="py-2.5 border border-[#D4C8B4] rounded-md font-semibold cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="bg-[#7D1922] text-[#FAF8F4] py-2.5 rounded-md font-semibold cursor-pointer"
                >
                  {authBusy ? 'Verifying...' : 'Verify 2FA'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: any }> = [
    { id: 'overview', label: 'ERP Analytics', icon: BarChart3 },
    { id: 'products', label: 'Inventory & Catalogue', icon: Package },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'bookings', label: 'Visits & Inquiries', icon: Calendar },
    { id: 'rates', label: 'Daily Metal Rates', icon: TrendingUp },
    { id: 'kb', label: 'Knowledge Base & RAG', icon: BookOpen },
    { id: 'security', label: 'Security & Staff', icon: Shield },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C1917] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#181412] text-[#FAF8F4] flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#2E2723] shrink-0">
        <div className="p-5 space-y-6">
          <BrandLogo variant="compact" tone="dark" showDevanagari />

          <nav aria-label="ERP navigation" className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-semibold text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#7D1922] text-[#FAF8F4]'
                      : 'text-[#D4C8B4] hover:bg-[#241E1B] hover:text-[#FAF8F4]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-5 border-t border-[#2E2723] flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <div className="font-semibold text-[#FAF8F4] truncate">{user.displayName}</div>
            <div className="text-[10px] uppercase tracking-wider text-[#D4AF61]">
              {user.role} {user.totpEnabled ? '· 2FA On' : '· 2FA Off'}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="p-2 rounded-md bg-[#241E1B] hover:bg-[#7D1922] text-[#FAF8F4] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
        {!user.totpEnabled && activeTab !== 'security' && (
          <div className="p-3 bg-[#FFFBEB] border border-[#B5862A]/40 rounded-md flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#92400E] font-medium">
              Security Recommendation: Enable TOTP Two-Factor Authentication for your account.
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('security')}
              className="font-semibold text-[#7D1922] underline cursor-pointer"
            >
              Enroll 2FA Now
            </button>
          </div>
        )}

        {toast && (
          <div className="p-3 bg-[#1C1917] text-[#FAF8F4] rounded-md text-xs font-medium flex items-center justify-between">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast('')} className="text-[#D4AF61] cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <ErpAnalyticsView
            data={erpData}
            loading={loadingTab}
            onRefresh={() => loadTabData('overview')}
            onNavigateTab={(t) => setActiveTab(t as AdminTab)}
          />
        )}

        {activeTab === 'products' && (
          <ProductManagerView
            products={products}
            userRole={user.role}
            onReload={() => loadTabData('products')}
            onNotify={notify}
          />
        )}

        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div>
              <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                Customer Reservations &amp; Orders
              </h2>
              <p className="text-xs text-[#6B635B]">
                Update crafting lifecycle and payment verification statuses in real time.
              </p>
            </div>

            {orders.length > 0 && (
              <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-3 flex flex-col sm:flex-row gap-2 sm:items-center">
                <input
                  type="search"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  placeholder="Search order ID, customer name, or phone"
                  aria-label="Search orders"
                  className="flex-1 px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md text-[#1C1917]"
                />
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  aria-label="Filter orders by status"
                  className="px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md font-semibold text-[#1C1917]"
                >
                  <option value="all">All statuses</option>
                  <option value="new">New</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="in_crafting">In Crafting</option>
                  <option value="ready_for_pickup">Ready for Pickup</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <span className="text-[11px] text-[#6B635B] tabular-nums shrink-0">
                  {visibleOrders.length} of {orders.length}
                </span>
              </div>
            )}

            {orders.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-10 text-center text-xs text-[#6B635B]">
                No orders have been placed yet.
              </div>
            ) : visibleOrders.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-10 text-center text-xs text-[#6B635B]">
                No orders match this search or status filter.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleOrders.map((o) => (
                  <div key={o.id} className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5DDD0]">
                      <div>
                        <span className="font-mono font-bold text-[#7D1922]">{o.id}</span>
                        <span className="text-[#6B635B] ml-2">
                          {new Date(o.created_at).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={o.order_status}
                          onChange={async (e) => {
                            await adminFetch(`/api/admin/orders/${encodeURIComponent(o.id)}`, {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ orderStatus: e.target.value }),
                            });
                            notify(`Updated order ${o.id} status.`);
                            loadTabData('orders');
                          }}
                          className="px-2.5 py-1.5 bg-[#FAF8F4] border border-[#D4C8B4] rounded-sm font-semibold"
                        >
                          <option value="new">New</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="in_crafting">In Crafting</option>
                          <option value="ready_for_pickup">Ready for Pickup</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>

                        <select
                          value={o.payment_status}
                          onChange={async (e) => {
                            await adminFetch(`/api/admin/orders/${encodeURIComponent(o.id)}`, {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ paymentStatus: e.target.value }),
                            });
                            notify(`Updated payment status for ${o.id}.`);
                            loadTabData('orders');
                          }}
                          className="px-2.5 py-1.5 bg-[#FAF8F4] border border-[#D4C8B4] rounded-sm font-semibold"
                        >
                          <option value="pending_verification">Pending Verification</option>
                          <option value="advance_paid">Advance Paid</option>
                          <option value="paid_at_showroom">Paid at Showroom</option>
                          <option value="cancelled">Cancelled</option>
                        </select>

                        <button
                          type="button"
                          onClick={() =>
                            openWhatsApp(
                              o.customer_phone,
                              `Namaste ${o.customer_name}, regarding your Kundan Gold order ${o.id} (Status: ${o.order_status.replace(/_/g, ' ')}).`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1C1917] text-[#FAF8F4] rounded-sm font-semibold cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#D4AF61]" />
                          <span>WhatsApp</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <div className="text-[#6B635B]">Customer</div>
                        <div className="font-semibold text-[#1C1917]">{o.customer_name}</div>
                        <div className="tabular-nums">{o.customer_phone}</div>
                      </div>
                      <div>
                        <div className="text-[#6B635B]">Totals</div>
                        <div className="font-semibold text-[#7D1922] tabular-nums">
                          ₹{Number(o.total_estimated_amount).toLocaleString('en-IN')}
                        </div>
                        <div className="tabular-nums">{o.total_weight_grams}g ({o.payment_method})</div>
                      </div>
                      <div>
                        <div className="text-[#6B635B]">Items</div>
                        {(o.items || []).map((it: any, idx: number) => (
                          <div key={idx} className="truncate">
                            {it.quantity}x {it.productName} ({it.purity})
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'bookings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Visit Bookings */}
            <div className="space-y-3">
              <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">In-Store Visits</h2>
              {bookings.length === 0 ? (
                <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-6 text-xs text-[#6B635B]">
                  No visit bookings yet.
                </div>
              ) : (
                bookings.map((b) => (
                  <div key={b.id} className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-[#7D1922]">{b.id}</span>
                      <select
                        value={b.status}
                        onChange={async (e) => {
                          await adminFetch(`/api/admin/bookings/${encodeURIComponent(b.id)}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: e.target.value }),
                          });
                          notify(`Booking ${b.id} updated.`);
                          loadTabData('bookings');
                        }}
                        className="px-2 py-1 bg-[#FAF8F4] border border-[#D4C8B4] rounded-sm font-semibold"
                      >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                    <div className="font-semibold text-[#1C1917]">
                      {b.customer_name} · <span className="tabular-nums">{b.customer_phone}</span>
                    </div>
                    <div className="text-[#44403C]">
                      {b.date} · {b.time_slot}
                    </div>
                    <div className="text-[#6B635B]">Interest: {b.interest}</div>
                  </div>
                ))
              )}
            </div>

            {/* Custom Jewellery Inquiries */}
            <div className="space-y-3">
              <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">Custom Commissions</h2>
              {inquiries.length === 0 ? (
                <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-6 text-xs text-[#6B635B]">
                  No custom jewellery inquiries yet.
                </div>
              ) : (
                inquiries.map((inq) => (
                  <div key={inq.id} className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-[#7D1922]">{inq.id}</span>
                      <select
                        value={inq.status}
                        onChange={async (e) => {
                          await adminFetch(`/api/admin/inquiries/${encodeURIComponent(inq.id)}`, {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ status: e.target.value }),
                          });
                          notify(`Inquiry ${inq.id} updated.`);
                          loadTabData('bookings');
                        }}
                        className="px-2 py-1 bg-[#FAF8F4] border border-[#D4C8B4] rounded-sm font-semibold"
                      >
                        <option value="pending">Pending</option>
                        <option value="contacted">Contacted</option>
                        <option value="quoted">Quoted</option>
                        <option value="accepted">Accepted</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </div>
                    <div className="font-semibold text-[#1C1917]">
                      {inq.customer_name} · {inq.customer_phone}
                    </div>
                    <div className="text-[#44403C]">
                      {inq.purity} {inq.metal_type}{' '}
                      {inq.approx_weight_grams ? `· ~${inq.approx_weight_grams}g` : ''}
                    </div>
                    <p className="text-[#6B635B]">{inq.description}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'rates' && (
          <div className="max-w-2xl bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg p-6 space-y-5 text-xs">
            <div>
              <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                Showroom Metal Rate Control
              </h2>
              <p className="text-[#6B635B] mt-0.5">
                Switch between Live Market API (OroPocket) with optional markup or Manual Showroom Daily Rates. Updates reflect on the Customer Storefront immediately.
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await adminFetch('/api/admin/rates', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(ratesForm),
                });
                const data = await res.json();
                if (!res.ok) {
                  notify(data.error || 'Only Owner can modify metal rates.');
                  return;
                }
                notify('Showroom metal rates updated live.');
              }}
              className="space-y-4"
            >
              <label className="flex items-center gap-2.5 p-3 bg-[#FAF8F4] border border-[#E5DDD0] rounded-md cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={ratesForm.useLiveApi}
                  onChange={(e) => setRatesForm({ ...ratesForm, useLiveApi: e.target.checked })}
                />
                <span>Use Live OroPocket Bullion Feed (uncheck to enforce Manual Showroom Daily Rates below)</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">24K Gold Buy Rate (₹ / gram)</label>
                  <input
                    type="number"
                    step="1"
                    value={ratesForm.gold24kBuy}
                    onChange={(e) => setRatesForm({ ...ratesForm, gold24kBuy: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">24K Gold Sellback Rate (₹ / gram)</label>
                  <input
                    type="number"
                    step="1"
                    value={ratesForm.gold24kSell}
                    onChange={(e) => setRatesForm({ ...ratesForm, gold24kSell: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">999 Silver Buy Rate (₹ / gram)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={ratesForm.silverFine999Buy}
                    onChange={(e) => setRatesForm({ ...ratesForm, silverFine999Buy: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">999 Silver Sellback Rate (₹ / gram)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={ratesForm.silverFine999Sell}
                    onChange={(e) => setRatesForm({ ...ratesForm, silverFine999Sell: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Showroom Spread / Markup % (applied when Live API is active)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="50"
                  value={ratesForm.markupPercent}
                  onChange={(e) => setRatesForm({ ...ratesForm, markupPercent: Number(e.target.value) })}
                  className="w-40 px-3 py-2 bg-[#FAF8F4] border border-[#D4C8B4] rounded-md tabular-nums"
                />
              </div>

              <button
                type="submit"
                disabled={user.role !== 'owner'}
                className="bg-[#7D1922] hover:bg-[#5E1118] disabled:bg-[#D4C8B4] text-[#FAF8F4] px-5 py-2.5 rounded-md font-semibold cursor-pointer"
              >
                {user.role === 'owner' ? 'Save Live Rate Configuration' : 'Owner Privilege Required to Modify Rates'}
              </button>
            </form>
          </div>
        )}

        {activeTab === 'kb' && <KnowledgeBaseView userRole={user.role} onNotify={notify} />}

        {activeTab === 'security' && (
          <SecurityView currentUser={user} onReloadMe={checkMe} onNotify={notify} />
        )}
      </main>
    </div>
  );
};
