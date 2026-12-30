import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { SERVICE_TYPES, SERVICE_TYPE_HINTS, SERVICE_TYPE_LABELS, SERVICE_TYPE_SLUGS, subcategoriesFor, type ServiceType } from '@shared/fixers-schema';

import { FeedList, StackHeader, useFeedItems, useTeamContact } from '@/features/buyer/kit';
import { HowItWorks, LandingIntro, NoMatches } from '@/features/buyer/machinery/common/parts';
import { useRouteFilters } from '@/features/buyer/machinery/common/useRouteFilters';
import { href, openWeb, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Button, Card, Chip, IconButton, PickerSheet, Screen, Sheet, Text } from '@/ui';

import { useServicesFeed, useServicesSitemap } from '../api';
import { SERVICES_FILTER_KEYS, SERVICES_HOW_IT_WORKS, SORT_OPTIONS, feedQuery, hasServicesFilters, listHeading, parseServicesFilters, providerCountLabel, providerSlug, subCount, typeCount } from '../model';
import type { ProviderCard as Provider, ServicesFeed } from '../types';
import { ProviderCard, ProviderCardSkeleton } from './ProviderCard';

const pickProviders = (page: ServicesFeed): readonly Provider[] => page.providers ?? [];
const keyOf = (p: Provider): string => p.id;

export interface ServicesBrowseProps {
  type?: ServiceType;
  /** Sub-category key of `type`. */
  sub?: string;
  /** A city landing: the city is part of the path and the city filter is hidden. */
  cityFixed?: string;
}

/**
 * The one list page behind /services, /services/[type], /services/[type]/[sub]
 * and /services/[type]/[sub]/[city]: type chips → sub-category chips → city +
 * sort, then the providers (rating first). No provider's contact anywhere —
 * every booking goes to StoneMarket.
 */
export function ServicesBrowse({ type, sub, cityFixed }: ServicesBrowseProps) {
  const s = useStyles();
  const router = useRouter();
  const team = useTeamContact();
  const sitemap = useServicesSitemap();
  const [filters, setFilters] = useRouteFilters(SERVICES_FILTER_KEYS, parseServicesFilters);
  const [sheet, setSheet] = useState<'city' | 'how' | null>(null);
  const shown = cityFixed ? {} : filters;
  const feed = useServicesFeed(feedQuery({ type, sub, city: cityFixed }, shown));
  const items = useFeedItems(feed.data, pickProviders, keyOf);
  const total = feed.data?.pages[0]?.total;
  const filtered = hasServicesFilters(shown);
  const heading = listHeading({ type, sub, cityFixed });
  const { refetch: refetchSitemap } = sitemap;
  const refreshExtra = useCallback(() => refetchSitemap(), [refetchSitemap]);

  const openProvider = useCallback((p: Provider) => router.push(href(appRoutes.services(providerSlug(p)))), [router]);
  // Drilling down pushes; moving sideways (another type / sub-category) replaces, so Back leaves the section in one or two steps.
  const go = (path: string, down: boolean) => (down ? router.push(href(path)) : router.replace(href(path)));
  const book = () => router.push(href(appRoutes.serviceBook({ type })));

  const header = (
    <View style={s.listHeader}>
      <LandingIntro
        icon="hammer-outline"
        overline="Services"
        title={heading}
        text={type ? SERVICE_TYPE_HINTS[type] : 'Fixing & installation, polishing, cutting, transport and design — verified providers, booked and paid through StoneMarket.'}
        assurance="Quote first, advance held by StoneMarket, balance after you confirm the work."
      />
      <View style={s.bleed}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.chips}>
          <Chip label="All services" selected={!type} onPress={() => (type ? go(appRoutes.services(), false) : undefined)} />
          {SERVICE_TYPES.map((t) => (
            <Chip key={t} label={SERVICE_TYPE_LABELS[t]} count={typeCount(sitemap.data, t)} selected={type === t} onPress={() => (type === t && !sub ? undefined : go(appRoutes.services(SERVICE_TYPE_SLUGS[t]), !type))} />
          ))}
        </ScrollView>
      </View>
      {type ? (
        <View style={s.bleed}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.chips}>
            {subcategoriesFor(type).map((c) => (
              <Chip
                key={c.key}
                label={c.label}
                count={subCount(sitemap.data, type, c.key)}
                selected={sub === c.key}
                onPress={() => go(sub === c.key && !cityFixed ? appRoutes.services(SERVICE_TYPE_SLUGS[type]) : appRoutes.services(SERVICE_TYPE_SLUGS[type], c.slug), !sub)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}
      {cityFixed ? null : (
        <View style={s.bleed}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.chips}>
            <Chip label={filters.city ?? 'Any city'} icon="location-outline" selected={!!filters.city} onPress={() => setSheet('city')} />
            {SORT_OPTIONS.map((o) => (
              <Chip key={o.value} label={o.label} selected={(filters.sort ?? 'rating') === o.value} onPress={() => setFilters({ ...filters, sort: o.value === 'rating' ? undefined : o.value })} />
            ))}
          </ScrollView>
        </View>
      )}
      <View style={s.countRow}>
        <Text variant="heading" style={s.flex}>
          {typeof total === 'number' && (filtered || cityFixed) ? providerCountLabel(total) : 'Providers'}
        </Text>
        <Button label="Let StoneMarket choose" variant="secondary" size="sm" fullWidth={false} icon="sparkles-outline" onPress={book} />
      </View>
    </View>
  );

  const empty = (
    <View style={s.empty}>
      {filtered ? (
        <NoMatches text="No providers match these filters yet." onClear={() => setFilters({})} />
      ) : (
        <Card style={s.emptyCard}>
          <Text align="center">
            Stone services on StoneMarket: verified fixers, polishers, fabricators and transporters with real work on video — quoted, booked and paid through StoneMarket.
          </Text>
          <Button label="Tell us the job — we find the provider" icon="send" onPress={book} />
          {team.whatsappNumber ? (
            <Button label="Book a fixer — ask us on WhatsApp" icon="logo-whatsapp" variant="secondary" onPress={() => team.openWhatsApp('Assalam o alaikum, I need a stone fixer / polisher — ')} />
          ) : null}
          {type || cityFixed ? <Button label="See all services" variant="ghost" onPress={() => router.replace(href(appRoutes.services()))} /> : null}
        </Card>
      )}
    </View>
  );

  return (
    <Screen
      mode="fixed"
      edges={['top']}
      header={
        <StackHeader
          title="Services"
          fallback={type ? appRoutes.services() : appRoutes.buyerHome}
          right={
            <>
              <IconButton icon="calendar-outline" accessibilityLabel="My service bookings" variant="surface" onPress={() => router.push(href(appRoutes.bookings))} />
              <IconButton icon="information-circle-outline" accessibilityLabel="How booking a service works" variant="surface" onPress={() => setSheet('how')} />
            </>
          }
        />
      }
    >
      <FeedList
        feed={feed}
        items={items}
        keyOf={keyOf}
        numColumns={1}
        header={header}
        skeleton={<ProviderCardSkeleton />}
        renderItem={(item) => <ProviderCard provider={item} onPress={openProvider} />}
        emptyComponent={empty}
        onRefreshExtra={refreshExtra}
        endText="You have seen every provider here."
      />

      <PickerSheet
        visible={sheet === 'city'}
        title="City"
        options={[{ value: '', label: 'Any city' }, ...(sitemap.data?.cities ?? []).map((c) => ({ value: c.city, label: `${c.city} (${c.count})` }))]}
        value={filters.city ?? ''}
        onChange={(city) => setFilters({ ...filters, city: city || undefined })}
        onClose={() => setSheet(null)}
        searchable
      />
      <Sheet visible={sheet === 'how'} onClose={() => setSheet(null)} title="How booking a service works" description="Kaise kaam karta hai">
        <View style={s.how}>
          <HowItWorks title="Three steps" steps={SERVICES_HOW_IT_WORKS} />
          <Card style={s.emptyCard}>
            <Text variant="bodyStrong">Are you a mistri, polisher or fabricator?</Text>
            <Text color="muted">List your work, get booked through StoneMarket, and get paid the agreed labour after each job. Apna kaam dikhayein, booking hum laate hain.</Text>
            <Button label="Become a provider" variant="secondary" iconRight="open-outline" onPress={() => void openWeb(webUrl('seller', '/signup?line=services'))} />
          </Card>
        </View>
      </Sheet>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  listHeader: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.xs, paddingBottom: t.spacing.lg, gap: t.spacing.md },
  bleed: { marginHorizontal: -t.layout.screenPadding },
  chips: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.sm, alignItems: 'center' },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, marginTop: t.spacing.xs },
  empty: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.sm },
  emptyCard: { gap: t.spacing.md },
  how: { gap: t.spacing.lg, paddingBottom: t.spacing.lg },
}));
