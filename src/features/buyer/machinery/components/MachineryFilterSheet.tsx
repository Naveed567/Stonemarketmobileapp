import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { MACHINERY_CONDITIONS, MACHINERY_CURRENCIES, type MachineryCategory, type MachineryCurrency } from '@shared/machinery-schema';

import { makeStyles } from '@/theme';
import { Button, Input, Sheet, Text } from '@/ui';

import { ChoiceGroup } from '../common/parts';
import { positiveInt } from '../common/slug';
import { CONDITION_LABELS, ORIGIN_LABELS, machineryTypeOptions, type MachineryFilters, type MachineryOrigin } from '../filters';

export interface MachineryFilterSheetProps {
  visible: boolean;
  filters: MachineryFilters;
  /** A category page offers that category's machine types only. */
  category?: MachineryCategory | null;
  onApply: (filters: MachineryFilters) => void;
  onClose: () => void;
}

/**
 * The site's machinery filters: Type · Condition · Seller location (Pakistan /
 * International) · Price, where a price range works inside ONE currency.
 */
export function MachineryFilterSheet({ visible, filters, category, onApply, onClose }: MachineryFilterSheetProps) {
  // Remounted on every open so the fields start from the applied filters.
  return visible ? <Fields filters={filters} category={category} onApply={onApply} onClose={onClose} /> : null;
}

const PRICE_MAX = 2_000_000_000;
const digits = (text: string) => text.replace(/[^\d]/g, '').slice(0, 10);

function Fields({ filters, category, onApply, onClose }: Omit<MachineryFilterSheetProps, 'visible'>) {
  const s = useStyles();
  const [type, setType] = useState<string | null>(filters.type ?? null);
  const [condition, setCondition] = useState(filters.condition ?? null);
  const [origin, setOrigin] = useState<MachineryOrigin | null>(filters.origin ?? null);
  const [currency, setCurrency] = useState<MachineryCurrency>(filters.currency ?? 'PKR');
  const [min, setMin] = useState(filters.minPrice ? String(filters.minPrice) : '');
  const [max, setMax] = useState(filters.maxPrice ? String(filters.maxPrice) : '');

  const apply = () => {
    let minPrice = positiveInt(min, PRICE_MAX);
    let maxPrice = positiveInt(max, PRICE_MAX);
    // A min above the max is a typing slip — swap them rather than show an empty feed.
    if (minPrice && maxPrice && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
    const next: MachineryFilters = {};
    if (filters.q?.trim()) next.q = filters.q.trim();
    if (type) next.type = type;
    if (condition) next.condition = condition;
    if (origin) next.origin = origin;
    if (minPrice) next.minPrice = minPrice;
    if (maxPrice) next.maxPrice = maxPrice;
    if (minPrice || maxPrice) next.currency = currency;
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
      title="Filter machines"
      footer={
        <>
          <Button label="Show machines" onPress={apply} />
          <Button label="Clear filters" variant="ghost" onPress={clear} />
        </>
      }
    >
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.body}>
        <ChoiceGroup label="Condition" anyLabel="New or used" options={MACHINERY_CONDITIONS.map((c) => ({ value: c, label: CONDITION_LABELS[c] }))} value={condition} onChange={setCondition} />
        <ChoiceGroup
          label="Seller location"
          anyLabel="Anywhere"
          options={(['pk', 'international'] as const).map((o) => ({ value: o, label: ORIGIN_LABELS[o] }))}
          value={origin}
          onChange={setOrigin}
        />
        <ChoiceGroup label="Machine type" anyLabel="Any type" options={machineryTypeOptions(category, type).map((t) => ({ value: t.slug, label: t.label }))} value={type} onChange={setType} />
        <View style={s.group}>
          <ChoiceGroup label="Price" options={MACHINERY_CURRENCIES.map((c) => ({ value: c, label: `Price in ${c}` }))} value={currency} onChange={(c) => setCurrency(c ?? 'PKR')} />
          <View style={s.row}>
            <Input label="From" value={min} onChangeText={(v) => setMin(digits(v))} keyboardType="number-pad" inputMode="numeric" placeholder="Any" containerStyle={s.field} />
            <Input label="To" value={max} onChangeText={(v) => setMax(digits(v))} keyboardType="number-pad" inputMode="numeric" placeholder="Any" containerStyle={s.field} />
          </View>
          <Text variant="caption">A price range looks inside one currency — prices are never converted. Machines priced on inquiry are left out while a range is set.</Text>
        </View>
      </ScrollView>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  body: { gap: t.spacing.xl, paddingBottom: t.spacing.sm },
  group: { gap: t.spacing.md },
  row: { flexDirection: 'row', gap: t.spacing.md },
  field: { flex: 1 },
}));
