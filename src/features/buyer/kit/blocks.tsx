import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles } from '@/theme';
import { Card, Divider, Icon, Text, type IconName } from '@/ui';

/** A titled block of a detail / landing page, with an optional "See all" action on the right. */
export function Section({ title, actionLabel, onAction, children, style }: { title?: string; actionLabel?: string; onAction?: () => void; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useStyles();
  return (
    <View style={[s.section, style]}>
      {title ? (
        <View style={s.sectionHead}>
          <Text variant="heading" style={s.flex}>
            {title}
          </Text>
          {actionLabel && onAction ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`${actionLabel}: ${title}`} hitSlop={10} onPress={onAction} style={s.sectionAction}>
              <Text variant="label" color="brand">
                {actionLabel}
              </Text>
              <Icon name="chevron-forward" size={14} color="brand" />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Label / value rows in a card — the spec sheet of every detail screen. Rows with an empty value are skipped. */
export function SpecTable({ rows }: { rows: readonly (readonly [label: string, value: string | number | null | undefined])[] }) {
  const s = useStyles();
  const shown = rows.filter((r): r is readonly [string, string | number] => r[1] !== null && r[1] !== undefined && String(r[1]).trim() !== '');
  if (!shown.length) return null;
  return (
    <Card padded={false}>
      {shown.map(([label, value], i) => (
        <View key={label}>
          {i > 0 ? <Divider /> : null}
          <View style={s.specRow} accessible accessibilityLabel={`${label}: ${value}`}>
            <Text color="muted" style={s.specLabel}>
              {label}
            </Text>
            <Text variant="bodyStrong" style={s.flex}>
              {String(value)}
            </Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

/**
 * The "who is selling" card of every detail screen. The API sends only a label
 * ("Verified seller — Lahore"); the app never shows a seller's name or number.
 */
export function SellerNote({ label, note, icon = 'shield-checkmark' }: { label?: string | null; note?: string; icon?: IconName }) {
  const s = useStyles();
  return (
    <Card style={s.seller}>
      <View style={s.sellerIcon}>
        <Icon name={icon} size={22} color="brand" />
      </View>
      <View style={s.sellerText}>
        <Text variant="bodyStrong">{label || 'Verified seller'}</Text>
        <Text variant="caption">{note ?? 'StoneMarket checks every seller and handles your inquiry from first message to delivery.'}</Text>
      </View>
    </Card>
  );
}

/** Three short assurances under a price — the web's trust strip. */
export function TrustPoints({ points }: { points: readonly { icon: IconName; text: string }[] }) {
  const s = useStyles();
  return (
    <View style={s.trust}>
      {points.map((p) => (
        <View key={p.text} style={s.trustRow}>
          <Icon name={p.icon} size={18} color="brand" />
          <Text style={s.flex}>{p.text}</Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  section: { gap: t.spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 32 },
  specRow: { flexDirection: 'row', gap: t.spacing.lg, paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.md },
  specLabel: { width: 124 },
  seller: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, backgroundColor: t.colors.brandTint, borderColor: t.colors.brandTint },
  sellerIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surface },
  sellerText: { flex: 1, gap: 2 },
  trust: { gap: t.spacing.sm },
  trustRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
}));
