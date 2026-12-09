import React, { useState } from 'react';
import { MessageCircle, Check, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { getCustomJewelleryWhatsAppUrl, BUSINESS_INFO } from '../data/businessInfo.ts';
import { apiUrl } from '../lib/api.ts';
import { BrandLoader } from './BrandLoader.tsx';

export const CustomJewellerySection: React.FC = () => {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [metalType, setMetalType] = useState<'Gold' | 'Silver'>('Gold');
  const [purity, setPurity] = useState('22K');
  const [approxWeight, setApproxWeight] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!customerName.trim() || customerPhone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Please enter your name and a valid 10-digit mobile number.');
      return;
    }
    if (description.trim().length < 5) {
      setErrorMsg('Please describe the piece you wish to craft.');
      return;
    }

    setSubmitting(true);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);

    try {
      const res = await fetch(apiUrl('/api/custom-inquiries'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          metalType,
          purity,
          approxWeightGrams: approxWeight ? Number(approxWeight) : undefined,
          description: description.trim(),
        }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit inquiry');
      setSubmittedId(data.inquiryId);
      setDescription('');
      setApproxWeight('');
    } catch (err: any) {
      setErrorMsg(
        controller.signal.aborted
          ? 'The request did not go through in time. Please try again or call the showroom.'
          : err.message || 'Submission failed.'
      );
    } finally {
      window.clearTimeout(timeout);
      setSubmitting(false);
    }
  };

  return (
    <section className="py-14 sm:py-20 bg-[#FFFFFF] border-b border-[#E5DDD0]" id="custom-jewellery">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#7D1922]">
                Bespoke Artisanship
              </span>
              <h2 className="font-heading text-3xl sm:text-4xl font-semibold text-[#1C1917] mt-1 leading-tight">
                Custom Jewellery Crafted to Your Exact Specification
              </h2>
            </div>

            <p className="text-sm sm:text-base text-[#44403C] leading-relaxed">
              Have a family heirloom design, wedding choker reference, or specific weight budget in mind? Our karigars in Kalyan West sculpt custom 18K, 22K, and 24K gold or 925/999 silver pieces with complete purity accounting.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              {[
                { num: '01', title: 'Share Reference', desc: 'Bring a photo, sketch, or heirloom to Sai Chowk or send on WhatsApp.' },
                { num: '02', title: 'Select Purity & Weight', desc: 'Choose 18K/22K/24K Gold or 925/999 Silver to match your budget.' },
                { num: '03', title: 'Hallmark & Delivery', desc: 'Crafted by master karigars, BIS hallmarked, and weighed transparently.' },
              ].map((step) => (
                <div key={step.num} className="p-4 bg-[#FAF8F4] rounded-md border border-[#E5DDD0] space-y-1.5">
                  <div className="font-mono text-xs font-bold text-[#7D1922]">{step.num}</div>
                  <div className="font-semibold text-sm text-[#1C1917]">{step.title}</div>
                  <p className="text-xs text-[#6B635B] leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs text-[#44403C] pt-2">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#7D1922]" />
                <span>Govt-Recognized BIS Hallmarking</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-[#865F14]" />
                <span>Transparent Making Charges</span>
              </span>
            </div>
          </div>

          {/* Commission Request Form (persisted directly to Admin ERP SQLite) */}
          <div className="lg:col-span-5 bg-[#FAF8F4] rounded-lg border border-[#E5DDD0] p-6">
            <h3 className="font-heading text-2xl font-semibold text-[#1C1917] mb-1">
              Request a Custom Commission
            </h3>
            <p className="text-xs text-[#6B635B] mb-5">
              Register your design request directly with our showroom desk or continue on WhatsApp.
            </p>

            {submittedId ? (
              <div className="p-4 bg-[#FFFFFF] border border-[#E5DDD0] rounded-md space-y-3">
                <div className="flex items-center gap-2 text-[#166534] text-sm font-semibold">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Custom enquiry saved ({submittedId})</span>
                </div>
                <p className="text-xs text-[#44403C] leading-relaxed">
                  Your request is recorded with the showroom. The jeweller will confirm whether
                  the design can be made and will share the quote. Keep this reference.
                </p>
                <div className="flex gap-2">
                  <a
                    href={getCustomJewelleryWhatsAppUrl(`Inquiry Ref: ${submittedId}`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#7D1922] text-[#FAF8F4] py-2 rounded-md text-xs font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Share Ref on WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setSubmittedId(null)}
                    className="px-3 py-2 border border-[#D4C8B4] bg-[#FAF8F4] rounded-md text-xs font-semibold cursor-pointer"
                  >
                    New Request
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your Name *"
                    aria-label="Your Name"
                    className="px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D4C8B4] rounded-md"
                  />
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Mobile Number *"
                    aria-label="Mobile Number"
                    className="px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D4C8B4] rounded-md"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <select
                    value={metalType}
                    onChange={(e) => {
                      const m = e.target.value as 'Gold' | 'Silver';
                      setMetalType(m);
                      setPurity(m === 'Gold' ? '22K' : '925');
                    }}
                    aria-label="Metal type"
                    className="px-2.5 py-2 text-xs bg-[#FFFFFF] border border-[#D4C8B4] rounded-md"
                  >
                    <option value="Gold">Gold</option>
                    <option value="Silver">Silver</option>
                  </select>
                  <select
                    value={purity}
                    onChange={(e) => setPurity(e.target.value)}
                    aria-label="Purity"
                    className="px-2.5 py-2 text-xs bg-[#FFFFFF] border border-[#D4C8B4] rounded-md"
                  >
                    {metalType === 'Gold' ? (
                      <>
                        <option value="22K">22K (916)</option>
                        <option value="24K">24K (999)</option>
                        <option value="18K">18K (750)</option>
                      </>
                    ) : (
                      <>
                        <option value="925">925 Sterling</option>
                        <option value="999">999 Pure</option>
                      </>
                    )}
                  </select>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    value={approxWeight}
                    onChange={(e) => setApproxWeight(e.target.value)}
                    placeholder="Weight (g)"
                    aria-label="Approximate weight in grams"
                    className="px-2.5 py-2 text-xs bg-[#FFFFFF] border border-[#D4C8B4] rounded-md tabular-nums"
                  />
                </div>

                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your design (e.g. 22K Maharashtrian mangalsutra around 15g, or custom nameplate pendant)..."
                  aria-label="Design description"
                  className="w-full text-xs bg-[#FFFFFF] border border-[#D4C8B4] rounded-md p-3"
                />

                {errorMsg && <p className="text-xs text-[#991B1B] font-medium">{errorMsg}</p>}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 bg-[#7D1922] hover:bg-[#5E1118] disabled:bg-[#7D1922]/70 text-[#FAF8F4] py-2.5 px-3 rounded-md font-semibold text-xs cursor-pointer disabled:cursor-wait transition-colors"
                  >
                    {submitting ? (
                      <>
                        <BrandLoader size="xs" tone="dark" />
                        <span>Submitting your request…</span>
                      </>
                    ) : (
                      <span>Submit Design Request</span>
                    )}
                  </button>
                  <a
                    href={getCustomJewelleryWhatsAppUrl(description)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 bg-[#FFFFFF] hover:bg-[#F3EFE6] text-[#1C1917] border border-[#D4C8B4] py-2.5 px-3 rounded-md font-semibold text-xs transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#166534]" />
                    <span>Chat on WhatsApp</span>
                  </a>
                </div>
              </form>
            )}

            <div className="mt-4 pt-3 border-t border-[#E5DDD0] text-center text-xs text-[#6B635B]">
              Direct Desk:{' '}
              <a href={`tel:${BUSINESS_INFO.phone}`} className="font-semibold text-[#1C1917] hover:underline tabular-nums">
                {BUSINESS_INFO.displayPhone}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
