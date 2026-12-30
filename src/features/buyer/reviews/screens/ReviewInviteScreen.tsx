import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { isApiError } from '@/api';
import { StackHeader, useTeamContact } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Button, Card, ErrorState, Icon, Screen, Skeleton, Text } from '@/ui';

import { useReviewInvite } from '../api';
import { ReviewFormView } from '../components/ReviewFormView';
import { ASK_NEW_LINK_TEXT, inviteTokenOf } from '../model';

/**
 * /review/[token] — the one-time review link sent on WhatsApp after delivery.
 * No sign-in: the token IS the identity; the API checks it on load and again
 * on every upload and on submit, and uses it up when the review is sent.
 */
export function ReviewInviteScreen() {
  const s = useStyles();
  const router = useRouter();
  const team = useTeamContact();
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const token = inviteTokenOf(params.token);
  const query = useReviewInvite(token);
  const invite = query.data;
  // A link that is not a token, or one the API refuses (404: invalid, used, expired), is "not valid"; anything else can be retried.
  const invalid = !token || (query.isError && isApiError(query.error) && query.error.kind === 'http' && query.error.status !== 429 && (query.error.status ?? 0) < 500);

  return (
    <Screen mode="form" header={<StackHeader title="Rate your experience" fallback={appRoutes.buyerHome} />} contentStyle={s.content}>
      {invalid ? (
        <Card style={s.center}>
          <Icon name="close-circle" size={44} color="danger" style={s.icon} />
          <Text variant="heading" align="center">
            This review link is not valid
          </Text>
          <Text color="muted" align="center">
            It may have expired or already been used — review links work once. Message us and we will send you a fresh one.
          </Text>
          {team.whatsappNumber ? <Button label="Ask for a new link" icon="logo-whatsapp" onPress={() => team.openWhatsApp(ASK_NEW_LINK_TEXT)} /> : null}
          <Button label="Write a review without the link" variant="secondary" onPress={() => router.replace(href(appRoutes.reviewWrite()))} />
          <Button label="Back to StoneMarket" variant="ghost" onPress={() => router.replace(href(appRoutes.buyerHome))} />
        </Card>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} retrying={query.isRefetching} />
      ) : !invite ? (
        <View style={s.block}>
          <Skeleton width="80%" height={16} />
          <Skeleton height={420} radius={16} />
        </View>
      ) : (
        <View style={s.block}>
          <Text color="muted">Salam {invite.customerName}! Thank you for ordering with StoneMarket — one minute, and your feedback helps every buyer after you.</Text>
          <ReviewFormView path="invite" token={token} prefillName={invite.customerName} prefillCity={invite.customerCity} />
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingTop: t.spacing.md, paddingBottom: t.spacing.xxxl },
  block: { gap: t.spacing.md },
  center: { gap: t.spacing.md },
  icon: { alignSelf: 'center' },
}));
