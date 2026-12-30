import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGoBack } from '@/features/buyer/kit';
import { MediaCarousel } from '@/features/listings/components/MediaCarousel';
import type { ListingMedia } from '@/features/listings/types';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Button, EmptyState, ErrorState, IconButton, PriceText, Skeleton, Text, usePullToRefresh } from '@/ui';

export interface DetailShellProps {
  /** `missing` = bad id or the API answered 404 (sold, removed, never existed). */
  state: 'loading' | 'missing' | 'error' | 'ready';
  error?: unknown;
  refetch: () => Promise<unknown>;
  retrying?: boolean;
  /** Where Back and "Browse …" go when there is no history (the section landing). */
  fallback: string;
  missingTitle: string;
  missingMessage: string;
  browseLabel: string;
  onBrowse: () => void;
  /** Ready state only. */
  listingId?: string;
  title?: string;
  media?: readonly ListingMedia[];
  coverUrl?: string | null;
  onShare?: () => void;
  footer?: ReactNode;
  children?: ReactNode;
}

/**
 * The frame of every section's detail screen — the stone listing screen's
 * skeleton: media on top (videos first), overlay Back / Share, scrolling body,
 * sticky action bar; plus the loading, not-found and error states.
 */
export function DetailShell({ state, error, refetch, retrying, fallback, missingTitle, missingMessage, browseLabel, onBrowse, listingId, title, media, coverUrl, onShare, footer, children }: DetailShellProps) {
  const s = useStyles();
  const insets = useSafeAreaInsets();
  const goBack = useGoBack(fallback);
  const refresh = usePullToRefresh(refetch);

  if (state === 'missing' || state === 'error') {
    return (
      <SafeAreaView style={s.page}>
        <View style={s.plainBar}>
          <IconButton icon="chevron-back" accessibilityLabel="Back" variant="surface" onPress={goBack} />
        </View>
        {state === 'missing' ? (
          <EmptyState icon="pricetag-outline" title={missingTitle} message={missingMessage} actionLabel={browseLabel} onAction={onBrowse} />
        ) : (
          <ErrorState error={error} onRetry={() => void refetch()} retrying={retrying} />
        )}
      </SafeAreaView>
    );
  }

  if (state === 'loading') {
    return (
      <View style={s.page}>
        <Skeleton height={360} radius={0} />
        <View style={[s.overlayBar, { top: insets.top + 8 }]}>
          <IconButton icon="chevron-back" accessibilityLabel="Back" variant="overlay" onPress={goBack} />
        </View>
        <View style={s.body}>
          <Skeleton width="35%" height={14} />
          <Skeleton width="80%" height={26} />
          <Skeleton width="45%" height={24} />
          <Skeleton height={72} radius={16} style={s.gapTop} />
          <Skeleton height={220} radius={16} />
        </View>
      </View>
    );
  }

  return (
    <View style={s.page}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.scroll}
        refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      >
        <MediaCarousel listingId={listingId ?? ''} media={media ?? []} coverUrl={coverUrl ?? null} title={title ?? ''} />
        <View style={s.body}>{children}</View>
      </ScrollView>
      <View style={[s.overlayBar, { top: insets.top + 8 }]}>
        <IconButton icon="chevron-back" accessibilityLabel="Back" variant="overlay" onPress={goBack} />
        {onShare ? <IconButton icon="share-social-outline" accessibilityLabel="Share" variant="overlay" onPress={onShare} /> : null}
      </View>
      {footer ? <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>{footer}</View> : null}
    </View>
  );
}

export interface DetailFooterProps {
  caption: string;
  price: string;
  priceOnRequest?: boolean;
  ctaLabel: string;
  onCta: () => void;
  /** Shown only when the StoneMarket desk has a WhatsApp number. */
  onWhatsApp?: () => void;
}

/** Price on the left, the primary action on the right (+ WhatsApp to the StoneMarket desk). */
export function DetailFooter({ caption, price, priceOnRequest, ctaLabel, onCta, onWhatsApp }: DetailFooterProps) {
  const s = useStyles();
  return (
    <>
      <View style={s.footerPrice}>
        <Text variant="caption" numberOfLines={1}>
          {caption}
        </Text>
        <PriceText size="md" onRequest={priceOnRequest}>
          {price}
        </PriceText>
      </View>
      {onWhatsApp ? <IconButton icon="logo-whatsapp" accessibilityLabel="Ask StoneMarket on WhatsApp" variant="tinted" onPress={onWhatsApp} /> : null}
      <Button label={ctaLabel} icon="send" fullWidth={false} style={s.footerButton} onPress={onCta} />
    </>
  );
}

const useStyles = makeStyles((t) => ({
  page: { flex: 1, backgroundColor: t.colors.page },
  scroll: { paddingBottom: t.spacing.xxxl },
  plainBar: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm },
  overlayBar: { position: 'absolute', left: t.layout.screenPadding, right: t.layout.screenPadding, flexDirection: 'row', justifyContent: 'space-between' },
  body: { padding: t.layout.screenPadding, gap: t.spacing.xl },
  gapTop: { marginTop: t.spacing.md },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.layout.screenPadding,
    paddingTop: t.spacing.md,
    borderTopWidth: 1,
    borderTopColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  footerPrice: { flex: 1, gap: 1 },
  footerButton: { alignSelf: 'center', minWidth: 148 },
}));
