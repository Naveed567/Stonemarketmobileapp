import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { makeStyles } from '@/theme';
import { Badge, Chip, Icon, IconButton, Text, type IconName } from '@/ui';

import { formatCount } from './format';
import type { StatusMeta } from './status';

export interface ItemStats {
  views?: number | null;
  inquiries?: number | null;
  /** Word for the second number ("inquiries", "bookings"). */
  inquiriesLabel?: string;
}

export interface ItemCardProps {
  title: string;
  /** Second line: ref number · city · category. */
  subtitle?: string | null;
  /** Third line, bold: the price. */
  price?: string | null;
  coverUrl?: string | null;
  /** Icon when there is no photo yet. */
  placeholderIcon?: IconName;
  status?: StatusMeta | null;
  /** Small note under the price (rejection reason, "video processing"). */
  note?: string | null;
  noteTone?: 'muted' | 'danger' | 'warning';
  stats?: ItemStats | null;
  onPress?: () => void;
  /** Opens the row's action sheet. */
  onMenu?: () => void;
  footer?: ReactNode;
}

/** One row of a "my listings" list: photo, title, status, price, views · inquiries. */
export function ItemCard({ title, subtitle, price, coverUrl, placeholderIcon = 'image-outline', status, note, noteTone = 'muted', stats, onPress, onMenu, footer }: ItemCardProps) {
  const s = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, status?.label, price].filter(Boolean).join(', ')}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [s.card, pressed && s.pressed]}
    >
      <View style={s.row}>
        <View style={s.cover}>
          {coverUrl ? <Image source={{ uri: coverUrl }} style={s.coverImage} contentFit="cover" transition={120} /> : <Icon name={placeholderIcon} size={26} color="subtle" />}
        </View>
        <View style={s.body}>
          <View style={s.titleRow}>
            <Text variant="bodyStrong" numberOfLines={2} style={s.title}>
              {title}
            </Text>
            {onMenu ? <IconButton icon="ellipsis-vertical" accessibilityLabel={`Options for ${title}`} size={18} onPress={onMenu} style={s.menu} /> : null}
          </View>
          {subtitle ? (
            <Text variant="caption" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
          <View style={s.metaRow}>
            {status ? <Badge label={status.label} tone={status.tone} /> : null}
            {price ? (
              <Text variant="label" numberOfLines={1} style={s.price}>
                {price}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
      {note ? (
        <Text variant="caption" color={noteTone} numberOfLines={3}>
          {note}
        </Text>
      ) : null}
      {stats && (stats.views != null || stats.inquiries != null) ? (
        <View style={s.stats}>
          {stats.views != null ? (
            <View style={s.stat}>
              <Icon name="eye-outline" size={14} color="brand" />
              <Text variant="caption">
                {formatCount(stats.views)} {stats.views === 1 ? 'view' : 'views'}
              </Text>
            </View>
          ) : null}
          {stats.inquiries != null ? (
            <View style={s.stat}>
              <Icon name="chatbubble-outline" size={14} color="brand" />
              <Text variant="caption">
                {formatCount(stats.inquiries)} {stats.inquiriesLabel ?? (stats.inquiries === 1 ? 'inquiry' : 'inquiries')}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
      {footer}
    </Pressable>
  );
}

export interface TabChip<K extends string = string> {
  key: K;
  label: string;
  count?: number;
}

/** A horizontal row of filter chips with counts (status tabs). */
export function TabChips<K extends string = string>({ tabs, value, onChange }: { tabs: readonly TabChip<K>[]; value: K; onChange: (key: K) => void }) {
  const s = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs} keyboardShouldPersistTaps="handled">
      {tabs.map((tab) => (
        <Chip key={tab.key} label={tab.label} count={tab.count} selected={tab.key === value} onPress={() => onChange(tab.key)} />
      ))}
    </ScrollView>
  );
}

/** A number with its label (dashboard / report tiles). `change` = percent vs the previous period. */
export function StatTile({ label, value, change, icon, onPress }: { label: string; value: string; change?: number | null; icon?: IconName; onPress?: () => void }) {
  const s = useStyles();
  const body = (
    <>
      <View style={s.tileHead}>
        {icon ? <Icon name={icon} size={16} color="brand" /> : null}
        <Text variant="caption" numberOfLines={1} style={s.tileLabel}>
          {label}
        </Text>
      </View>
      <Text variant="title" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {typeof change === 'number' && Number.isFinite(change) ? (
        <Text variant="caption" color={change > 0 ? 'success' : change < 0 ? 'danger' : 'muted'}>
          {change > 0 ? '▲' : change < 0 ? '▼' : '•'} {Math.abs(Math.round(change))}% vs before
        </Text>
      ) : null}
    </>
  );
  if (!onPress) return <View style={s.tile}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={onPress} style={({ pressed }) => [s.tile, pressed && s.pressed]}>
      {body}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  card: { gap: t.spacing.sm, padding: t.spacing.md, borderRadius: t.radii.card, borderWidth: 1, borderColor: t.colors.line, backgroundColor: t.colors.surface },
  pressed: { opacity: 0.85 },
  row: { flexDirection: 'row', gap: t.spacing.md },
  cover: { width: 76, height: 76, borderRadius: t.radii.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceAlt },
  coverImage: { width: '100%', height: '100%' },
  body: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xs },
  title: { flex: 1 },
  menu: { marginTop: -10, marginRight: -10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.spacing.sm, marginTop: 2 },
  price: { flexShrink: 1 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.lg, paddingTop: t.spacing.sm, borderTopWidth: 1, borderTopColor: t.colors.line },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  tabs: { gap: t.spacing.sm, paddingHorizontal: t.layout.screenPadding, paddingVertical: t.spacing.sm },
  tile: { flex: 1, minWidth: '45%', gap: 4, padding: t.spacing.md, borderRadius: t.radii.card, borderWidth: 1, borderColor: t.colors.line, backgroundColor: t.colors.surface },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileLabel: { flex: 1 },
}));
