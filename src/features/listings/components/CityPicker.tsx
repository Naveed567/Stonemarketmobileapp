import { useMemo, useState } from 'react';
import { Pressable } from 'react-native';

import { makeStyles } from '@/theme';
import { Icon, PickerSheet, Text } from '@/ui';

import { useListingCities } from '../api';
import { useCityStore } from '../city-store';

const ALL = '__all__';

/** Header pill showing the city filter; opens a picker of the cities that have live listings. */
export function CityPicker() {
  const s = useStyles();
  const [open, setOpen] = useState(false);
  const city = useCityStore((state) => state.city);
  const setCity = useCityStore((state) => state.setCity);
  const cities = useListingCities();

  const options = useMemo(() => {
    const names = new Set(cities.data ?? []);
    if (city) names.add(city); // keep the remembered city selectable even if it has no stock right now
    return [{ value: ALL, label: 'All cities' }, ...[...names].sort((a, b) => a.localeCompare(b)).map((name) => ({ value: name, label: name }))];
  }, [cities.data, city]);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`City: ${city ?? 'all cities'}. Change`}
        onPress={() => setOpen(true)}
        hitSlop={4}
        style={({ pressed }) => [s.pill, pressed && s.pressed]}
      >
        <Icon name="location" size={15} color="brand" />
        <Text variant="label" numberOfLines={1} style={s.label}>
          {city ?? 'All cities'}
        </Text>
        <Icon name="chevron-down" size={14} color="muted" />
      </Pressable>
      <PickerSheet
        visible={open}
        title="Show listings in"
        options={options}
        value={city ?? ALL}
        onClose={() => setOpen(false)}
        onChange={(value) => {
          setOpen(false);
          setCity(value === ALL ? null : value);
        }}
      />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  pill: {
    height: 40,
    maxWidth: 190,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radii.pill,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  label: { flexShrink: 1 },
}));
