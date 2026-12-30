import { View } from 'react-native';

import { useListingFeed } from '@/features/listings/api';
import { ListingGrid } from '@/features/listings/components/ListingGrid';
import { makeStyles } from '@/theme';
import { Banner, Button, EmptyState, Text } from '@/ui';

import { fallbackQuery, hasFilters, headingFor, showMoreElsewhere, stoneQuery, wantsFallback, type SearchState } from '../search-model';

export interface StoneResultsProps {
  state: SearchState;
  /** The city the search runs in ('' = everywhere). */
  city: string;
  /** The remembered city (the state inherits it when the link has none). */
  memory: string | null;
  onAllCities: () => void;
  onCityOnly: () => void;
  onClearFilters: () => void;
}

/**
 * Stone results with the web's city rules: zero results in a city → the same
 * search across all cities with a notice (unless "<city> only"); one or two
 * results → a quiet "More in other cities" link, never an automatic widening.
 */
export function StoneResults({ state, city, memory, onAllCities, onCityOnly, onClearFilters }: StoneResultsProps) {
  const s = useStyles();
  const query = stoneQuery(state, memory);
  const main = useListingFeed(query);
  const first = main.data?.pages[0];
  const total = first?.total ?? 0;

  const fallback = wantsFallback({ scope: 'stone', city, strict: state.strict, loaded: main.isSuccess, total });
  const everywhere = fallbackQuery(query);
  const wide = useListingFeed(everywhere, { enabled: fallback });
  const wideFirst = wide.data?.pages[0];
  // A failed fallback stays on the wide grid, which shows the error with a retry.
  const showingFallback = fallback && (wide.isPending || wide.isError || (wideFirst?.total ?? 0) > 0);

  const approximate = (flag: boolean | undefined) =>
    flag && state.q ? <Banner tone="warning" message={`No exact matches for “${state.q}” — showing the closest listings instead.`} style={s.notice} /> : null;

  if (showingFallback)
    return (
      <ListingGrid
        filters={everywhere}
        header={
          <View style={s.head}>
            <Banner tone="warning" message={`Nothing in ${city}${state.q ? ` for “${state.q}”` : ''} — showing all cities.`} actionLabel={`${city} only`} onAction={onCityOnly} style={s.notice} />
            {approximate(wideFirst?.approximate)}
            {wideFirst ? (
              <Text variant="label" color="muted" accessibilityLiveRegion="polite">
                {headingFor({ scope: 'stone', q: state.q, city: '', total: wideFirst.total })}
              </Text>
            ) : null}
          </View>
        }
      />
    );

  const strictCity = !!city && !!state.strict;
  const empty = hasFilters(state) ? (
    <EmptyState icon="search-outline" title={`No stone matched${strictCity ? ` in ${city}` : ''}`} message="Your filters may be too narrow." actionLabel="Remove filters" onAction={onClearFilters} />
  ) : strictCity ? (
    <EmptyState icon="search-outline" title={`Nothing in ${city}${state.q ? ` for “${state.q}”` : ''}`} message="Try all cities, or a different keyword." actionLabel="Search all cities" onAction={onAllCities} />
  ) : (
    <EmptyState icon="search-outline" title="No stone matched your search" message="Try a different keyword (e.g. “Ziarat White”, “Black Galaxy”)." />
  );

  return (
    <ListingGrid
      filters={query}
      emptyComponent={empty}
      header={
        <View style={s.head}>
          {approximate(first?.approximate)}
          <Text variant="label" color="muted" accessibilityLiveRegion="polite">
            {first && total > 0 ? headingFor({ scope: 'stone', q: state.q, city, total }) : ' '}
          </Text>
        </View>
      }
      footerExtra={
        showMoreElsewhere({ city, total, hasMore: !!main.hasNextPage }) ? (
          <Button label="More in other cities" variant="ghost" iconRight="arrow-forward" onPress={onAllCities} style={s.more} />
        ) : null
      }
    />
  );
}

const useStyles = makeStyles((t) => ({
  head: { paddingHorizontal: t.layout.screenPadding, paddingBottom: t.spacing.md, paddingTop: t.spacing.xs, gap: t.spacing.sm },
  notice: { alignSelf: 'stretch' },
  more: { marginHorizontal: t.layout.screenPadding, marginTop: t.spacing.sm },
}));
