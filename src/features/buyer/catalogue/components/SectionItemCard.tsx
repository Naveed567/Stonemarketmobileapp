import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { formatBlockPrice } from '@shared/blocks-schema';
import type { CatalogVertical } from '@shared/catalog-schema';
import { SERVICE_TYPE_LABELS, type ServiceType } from '@shared/fixers-schema';
import { furniturePriceLabel } from '@shared/furniture-schema';
import { formatMachineryPrice } from '@shared/machinery-schema';

import { makeStyles } from '@/theme';
import { Icon, PriceText, Text } from '@/ui';

import type { SectionFeedItem } from '../types';

interface CardText {
  title: string;
  price: string;
  onRequest: boolean;
  /** Where it is / what it is — one line. */
  meta: string | null;
  imageUrl: string | null;
}

const join = (...parts: (string | number | null | undefined | false)[]): string | null => {
  const text = parts.filter((p) => p !== null && p !== undefined && p !== false && String(p).trim() !== '').join(' · ');
  return text || null;
};

/**
 * What a light card shows per section — prices through the shared formatters
 * only. Never the seller: machinery / blocks rows carry a business name for
 * their own detail pages; it is not read here. Blocks show the country of origin.
 */
export const cardText = (vertical: CatalogVertical, item: SectionFeedItem): CardText => {
  switch (vertical) {
    case 'machinery':
      return {
        title: item.title ?? 'Machine',
        price: formatMachineryPrice(item.priceAmount, item.currency),
        onRequest: !item.priceAmount,
        meta: join(item.condition === 'used' ? 'Used' : item.condition === 'new' ? 'New' : null, item.year, item.location),
        imageUrl: item.coverUrl ?? null,
      };
    case 'blocks':
      return {
        title: item.title ?? item.stoneName ?? 'Blocks',
        price: formatBlockPrice(item.priceAmount, item.priceBasis, item.terms, item.port, item.currency ?? 'USD'),
        onRequest: !item.priceAmount,
        meta: join(item.originCountry ? `Origin: ${item.originCountry}` : null, item.location),
        imageUrl: item.coverUrl ?? null,
      };
    case 'services':
      return {
        title: item.displayName ?? 'Provider',
        price: item.rateLabel ?? 'Rates on request',
        onRequest: !item.rateLabel || /request/i.test(item.rateLabel),
        meta: join(item.serviceType ? (SERVICE_TYPE_LABELS[item.serviceType as ServiceType] ?? null) : null, item.cities?.slice(0, 3).join(', ')),
        imageUrl: item.photoUrl ?? null,
      };
    default:
      return {
        title: item.title ?? 'Piece',
        price: furniturePriceLabel({ priceType: item.priceType ?? 'on_request', priceAmount: item.priceAmount ?? null }),
        onRequest: item.priceType === 'on_request' || item.priceAmount == null,
        meta: join(item.city),
        imageUrl: item.coverUrl ?? null,
      };
  }
};

export interface SectionItemCardProps {
  vertical: CatalogVertical;
  item: SectionFeedItem;
  onPress: (item: SectionFeedItem) => void;
}

/**
 * The category screen's own light card for a machinery / furniture / blocks
 * row (grid) or a service provider (full-width row). The section's own
 * screens carry the rich cards; this one only has to lead to the detail route.
 */
export const SectionItemCard = memo(function SectionItemCard({ vertical, item, onPress }: SectionItemCardProps) {
  const s = useStyles();
  const text = cardText(vertical, item);
  const label = [text.title, text.price, text.meta].filter(Boolean).join(', ');

  if (vertical === 'services')
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onPress(item)} style={({ pressed }) => [s.rowCard, pressed && s.pressed]}>
        <View style={s.avatar}>
          {text.imageUrl ? (
            <Image source={{ uri: text.imageUrl }} style={s.fill} contentFit="cover" transition={150} recyclingKey={item.id} accessibilityIgnoresInvertColors />
          ) : (
            <Icon name="construct-outline" size={24} color="brand" />
          )}
        </View>
        <View style={s.rowTexts}>
          <View style={s.nameRow}>
            <Text variant="bodyStrong" numberOfLines={1} style={s.shrink}>
              {text.title}
            </Text>
            {item.verified ? <Icon name="shield-checkmark" size={15} color="brand" /> : null}
          </View>
          {text.meta ? (
            <Text variant="caption" numberOfLines={1}>
              {text.meta}
            </Text>
          ) : null}
          <View style={s.nameRow}>
            <PriceText size="sm" onRequest={text.onRequest} style={s.shrink}>
              {text.price}
            </PriceText>
            {item.ratingAvg ? (
              <View style={s.rating}>
                <Icon name="star" size={12} color="warning" />
                <Text variant="caption">
                  {item.ratingAvg} ({item.ratingCount ?? 0})
                </Text>
              </View>
            ) : null}
          </View>
        </View>
        <Icon name="chevron-forward" size={16} color="muted" />
      </Pressable>
    );

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onPress(item)} style={({ pressed }) => [s.card, pressed && s.pressed]}>
      <View style={s.media}>
        {text.imageUrl ? (
          <Image source={{ uri: text.imageUrl }} style={s.fill} contentFit="cover" transition={180} recyclingKey={item.id} accessibilityIgnoresInvertColors />
        ) : (
          <View style={s.noPhoto}>
            <Icon name="image-outline" size={28} color="subtle" />
          </View>
        )}
      </View>
      <View style={s.body}>
        <Text variant="label" numberOfLines={2}>
          {text.title}
        </Text>
        <PriceText size="sm" onRequest={text.onRequest} numberOfLines={2}>
          {text.price}
        </PriceText>
        {text.meta ? (
          <Text variant="caption" numberOfLines={1}>
            {text.meta}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
});

const useStyles = makeStyles((t) => ({
  fill: { width: '100%', height: '100%' },
  shrink: { flexShrink: 1 },
  pressed: { opacity: 0.88 },
  card: { flex: 1, backgroundColor: t.colors.surface, borderRadius: t.radii.md + 2, borderWidth: 1, borderColor: t.colors.line, overflow: 'hidden' },
  media: { aspectRatio: 4 / 3, backgroundColor: t.colors.surfaceAlt },
  noPhoto: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  body: { padding: t.spacing.md - 2, gap: 3 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radii.md + 2,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  avatar: { width: 56, height: 56, borderRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.brandTint },
  rowTexts: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs + 2 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 3 },
}));
