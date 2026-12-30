import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { FeedList, StackHeader, useFeedItems, useTeamContact } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { makeStyles } from '@/theme';
import { Button, Card, Screen, Text } from '@/ui';

import { usePublicReviews } from '../api';
import { ReviewCard, ReviewCardSkeleton } from '../components/ReviewCard';
import { Stars } from '../components/Stars';
import { ASK_VERIFIED_LINK_TEXT, averageText, reviewCountText } from '../model';
import type { PublicReview, PublicReviewsPage } from '../types';

const pickReviews = (page: PublicReviewsPage) => page.reviews;
const keyOf = (review: PublicReview) => review.id;

/**
 * /reviews — every approved review ("What buyers say"), featured first then
 * newest, with the average on top and the way to write one. Reviews are
 * moderated: nothing appears before the team approves it.
 */
export function ReviewsScreen() {
  const s = useStyles();
  const router = useRouter();
  const team = useTeamContact();
  const feed = usePublicReviews();
  const items = useFeedItems(feed.data, pickReviews, keyOf);
  const summary = feed.data?.pages[0]?.summary ?? { average: null, count: 0 };
  const average = averageText(summary.average);
  const write = () => router.push(href(appRoutes.reviewWrite()));

  const share = (
    <View style={s.share}>
      <Text variant="subheading" color="onBrand">
        Ordered with us? Share your experience.
      </Text>
      <Text color="onBrand">
        Anyone can write a review — our team checks each one before it goes live. Reviews marked “Ordered on WhatsApp” or “Ordered on StoneMarket” come from verified orders: after delivery we send a personal link on WhatsApp, with photos
        and video welcome.
      </Text>
      <Button label="Write a review" icon="star" variant="secondary" onPress={write} />
      {team.whatsappNumber ? <Button label="Ask for your verified link" icon="logo-whatsapp" variant="secondary" onPress={() => team.openWhatsApp(ASK_VERIFIED_LINK_TEXT)} /> : null}
    </View>
  );

  const header = (
    <View style={s.header}>
      <Text variant="title">What buyers say</Text>
      {summary.count > 0 ? (
        <View style={s.summary} accessible accessibilityLabel={`${average ? `${average} out of 5, ` : ''}${reviewCountText(summary.count)}`}>
          {average ? (
            <>
              <Text variant="title">{average}</Text>
              <Stars rating={summary.average ?? 0} size={18} />
            </>
          ) : null}
          <Text color="muted">{reviewCountText(summary.count)}</Text>
        </View>
      ) : null}
      {items.length ? share : null}
    </View>
  );

  const empty = (
    <View style={s.empty}>
      <Card>
        <Text align="center" color="muted">
          Reviews from verified orders appear here — the first ones are on their way.
        </Text>
      </Card>
      {share}
    </View>
  );

  return (
    <Screen mode="fixed" edges={['top']} header={<StackHeader title="Buyer reviews" fallback={appRoutes.buyerHome} />}>
      <FeedList
        feed={feed}
        items={items}
        keyOf={keyOf}
        numColumns={1}
        header={header}
        skeleton={<ReviewCardSkeleton />}
        renderItem={(review) => <ReviewCard review={review} />}
        emptyComponent={empty}
        endText="You have read every review."
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  header: { paddingHorizontal: t.layout.screenPadding, paddingTop: t.spacing.xs, paddingBottom: t.spacing.lg, gap: t.spacing.md },
  summary: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.spacing.sm },
  share: { backgroundColor: t.colors.brand, borderRadius: t.radii.card, padding: t.spacing.lg, gap: t.spacing.md },
  empty: { paddingHorizontal: t.layout.screenPadding, gap: t.spacing.lg },
}));
