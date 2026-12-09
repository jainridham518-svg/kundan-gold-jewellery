import React, { useState, useEffect } from 'react';
import { Calculator, Clock, MessageCircle, RefreshCw } from 'lucide-react';
import { formatINR } from '../data/ratesData.ts';
import { getWhatsAppUrl } from '../data/businessInfo.ts';
import { apiUrl } from '../lib/api.ts';
import { BrandLoader } from './BrandLoader.tsx';

interface ApiRatesPayload {
  source: string;
  lastUpdatedIST: string;
  rates: {
    gold: {
      k24: { buyPerGram: number; sellPerGram: number };
      k22: { buyPerGram: number; sellPerGram: number };
      k18: { buyPerGram: number; sellPerGram: number };
    };
    silver: {
      fine999: { buyPerGram: number; sellPerGram: number };
      sterling925: { buyPerGram: number; sellPerGram: number };
    };
  };
}

export const TodayRatesWidget: React.FC = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [ratesInfo, setRatesInfo] = useState<ApiRatesPayload | null>(null);
  const [calcMetal, setCalcMetal] = useState<'gold24k' | 'gold22k' | 'gold18k' | 'silver999' | 'silver925'>('gold22k');
  const [calcGrams, setCalcGrams] = useState('10');

  const fetchRates = async () => {
    setIsLoading(true);
    try {
      // Always query backend /api/rates first so Admin manual rate overrides reflect immediately
      const res = await fetch(apiUrl('/api/rates'));
      if (!res.ok) throw new Error('Rates unavailable');
      const json = await res.json();
      if (json?.rates?.gold && json?.rates?.silver) {
        setRatesInfo({
          source: json.source || 'Kundan Gold Daily Board',
          lastUpdatedIST: json.lastUpdatedIST || 'Updated today',
          rates: json.rates,
        });
      }
    } catch {
      setRatesInfo(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRates();
  }, []);

  const g24 = ratesInfo?.rates.gold.k24.buyPerGram ?? null;
  const g22 = ratesInfo?.rates.gold.k22.buyPerGram ?? null;
  const g18 = ratesInfo?.rates.gold.k18.buyPerGram ?? null;
  const s999 = ratesInfo?.rates.silver.fine999.buyPerGram ?? null;
  const s925 = ratesInfo?.rates.silver.sterling925.buyPerGram ?? null;

  const getEstimatorRate = (): number | null => {
    switch (calcMetal) {
      case 'gold24k':
        return g24;
      case 'gold22k':
        return g22;
      case 'gold18k':
        return g18;
      case 'silver999':
        return s999;
      case 'silver925':
        return s925;
    }
  };

  const parsedGrams = Math.max(0, parseFloat(calcGrams) || 0);
  const selectedRate = getEstimatorRate();
  const estimatedMetalValue = selectedRate !== null ? parsedGrams * selectedRate : null;

  const rateRows = [
    { label: '24K Pure Gold (999)', sub: 'Coins & Investment Bars', perGram: g24, unit10: g24 ? g24 * 10 : null, tag: '24K' },
    { label: '22K Hallmarked Gold (916)', sub: 'Bridal, Rings, Chains & Bangles', perGram: g22, unit10: g22 ? g22 * 10 : null, tag: '22K' },
    { label: '18K Gold (750)', sub: 'Diamond & Gemstone Settings', perGram: g18, unit10: g18 ? g18 * 10 : null, tag: '18K' },
    { label: '999 Fine Silver', sub: 'Pooja Articles, Idols & Coins', perGram: s999, unit10: s999 ? s999 * 1000 : null, unitLabel: '1 kg', tag: '999' },
    { label: '925 Sterling Silver', sub: 'Payal, Bichiya & Daily Ornaments', perGram: s925, unit10: s925 ? s925 * 1000 : null, unitLabel: '1 kg', tag: '925' },
  ];

  return (
    <div className="bg-[#FFFFFF] border border-[#E5DDD0] rounded-lg overflow-hidden" id="rates-board">
      <div className="px-6 py-5 border-b border-[#E5DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF8F4]">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-widest text-[#7D1922]">
            Daily Bullion Reference
          </div>
          <h2 className="font-heading text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-0.5">
            Today&apos;s Gold &amp; Silver Rates
          </h2>
          <p className="text-xs text-[#6B635B] mt-1 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#865F14]" />
            <span>
              {ratesInfo
                ? `${ratesInfo.source} · ${ratesInfo.lastUpdatedIST}`
                : isLoading
                  ? 'Loading showroom rates…'
                  : 'Live rate unavailable — confirm today’s rate on WhatsApp'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchRates}
            disabled={isLoading}
            aria-label={isLoading ? 'Rates are refreshing' : 'Refresh today’s rates'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold border border-[#D4C8B4] bg-[#FFFFFF] hover:bg-[#F3EFE6] text-[#1C1917] disabled:text-[#6B635B] cursor-pointer disabled:cursor-wait transition-colors"
          >
            {isLoading ? <BrandLoader size="xs" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>{isLoading ? 'Refreshing' : 'Refresh'}</span>
          </button>
          <a
            href={getWhatsAppUrl("Hello Kundan Gold, please share today's confirmed gold/silver rate and making charges.")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-[#7D1922] hover:bg-[#5E1118] text-[#FAF8F4] transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Confirm Rate</span>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Rates Table */}
        <div className="lg:col-span-7 divide-y divide-[#E5DDD0] border-b lg:border-b-0 lg:border-r border-[#E5DDD0]">
          {isLoading && !ratesInfo && (
            <div className="px-6 py-4 text-[#44403C]">
              <BrandLoader size="sm" label="Loading showroom rates…" />
            </div>
          )}
          {!isLoading && !ratesInfo && (
            <div className="px-6 py-4 text-xs text-[#6B635B]">
              Today’s live rate is not available right now. We will not show an old figure —
              use Confirm Rate to get the current showroom rate.
            </div>
          )}
          {rateRows.map((row) => (
            <div key={row.label} className="px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-sm bg-[#F3EFE6] border border-[#E5DDD0] text-[#7D1922]">
                    {row.tag}
                  </span>
                  <span className="text-sm font-semibold text-[#1C1917]">{row.label}</span>
                </div>
                <div className="text-xs text-[#6B635B] mt-0.5">{row.sub}</div>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-base font-bold text-[#1C1917]">
                  {row.perGram !== null ? `${formatINR(row.perGram)} / g` : '—'}
                </div>
                <div className="text-[11px] text-[#6B635B]">
                  {row.unit10 !== null ? `${formatINR(row.unit10)} / ${row.unitLabel || '10g'}` : ''}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Weight Value Estimator */}
        <div className="lg:col-span-5 p-6 bg-[#FAF8F4] flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#7D1922]" />
              <h3 className="font-heading text-lg font-semibold text-[#1C1917]">
                Metal Value Estimator
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="calc-metal" className="block text-[11px] font-semibold text-[#44403C] mb-1">
                  Metal &amp; Purity
                </label>
                <select
                  id="calc-metal"
                  value={calcMetal}
                  onChange={(e) => setCalcMetal(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D4C8B4] rounded-md text-[#1C1917]"
                >
                  <option value="gold22k">22K Gold (916)</option>
                  <option value="gold24k">24K Gold (999)</option>
                  <option value="gold18k">18K Gold (750)</option>
                  <option value="silver925">925 Sterling Silver</option>
                  <option value="silver999">999 Pure Silver</option>
                </select>
              </div>

              <div>
                <label htmlFor="calc-grams" className="block text-[11px] font-semibold text-[#44403C] mb-1">
                  Weight (grams)
                </label>
                <input
                  id="calc-grams"
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={calcGrams}
                  onChange={(e) => setCalcGrams(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D4C8B4] rounded-md text-[#1C1917] tabular-nums"
                />
              </div>
            </div>

            <div className="p-4 bg-[#FFFFFF] border border-[#E5DDD0] rounded-md flex items-center justify-between">
              <div>
                <div className="text-[11px] text-[#6B635B] uppercase tracking-wider font-semibold">
                  Approximate Metal Value
                </div>
                <div className="text-xs text-[#6B635B] mt-0.5">Metal value only — making charges &amp; 3% GST are extra</div>
              </div>
              <div className="text-xl font-bold text-[#7D1922] tabular-nums">
                {estimatedMetalValue !== null ? formatINR(Math.round(estimatedMetalValue)) : '—'}
              </div>
            </div>

            <details className="text-[11px] text-[#6B635B] leading-relaxed">
              <summary className="cursor-pointer font-semibold text-[#865F14]">
                How this estimate works
              </summary>
              <p className="mt-1.5">
                Rate per gram for the selected purity × weight in grams = approximate metal
                value{selectedRate !== null && parsedGrams > 0
                  ? ` (${formatINR(selectedRate)} × ${parsedGrams} g)`
                  : ''}
                . Making charges, stone cost and GST are added in the showroom bill. This is
                not a quotation.
              </p>
            </details>
          </div>

          <p className="text-[11px] text-[#6B635B] leading-relaxed border-t border-[#E5DDD0] pt-3">
            Indicative showroom reference only. The final invoice reflects exact net weight, agreed making charges and 3% GST at the time of billing.
          </p>
        </div>
      </div>
    </div>
  );
};
