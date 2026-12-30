import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { formatStamp } from '@/features/buyer/kit';
import { makeStyles } from '@/theme';
import { Badge, Icon, Skeleton, Text } from '@/ui';

import { rowLabel, type InquiryRow } from '../list-model';
import { VERTICAL_LABELS, inquiryStatusMeta } from '../status';

export interface InquiryRowCardProps {
  row: InquiryRow;
  /** Show which section the row belongs to (the "All" filter). */
  showSection?: boolean;
  onPress: (row: InquiryRow) => void;
}

/** One inquiry in the buyer's list: photo, Q- number, title, last message, status chip and when it last moved. */
export const InquiryRowCard = memo(function InquiryRowCard({ row, showSection = false, onPress }: InquiryRowCardProps) {
  const s = useStyles();
  const status = inquiryStatusMeta(row.vertical, row.status);
  const overline = [row.ref, showSection ? VERTICAL_LABELS[row.vertical] : null].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rowLabel(row, status.label)}
      accessibilityHint={row.thread ? 'Opens the conversation' : 'Shows the status of this request'}
      onPress={() => onPress(row)}
      style={({ pressed }) => [s.card, pressed && s.pressed]}
    >
      <View style={s.thumb}>
        {row.coverUrl ? <Image source={{ uri: row.coverUrl }} style={s.thumbImage} contentFit="cover" accessibilityIgnoresInvertColors /> : <Icon name={row.thread ? 'chatbubbles-outline' : 'document-text-outline'} size={22} color="subtle" />}
      </View>
      <View style={s.texts}>
        <View style={s.topLine}>
          {overline ? (
            <Text variant="overline" numberOfLines={1} style={s.flex}>
              {overline}
            </Text>
          ) : (
            <View style={s.flex} />
          )}
          <Text variant="caption" color="subtle">
            {formatStamp(row.updatedAt)}
          </Text>
        </View>
        <Text variant="bodyStrong" numberOfLines={1}>
          {row.title}
        </Text>
        {row.detail ? (
          <Text variant="caption" numberOfLines={1}>
            {row.detail}
          </Text>
        ) : null}
        <Text color="muted" numberOfLines={1}>
          {row.preview}
        </Text>
        <Badge label={status.label} tone={status.tone} style={s.badge} />
      </View>
    </Pressable>
  );
});

/** Placeholder of a row while the lists load. */
export function InquiryRowSkeleton() {
  const s = useStyles();
  return (
    <View style={s.card}>
      <Skeleton width={64} height={64} radius={12} />
      <View style={s.texts}>
        <Skeleton width="35%" height={12} />
        <Skeleton width="70%" height={18} />
        <Skeleton width="90%" height={14} />
        <Skeleton width={96} height={22} radius={11} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  card: {
    flexDirection: 'row',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radii.card,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  pressed: { opacity: 0.88 },
  thumb: { width: 64, height: 64, borderRadius: t.radii.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceAlt },
  thumbImage: { width: '100%', height: '100%' },
  texts: { flex: 1, gap: t.spacing.xxs + 1 },
  topLine: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  badge: { marginTop: t.spacing.xs },
}));
