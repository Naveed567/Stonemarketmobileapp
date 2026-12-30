import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { SignInPrompt } from '@/features/common/ComingSoon';
import { StackHeader } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useSession } from '@/session';
import { makeStyles } from '@/theme';
import { Badge, Button, Card, Screen, Skeleton, Text } from '@/ui';

import { useReviewEligibility } from '../api';
import { ReviewFormView } from '../components/ReviewFormView';
import { parseWriteParams, reviewPathOf } from '../model';

/**
 * /review — "Share your experience", open to everyone (moderation is the
 * quality gate):
 *  - `?bookingId=` → a signed-in buyer rates the provider of a completed
 *    service booking (one review per booking; the API checks the booking);
 *  - a signed-in buyer with a delivered / settled stone order → a verified
 *    review, the order linked by the API itself, photos and video allowed
 *    (`?orderId=` only says where the buyer came from — the API takes no order id);
 *  - everyone else → an open review: stars and text.
 * A customer with an invite link has the richer flow at /review/<token>.
 */
export function ReviewWriteScreen() {
  const s = useStyles();
  const router = useRouter();
  const params = parseWriteParams(useLocalSearchParams());
  const user = useSession('buyer')?.user ?? null;
  const signedIn = !!user;
  const eligibility = useReviewEligibility();
  // Once sent, the "received" card stays — the eligibility refetch must not swap it for "already reviewed".
  const [submitted, setSubmitted] = useState(false);

  const booking = !!params.bookingId;
  const header = <StackHeader title={booking ? 'Rate the work' : 'Share your experience'} fallback={booking ? appRoutes.bookings : params.orderId ? appRoutes.orders() : appRoutes.reviews} />;

  if (booking && !signedIn)
    return (
      <Screen header={header}>
        <SignInPrompt role="buyer" icon="star-outline" title="Sign in to rate this job" message="A review of a service provider is linked to your completed booking, so it needs your account." />
      </Screen>
    );

  const loading = !booking && signedIn && eligibility.isPending && !submitted;
  const path = reviewPathOf({ bookingId: params.bookingId, signedIn, eligible: eligibility.data?.eligible === true });
  const already = !booking && signedIn && eligibility.data?.alreadyReviewed === true && !submitted;

  return (
    <Screen mode="form" header={header} contentStyle={s.content}>
      {loading ? (
        <View style={s.block}>
          <Skeleton width="70%" height={16} />
          <Skeleton height={420} radius={16} />
        </View>
      ) : already ? (
        <Card style={s.center}>
          <Text align="center" color="muted">
            You have already shared a review — shukriya! Our team checks it before it goes live.
          </Text>
          <Button label="Read all reviews" variant="secondary" onPress={() => router.replace(href(appRoutes.reviews))} />
        </Card>
      ) : (
        <View style={s.block}>
          {submitted ? null : booking ? (
            <Text color="muted">Finish quality, timing, how the site was handled — your review is checked by StoneMarket before it appears on the provider’s page.</Text>
          ) : (
            <>
              <Text color="muted">One minute — your feedback helps every buyer after you.</Text>
              {path === 'account' ? (
                <Badge label="Linked to your delivered order — photos and video welcome" tone="brand" icon="checkmark-circle" style={s.start} />
              ) : (
                <Text variant="caption">
                  Ordered with us? Reviews from completed orders can include photos and video — use the personal link we send on WhatsApp after delivery{signedIn ? '' : ', or sign in'}.
                </Text>
              )}
            </>
          )}
          <ReviewFormView path={path} bookingId={params.bookingId} prefillName={user?.name} prefillCity={user?.city} onSubmitted={() => setSubmitted(true)} />
        </View>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingTop: t.spacing.md, paddingBottom: t.spacing.xxxl },
  block: { gap: t.spacing.md },
  center: { gap: t.spacing.md },
  start: { alignSelf: 'flex-start' },
}));
