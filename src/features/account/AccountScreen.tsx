import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { env } from '@/config/env';
import { useMobileConfig } from '@/config/hooks';
import { TabHeader } from '@/features/common/TabHeader';
import { NotificationBell } from '@/features/notifications';
import { sellerRoutes } from '@/features/seller/routes';
import { formatPhoneForDisplay } from '@/lib/phone';
import { href, openExternal, openWeb, resetTo, webUrl, whatsappUrl } from '@/navigation/links';
import { appRoutes, homeFor } from '@/navigation/route-map';
import { resolveModeSwitch, sellerStageOf, signOut, useMe, useSession, useSessionStore, type Role, type SellerStage } from '@/session';
import { makeStyles } from '@/theme';
import {
  AppRefreshControl,
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  ListItem,
  Screen,
  SegmentedControl,
  Text,
  showToast,
  usePullToRefresh,
  type BadgeTone,
} from '@/ui';

const STAGE_BADGE: Record<SellerStage, { label: string; tone: BadgeTone }> = {
  'no-profile': { label: 'Profile not completed', tone: 'warning' },
  pending: { label: 'Not verified yet', tone: 'info' },
  rejected: { label: 'Not approved', tone: 'danger' },
  verified: { label: 'Verified seller', tone: 'brand' },
};

/**
 * The Account tab of both modes: who is signed in (from `/api/auth/me`),
 * the Buyer / Seller switch, help links, sign out and the app version.
 */
export function AccountScreen({ mode }: { mode: Role }) {
  const s = useStyles();
  const router = useRouter();
  const { config } = useMobileConfig();
  const { user, isSignedIn, refetch } = useMe(mode);
  const otherMode: Role = mode === 'buyer' ? 'seller' : 'buyer';
  const otherSession = useSession(otherMode);
  const setMode = useSessionStore((state) => state.setMode);
  const refresh = usePullToRefresh(refetch);
  const [signingOut, setSigningOut] = useState(false);
  const [versionTaps, setVersionTaps] = useState(0);

  const switchMode = (target: Role) => {
    if (target === mode) return;
    const { sessions } = useSessionStore.getState();
    const decision = resolveModeSwitch(target, sessions);
    if (decision.action === 'sign-in') {
      router.push(href(appRoutes.signIn(decision.role)));
      return;
    }
    setMode(decision.mode);
    resetTo(router, homeFor(decision.mode));
  };

  const confirmSignOut = () =>
    Alert.alert('Sign out?', mode === 'seller' ? 'You will need your phone number and password to manage your listings again.' : 'Your saved listings and inquiries stay in your account.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          setSigningOut(true);
          void signOut(mode).finally(() => {
            setSigningOut(false);
            showToast({ kind: 'info', message: 'You are signed out.' });
            // Signing out of Seller mode falls back to Buyer mode (guests can browse).
            if (mode === 'seller') resetTo(router, appRoutes.buyerHome);
          });
        },
      },
    ]);

  const stage = mode === 'seller' ? sellerStageOf(user) : null;
  const whatsapp = config.whatsappNumber;

  return (
    <Screen
      edges={['top']}
      padded={false}
      header={<TabHeader title="Account" right={isSignedIn ? <NotificationBell role={mode} /> : undefined} />}
      refreshControl={isSignedIn ? <AppRefreshControl refreshing={refresh.refreshing} onRefresh={refresh.onRefresh} /> : undefined}
      contentStyle={s.content}
    >
      {/* Who is signed in */}
      {user ? (
        <Card style={s.profile}>
          <Avatar name={user.name} uri={user.avatarUrl} size={60} />
          <View style={s.profileText}>
            <Text variant="heading" numberOfLines={1}>
              {user.name || 'StoneMarket member'}
            </Text>
            {mode === 'seller' && user.sellerProfile?.businessName ? (
              <Text variant="bodyStrong" color="muted" numberOfLines={1}>
                {user.sellerProfile.businessName}
              </Text>
            ) : null}
            <Text color="muted" numberOfLines={1}>
              {[formatPhoneForDisplay(user.phone), user.sellerProfile?.city ?? user.city].filter(Boolean).join(' · ') || user.email || ''}
            </Text>
            {stage ? <Badge label={STAGE_BADGE[stage].label} tone={STAGE_BADGE[stage].tone} icon={stage === 'verified' ? 'shield-checkmark' : undefined} style={s.badge} /> : <Badge label="Buyer account" tone="neutral" style={s.badge} />}
          </View>
        </Card>
      ) : (
        <Card style={s.guest}>
          <Text variant="heading">Welcome to StoneMarket</Text>
          <Text color="muted">Sign in to save listings, send inquiries and follow your orders. Browsing is open to everyone.</Text>
          <View style={s.guestActions}>
            <Button label="Sign in" onPress={() => router.push(href(appRoutes.signIn('buyer')))} style={s.flex} />
            <Button label="Create account" variant="secondary" onPress={() => router.push(href(appRoutes.signUp('buyer')))} style={s.flex} />
          </View>
        </Card>
      )}

      {/* Seller: what to do next */}
      {mode === 'seller' && stage && stage !== 'verified' ? (
        <Section>
          <ListItem
            icon="clipboard-outline"
            title={stage === 'no-profile' ? 'Complete your seller profile' : stage === 'pending' ? 'Your application' : 'See what needs fixing'}
            subtitle={stage === 'no-profile' ? 'Business details, what you sell, documents and terms.' : stage === 'pending' ? 'See where your application stands.' : user?.sellerProfile?.rejectionReason ?? undefined}
            onPress={() => router.push(href(appRoutes.sellerOnboarding))}
          />
        </Section>
      ) : null}

      {/* The account itself — these screens act on the active mode's session */}
      {isSignedIn ? (
        <>
          <SectionTitle>Your account</SectionTitle>
          <Section>
            {mode === 'buyer' ? (
              <>
                <ListItem icon="receipt-outline" title="Orders" subtitle="Follow your orders step by step" onPress={() => router.push(href(appRoutes.orders()))} />
                <Divider inset={64} />
              </>
            ) : null}
            {mode === 'seller' ? (
              <>
                {/* A seller's profile, login details, lines and figures have their own screens — one way in */}
                <ListItem icon="storefront-outline" title="Business profile" subtitle="Your name, business and contact details" onPress={() => router.push(href(sellerRoutes.accountProfile))} />
                <Divider inset={64} />
                <ListItem icon="lock-closed-outline" title="Security" subtitle="Password, phone number and email" onPress={() => router.push(href(sellerRoutes.accountSecurity))} />
                <Divider inset={64} />
                <ListItem icon="layers-outline" title="Product lines" subtitle="What you sell on StoneMarket" onPress={() => router.push(href(sellerRoutes.accountLines))} />
                <Divider inset={64} />
                <ListItem icon="stats-chart-outline" title="Reports" subtitle="Views, clicks, shares and inquiries" onPress={() => router.push(href(sellerRoutes.reports))} />
                <Divider inset={64} />
              </>
            ) : (
              <>
                <ListItem icon="person-outline" title="Name and city" onPress={() => router.push(href(appRoutes.accountProfile))} />
                <Divider inset={64} />
                <ListItem icon="lock-closed-outline" title="Password" onPress={() => router.push(href(appRoutes.accountPassword))} />
                <Divider inset={64} />
                <ListItem icon="call-outline" title="Phone number" value={formatPhoneForDisplay(user?.phone) || undefined} onPress={() => router.push(href(appRoutes.accountPhone))} />
                <Divider inset={64} />
                <ListItem icon="mail-outline" title="Email" value={user?.email || undefined} onPress={() => router.push(href(appRoutes.accountEmail))} />
                <Divider inset={64} />
              </>
            )}
            <ListItem
              icon="notifications-outline"
              title="Notification settings"
              onPress={() => router.push(href(mode === 'seller' ? sellerRoutes.notificationSettings : appRoutes.accountNotifications))}
            />
            <Divider inset={64} />
            <ListItem icon="trash-outline" title="Delete my account" tone="danger" onPress={() => router.push(href(appRoutes.accountDelete))} />
          </Section>
        </>
      ) : null}

      {/* Mode switch */}
      <SectionTitle>Mode</SectionTitle>
      <Card style={s.modeCard}>
        <SegmentedControl
          accessibilityLabel="App mode"
          value={mode}
          onChange={switchMode}
          segments={[
            { value: 'buyer', label: 'Buyer', icon: 'search' },
            { value: 'seller', label: 'Seller', icon: 'storefront-outline' },
          ]}
        />
        <Text variant="caption">
          {otherSession
            ? `Also signed in as a ${otherMode}: ${otherSession.user.name || formatPhoneForDisplay(otherSession.user.phone)}.`
            : otherMode === 'seller'
              ? 'Selling stone? Switch to Seller mode to sign in or create a seller account. Buyer and seller accounts are separate.'
              : 'Switch to Buyer mode to browse the marketplace. Buyer and seller accounts are separate.'}
        </Text>
      </Card>

      {/* Help & information — FAQ and contact are app screens; the rest are pages of the website */}
      <SectionTitle>Help and information</SectionTitle>
      <Section>
        {whatsapp ? (
          <>
            <ListItem
              icon="logo-whatsapp"
              title="Chat with StoneMarket"
              subtitle="Questions about a listing, an inquiry or an order"
              trailing="external"
              onPress={() => void openExternal(whatsappUrl(whatsapp, 'Hello StoneMarket'))}
            />
            <Divider inset={64} />
          </>
        ) : null}
        {config.supportPhone ? (
          <>
            <ListItem icon="call-outline" title="Call support" value={config.supportPhone} trailing="external" onPress={() => void openExternal(`tel:${config.supportPhone}`)} />
            <Divider inset={64} />
          </>
        ) : null}
        <ListItem icon="shield-checkmark-outline" title="Buyer guarantee" trailing="external" onPress={() => void openWeb(webUrl('buyer', '/guarantee'))} />
        <Divider inset={64} />
        <ListItem icon="help-circle-outline" title="Questions and answers" onPress={() => router.push(href(appRoutes.faq))} />
        <Divider inset={64} />
        <ListItem icon="mail-outline" title="Contact us" onPress={() => router.push(href(appRoutes.help))} />
        <Divider inset={64} />
        <ListItem icon="document-text-outline" title="Privacy policy" trailing="external" onPress={() => void openWeb(webUrl('buyer', '/privacy'))} />
        <Divider inset={64} />
        <ListItem icon="information-circle-outline" title="About StoneMarket" trailing="external" onPress={() => void openWeb(webUrl('buyer', '/about'))} />
        {mode === 'seller' ? (
          <>
            <Divider inset={64} />
            <ListItem icon="desktop-outline" title="Seller dashboard on the web" subtitle="Everything the app does not cover yet" trailing="external" onPress={() => void openWeb(webUrl('seller', '/dashboard'))} />
          </>
        ) : null}
      </Section>

      {__DEV__ || versionTaps >= 7 ? (
        <Section>
          <ListItem icon="color-palette-outline" title="UI gallery" subtitle="Every design-system component" onPress={() => router.push(href(appRoutes.uiGallery))} />
        </Section>
      ) : null}

      {isSignedIn ? (
        <Section>
          <ListItem icon="log-out-outline" title={signingOut ? 'Signing out…' : 'Sign out'} tone="danger" trailing="none" disabled={signingOut} onPress={confirmSignOut} />
        </Section>
      ) : null}

      <Pressable accessibilityRole="text" accessibilityLabel={`StoneMarket version ${env.appVersion}`} onPress={() => setVersionTaps((n) => n + 1)} style={s.version}>
        <Text variant="caption" align="center">
          StoneMarket {env.appVersion}
          {env.buildNumber ? ` (${env.buildNumber})` : ''}
        </Text>
      </Pressable>
    </Screen>
  );
}

function SectionTitle({ children }: { children: string }) {
  const s = useStyles();
  return (
    <Text variant="overline" style={s.sectionTitle}>
      {children}
    </Text>
  );
}

function Section({ children }: { children: ReactNode }) {
  const s = useStyles();
  return (
    <Card padded={false} style={s.section}>
      {children}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.md, paddingBottom: t.spacing.huge },
  profile: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.lg },
  profileText: { flex: 1, gap: 2 },
  badge: { marginTop: t.spacing.xs + 2 },
  guest: { gap: t.spacing.sm },
  guestActions: { flexDirection: 'row', gap: t.spacing.sm, marginTop: t.spacing.sm },
  flex: { flex: 1 },
  modeCard: { gap: t.spacing.md },
  sectionTitle: { marginTop: t.spacing.md, marginLeft: t.spacing.xs },
  section: {},
  version: { minHeight: 44, justifyContent: 'center', marginTop: t.spacing.sm },
}));
