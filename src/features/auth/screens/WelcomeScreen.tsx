import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, View } from 'react-native';

import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useSessionStore } from '@/session';
import { makeStyles } from '@/theme';
import { Button, Icon, Screen, Text, type IconName } from '@/ui';

const MARK = require('@assets/images/logo-mark-white.png');

/**
 * First launch: choose Buyer or Seller, or browse as a guest. Buyers can look
 * around without an account (as on the web); selling needs a seller account.
 */
export function WelcomeScreen() {
  const s = useStyles();
  const router = useRouter();
  const setWelcomed = useSessionStore((state) => state.setWelcomed);
  const setMode = useSessionStore((state) => state.setMode);

  const browseAsGuest = () => {
    setMode('buyer');
    setWelcomed(true);
    router.replace(href(appRoutes.buyerHome));
  };

  return (
    <Screen mode="scroll" background="brandDark" padded={false} edges={['top']} contentStyle={s.content}>
      <StatusBar style="light" />
      <View style={s.hero}>
        <View style={s.markWrap}>
          <Image source={MARK} style={s.mark} contentFit="contain" accessibilityLabel="StoneMarket" />
        </View>
        <Text variant="display" color="white" align="center" style={s.title}>
          StoneMarket
        </Text>
        <Text color="brandTint" align="center" style={s.tagline}>
          Marble, granite and natural stone from verified sellers across Pakistan — with real video of every piece.
        </Text>
      </View>

      <View style={s.panel}>
        <Text variant="heading">How will you use StoneMarket?</Text>
        <RoleCard
          icon="search"
          title="I am buying"
          description="Browse stone with prices and video, save what you like and send inquiries."
          onPress={() => router.push(href(appRoutes.signUp('buyer')))}
        />
        <RoleCard
          icon="storefront-outline"
          title="I am selling"
          description="List your stone for free and receive inquiries and orders."
          onPress={() => router.push(href(appRoutes.signUp('seller')))}
        />
        <Button label="Browse without an account" variant="secondary" iconRight="arrow-forward" onPress={browseAsGuest} />
        <View style={s.signInRow}>
          <Text color="muted">Already have an account?</Text>
          <Button label="Buyer sign in" variant="ghost" size="sm" onPress={() => router.push(href(appRoutes.signIn('buyer')))} />
          <Button label="Seller sign in" variant="ghost" size="sm" onPress={() => router.push(href(appRoutes.signIn('seller')))} />
        </View>
      </View>
    </Screen>
  );
}

function RoleCard({ icon, title, description, onPress }: { icon: IconName; title: string; description: string; onPress: () => void }) {
  const s = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}`}
      onPress={onPress}
      style={({ pressed }) => [s.role, pressed && s.rolePressed]}
    >
      <View style={s.roleIcon}>
        <Icon name={icon} size={24} color="brand" />
      </View>
      <View style={s.roleText}>
        <Text variant="subheading">{title}</Text>
        <Text variant="caption" style={s.roleDescription}>
          {description}
        </Text>
      </View>
      <Icon name="chevron-forward" size={20} color="subtle" />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingBottom: 0 },
  hero: { alignItems: 'center', paddingHorizontal: t.spacing.xxl, paddingTop: t.spacing.huge, paddingBottom: t.spacing.xxxl, gap: t.spacing.sm },
  markWrap: {
    width: 84,
    height: 84,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.brand,
    marginBottom: t.spacing.md,
  },
  mark: { width: 52, height: 52 },
  title: { fontSize: 34, lineHeight: 40 },
  tagline: { maxWidth: 320, opacity: 0.92 },
  panel: {
    flexGrow: 1,
    backgroundColor: t.colors.page,
    borderTopLeftRadius: t.radii.search,
    borderTopRightRadius: t.radii.search,
    paddingHorizontal: t.layout.screenPadding,
    paddingTop: t.spacing.xxl,
    paddingBottom: t.spacing.xxxl,
    gap: t.spacing.md,
  },
  role: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radii.card,
    borderWidth: 1,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
    ...t.shadows.card,
  },
  rolePressed: { backgroundColor: t.colors.brandTint, borderColor: t.colors.brand },
  roleIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.brandTint,
  },
  roleText: { flex: 1, gap: 2 },
  roleDescription: { fontSize: 13, lineHeight: 18 },
  signInRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: t.spacing.xs, marginTop: t.spacing.sm },
}));
