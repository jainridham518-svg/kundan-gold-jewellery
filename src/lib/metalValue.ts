import { useEffect, useState } from 'react';
import { apiUrl } from './api.ts';

/**
 * Approximate price shown on the storefront is the metal value only:
 * live showroom rate for the product's purity multiplied by its weight.
 * Making charges and GST are deliberately excluded, so this is labelled
 * "approx" everywhere and never replaces the showroom's final quotation.
 */

export interface MetalRates {
  gold24k: number;
  silver999: number;
}

let cachedRates: MetalRates | null = null;
let inFlight: Promise<MetalRates | null> | null = null;

export function loadShowroomRates(): Promise<MetalRates | null> {
  if (cachedRates) return Promise.resolve(cachedRates);
  if (inFlight) return inFlight;

  inFlight = fetch(apiUrl('/api/rates'))
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const gold24k = Number(data?.rates?.gold?.k24?.buyPerGram);
      const silver999 = Number(data?.rates?.silver?.fine999?.buyPerGram);
      if (!Number.isFinite(gold24k) || !Number.isFinite(silver999) || gold24k <= 0 || silver999 <= 0) {
        return null;
      }
      cachedRates = { gold24k, silver999 };
      return cachedRates;
    })
    .catch(() => null)
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

export function useShowroomRates(): MetalRates | null {
  const [rates, setRates] = useState<MetalRates | null>(cachedRates);

  useEffect(() => {
    if (rates) return;
    let active = true;
    loadShowroomRates().then((loaded) => {
      if (active && loaded) setRates(loaded);
    });
    return () => {
      active = false;
    };
  }, [rates]);

  return rates;
}

export function gramRateFor(metal: string, purity: string, rates: MetalRates): number {
  if (metal === 'Gold') {
    if (purity === '24K') return rates.gold24k;
    if (purity === '18K') return (rates.gold24k * 18) / 24;
    return (rates.gold24k * 22) / 24;
  }
  if (metal === 'Silver') {
    return purity === '925' ? rates.silver999 * 0.925 : rates.silver999;
  }
  return 0;
}

export function approxMetalValue(
  weightInGrams: number,
  metal: string,
  purity: string,
  rates: MetalRates | null
): number | null {
  if (!rates || !weightInGrams || weightInGrams <= 0) return null;
  const perGram = gramRateFor(metal, purity, rates);
  if (!perGram) return null;
  return Math.round(perGram * weightInGrams);
}

export function formatRupees(amount: number): string {
  return `\u20B9${amount.toLocaleString('en-IN')}`;
}
