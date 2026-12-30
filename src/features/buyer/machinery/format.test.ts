import {
  isInternational,
  machineryConditionLine,
  machineryKind,
  machineryPlace,
  machineryPrice,
  machineryPriceOnRequest,
  machinerySellerLabel,
  machineryShareText,
  machinerySpecs,
  machineryWhatsAppText,
} from './format';
import type { PublicMachinery } from './types';

const machine = (over: Partial<PublicMachinery> = {}): PublicMachinery => ({
  id: '6b07c9a32735c13fd02ccbd3',
  refNumber: 'MC-1004',
  title: 'Used bridge saw 3.2 m',
  category: 'cutting',
  make: 'Pedrini',
  model: 'M940',
  year: 2019,
  condition: 'used',
  hoursRun: 4200,
  maxCutWidthInch: 126,
  powerKw: 15,
  includesParts: true,
  location: 'Lahore(Ferozepur Road)',
  description: null,
  priceAmount: 4200000,
  currency: 'PKR',
  machineType: 'bridge_saw',
  sellerCountry: 'PK',
  shippingNote: null,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  coverUrl: null,
  path: '/machinery/used-bridge-saw-32-m-cutting-6b07c9a32735c13fd02ccbd3',
  media: [],
  ...over,
});

describe('machinery texts', () => {
  it('prices in the listing currency, never converted', () => {
    expect(machineryPrice(machine())).toBe('Rs 4,200,000');
    expect(machineryPrice(machine({ priceAmount: 42000, currency: 'USD' }))).toBe('US$ 42,000');
    expect(machineryPrice(machine({ priceAmount: null }))).toBe('Price on inquiry');
    expect(machineryPriceOnRequest(machine({ priceAmount: null }))).toBe(true);
    expect(machineryPriceOnRequest(machine())).toBe(false);
  });

  it('describes kind and condition', () => {
    expect(machineryKind(machine())).toBe('Bridge saw');
    expect(machineryKind(machine({ machineType: null }))).toBe('Cutting machines');
    expect(machineryConditionLine(machine())).toBe('Used · 2019 · 4,200 hrs');
    expect(machineryConditionLine(machine({ condition: 'new', hoursRun: 10 }))).toBe('New · 2019');
    expect(machineryConditionLine(machine({ year: null, hoursRun: null }))).toBe('Used');
  });

  it('shows the place and never the seller', () => {
    expect(machineryPlace(machine())).toBe('Lahore(Ferozepur Road) 🇵🇰');
    const abroad = machine({ location: 'Izmir', sellerCountry: 'TR', seller: { businessName: 'Acme Makina', city: 'Izmir', country: 'TR' } });
    expect(isInternational(abroad)).toBe(true);
    expect(isInternational(machine())).toBe(false);
    expect(machineryPlace(abroad)).toBe('Izmir 🇹🇷 Turkey');
    expect(machinerySellerLabel(machine())).toBe('Verified seller — Lahore');
    expect(machinerySellerLabel(abroad)).toBe('Verified seller — Izmir, Turkey');
    expect(JSON.stringify([machinerySpecs(abroad), machinerySellerLabel(abroad), machineryPlace(abroad)])).not.toContain('Acme');
  });

  it('lists the specs in the site order', () => {
    const rows = machinerySpecs(machine({ shippingNote: 'Crated, FOB Karachi' }));
    expect(rows.map((r) => r[0])).toEqual(['Type', 'Brand / model', 'Condition', 'Year', 'Hours run', 'Power / capacity', 'Parts included', 'Location', 'Shipping note', 'Price', 'Ref']);
    const get = (k: string) => rows.find((r) => r[0] === k)?.[1];
    expect(get('Brand / model')).toBe('Pedrini M940');
    expect(get('Hours run')).toBe('4,200');
    expect(get('Power / capacity')).toBe('15 kW · 126 inch cut');
    expect(get('Parts included')).toBe('Yes');
    expect(get('Shipping note')).toBe('Crated, FOB Karachi');
    const bare = machinerySpecs(machine({ make: null, model: null, powerKw: null, maxCutWidthInch: null, includesParts: false, hoursRun: null }));
    expect(bare.filter((r) => r[1] === null).map((r) => r[0])).toEqual(['Brand / model', 'Hours run', 'Power / capacity', 'Parts included', 'Shipping note']);
  });

  it('words the share and WhatsApp lines', () => {
    expect(machineryShareText(machine(), 'https://stonemarket.pk/machinery/x')).toBe('Used bridge saw 3.2 m — Rs 4,200,000\nhttps://stonemarket.pk/machinery/x?utm_source=app_share');
    expect(machineryWhatsAppText(machine())).toContain('Used bridge saw 3.2 m (MC-1004)');
  });
});
