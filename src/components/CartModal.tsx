import React, { useState, useEffect } from 'react';
import {
  X,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  MessageCircle,
  Search,
} from 'lucide-react';
import { useCart } from '../context/CartContext.tsx';
import { PlacedOrder } from '../types.ts';
import { BUSINESS_INFO, openWhatsApp } from '../data/businessInfo.ts';
import { apiUrl } from '../lib/api.ts';
import { ProductImage } from './ProductImage.tsx';

export const CartModal: React.FC = () => {
  const { cart, removeFromCart, updateQuantity, clearCart, isCartOpen, setIsCartOpen } = useCart();

  const [step, setStep] = useState<'cart' | 'checkout' | 'success' | 'track'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'showroom' | 'upi_advance' | 'whatsapp'>('showroom');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<PlacedOrder | null>(null);

  // Live rates for exact cart estimate matching server
  const [gold24k, setGold24k] = useState(8650);
  const [silver999, setSilver999] = useState(98.5);

  // Order Tracker state
  const [trackOrderId, setTrackOrderId] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<any>(null);
  const [trackError, setTrackError] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);

  useEffect(() => {
    if (!isCartOpen) return;
    fetch(apiUrl('/api/rates'))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.rates?.gold?.k24?.buyPerGram) setGold24k(Number(d.rates.gold.k24.buyPerGram));
        if (d?.rates?.silver?.fine999?.buyPerGram) setSilver999(Number(d.rates.silver.fine999.buyPerGram));
      })
      .catch(() => {});
  }, [isCartOpen]);

  if (!isCartOpen) return null;

  const calculateItemEstimate = (
    metal: string,
    purity: string,
    weightGrams: number,
    makingPercent: number,
    qty: number
  ) => {
    let gramRate = 0;
    if (metal === 'Gold') {
      if (purity === '24K') gramRate = gold24k;
      else if (purity === '22K') gramRate = (gold24k * 22) / 24;
      else if (purity === '18K') gramRate = (gold24k * 18) / 24;
      else gramRate = (gold24k * 22) / 24;
    } else {
      gramRate = purity === '999' ? silver999 : silver999 * 0.925;
    }
    const base = gramRate * weightGrams;
    const unit = Math.round(base * (1 + (makingPercent || 12) / 100) * 1.03);
    return unit * qty;
  };

  const totalGrams = cart.reduce((acc, item) => acc + item.product.weightInGrams * item.quantity, 0);
  const totalEstimate = cart.reduce(
    (acc, item) =>
      acc +
      calculateItemEstimate(
        item.product.metal,
        item.product.purity,
        item.product.weightInGrams,
        item.product.makingChargePercent ?? 12,
        item.quantity
      ),
    0
  );

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!customerName.trim() || customerName.trim().length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/orders'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerAddress: customerAddress.trim() || undefined,
          items: cart.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
            selectedSize: item.selectedSize || undefined,
          })),
          paymentMethod,
          notes: notes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to place reservation');

      setConfirmedOrder(data.order);
      clearCart();
      setStep('success');
    } catch (err: any) {
      setErrorMsg(err.message || 'Network error occurred while placing order.');
    } finally {
      setLoading(false);
    }
  };

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackedOrder(null);
    if (!trackOrderId.trim() || !trackPhone.trim()) {
      setTrackError('Enter both Order ID and the mobile number used during booking.');
      return;
    }
    setTrackLoading(true);
    try {
      const res = await fetch(
        apiUrl(`/api/orders/${encodeURIComponent(trackOrderId.trim())}?phone=${encodeURIComponent(trackPhone.trim())}`)
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order not found');
      setTrackedOrder(data.order);
    } catch (err: any) {
      setTrackError(err.message || 'Could not locate order.');
    } finally {
      setTrackLoading(false);
    }
  };

  const handleShareOnWhatsApp = (order: PlacedOrder) => {
    const text = `Namaste Kundan Gold! I have placed an order reservation on your website.\n\n*Order ID:* ${order.orderId}\n*Customer:* ${order.customerName} (${order.customerPhone})\n*Total Weight:* ${order.totalWeightGrams}g\n*Estimated Total:* ₹${order.totalEstimatedAmount.toLocaleString('en-IN')}\n*Payment Mode:* ${order.paymentMethod.replace('_', ' ').toUpperCase()}\n\nPlease verify design availability and confirm my booking.`;
    openWhatsApp(BUSINESS_INFO.whatsappNumber, text);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reservation Bag and Order Tracker"
      className="fixed inset-0 z-50 bg-[#1C1917]/60 flex justify-end"
      onClick={() => setIsCartOpen(false)}
    >
      <div
        className="w-full max-w-md bg-[#FFFFFF] h-full flex flex-col border-l border-[#E5DDD0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5DDD0] bg-[#FAF8F4] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#7D1922]" />
            <h2 className="font-heading text-xl font-semibold text-[#1C1917]">
              {step === 'track' ? 'Track Order' : step === 'checkout' ? 'Confirm Reservation' : step === 'success' ? 'Order Logged' : 'Reservation Bag'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {step !== 'track' ? (
              <button
                type="button"
                onClick={() => setStep('track')}
                className="text-xs font-semibold text-[#7D1922] hover:underline px-2 py-1 cursor-pointer"
              >
                Track Order
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="text-xs font-semibold text-[#7D1922] hover:underline px-2 py-1 cursor-pointer"
              >
                Back to Bag
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              aria-label="Close bag"
              className="p-1.5 rounded-md border border-[#E5DDD0] bg-[#FFFFFF] text-[#1C1917] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {step === 'track' && (
            <div className="space-y-4">
              <p className="text-xs text-[#6B635B]">
                Verify your live order crafting and pickup status using your Order ID and registered phone number.
              </p>
              <form onSubmit={handleTrackOrder} className="space-y-3">
                <input
                  type="text"
                  value={trackOrderId}
                  onChange={(e) => setTrackOrderId(e.target.value)}
                  placeholder="Order ID (e.g. KG-ORD-1234ABCD)"
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                />
                <input
                  type="tel"
                  value={trackPhone}
                  onChange={(e) => setTrackPhone(e.target.value)}
                  placeholder="Registered Mobile Number"
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                />
                {trackError && <p className="text-xs text-[#991B1B] font-medium">{trackError}</p>}
                <button
                  type="submit"
                  disabled={trackLoading}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#1C1917] text-[#FAF8F4] py-2.5 rounded-md text-xs font-semibold cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{trackLoading ? 'Checking...' : 'Check Status'}</span>
                </button>
              </form>

              {trackedOrder && (
                <div className="p-4 bg-[#FAF8F4] border border-[#E5DDD0] rounded-md space-y-2 text-xs">
                  <div className="flex items-center justify-between font-semibold text-[#1C1917]">
                    <span className="font-mono">{trackedOrder.id}</span>
                    <span className="uppercase px-2 py-0.5 rounded-sm bg-[#7D1922] text-[#FAF8F4] text-[10px]">
                      {trackedOrder.orderStatus.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="text-[#44403C]">
                    Customer: {trackedOrder.customerName} &middot; Weight: {trackedOrder.totalWeightGrams}g
                  </div>
                  <div className="text-[#1C1917] font-semibold tabular-nums">
                    Estimated Total: ₹{Number(trackedOrder.totalEstimatedAmount).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[#6B635B]">
                    Payment Status: {trackedOrder.paymentStatus.replace(/_/g, ' ')}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 'cart' && (
            <>
              {cart.length === 0 ? (
                <div className="text-center py-14 space-y-3">
                  <ShoppingBag className="w-10 h-10 text-[#B5862A] mx-auto" />
                  <p className="font-heading text-xl font-semibold text-[#1C1917]">Your reservation bag is empty</p>
                  <p className="text-xs text-[#6B635B] max-w-xs mx-auto">
                    Add gold or silver designs from the catalogue to lock an indicative rate estimate or reserve for showroom viewing.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map((item) => {
                    const est = calculateItemEstimate(
                      item.product.metal,
                      item.product.purity,
                      item.product.weightInGrams,
                      item.product.makingChargePercent ?? 12,
                      item.quantity
                    );
                    return (
                      <div
                        key={item.product.id}
                        className="p-3 bg-[#FAF8F4] border border-[#E5DDD0] rounded-md flex gap-3 items-start"
                      >
                        <div className="w-16 h-16 rounded-sm overflow-hidden border border-[#E5DDD0] shrink-0 bg-[#FFFFFF]">
                          <ProductImage
                            src={item.product.images[0]}
                            alt={item.product.imageAlts?.[0] || item.product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="text-xs font-semibold text-[#1C1917] truncate">{item.product.name}</div>
                          <div className="text-[11px] text-[#6B635B]">
                            {item.product.purity} {item.product.metal} &middot; {item.product.weightInGrams}g
                          </div>
                          <div className="text-xs font-bold text-[#7D1922] tabular-nums">
                            Est. ₹{est.toLocaleString('en-IN')}
                          </div>
                          <div className="flex items-center justify-between pt-1">
                            <div className="inline-flex items-center border border-[#D4C8B4] rounded-sm bg-[#FFFFFF]">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                                aria-label="Decrease quantity"
                                className="p-1 text-[#44403C] cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-2.5 text-xs font-semibold tabular-nums">{item.quantity}</span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                                aria-label="Increase quantity"
                                className="p-1 text-[#44403C] cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.product.id)}
                              aria-label={`Remove ${item.product.name}`}
                              className="text-xs text-[#991B1B] hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="kg-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1">Mobile / WhatsApp Number *</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1">Address / Locality (Optional)</label>
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="e.g. Kalyan West"
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1">Reservation Preference</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                >
                  <option value="showroom">Pay &amp; Collect at Showroom (Sai Chowk)</option>
                  <option value="upi_advance">UPI Advance Lock (Verified by Staff)</option>
                  <option value="whatsapp">Confirm via WhatsApp First</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1">Sizing / Custom Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ring size, bangle diameter, or preferred pickup day..."
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                />
              </div>
              {errorMsg && (
                <div className="p-2.5 bg-[#FEF2F2] border border-[#991B1B]/30 rounded-md text-xs text-[#991B1B]">
                  {errorMsg}
                </div>
              )}
            </form>
          )}

          {step === 'success' && confirmedOrder && (
            <div className="p-5 bg-[#FAF8F4] border border-[#E5DDD0] rounded-lg space-y-4">
              <div className="flex items-center gap-2 text-[#166534] font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>Order Reservation Logged</span>
              </div>
              <div className="text-xs space-y-1.5 text-[#44403C]">
                <div>
                  Order Reference: <strong className="font-mono text-[#1C1917]">{confirmedOrder.orderId}</strong>
                </div>
                <div>
                  Total Weight: <strong className="tabular-nums">{confirmedOrder.totalWeightGrams}g</strong>
                </div>
                <div>
                  Estimated Total (incl. making &amp; 3% GST):{' '}
                  <strong className="text-[#7D1922] tabular-nums">
                    ₹{confirmedOrder.totalEstimatedAmount.toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleShareOnWhatsApp(confirmedOrder)}
                className="w-full flex items-center justify-center gap-2 bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] py-2.5 rounded-md text-xs font-semibold cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send Confirmation on WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('cart');
                  setIsCartOpen(false);
                }}
                className="w-full py-2 text-xs font-semibold text-[#44403C] border border-[#D4C8B4] rounded-md bg-[#FFFFFF] cursor-pointer"
              >
                Done
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        {(step === 'cart' || step === 'checkout') && cart.length > 0 && (
          <div className="p-5 border-t border-[#E5DDD0] bg-[#FAF8F4] space-y-3">
            <div className="flex items-center justify-between text-xs text-[#44403C]">
              <span>Approx. Total Weight</span>
              <span className="font-semibold tabular-nums">{totalGrams.toFixed(2)}g</span>
            </div>
            <div className="flex items-center justify-between text-sm font-bold text-[#1C1917]">
              <span>Estimated Total (incl. 3% GST)</span>
              <span className="text-[#7D1922] tabular-nums">₹{totalEstimate.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#6B635B]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#865F14] shrink-0" />
              <span>Authoritative billing calculated server-side from live showroom rates.</span>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] py-3 rounded-md text-xs font-semibold cursor-pointer transition-colors"
              >
                <span>Proceed to Reservation</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="py-2.5 bg-[#FFFFFF] border border-[#D4C8B4] text-[#1C1917] rounded-md text-xs font-semibold cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="kg-checkout-form"
                  disabled={loading}
                  className="py-2.5 bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] rounded-md text-xs font-semibold cursor-pointer"
                >
                  {loading ? 'Submitting...' : 'Confirm Order'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
