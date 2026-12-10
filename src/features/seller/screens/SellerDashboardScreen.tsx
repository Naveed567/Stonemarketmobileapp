import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { TabHeader } from '@/features/common/TabHeader';
import { href, openWeb, webUrl } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { firstNameOf, sellerStageOf, useMe } from '@/session';
import { useOnboardingState } from '../api';
import { makeStyles } from '@/theme';
import { AppRefreshControl, Banner, Button, Card, Icon, Screen, Text, usePullToRefresh, type IconName } from '@/ui';

const NEXT: readonly { icon: IconName; title: string; text: string }[] = [
  { icon: 'pricetags-outline', title: 'Listings', text: 'Add stone with photos and video, edit prices, mark as sold.' },
  { icon: 'chatbubbles-outline', title: 'Inquiries', text: 'Read and answer the inquiries StoneMarket shares with you.' },
  { icon: 'cube-outline', title: 'Orders', text: 'Follow each order from confirmation to delivery.' },
  { icon: 'stats-chart-outline', title: 'Reports', text: 'Views, clicks, shares and inquiries for every listing.' },
];

/**
 * Seller Dashboard (M1): where the account stands — profile to complete,
 * under review, changes needed, or verified — and what the seller side of the
 * app will do. The working dashboard (stats, nudges, recent inquiries) is M3.
 */
export function SellerDashboardScreen() {
  const s = useStyles();
  const router = useRouter();
  const { user, refetch } = useMe('seller');
  const stage = sellerStageOf(user);
  const onboarding = useOnboardingState();
  const { refetch: refetchOnboarding } = onboarding;
  const refresh = usePullToRefresh(() => Promise.all([refetch(), refetchOnboarding()]));
  // A profile that exists but was not submitted yet is still "in progress", not "under review".
  const inProgress = stage === 'pending' && onboarding.data ? !onboarding.data.submitted : false;
  const business = user?.sellerProfile?.businessName;

  return (
    <Screen
      edges={['top']}
      padded={false}
      header={<TabHeader title={business || `Hello, ${firstNameOf(user?.name) || 'seller'}`} subtitle="Seller dashboard" />}
      refreshControl={<AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} />}
      contentStyle={s.content}
    >
      {stage === 'no-profile' ? (
        <Card elevated style={s.cta}>
          <Text variant="heading">Complete your seller profile</Text>
          <Text color="muted">Tell us about your business and what you sell. Once StoneMarket verifies you, your listings go live — listing is free.</Text>
          <Button label="Continue" iconRight="arrow-forward" onPress={() => router.push(href(appRoutes.sellerOnboarding))} />
        </Card>
      ) : inProgress ? (
        <Card elevated style={s.cta}>
          <Text variant="heading">{onboarding.data?.changes ? 'StoneMarket asked for changes' : 'Finish your seller profile'}</Text>
          <Text color="muted">
            {onboarding.data?.changes?.message || `You are ${onboarding.data?.percent ?? 0}% of the way there. Submit your profile and StoneMarket will verify you.`}
          </Text>
          <Button label="Continue" iconRight="arrow-forward" onPress={() => router.push(href(appRoutes.sellerOnboarding))} />
        </Card>
      ) : stage === 'pending' ? (
        <Banner
          tone="info"
          title="Your application is with StoneMarket"
          message="We usually review within 1 working day. Pull down to refresh — you will also get a message when it is decided."
          actionLabel="View your application"
          onAction={() => router.push(href(appRoutes.sellerOnboarding))}
        />
      ) : stage === 'rejected' ? (
        <Banner
          tone="danger"
          title="Your application was not approved"
          message={user?.sellerProfile?.rejectionReason || 'Open your application to see what needs fixing.'}
          actionLabel="Open your application"
          onAction={() => router.push(href(appRoutes.sellerOnboarding))}
        />
      ) : (
        <Banner tone="success" icon="shield-checkmark-outline" title="You are a verified seller" message="Your listings are shown to buyers with the Verified mark." />
      )}

      <Text variant="overline" style={s.sectionTitle}>
        Coming to the app
      </Text>
      <Card padded={false}>
        {NEXT.map((item, i) => (
          <View key={item.title} style={[s.row, i > 0 && s.rowBorder]}>
            <View style={s.rowIcon}>
              <Icon name={item.icon} size={20} color="brand" />
            </View>
            <View style={s.rowText}>
              <Text variant="bodyStrong">{item.title}</Text>
              <Text variant="caption">{item.text}</Text>
            </View>
          </View>
        ))}
      </Card>
      <Button label="Open the seller dashboard on the web" variant="secondary" iconRight="open-outline" onPress={() => void openWeb(webUrl('seller', '/dashboard'))} />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.md, paddingBottom: t.spacing.huge },
  cta: { gap: t.spacing.md },
  sectionTitle: { marginTop: t.spacing.md, marginLeft: t.spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, padding: t.spacing.lg },
  rowBorder: { borderTopWidth: 1, borderTopColor: t.colors.line },
  rowIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.brandTint },
  rowText: { flex: 1, gap: 2 },
}));
