import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { makeStyles } from '@/theme';

import { Field } from './Field';
import { Icon, type IconName } from './Icon';
import { Input } from './Input';
import { Sheet } from './Sheet';
import { Text } from './Text';

export interface SelectOption<V extends string = string> {
  value: V;
  label: string;
  /** Second line in the picker. */
  description?: string;
}

export interface SelectProps<V extends string = string> {
  label?: string;
  /** Sheet title; defaults to the label. */
  title?: string;
  placeholder?: string;
  value: V | null;
  options: readonly SelectOption<V>[];
  onChange: (value: V) => void;
  hint?: string;
  error?: string | null;
  icon?: IconName;
  disabled?: boolean;
  /** Show a search box (default: when there are more than 8 options). */
  searchable?: boolean;
}

/** A field that opens a bottom-sheet picker. */
export function Select<V extends string = string>({
  label,
  title,
  placeholder = 'Select',
  value,
  options,
  onChange,
  hint,
  error,
  icon,
  disabled,
  searchable,
}: SelectProps<V>) {
  const s = useStyles();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value) ?? null;
  return (
    <Field label={label} hint={hint} error={error}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label ?? placeholder}${selected ? `, ${selected.label}` : ''}`}
        accessibilityHint="Opens a list of options"
        accessibilityState={{ disabled: !!disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [s.box, !!error && s.boxError, pressed && s.pressed, disabled && s.disabled]}
      >
        {icon ? <Icon name={icon} size={20} color="muted" /> : null}
        <Text variant="bodyStrong" color={selected ? 'ink' : 'subtle'} numberOfLines={1} style={s.value}>
          {selected?.label ?? placeholder}
        </Text>
        <Icon name="chevron-down" size={18} color="muted" />
      </Pressable>
      <PickerSheet
        visible={open}
        title={title ?? label ?? placeholder}
        options={options}
        value={value}
        searchable={searchable}
        onClose={() => setOpen(false)}
        onChange={(v) => {
          setOpen(false);
          onChange(v);
        }}
      />
    </Field>
  );
}

export interface PickerSheetProps<V extends string = string> {
  visible: boolean;
  title: string;
  options: readonly SelectOption<V>[];
  value: V | null;
  onChange: (value: V) => void;
  onClose: () => void;
  searchable?: boolean;
}

/** The picker on its own — for triggers that are not a form field (a chip, a header pill). */
export function PickerSheet<V extends string = string>({ visible, title, options, value, onChange, onClose, searchable }: PickerSheetProps<V>) {
  const s = useStyles();
  const [query, setQuery] = useState('');
  const showSearch = searchable ?? options.length > 8;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);
  return (
    <Sheet
      visible={visible}
      title={title}
      flush
      onClose={() => {
        setQuery('');
        onClose();
      }}
    >
      {showSearch ? (
        <Input
          placeholder="Search"
          icon="search"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
          containerStyle={s.search}
        />
      ) : null}
      <FlatList
        data={shown}
        keyExtractor={(o) => o.value}
        keyboardShouldPersistTaps="handled"
        style={s.list}
        ListEmptyComponent={
          <Text color="muted" align="center" style={s.empty}>
            Nothing matches “{query}”.
          </Text>
        }
        renderItem={({ item }) => {
          const active = item.value === value;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={item.label}
              onPress={() => {
                haptic('selection');
                setQuery('');
                onChange(item.value);
              }}
              style={({ pressed }) => [s.option, pressed && s.optionPressed]}
            >
              <View style={s.optionText}>
                <Text variant="bodyStrong" color={active ? 'brand' : 'ink'}>
                  {item.label}
                </Text>
                {item.description ? <Text variant="caption">{item.description}</Text> : null}
              </View>
              {active ? <Icon name="checkmark-circle" size={22} color="brand" /> : null}
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  box: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radii.md,
    borderWidth: 1,
    borderColor: t.colors.lineStrong,
    backgroundColor: t.colors.surface,
  },
  boxError: { borderColor: t.colors.danger },
  pressed: { backgroundColor: t.colors.surfaceAlt },
  disabled: { opacity: 0.5 },
  value: { flex: 1 },
  search: { paddingHorizontal: t.spacing.xl, paddingBottom: t.spacing.sm },
  list: { flexGrow: 0 },
  empty: { padding: t.spacing.xxl },
  option: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.xl,
    paddingVertical: t.spacing.sm + 2,
  },
  optionPressed: { backgroundColor: t.colors.surfaceAlt },
  optionText: { flex: 1, gap: 2 },
}));
