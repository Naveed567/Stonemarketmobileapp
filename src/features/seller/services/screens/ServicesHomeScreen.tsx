import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { errorMessage } from '@/api';
import { haptic } from '@/lib/haptics';
import { href } from '@/navigation/links';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Avatar, Badge, Banner, Button, Card, EmptyState, Icon, ListItem, Screen, Text, showToast, usePullToRefresh } from '@/ui';
import { FIXER_LIMITS, SERVICE_TYPE_LABELS, fixerRateLabel, publicFixerPath, subcategoryLabel, type ServiceType } from '@shared/fixers-schema';

import { FormSkeleton, LineGate, QueryView, Section, StackHeader, StatTile, formatCount, sharePublicLink } from '../../kit';
import { sellerRoutes } from '../../routes';
import { cardStats, useListingStats } from '../../stats';
import { useMyFixer, useProviderBookings, useSubmitFixer } from '../api';
import { openBookings, toAccept } from '../bookings-model';
import { canSubmitProfile, goLiveChecklist, isLive, profileState } from '../profile-model';
import type { MyFixerResponse } from '../types';

function Overview({ data, onSubmit, submitting }: { data: MyFixerResponse; onSubmit: () => void; submitting: boolean }) {
  const s = useStyles();
  const router = useRouter();
  const fixer = data.fixer;
  const live = isLive(fixer);
  // The API answers 404 for the bookings until the provider profile exists.
  const bookings = useProviderBookings(!!fixer);
  const stats = useListingStats('services', live);
  const state = profileState(fixer);
  const go = (path: string) => router.push(href(path));

  if (!fixer) {
    return (
      <EmptyState icon="hammer-outline" title="Set up your provider profile" message={state.message ?? undefined} actionLabel="Create profile" onAction={() => go(sellerRoutes.servicesProfile)} />
    );
  }

  const numbers = live ? cardStats(stats.data, fixer.id) : null;
  const open = bookings.data ? openBookings(bookings.data) : null;
  const waiting = bookings.data ? toAccept(bookings.data) : 0;
  const steps = goLiveChecklist(fixer);

  return (
    <>
      <Card style={s.card}>
        <View style={s.who}>
          <Avatar name={fixer.displayName} uri={fixer.coverUrl} size={56} />
          <View style={s.whoTexts}>
            <Text variant="subheading" numberOfLines={2}>
              {fixer.displayName}
              {fixer.teamName ? ` · ${fixer.teamName}` : ''}
            </Text>
            <Text variant="caption">
              {[
                SERVICE_TYPE_LABELS[fixer.serviceType as ServiceType] ?? fixer.serviceType,
                fixer.specialities.map((k) => subcategoryLabel(fixer.serviceType, k)).join(', ') || 'no specialities yet',
                fixer.cities.join(', ') || 'no city yet',
              ].join(' · ')}
            </Text>
            <Text variant="caption">{fixerRateLabel(fixer)}</Text>
          </View>
        </View>
        <View style={s.badges}>
          <Badge label={state.label} tone={state.tone} />
          {fixer.changesPending ? <Badge label="Changes with StoneMarket for review" tone="warning" /> : null}
        </View>
        {state.message ? <Banner tone={state.tone === 'danger' ? 'danger' : state.tone === 'warning' ? 'warning' : 'info'} message={state.message} /> : null}
        <View style={s.actions}>
          <Button label="Edit profile" icon="create-outline" variant="secondary" size="sm" fullWidth={false} onPress={() => go(sellerRoutes.servicesProfile)} />
          {canSubmitProfile(fixer) ? <Button label="Submit for review" icon="send" size="sm" fullWidth={false} loading={submitting} onPress={onSubmit} /> : null}
          {live ? (
            <Button label="Share my page" icon="share-social-outline" variant="secondary" size="sm" fullWidth={false} onPress={() => void sharePublicLink(publicFixerPath(fixer), fixer.displayName)} />
          ) : null}
        </View>
      </Card>

      {live ? (
        <View style={s.tiles}>
          <StatTile label="Page views" value={formatCount(numbers?.views)} icon="eye-outline" />
          <StatTile label="Bookings asked" value={formatCount(numbers?.inquiries)} icon="chatbubble-outline" />
        </View>
      ) : (
        <Section title="Going live" hint={`An approved profile and ${FIXER_LIMITS.minApprovedItems} approved portfolio item make your page live.`}>
          {steps.map((step) => (
            <View key={step.key} style={s.step}>
              <Icon name={step.done ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={step.done ? 'success' : 'subtle'} />
              <Text color={step.done ? 'ink' : 'muted'} style={s.stepText}>
                {step.label}
              </Text>
            </View>
          ))}
        </Section>
      )}

      <Section card={false}>
        <ListItem
          title="Portfolio"
          subtitle={`${fixer.items.length} item${fixer.items.length === 1 ? '' : 's'} · ${fixer.approvedItems} approved · need ${FIXER_LIMITS.minApprovedItems} to be live`}
          icon="grid-outline"
          onPress={() => go(sellerRoutes.servicesPortfolio)}
        />
        <ListItem
          title="Bookings"
          subtitle={[
            open === null ? null : `${open} open`,
            waiting > 0 ? `${waiting} quote${waiting === 1 ? '' : 's'} to accept` : null,
            `${fixer.jobsDone} job${fixer.jobsDone === 1 ? '' : 's'} done`,
            fixer.ratingAvg ? `${fixer.ratingAvg}★ (${fixer.ratingCount})` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          icon="briefcase-outline"
          value={waiting > 0 ? String(waiting) : undefined}
          onPress={() => go(sellerRoutes.servicesBookings)}
        />
      </Section>

      <Text variant="caption">
        Buyer advance is {data.advancePercent ?? 30}% of the quote, held by StoneMarket. Your payout is the agreed labour minus the StoneMarket fee shown on each quote. Buyers see your name, work, cities, rates and reviews — never your
        phone.
      </Text>
    </>
  );
}

function ServicesHome() {
  const s = useStyles();
  const query = useMyFixer();
  const submit = useSubmitFixer();
  const refresh = usePullToRefresh(query.refetch);

  const onSubmit = () =>
    submit.mutate(undefined, {
      onSuccess: () => {
        haptic('success');
        showToast({ kind: 'success', message: 'Submitted — StoneMarket will review your profile.' });
      },
      onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Could not submit.') }),
    });

  return (
    <Screen
      mode="scroll"
      header={<StackHeader title="My services" subtitle="Every job goes through StoneMarket" />}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      contentStyle={s.content}
    >
      <QueryView query={query} skeleton={<FormSkeleton />}>
        {(data) => <Overview data={data} onSubmit={onSubmit} submitting={submit.isPending} />}
      </QueryView>
    </Screen>
  );
}

/** Services hub — profile state, portfolio count, open bookings (web: `/dashboard/services`). */
export function ServicesHomeScreen() {
  return (
    <LineGate line="services">
      <ServicesHome />
    </LineGate>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.xl, paddingTop: t.spacing.md },
  card: { gap: t.spacing.md },
  who: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  whoTexts: { flex: 1, gap: 2 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  tiles: { flexDirection: 'row', gap: t.spacing.md },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  stepText: { flex: 1 },
}));
