import { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';

import { SUPPLY_STOCK_LABELS, SUPPLY_STOCK_STATUSES, type SupplyStockStatus } from '@shared/supplies-schema';

import { makeStyles } from '@/theme';
import { Button, Select, Sheet, type SelectOption } from '@/ui';

import { ChoiceGroup } from '../../machinery/common/parts';
import { SUPPLY_SORTS, clearedSupplyFilters, supplyCountryName, type SupplyFilters, type SupplySort } from '../model';
import type { SupplySitemap } from '../types';

export interface SupplyFilterSheetProps {
  visible: boolean;
  filters: SupplyFilters;
  /** Brand, city and seller-country choices come from the live facets. */
  sitemap: SupplySitemap | undefined;
  onApply: (filters: SupplyFilters) => void;
  onClose: () => void;
}

/**
 * The site's supplies filters: Brand · City (Pakistani sellers) · Seller
 * country · Stock · Sort. The category / group is the page, never a field here.
 */
export function SupplyFilterSheet({ visible, filters, sitemap, onApply, onClose }: SupplyFilterSheetProps) {
  // Remounted on every open so the fields start from the applied filters.
  return visible ? <Fields filters={filters} sitemap={sitemap} onApply={onApply} onClose={onClose} /> : null;
}

/** A chosen value that is no longer among the facets stays selectable. */
const withCurrent = (options: SelectOption[], current: string, label: string = current): SelectOption[] =>
  current && !options.some((o) => o.value === current) ? [...options, { value: current, label }] : options;

function Fields({ filters, sitemap, onApply, onClose }: Omit<SupplyFilterSheetProps, 'visible'>) {
  const s = useStyles();
  const [brand, setBrand] = useState(filters.brand ?? '');
  const [city, setCity] = useState(filters.city ?? '');
  const [country, setCountry] = useState(filters.country ?? '');
  const [stock, setStock] = useState<SupplyStockStatus | null>(filters.stock ?? null);
  const [sort, setSort] = useState<SupplySort | null>(filters.sort ?? null);

  const brands = useMemo(
    () => withCurrent([{ value: '', label: 'All brands' }, ...(sitemap?.brands ?? []).map((b) => ({ value: b.brand, label: b.brand, description: `${b.count} item${b.count === 1 ? '' : 's'}` }))], filters.brand ?? ''),
    [sitemap, filters.brand],
  );
  const cities = useMemo(
    () => withCurrent([{ value: '', label: 'All cities' }, ...(sitemap?.cities ?? []).map((c) => ({ value: c.city, label: c.city, description: `${c.count} item${c.count === 1 ? '' : 's'}` }))], filters.city ?? ''),
    [sitemap, filters.city],
  );
  const countries = useMemo(
    () =>
      withCurrent(
        [{ value: '', label: 'Any seller country' }, ...(sitemap?.countries ?? []).map((c) => ({ value: c.country, label: supplyCountryName(c.country), description: `${c.count} item${c.count === 1 ? '' : 's'}` }))],
        filters.country ?? '',
        supplyCountryName(filters.country),
      ),
    [sitemap, filters.country],
  );

  const apply = () => {
    const next: SupplyFilters = clearedSupplyFilters(filters);
    if (filters.q?.trim()) next.q = filters.q.trim();
    if (brand) next.brand = brand;
    if (city) next.city = city;
    if (country) next.country = country;
    if (stock) next.stock = stock;
    if (sort) next.sort = sort;
    onApply(next);
    onClose();
  };
  const clear = () => {
    onApply({ ...clearedSupplyFilters(filters), ...(filters.q?.trim() ? { q: filters.q.trim() } : {}) });
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Filter supplies"
      footer={
        <>
          <Button label="Show supplies" onPress={apply} />
          <Button label="Clear filters" variant="ghost" onPress={clear} />
        </>
      }
    >
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.body}>
        <ChoiceGroup label="Stock" anyLabel="In stock or on order" options={SUPPLY_STOCK_STATUSES.map((v) => ({ value: v, label: SUPPLY_STOCK_LABELS[v] }))} value={stock} onChange={setStock} />
        <ChoiceGroup label="Sort" anyLabel="Best match" options={SUPPLY_SORTS} value={sort} onChange={setSort} />
        {brands.length > 1 ? <Select label="Brand" value={brand} options={brands} onChange={setBrand} icon="pricetag-outline" /> : null}
        {cities.length > 1 ? <Select label="City" value={city} options={cities} onChange={setCity} icon="location-outline" hint="Sellers in Pakistan" /> : null}
        {countries.length > 2 ? <Select label="Seller country" value={country} options={countries} onChange={setCountry} icon="globe-outline" /> : null}
      </ScrollView>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  body: { gap: t.spacing.xl, paddingBottom: t.spacing.sm },
}));
