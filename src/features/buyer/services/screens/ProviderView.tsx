import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Share, View } from 'react-native';

import { SERVICE_TYPE_LABELS, SERVICE_TYPE_SLUGS } from '@shared/fixers-schema';

import { isApiError } from '@/api';
import { Section, formatDate, useTeamContact } from '@/features/buyer/kit';
import { DetailFooter, DetailShell } from '@/features/buyer/machinery/common/DetailShell';
import { recordSectionView } from '@/features/buyer/machinery/common/views';
import { trackCta } from '@/lib/analytics';
import { href, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useIsSignedIn, useMode } from '@/session';
import { makeStyles } from '@/theme';
import { Avatar, Badge, Button, Card, Icon, Text } from '@/ui';

import { useProvider, useReviewable } from '../api';
import { PortfolioGrid } from '../components/PortfolioGrid';
import { advanceNote, availabilityLabel, firstNameOf, jobsLabel, providerMedia, providerSlug, providerSubline, ratingText, reviewableNote, specialityLabels, stars } from '../model';
import type { ProviderDetail } from '../types';

/**
 * The provider page (`/services/<name>-<city>-<id>`): intro video and work on
 * top, who they are, rate and rating, portfolio, reviews — and "Book", which
 * goes to StoneMarket. The page never shows a phone: the API sends none, and
 * buyer and provider meet only after StoneMarket assigns the job.
 */
export function ProviderView({ id }: { id: string }) {
  const router = useRouter();
  const team = useTeamContact();
  const query = useProvider(id);
  const fallback = appRoutes.services();

  // One view per open, buyers only (a provider looking around is not an audience).
  const mode = useMode();
  const providerId = query.data?.provider.id;
  useEffect(() => {
    if (providerId && mode === 'buyer') recordSectionView('services', providerId);
  }, [providerId, mode]);
  const shell = {
    refetch: query.refetch,
    retrying: query.isRefetching,
    fallback,
    missingTitle: 'Provider not found',
    missingMessage: 'This provider may no longer be listed. Others are one tap away.',
    browseLabel: 'Browse services',
    onBrowse: () => router.replace(href(fallback)),
  };
  const page = query.data;
  if (!page) {
    const gone = query.isError && isApiError(query.error) && query.error.isNotFound;
    return <DetailShell {...shell} state={gone ? 'missing' : query.isError ? 'error' : 'loading'} error={query.error} />;
  }

  const p = page.provider;
  const share = () => {
    trackCta(p.id, 'share', 'services');
    void Share.share({ message: `${p.displayName} — ${providerSubline(p, false)} on StoneMarket\n${webUrl('buyer', appRoutes.services(providerSlug(p)))}` }).catch(() => undefined);
  };
  return (
    <DetailShell
      {...shell}
      state="ready"
      listingId={p.id}
      title={p.displayName}
      media={providerMedia(p)}
      coverUrl={p.photoUrl}
      onShare={share}
      footer={
        <DetailFooter
          caption={p.displayName}
          price={p.rateLabel}
          priceOnRequest={!p.rateMin && !p.rateMax}
          ctaLabel="Book"
          onCta={() => router.push(href(appRoutes.serviceBook({ fixer: p.id })))}
          onWhatsApp={team.whatsappNumber ? () => team.openWhatsApp(`Assalam o alaikum, I have a question about booking ${p.displayName} (${providerSubline(p, false)}) on StoneMarket — `, { id: p.id, vertical: 'services' }) : undefined}
        />
      }
    >
      <ProviderBody provider={p} advancePercent={page.advancePercent} />
    </DetailShell>
  );
}

function ProviderBody({ provider: p, advancePercent }: { provider: ProviderDetail; advancePercent: number }) {
  const s = useStyles();
  const router = useRouter();
  const availability = availabilityLabel(p.availability);
  const jobs = jobsLabel(p.jobsDone);
  const specialities = specialityLabels(p);
  return (
    <>
      <View style={s.head}>
        <Avatar name={p.displayName} uri={p.photoUrl} size={72} />
        <View style={s.headText}>
          <View style={s.nameRow}>
            <Text variant="title" style={s.name}>
              {p.displayName}
            </Text>
            {p.verified ? <Badge label="Verified" tone="brand" icon="shield-checkmark" /> : null}
          </View>
          <Text color="muted">{providerSubline(p)}</Text>
          <View style={s.facts}>
            <View style={s.line}>
              {p.ratingAvg ? <Icon name="star" size={15} color="warning" /> : null}
              <Text variant="label" color={p.ratingAvg ? 'ink' : 'subtle'}>
                {ratingText(p)}
              </Text>
            </View>
            {jobs ? <Text variant="caption">{jobs}</Text> : null}
          </View>
        </View>
      </View>

      <View style={s.block}>
        <Text variant="subheading" color="brand">
          {p.rateLabel}
        </Text>
        {specialities.length ? (
          <View style={s.wrap}>
            {specialities.map((label) => (
              <Badge key={label} label={label} tone="neutral" />
            ))}
          </View>
        ) : null}
        {p.cities.length ? (
          <View style={s.line}>
            <Icon name="location-outline" size={16} color="muted" />
            <Text color="muted" style={s.flex}>
              {[p.cities.join(', '), p.areas.join(', ')].filter(Boolean).join(' · ')}
            </Text>
          </View>
        ) : null}
        <View style={s.line}>
          <Icon name="calendar-outline" size={16} color="muted" />
          <Text color="muted" style={s.flex}>
            {[availability, p.availability !== 'available' && p.availableFrom ? `from ${formatDate(p.availableFrom)}` : null, p.languages.join(', ')].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>

      {p.intro || p.materialsNote ? (
        <Section title="About">
          {p.intro ? <Text>{p.intro}</Text> : null}
          {p.materialsNote ? <Text variant="caption">Materials: {p.materialsNote}</Text> : null}
        </Section>
      ) : null}

      <Card style={s.how}>
        <Icon name="shield-checkmark" size={22} color="brand" />
        <View style={s.howText}>
          <Text variant="bodyStrong">Booked and paid through StoneMarket</Text>
          <Text variant="caption">{advanceNote(advancePercent)}</Text>
        </View>
      </Card>

      <PortfolioGrid serviceType={p.serviceType} items={p.items} />

      {p.reviews.length ? (
        <Section title="Reviews">
          {p.reviews.map((r) => (
            <Card key={r.id} style={s.review}>
              <View accessible accessibilityLabel={`${r.rating} out of 5 stars${r.title ? `, ${r.title}` : ''}`}>
                <Text variant="label" color="warning">
                  {stars(r.rating)}
                  {r.title ? <Text variant="label">{`  ${r.title}`}</Text> : null}
                </Text>
              </View>
              <Text>{r.body}</Text>
              <Text variant="caption">{[r.reviewerName, r.reviewerCity].filter(Boolean).join(', ')}</Text>
            </Card>
          ))}
        </Section>
      ) : null}

      <RateProvider fixerId={p.id} providerName={p.displayName} />

      <Button
        label={`More ${SERVICE_TYPE_LABELS[p.serviceType].toLowerCase()} providers`}
        variant="ghost"
        iconRight="chevron-forward"
        onPress={() => router.push(href(appRoutes.services(SERVICE_TYPE_SLUGS[p.serviceType])))}
      />
    </>
  );
}

/**
 * "Rate this provider" — only for a signed-in buyer with a completed booking
 * with this provider that is not reviewed yet (`GET /api/fixers/reviewable`);
 * the form itself is on the booking screen. Everyone else learns that reviews come from completed bookings.
 */
function RateProvider({ fixerId, providerName }: { fixerId: string; providerName: string }) {
  const s = useStyles();
  const router = useRouter();
  const signedIn = useIsSignedIn('buyer');
  const query = useReviewable(signedIn ? fixerId : null);
  const bookingId = query.data?.bookingId ?? null;
  return (
    <View style={s.rate}>
      {bookingId ? (
        <Button label={`Rate ${firstNameOf(providerName) || 'this provider'}`} icon="star" variant="secondary" onPress={() => router.push(href(appRoutes.booking(bookingId)))} />
      ) : (
        <Text variant="caption" align="center">
          {reviewableNote(query.data?.reviewed)}
        </Text>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.lg },
  headText: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.spacing.sm },
  name: { flexShrink: 1 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.spacing.md, rowGap: 2, marginTop: 2 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  block: { gap: t.spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  how: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md, backgroundColor: t.colors.brandTint, borderColor: t.colors.brandTint },
  howText: { flex: 1, gap: 2 },
  review: { gap: t.spacing.xs },
  rate: { gap: t.spacing.sm },
}));
