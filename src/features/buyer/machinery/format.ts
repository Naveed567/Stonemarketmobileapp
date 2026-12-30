/** Machinery texts — the buyer site's wording, prices through the shared formatter only. Pure — tested in format.test.ts. */
import { MACHINERY_CATEGORY_LABELS, formatMachineryPrice, machineTypeLabel } from '@shared/machinery-schema';
import { countryName, flagEmoji } from '@shared/seller-schema';

import type { PublicMachinery } from './types';

/** "Rs 1,200,000" / "US$ 42,000" / "Price on inquiry" — the listing's OWN currency, never converted. */
export const machineryPrice = (m: Pick<PublicMachinery, 'priceAmount' | 'currency'>): string => formatMachineryPrice(m.priceAmount, m.currency);

export const machineryPriceOnRequest = (m: Pick<PublicMachinery, 'priceAmount'>): boolean => !m.priceAmount;

/** The machine type, else its category ("Bridge saw" / "Cutting machines"). */
export const machineryKind = (m: Pick<PublicMachinery, 'machineType' | 'category'>): string => machineTypeLabel(m.machineType) ?? MACHINERY_CATEGORY_LABELS[m.category] ?? 'Machine';

/** "Used · 2019 · 4,200 hrs" (hours only for a used machine). */
export const machineryConditionLine = (m: Pick<PublicMachinery, 'condition' | 'year' | 'hoursRun'>): string =>
  [m.condition === 'new' ? 'New' : 'Used', m.year ? String(m.year) : null, m.condition === 'used' && m.hoursRun != null ? `${m.hoursRun.toLocaleString('en-US')} hrs` : null].filter(Boolean).join(' · ');

export const isInternational = (m: Pick<PublicMachinery, 'sellerCountry'>): boolean => (m.sellerCountry || 'PK').toUpperCase() !== 'PK';

/** "Lahore 🇵🇰" on a card; the country is named for a machine abroad ("Izmir 🇹🇷 Turkey"). */
export const machineryPlace = (m: Pick<PublicMachinery, 'location' | 'sellerCountry'>): string => {
  const country = (m.sellerCountry || 'PK').toUpperCase();
  return [m.location, flagEmoji(country), country !== 'PK' ? countryName(country) : null].filter(Boolean).join(' ');
};

/** "Verified seller — Lahore" (the city; city + country for a seller abroad). Never a name. */
export const machinerySellerLabel = (m: Pick<PublicMachinery, 'location' | 'sellerCountry'>): string => {
  const country = (m.sellerCountry || 'PK').toUpperCase();
  const city = String(m.location ?? '').split('(')[0]?.trim() ?? '';
  return `Verified seller — ${country !== 'PK' ? [city, countryName(country)].filter(Boolean).join(', ') : city || 'Pakistan'}`;
};

/** The spec sheet, in the site's order. Empty rows are skipped by `SpecTable`. */
export const machinerySpecs = (m: PublicMachinery): [string, string | number | null][] => [
  ['Type', machineryKind(m)],
  ['Brand / model', [m.make, m.model].filter(Boolean).join(' ') || null],
  ['Condition', m.condition === 'new' ? 'New' : 'Used'],
  ['Year', m.year ?? null],
  ['Hours run', m.hoursRun != null ? m.hoursRun.toLocaleString('en-US') : null],
  ['Power / capacity', [m.powerKw ? `${m.powerKw} kW` : null, m.maxCutWidthInch ? `${m.maxCutWidthInch} inch cut` : null].filter(Boolean).join(' · ') || null],
  ['Parts included', m.includesParts ? 'Yes' : null],
  ['Location', machineryPlace(m)],
  ['Shipping note', m.shippingNote ?? null],
  ['Price', machineryPrice(m)],
  ['Ref', m.refNumber ?? null],
];

export const machineryShareText = (m: Pick<PublicMachinery, 'title' | 'priceAmount' | 'currency'>, url: string): string => `${m.title} — ${machineryPrice(m)}\n${url}?utm_source=app_share`;

export const machineryWhatsAppText = (m: Pick<PublicMachinery, 'title' | 'refNumber'>): string =>
  `Assalam o alaikum, I am interested in this machine on StoneMarket: ${m.title}${m.refNumber ? ` (${m.refNumber})` : ''}.`;
