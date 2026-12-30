import { useState } from 'react';
import { View } from 'react-native';

import { makeStyles } from '@/theme';
import { Button, Input, Sheet } from '@/ui';

import { normalizePriceRange, priceFromText } from '../model';

export interface PriceFilterSheetProps {
  visible: boolean;
  minPrice: number | null;
  maxPrice: number | null;
  onApply: (range: { minPrice: number | null; maxPrice: number | null }) => void;
  onClose: () => void;
}

/** Price per piece, from – to (the site's "Min Rs" / "Max Rs"). Opened from the price chip. */
export function PriceFilterSheet({ visible, minPrice, maxPrice, onApply, onClose }: PriceFilterSheetProps) {
  // Remounted on every open so the fields start from the applied values.
  return visible ? <Fields minPrice={minPrice} maxPrice={maxPrice} onApply={onApply} onClose={onClose} /> : null;
}

function Fields({ minPrice, maxPrice, onApply, onClose }: Omit<PriceFilterSheetProps, 'visible'>) {
  const s = useStyles();
  const [min, setMin] = useState(minPrice ? String(minPrice) : '');
  const [max, setMax] = useState(maxPrice ? String(maxPrice) : '');
  const digits = (text: string) => text.replace(/[^\d]/g, '').slice(0, 9);
  const apply = (range: { minPrice: number | null; maxPrice: number | null }) => {
    onApply(range);
    onClose();
  };
  return (
    <Sheet
      visible
      onClose={onClose}
      title="Price per piece"
      description="Pieces priced on inquiry are left out while a price range is set."
      footer={
        <>
          <Button label="Show pieces" onPress={() => apply(normalizePriceRange(priceFromText(min), priceFromText(max)))} />
          <Button label="Clear price" variant="ghost" onPress={() => apply({ minPrice: null, maxPrice: null })} />
        </>
      }
    >
      <View style={s.row}>
        <Input label="From (Rs)" value={min} onChangeText={(v) => setMin(digits(v))} keyboardType="number-pad" inputMode="numeric" placeholder="Any" containerStyle={s.field} />
        <Input label="To (Rs)" value={max} onChangeText={(v) => setMax(digits(v))} keyboardType="number-pad" inputMode="numeric" placeholder="Any" containerStyle={s.field} />
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', gap: t.spacing.md, paddingBottom: t.spacing.sm },
  field: { flex: 1 },
}));
