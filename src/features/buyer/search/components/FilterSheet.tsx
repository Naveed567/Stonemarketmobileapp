import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { APPLICATIONS, APPLICATION_LABELS, ALL_PRICE_UNITS, ALL_PRICE_UNIT_LABELS, STONE_CATEGORIES, STONE_CATEGORY_LABELS, STONE_FINISHES } from '@shared/listing-schema';
import { STONE_COLOURS, STONE_COLOUR_LABELS } from '@shared/stone-schema';

import { useListingCount, useLiveProductTypes } from '@/features/listings/api';
import { makeStyles } from '@/theme';
import { Button, Chip, Input, Select, Sheet, Text, type SelectOption } from '@/ui';

import { useDebounced } from '../hooks';
import {
  SORTS,
  SORT_LABELS,
  formOptions,
  formOrType,
  hasFilters,
  showLabel,
  stoneQuery,
  titleCase,
  withFilter,
  withFormOrType,
  type FilterKey,
  type SearchState,
  type Sort,
} from '../search-model';

const ANY = '';
const ALL_CITIES = '__all__';
const withAny = (label: string, options: readonly SelectOption[]): SelectOption[] => [{ value: ANY, label }, ...options];

const CATEGORY_OPTIONS = withAny(
  'Any category',
  STONE_CATEGORIES.map((c) => ({ value: c as string, label: STONE_CATEGORY_LABELS[c] ?? titleCase(c) })),
);
const FINISH_OPTIONS = withAny(
  'Any finish',
  STONE_FINISHES.map((f) => ({ value: f as string, label: titleCase(f) })),
);
const USE_OPTIONS = withAny(
  'Any use',
  APPLICATIONS.map((a) => ({ value: a as string, label: APPLICATION_LABELS[a] })),
);
const SORT_OPTIONS: SelectOption<Sort>[] = SORTS.map((value) => ({ value, label: SORT_LABELS[value] }));
const COLOUR_OPTIONS = STONE_COLOURS.map((c) => ({ value: c as string, label: STONE_COLOUR_LABELS[c] }));
const UNIT_OPTIONS = ALL_PRICE_UNITS.map((u) => ({ value: u as string, label: titleCase(ALL_PRICE_UNIT_LABELS[u]) }));

function ChoiceRow({ label, value, options, onChange }: { label: string; value: string; options: readonly { value: string; label: string }[]; onChange: (value: string) => void }) {
  const s = useStyles();
  return (
    <View style={s.group} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text variant="label">{label}</Text>
      <View style={s.wrap}>
        <Chip label="Any" selected={!value} onPress={() => onChange(ANY)} />
        {options.map((option) => (
          <Chip key={option.value} label={option.label} selected={option.value === value} onPress={() => onChange(option.value === value ? ANY : option.value)} />
        ))}
      </View>
    </View>
  );
}

export interface FilterSheetProps {
  /** The applied search (filters are edited on a copy). */
  state: SearchState;
  /** The city the search runs in right now ('' = everywhere). */
  city: string;
  cities: readonly string[];
  onClose: () => void;
  /** "Show N listings": the draft becomes the search. `city` null = all cities. */
  onApply: (draft: SearchState, city: string | null) => void;
}

/**
 * Every filter of the web's search panel, in a bottom sheet: city, sort, use,
 * category, form / product type, colour, finish, price range and unit.
 * Nothing applies until "Show N listings" — the count is a live query for the
 * draft. Mount it only while open (the draft starts from the applied search).
 */
export function FilterSheet({ state, city, cities, onClose, onApply }: FilterSheetProps) {
  const s = useStyles();
  const [draft, setDraft] = useState<SearchState>(state);
  const [draftCity, setDraftCity] = useState<string>(city);
  const liveTypes = useLiveProductTypes().data;

  const set = (key: FilterKey, value: string) => setDraft((d) => withFilter(d, key, value));
  // Price boxes hold what is typed (digits only); the model validates on the way out.
  const setPrice = (key: 'minPrice' | 'maxPrice', value: string) => setDraft((d) => withFilter(d, key, value.replace(/[^\d]/g, '').slice(0, 9)));

  const query = useMemo(() => stoneQuery({ ...draft, city: draftCity || 'all' }, null), [draft, draftCity]);
  const settled = useDebounced(query, 300);
  const count = useListingCount(settled);
  const waiting = settled !== query || count.isFetching;

  const cityOptions = useMemo(() => {
    const names = new Set(cities);
    if (draftCity) names.add(draftCity);
    return [{ value: ALL_CITIES, label: 'All cities' }, ...[...names].sort((a, b) => a.localeCompare(b)).map((name) => ({ value: name, label: name }))];
  }, [cities, draftCity]);
  const forms = useMemo(() => formOptions(liveTypes, draft.type), [liveTypes, draft.type]);
  const dirty = hasFilters(draft) || !!draftCity || !!draft.sort;

  return (
    <Sheet
      visible
      onClose={onClose}
      title="Filters"
      footer={
        <View style={s.footer}>
          <Button
            label="Clear all"
            variant="ghost"
            fullWidth={false}
            disabled={!dirty}
            accessibilityLabel="Clear all filters"
            onPress={() => {
              setDraft((d) => ({ q: d.q, scope: d.scope }));
              setDraftCity('');
            }}
            style={s.clear}
          />
          <Button label={count.isError && !waiting ? 'Show listings' : showLabel(count.data, waiting)} onPress={() => onApply(draft, draftCity || null)} style={s.apply} />
        </View>
      }
    >
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
        <Select label="City" title="Show listings in" value={draftCity || ALL_CITIES} options={cityOptions} onChange={(v) => setDraftCity(v === ALL_CITIES ? '' : v)} icon="location-outline" searchable />
        <Select label="Sort" value={draft.sort ?? 'relevance'} options={SORT_OPTIONS} onChange={(v) => setDraft((d) => ({ ...d, sort: v === 'relevance' ? undefined : v }))} searchable={false} />
        <Select label="Category" value={draft.category ?? ANY} options={CATEGORY_OPTIONS} onChange={(v) => set('category', v)} />
        <ChoiceRow label="Form" value={formOrType(draft)} options={forms} onChange={(v) => setDraft((d) => withFormOrType(d, v))} />
        <ChoiceRow label="Colour" value={draft.colour ?? ANY} options={COLOUR_OPTIONS} onChange={(v) => set('colour', v)} />
        <Select label="Finish" value={draft.finish ?? ANY} options={FINISH_OPTIONS} onChange={(v) => set('finish', v)} />
        <Select label="Use / application" value={draft.application ?? ANY} options={USE_OPTIONS} onChange={(v) => set('application', v)} />
        <View style={s.prices}>
          <Input label="Min price (Rs)" placeholder="0" keyboardType="number-pad" inputMode="numeric" value={draft.minPrice ?? ''} onChangeText={(v) => setPrice('minPrice', v)} containerStyle={s.price} maxLength={9} />
          <Input label="Max price (Rs)" placeholder="Any" keyboardType="number-pad" inputMode="numeric" value={draft.maxPrice ?? ''} onChangeText={(v) => setPrice('maxPrice', v)} containerStyle={s.price} maxLength={9} />
        </View>
        <ChoiceRow label="Price unit" value={draft.priceUnit ?? ANY} options={UNIT_OPTIONS} onChange={(v) => set('priceUnit', v)} />
      </ScrollView>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.lg, paddingBottom: t.spacing.lg },
  group: { gap: t.spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  prices: { flexDirection: 'row', gap: t.spacing.md },
  price: { flex: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  clear: { paddingHorizontal: t.spacing.sm },
  apply: { flex: 1 },
}));
