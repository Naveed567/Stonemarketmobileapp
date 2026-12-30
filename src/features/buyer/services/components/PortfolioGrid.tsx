import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Section } from '@/features/buyer/kit';
import { MediaCarousel } from '@/features/listings/components/MediaCarousel';
import { makeStyles } from '@/theme';
import { Chip, Icon, Sheet, Text } from '@/ui';

import { itemMedia, itemSubline, portfolioTabs } from '../model';
import type { ProviderItem } from '../types';

/**
 * A provider's approved work: sub-category tabs (when the work spans several),
 * a two-column grid, and a sheet with the piece's photos / video
 * (`MediaCarousel` — pinch-zoom viewer, video plays on tap).
 */
export function PortfolioGrid({ serviceType, items }: { serviceType: string; items: readonly ProviderItem[] }) {
  const s = useStyles();
  const tabs = portfolioTabs(serviceType, items);
  const [tab, setTab] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const active = tab !== null && tabs.some((t) => t.key === tab) ? tab : null;
  const shown = active === null ? items : items.filter((i) => i.speciality === active);
  const open = openId ? (items.find((i) => i.id === openId) ?? null) : null;
  if (!items.length) return null;

  return (
    <Section title={`Work (${items.length})`}>
      {tabs.length ? (
        <View style={s.bleed}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>
            <Chip label="All" selected={active === null} onPress={() => setTab(null)} />
            {tabs.map((t) => (
              <Chip key={t.key} label={t.label} selected={active === t.key} onPress={() => setTab(t.key)} />
            ))}
          </ScrollView>
        </View>
      ) : null}
      <View style={s.grid}>
        {shown.map((item) => {
          const line = itemSubline(serviceType, item);
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={[item.title, line].filter(Boolean).join(', ')}
              accessibilityHint="Opens the photos of this work"
              onPress={() => setOpenId(item.id)}
              style={({ pressed }) => [s.cell, pressed && s.pressed]}
            >
              <View style={s.cover}>
                {item.coverUrl ? (
                  <Image source={{ uri: item.coverUrl }} style={s.image} contentFit="cover" transition={160} recyclingKey={item.id} accessibilityIgnoresInvertColors />
                ) : (
                  <Icon name="image-outline" size={24} color="subtle" />
                )}
                {item.media.some((m) => m.type === 'video') ? (
                  <View style={s.play}>
                    <Icon name="play" size={12} color="white" />
                  </View>
                ) : null}
              </View>
              <Text variant="label" numberOfLines={1}>
                {item.title}
              </Text>
              {line ? (
                <Text variant="caption" numberOfLines={1}>
                  {line}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      <Sheet visible={!!open} onClose={() => setOpenId(null)} title={open?.title} description={open ? itemSubline(serviceType, open) || undefined : undefined} flush>
        {open ? (
          <View>
            <MediaCarousel listingId={open.id} media={itemMedia(open)} coverUrl={open.coverUrl} title={open.title} />
            {open.description ? (
              <Text color="muted" style={s.description}>
                {open.description}
              </Text>
            ) : null}
          </View>
        ) : null}
      </Sheet>
    </Section>
  );
}

const useStyles = makeStyles((t) => ({
  bleed: { marginHorizontal: -t.layout.screenPadding },
  tabs: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.sm, alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, rowGap: t.spacing.md },
  cell: { width: '50%', paddingHorizontal: 6, gap: 2 },
  pressed: { opacity: 0.88 },
  cover: { aspectRatio: 4 / 3, borderRadius: t.radii.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.surfaceAlt, marginBottom: 4 },
  image: { width: '100%', height: '100%' },
  play: { position: 'absolute', top: t.spacing.sm, right: t.spacing.sm, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.overlay },
  description: { paddingHorizontal: t.spacing.xl, paddingTop: t.spacing.md },
}));
