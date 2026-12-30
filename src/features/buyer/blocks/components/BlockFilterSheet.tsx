import { useState } from 'react';
import { ScrollView } from 'react-native';

import { BLOCK_GRADES, BLOCK_GRADE_LABELS, BLOCK_ORIGINS, BLOCK_ORIGIN_LABELS, BLOCK_STONE_TYPES, BLOCK_STONE_TYPE_LABELS, BLOCK_TERMS_LABELS, BLOCK_TERMS_OPTIONS } from '@shared/blocks-schema';

import { ChoiceGroup } from '@/features/buyer/machinery/common/parts';
import { makeStyles } from '@/theme';
import { Button, Sheet } from '@/ui';

import { blockCityOptions, blockCountryOptions, type BlockFilters } from '../model';
import type { BlockSitemap } from '../types';

export interface BlockFilterSheetProps {
  visible: boolean;
  filters: BlockFilters;
  /** Live facets (`GET /api/blocks/sitemap`) — countries abroad and cities with lots, origin counts. */
  sitemap: BlockSitemap | undefined;
  onApply: (filters: BlockFilters) => void;
  onClose: () => void;
}

/**
 * The site's block filters: origin on two levels (Pakistan / Outside Pakistan,
 * then the country — only countries with live lots), the location the blocks
 * sit in, stone type, grade, price terms.
 */
export function BlockFilterSheet({ visible, filters, sitemap, onApply, onClose }: BlockFilterSheetProps) {
  // Remounted on every open so the choices start from the applied filters.
  return visible ? <Fields filters={filters} sitemap={sitemap} onApply={onApply} onClose={onClose} /> : null;
}

function Fields({ filters, sitemap, onApply, onClose }: Omit<BlockFilterSheetProps, 'visible'>) {
  const s = useStyles();
  const [origin, setOrigin] = useState(filters.origin ?? null);
  const [country, setCountry] = useState<string | null>(filters.country ?? null);
  const [city, setCity] = useState<string | null>(filters.city ?? null);
  const [stoneType, setStoneType] = useState(filters.stoneType ?? null);
  const [grade, setGrade] = useState(filters.grade ?? null);
  const [terms, setTerms] = useState(filters.terms ?? null);

  const countries = blockCountryOptions(sitemap);
  const cities = blockCityOptions(sitemap);
  // A city picked from a link stays selectable even when the facet no longer lists it.
  const cityOptions = city && !cities.some((c) => c.value === city) ? [{ value: city, label: city, count: undefined }, ...cities] : cities;
  const groups = sitemap?.originGroups;

  const apply = () => {
    const next: BlockFilters = {};
    if (filters.q?.trim()) next.q = filters.q.trim();
    if (origin) next.origin = origin;
    if (country && origin !== 'pk') {
      next.country = country;
      next.origin = 'abroad';
    }
    if (city) next.city = city;
    if (stoneType) next.stoneType = stoneType;
    if (grade) next.grade = grade;
    if (terms) next.terms = terms;
    onApply(next);
    onClose();
  };
  const clear = () => {
    onApply(filters.q?.trim() ? { q: filters.q.trim() } : {});
    onClose();
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Filter block lots"
      footer={
        <>
          <Button label="Show lots" onPress={apply} />
          <Button label="Clear filters" variant="ghost" onPress={clear} />
        </>
      }
    >
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.body}>
        <ChoiceGroup
          label="Origin"
          anyLabel="Any origin"
          options={BLOCK_ORIGINS.map((o) => ({ value: o, label: BLOCK_ORIGIN_LABELS[o], count: groups?.[o] }))}
          value={origin}
          onChange={(next) => {
            setOrigin(next);
            if (next === 'pk') setCountry(null);
          }}
        />
        {origin !== 'pk' && countries.length ? <ChoiceGroup label="Country" anyLabel="Any country" options={countries} value={country} onChange={setCountry} /> : null}
        {cityOptions.length ? <ChoiceGroup label="Location" anyLabel="Any location" options={cityOptions} value={city} onChange={setCity} /> : null}
        <ChoiceGroup label="Stone type" anyLabel="Any stone type" options={BLOCK_STONE_TYPES.map((t) => ({ value: t, label: BLOCK_STONE_TYPE_LABELS[t] }))} value={stoneType} onChange={setStoneType} />
        <ChoiceGroup label="Grade" anyLabel="Any grade" options={BLOCK_GRADES.map((g) => ({ value: g, label: BLOCK_GRADE_LABELS[g] }))} value={grade} onChange={setGrade} />
        <ChoiceGroup label="Price terms" anyLabel="EXW or FOB" options={BLOCK_TERMS_OPTIONS.map((t) => ({ value: t, label: BLOCK_TERMS_LABELS[t] }))} value={terms} onChange={setTerms} />
      </ScrollView>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  body: { gap: t.spacing.xl, paddingBottom: t.spacing.sm },
}));
