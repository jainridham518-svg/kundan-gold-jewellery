import React, { useState, useEffect, useRef } from 'react';
import { X, MessageCircle, CheckCircle2, Calendar, MapPin, Clock } from 'lucide-react';
import { BUSINESS_INFO, openWhatsApp } from '../data/businessInfo.ts';
import { Product } from '../types.ts';
import { apiUrl } from '../lib/api.ts';
import { BrandLoader } from './BrandLoader.tsx';

interface BookVisitModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedProduct?: Product | null;
}

export const BookVisitModal: React.FC<BookVisitModalProps> = ({
  isOpen,
  onClose,
  selectedProduct,
}) => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (tomorrow.getDay() === 1) tomorrow.setDate(tomorrow.getDate() + 1);
  const defaultDate = tomorrow.toISOString().split('T')[0];

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [timeSlot, setTimeSlot] = useState('11:30 AM – 12:00 PM (Morning Slot)');
  const [interest, setInterest] = useState(
    selectedProduct ? `${selectedProduct.name} (${selectedProduct.id})` : 'General Jewellery Consultation'
  );
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<any>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  // Keep the latest close handler without making it a focus dependency.
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Focus moves in only when the dialog opens, and back to the trigger on close.
  // A parent re-render must never pull focus out of the form.
  useEffect(() => {
    if (isOpen) {
      triggerRef.current = document.activeElement as HTMLElement | null;
      closeButtonRef.current?.focus();
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') onCloseRef.current();
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }

    setConfirmedBooking(null);
    setValidationError('');
    const trigger = triggerRef.current;
    triggerRef.current = null;
    trigger?.focus?.();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setValidationError('Please enter your full name.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setValidationError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (date && new Date(`${date}T00:00:00`).getDay() === 1) {
      setValidationError('Kundan Gold showroom is closed on Mondays. Please select Tuesday through Sunday.');
      return;
    }

    setValidationError('');
    setLoading(true);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);

    try {
      const res = await fetch(apiUrl('/api/bookings'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: name.trim(),
          customerPhone: phone.trim(),
          date,
          timeSlot,
          interest: interest.trim(),
          notes: notes.trim() || undefined,
        }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to register visit booking');
      setConfirmedBooking(data.booking);
    } catch (err: any) {
      setValidationError(
        controller.signal.aborted
          ? 'The request did not go through in time. Please try again or call the showroom.'
          : err.message || 'Error occurred while scheduling visit.'
      );
    } finally {
      window.clearTimeout(timeout);
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-visit-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-[#1C1917]/65 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#FFFFFF] rounded-lg border border-[#E5DDD0] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#FAF8F4] border-b border-[#E5DDD0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#7D1922]" />
            <h2 id="book-visit-title" className="font-heading text-xl font-semibold text-[#1C1917]">
              Book an In-Store Consultation
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="p-1.5 rounded-md border border-[#E5DDD0] bg-[#FFFFFF] text-[#1C1917] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          {confirmedBooking ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[#166534] font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>Visit request submitted</span>
              </div>
              <p className="text-xs text-[#44403C] leading-relaxed">
                This is a request, not a confirmed appointment. The showroom will confirm your
                slot. Keep this reference for the visit.
              </p>
              <div className="p-4 bg-[#FAF8F4] border border-[#E5DDD0] rounded-md text-xs space-y-1.5 text-[#44403C]">
                <div>Reference: <strong className="font-mono text-[#1C1917]">{confirmedBooking.id}</strong></div>
                <div>Requested slot: <strong>{confirmedBooking.date} &middot; {confirmedBooking.timeSlot}</strong></div>
                <div>Interest: <strong>{confirmedBooking.interest}</strong></div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const msg = `Namaste Kundan Gold!\n\nI have scheduled a showroom visit.\n*Booking ID:* ${confirmedBooking.id}\n*Name:* ${confirmedBooking.customerName}\n*Phone:* ${confirmedBooking.customerPhone}\n*Date:* ${confirmedBooking.date}\n*Time Slot:* ${confirmedBooking.timeSlot}\n*Interest:* ${confirmedBooking.interest}`;
                  openWhatsApp(BUSINESS_INFO.whatsappNumber, msg);
                }}
                className="w-full flex items-center justify-center gap-2 bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] py-2.5 rounded-md text-xs font-semibold cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Share Booking on WhatsApp</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="p-3 bg-[#FAF8F4] border border-[#E5DDD0] rounded-md text-[11px] text-[#44403C] space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-[#1C1917]">
                  <MapPin className="w-3.5 h-3.5 text-[#7D1922]" />
                  <span>{BUSINESS_INFO.address.shop}, {BUSINESS_INFO.address.locality}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[#6B635B]">
                  <Clock className="w-3.5 h-3.5 text-[#865F14]" />
                  <span>{BUSINESS_INFO.openingHours.summary}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1C1917] mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1C1917] mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1C1917] mb-1">Preferred Date *</label>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().split('T')[0]}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1C1917] mb-1">Time Slot *</label>
                  <select
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                  >
                    <option>10:30 AM – 11:00 AM (Morning Slot)</option>
                    <option>11:30 AM – 12:00 PM (Morning Slot)</option>
                    <option>12:30 PM – 1:00 PM (Afternoon Slot)</option>
                    <option>4:00 PM – 4:30 PM (Evening Slot)</option>
                    <option>5:30 PM – 6:00 PM (Evening Slot)</option>
                    <option>7:00 PM – 7:30 PM (Evening Slot)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1">Consultation Focus</label>
                <input
                  type="text"
                  value={interest}
                  onChange={(e) => setInterest(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C1917] mb-1">Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferred designs, weight budget, or bridal date..."
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F4] border border-[#D4C8B4] rounded-md"
                />
              </div>

              {validationError && (
                <p className="text-xs text-[#991B1B] font-medium">{validationError}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#7D1922] hover:bg-[#5E1118] disabled:bg-[#7D1922]/70 text-[#FAF8F4] py-2.5 rounded-md text-xs font-semibold cursor-pointer disabled:cursor-wait transition-colors"
              >
                {loading ? (
                  <>
                    <BrandLoader size="xs" tone="dark" />
                    <span>Submitting your visit request…</span>
                  </>
                ) : (
                  <span>Send Visit Request</span>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
