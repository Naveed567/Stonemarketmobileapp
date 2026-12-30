import { useState } from 'react';
import { View } from 'react-native';

import { FurnitureCard, FurnitureCardSkeleton } from '@/features/buyer/furniture/components/FurnitureCard';
import { InquiryRowCard, InquiryRowSkeleton } from '@/features/buyer/inquiries/components/InquiryRowCard';
import { OrderProgressBar, OrderSteps } from '@/features/buyer/orders/components/OrderProgress';
import { ReviewCard, ReviewCardSkeleton } from '@/features/buyer/reviews/components/ReviewCard';
import { StarInput, Stars } from '@/features/buyer/reviews/components/Stars';
import { SaveButton } from '@/features/buyer/saved/components/SaveButton';
import { BookingProgressBar, BookingSteps } from '@/features/buyer/services/components/BookingProgress';
import { PortfolioGrid } from '@/features/buyer/services/components/PortfolioGrid';
import { ProviderCard, ProviderCardSkeleton } from '@/features/buyer/services/components/ProviderCard';
import { StarPicker } from '@/features/buyer/services/components/ProviderReviewForm';
import { SupplyCard } from '@/features/buyer/supplies/components/SupplyCard';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { Card, Text, showToast } from '@/ui';

import { Block, Demo, Pair } from './parts';
import { SAMPLE_FURNITURE, SAMPLE_INQUIRIES, SAMPLE_LISTING, SAMPLE_PORTFOLIO, SAMPLE_PROVIDER, SAMPLE_REVIEW, SAMPLE_SUPPLY } from './samples';

const pressed = (what: string) => () => showToast({ message: `${what} pressed` });

/** Cards and trackers of the buyer sections: inquiries, orders, services, reviews, furniture, supplies, saved. */
export function BuyerSectionsSection() {
  const s = useStyles();
  const buyerSignedIn = useIsSignedIn('buyer');
  const [rating, setRating] = useState(4);
  const [picked, setPicked] = useState(0);

  return (
    <>
      <Block title="Buyer inquiries and orders">
        <Demo name="InquiryRowCard · InquiryRowSkeleton" note="A message thread, a status-only lead, the placeholder.">
          {SAMPLE_INQUIRIES.map((row) => (
            <InquiryRowCard key={row.key} row={row} showSection onPress={pressed('Inquiry')} />
          ))}
          <InquiryRowSkeleton />
        </Demo>

        <Demo name="OrderProgressBar" note="advance_received — step 3 of 7">
          <OrderProgressBar status="advance_received" />
        </Demo>
        <Demo name="OrderSteps">
          <Card>
            <OrderSteps status="in_delivery" />
          </Card>
          <OrderSteps status="disputed" />
        </Demo>
      </Block>

      <Block title="Buyer services">
        <Demo name="ProviderCard · ProviderCardSkeleton">
          <ProviderCard provider={SAMPLE_PROVIDER} onPress={pressed('Provider')} />
          <ProviderCardSkeleton />
        </Demo>
        <Demo name="BookingProgressBar" note="assigned">
          <BookingProgressBar status="assigned" />
        </Demo>
        <Demo name="BookingSteps">
          <Card>
            <BookingSteps booking={{ status: 'confirmed', cancelReason: null }} />
          </Card>
          <BookingSteps booking={{ status: 'cancelled', cancelReason: 'Site not ready' }} />
        </Demo>
        <Demo name="PortfolioGrid" note="Tabs per kind of work; a tile opens its photos in a sheet.">
          <PortfolioGrid serviceType="fixing_installation" items={SAMPLE_PORTFOLIO} />
        </Demo>
        <Demo name="StarPicker">
          <StarPicker value={picked} onChange={setPicked} />
        </Demo>
      </Block>

      <Block title="Buyer reviews">
        <Demo name="Stars · StarInput">
          <View style={s.row}>
            <Stars rating={5} />
            <Stars rating={3.4} size={20} />
          </View>
          <StarInput value={rating} onChange={setRating} />
        </Demo>
        <Demo name="ReviewCard · ReviewCardSkeleton">
          <ReviewCard review={SAMPLE_REVIEW} />
          <ReviewCardSkeleton />
        </Demo>
      </Block>

      <Block title="Furniture, supplies, saved">
        <Demo name="FurnitureCard · FurnitureCardSkeleton">
          <Pair left={<FurnitureCard piece={SAMPLE_FURNITURE} onPress={pressed('Piece')} />} right={<FurnitureCardSkeleton />} />
        </Demo>
        <Demo name="SupplyCard" note="Feed row, then a grid cell (price on request).">
          <SupplyCard item={SAMPLE_SUPPLY} onPress={pressed('Supply')} />
          <Pair left={<SupplyCard layout="grid" item={{ ...SAMPLE_SUPPLY, id: 's2', priceAmount: null, priceOnRequest: true, priceLabel: 'Price on inquiry', stockStatus: 'on_order' }} onPress={pressed('Supply')} />} />
        </Demo>
        <Demo name="SaveButton" note={buyerSignedIn ? 'Not rendered while a buyer is signed in: it would load the saved list and save a sample row. Sign out of the buyer account to see it.' : 'Guest: pressing it offers “Sign in”.'}>
          {buyerSignedIn ? null : (
            <View style={s.row}>
              <SaveButton listing={SAMPLE_LISTING} variant="surface" />
              <View style={s.onMedia}>
                <SaveButton listing={SAMPLE_LISTING} variant="overlay" />
                <SaveButton listing={SAMPLE_LISTING} variant="card" />
              </View>
              <Text variant="caption">surface · overlay · card</Text>
            </View>
          )}
        </Demo>
      </Block>
    </>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.md },
  onMedia: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, padding: t.spacing.sm, borderRadius: t.radii.md, backgroundColor: t.colors.muted },
}));
