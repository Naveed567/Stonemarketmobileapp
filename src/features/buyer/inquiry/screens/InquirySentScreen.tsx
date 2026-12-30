import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useVisibleVerticals } from '@/config/hooks';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { Button, Icon, Screen, Text } from '@/ui';

import { StackHeader, useGoBack } from '../../kit/StackHeader';
import { useTeamContact } from '../../kit/support';
import { confirmationHeadline, confirmationWhatsAppText, followUpFor, parseSentParams, showsServicesLine } from '../model';

const NEXT_STEPS: readonly string[] = [
  'We confirm today’s rate and availability with the seller.',
  'A StoneMarket advisor calls you, usually the same day.',
  'You get the final number before you pay anything — no direct payments to sellers.',
];

/**
 * The ONE confirmation every section lands on after an inquiry, RFQ or
 * booking: the Q- reference, what happens next, WhatsApp to the StoneMarket
 * desk (never the seller) and — for guests — "Create a password" / "Sign in"
 * to read the reply in the app.
 */
export function InquirySentScreen() {
  const s = useStyles();
  const router = useRouter();
  const info = parseSentParams(useLocalSearchParams());
  const signedIn = useIsSignedIn('buyer');
  const visible = useVisibleVerticals();
  const team = useTeamContact();
  const goBack = useGoBack();
  const followUp = followUpFor(info, signedIn);
  const services = info.vertical === 'services';

  const follow = () => {
    if (followUp.kind === 'thread' && info.id) router.replace(href(services ? appRoutes.booking(info.id) : appRoutes.inquiryThread(info.vertical as Exclude<typeof info.vertical, 'services'>, info.id)));
    else if (followUp.kind === 'inquiries') router.replace(href(services ? appRoutes.bookings : appRoutes.inquiries));
    else if (followUp.kind === 'sign-up') router.push(href(appRoutes.signUp('buyer', info.phone ?? undefined)));
    else router.push(href(appRoutes.signIn('buyer', info.phone ?? undefined)));
  };

  return (
    <Screen header={<StackHeader title={services ? 'Booking sent' : 'Message sent'} />} contentStyle={s.content}>
      <View style={s.card} accessibilityRole="summary">
        <Icon name="checkmark-circle" size={44} color="brand" />
        <Text variant="subheading" align="center" style={s.headline}>
          {confirmationHeadline(info.vertical)}
        </Text>
        {info.ref ? (
          <View style={s.refBlock} accessible accessibilityLabel={`Your reference: ${info.ref.split('').join(' ')}`}>
            <Text variant="caption" color="brandDark">
              Your reference
            </Text>
            <View style={s.refChip}>
              <Text variant="title" selectable style={s.ref}>
                {info.ref}
              </Text>
            </View>
          </View>
        ) : null}
        {info.title ? (
          <Text variant="caption" color="brandDark" align="center" numberOfLines={2}>
            About: {info.title}
          </Text>
        ) : null}
        <Text variant="caption" color="brandDark" align="center">
          Quote it on the phone — every deal goes through StoneMarket.
        </Text>
        {team.whatsappNumber ? (
          <Button
            label="Message StoneMarket"
            icon="logo-whatsapp"
            fullWidth={false}
            style={s.whatsapp}
            onPress={() => team.openWhatsApp(confirmationWhatsAppText(info.ref))}
          />
        ) : null}
      </View>

      <View style={s.steps}>
        <Text variant="heading">What happens next</Text>
        {NEXT_STEPS.map((step, i) => (
          <View key={step} style={s.step}>
            <View style={s.stepNumber}>
              <Text variant="label" color="brand">
                {i + 1}
              </Text>
            </View>
            <Text style={s.flex}>{step}</Text>
          </View>
        ))}
      </View>

      <View style={s.actions}>
        <Button label={followUp.label} variant="secondary" onPress={follow} />
        {followUp.note ? (
          <Text variant="caption" align="center">
            {followUp.note}
          </Text>
        ) : null}
        <Button label="Keep browsing" variant="ghost" onPress={goBack} />
      </View>

      {visible.services && showsServicesLine(info.vertical) ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Need it fixed or polished? Book a verified service provider through StoneMarket"
          onPress={() => router.push(href(appRoutes.services()))}
          style={s.servicesLine}
        >
          <Text variant="caption" align="center">
            Need it fixed or polished?{' '}
            <Text variant="caption" color="brand" style={s.link}>
              Book a verified service provider
            </Text>{' '}
            through StoneMarket.
          </Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  content: { gap: t.spacing.xxl, paddingTop: t.spacing.md },
  card: {
    alignItems: 'center',
    gap: t.spacing.sm,
    padding: t.spacing.xl,
    borderRadius: t.radii.card,
    borderWidth: 1,
    borderColor: t.colors.brandTint,
    backgroundColor: t.colors.brandTint,
  },
  headline: { marginTop: t.spacing.xs },
  refBlock: { alignItems: 'center', gap: t.spacing.xs, marginVertical: t.spacing.sm },
  refChip: { paddingHorizontal: t.spacing.lg, paddingVertical: t.spacing.sm, borderRadius: t.radii.md, backgroundColor: t.colors.surface },
  ref: { letterSpacing: 1 },
  whatsapp: { marginTop: t.spacing.md, alignSelf: 'center' },
  steps: { gap: t.spacing.md },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  stepNumber: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.brandTint },
  actions: { gap: t.spacing.sm },
  servicesLine: { minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: t.fonts.semibold },
}));
