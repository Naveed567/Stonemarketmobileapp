import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { openWeb, webUrl } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { Button, Card, Chip, Icon, Text, type IconName } from '@/ui';

/** Horizontal chip row above a feed: a "Filters" chip first, then the quick choices. */
export function FilterBar({ activeCount, onOpen, onClear, children }: { activeCount: number; onOpen: () => void; onClear?: () => void; children?: ReactNode }) {
  const s = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.bar}>
      <Chip label="Filters" icon="options-outline" count={activeCount > 0 ? activeCount : undefined} selected={activeCount > 0} onPress={onOpen} />
      {children}
      {activeCount > 0 && onClear ? <Chip label="Clear" icon="close" onPress={onClear} /> : null}
    </ScrollView>
  );
}

export interface ChoiceOption<V extends string> {
  value: V;
  label: string;
  count?: number;
}

/** A titled, wrapping group of single-choice chips; tapping the selected one clears it. */
export function ChoiceGroup<V extends string>({ label, options, value, onChange, anyLabel }: { label: string; options: readonly ChoiceOption<V>[]; value: V | null | undefined; onChange: (value: V | null) => void; anyLabel?: string }) {
  const s = useStyles();
  return (
    <View style={s.group} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text variant="label">{label}</Text>
      <View style={s.wrap}>
        {anyLabel ? <Chip label={anyLabel} selected={!value} onPress={() => onChange(null)} /> : null}
        {options.map((o) => (
          <Chip key={o.value} label={o.label} count={o.count} selected={value === o.value} onPress={() => onChange(value === o.value ? null : o.value)} />
        ))}
      </View>
    </View>
  );
}

/** A tick box with a title and an optional second line (44-pt row). */
export function CheckRow({ checked, onChange, title, description }: { checked: boolean; onChange: (checked: boolean) => void; title: string; description?: string }) {
  const s = useStyles();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={title}
      onPress={() => {
        haptic('selection');
        onChange(!checked);
      }}
      style={({ pressed }) => [s.check, pressed && s.pressed]}
    >
      <Icon name={checked ? 'checkbox' : 'square-outline'} size={24} color={checked ? 'brand' : 'muted'} />
      <View style={s.flex}>
        <Text variant="bodyStrong">{title}</Text>
        {description ? <Text variant="caption">{description}</Text> : null}
      </View>
    </Pressable>
  );
}

/** "How buying … works here" — the numbered steps the site shows under every section feed. */
export function HowItWorks({ title, steps, note }: { title: string; steps: readonly string[]; note?: string }) {
  const s = useStyles();
  return (
    <View style={s.how}>
      <Text variant="subheading" color="onBrand">
        {title}
      </Text>
      {steps.map((step, i) => (
        <View key={step} style={s.howRow}>
          <Text variant="bodyStrong" color="onBrand">
            {i + 1}.
          </Text>
          <Text color="onBrand" style={s.flex}>
            {step}
          </Text>
        </View>
      ))}
      {note ? (
        <Text variant="caption" color="onBrand">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

/** Section title block on top of a landing feed. */
export function LandingIntro({ icon, overline, title, text, assurance }: { icon: IconName; overline: string; title: string; text?: string; assurance?: string }) {
  const s = useStyles();
  return (
    <View style={s.intro}>
      <View style={s.introTag}>
        <Icon name={icon} size={13} color="brand" />
        <Text variant="overline" color="brand">
          {overline}
        </Text>
      </View>
      <Text variant="title">{title}</Text>
      {text ? <Text color="muted">{text}</Text> : null}
      {assurance ? (
        <View style={s.assurance}>
          <Icon name="shield-checkmark" size={15} color="brand" />
          <Text variant="label" color="brand" style={s.flex}>
            {assurance}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * A section with nothing live yet: what it is, the buyer's way forward (ask
 * the StoneMarket desk) and "List yours — free" into seller sign-up on the web
 * with that line pre-ticked (`?line=`), exactly as the site's empty landing.
 */
export function SectionEmpty({ what, line, buyerLabel, onBuyer, buyerIcon = 'chatbubble-ellipses-outline' }: { what: string; line: 'machinery' | 'blocks' | 'supplies'; buyerLabel?: string; onBuyer?: () => void; buyerIcon?: IconName }) {
  const s = useStyles();
  return (
    <Card style={s.empty}>
      <Text align="center">{what}</Text>
      {buyerLabel && onBuyer ? <Button label={buyerLabel} icon={buyerIcon} onPress={onBuyer} /> : null}
      <Button label="List yours — free" icon="storefront-outline" variant="secondary" iconRight="open-outline" onPress={() => void openWeb(webUrl('seller', `/signup?line=${line}`))} />
      <Text variant="caption" align="center">
        Listing is free for verified sellers; every deal goes through StoneMarket.
      </Text>
    </Card>
  );
}

/** "No … match these filters" with a way back. */
export function NoMatches({ text, onClear }: { text: string; onClear: () => void }) {
  const s = useStyles();
  return (
    <Card style={s.empty}>
      <Text align="center" color="muted">
        {text}
      </Text>
      <Button label="Clear filters" variant="secondary" size="sm" fullWidth={false} style={s.center} onPress={onClear} />
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  center: { alignSelf: 'center' },
  pressed: { opacity: 0.7 },
  bar: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.sm, paddingVertical: t.spacing.xs, alignItems: 'center' },
  group: { gap: t.spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md, minHeight: 44, paddingVertical: t.spacing.xs },
  how: { backgroundColor: t.colors.brand, borderRadius: t.radii.card, padding: t.spacing.lg, gap: t.spacing.sm },
  howRow: { flexDirection: 'row', gap: t.spacing.sm },
  intro: { gap: t.spacing.xs + 2 },
  introTag: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: t.colors.brandTint, borderRadius: t.radii.pill, paddingHorizontal: t.spacing.sm + 2, paddingVertical: 4 },
  assurance: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 2 },
  empty: { gap: t.spacing.md },
}));
