import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { errorMessage } from '@/api';
import { CheckRow } from '@/features/buyer/machinery/common/parts';
import { haptic } from '@/lib/haptics';
import { useSession } from '@/session';
import { makeStyles } from '@/theme';
import { Banner, Button, Icon, Input, Text, showToast } from '@/ui';

import { useSendBookingReview } from '../api';
import { emptyReviewForm, reviewBody, reviewProblems, type ReviewForm } from '../model';

const STARS = [1, 2, 3, 4, 5];

/** Five tappable stars (44-pt targets). */
export function StarPicker({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const s = useStyles();
  return (
    <View style={s.stars} accessibilityRole="radiogroup" accessibilityLabel="Rating">
      {STARS.map((n) => (
        <Pressable
          key={n}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === n }}
          accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}
          onPress={() => {
            haptic('selection');
            onChange(n);
          }}
          style={s.star}
        >
          <Icon name={n <= value ? 'star' : 'star-outline'} size={32} color={n <= value ? 'warning' : 'subtle'} />
        </Pressable>
      ))}
    </View>
  );
}

/**
 * The buyer's review of a provider — bound to ONE completed / settled booking
 * (`POST /api/reviews { bookingId, … }`). It goes to StoneMarket as pending and
 * shows on the provider's page once approved. Used on the booking screen and
 * from the provider page.
 */
export function ProviderReviewForm({ bookingId, providerName, onDone }: { bookingId: string; providerName: string; onDone?: () => void }) {
  const s = useStyles();
  const account = useSession('buyer')?.user ?? null;
  const send = useSendBookingReview();
  const [form, setForm] = useState<ReviewForm>(() => emptyReviewForm(account));
  const [tried, setTried] = useState(false);
  const [done, setDone] = useState(false);
  const problems = reviewProblems(form);
  const set = (patch: Partial<ReviewForm>) => setForm((f) => ({ ...f, ...patch }));

  const submit = () => {
    setTried(true);
    if (Object.keys(problems).length || send.isPending) return;
    send.mutate(reviewBody(bookingId, form), {
      onSuccess: () => {
        haptic('success');
        setDone(true);
        onDone?.();
      },
      onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Your review was not sent. Try again.') }),
    });
  };

  if (done) return <Banner tone="success" title="Thanks for your review" message="It goes live on the provider's page once StoneMarket approves it." />;

  return (
    <View style={s.root}>
      <View style={s.head}>
        <Text variant="subheading">Rate {providerName}</Text>
        <Text variant="caption">How was the work? Your review is checked by StoneMarket before it appears on their page.</Text>
      </View>
      <View>
        <StarPicker value={form.rating} onChange={(rating) => set({ rating })} />
        {tried && problems.rating ? (
          <Text variant="caption" color="danger">
            {problems.rating}
          </Text>
        ) : null}
      </View>
      <Input label="Title" optional value={form.title} onChangeText={(title) => set({ title })} maxLength={80} />
      <Input
        label="Your review"
        value={form.body}
        onChangeText={(body) => set({ body })}
        error={tried ? problems.body : undefined}
        placeholder="Finish quality, timing, how they handled the site…"
        multiline
        numberOfLines={3}
        maxLength={1200}
      />
      <Input label="Your name" value={form.name} onChangeText={(name) => set({ name })} error={tried ? problems.name : undefined} maxLength={80} autoCapitalize="words" />
      <Input label="City" optional value={form.city} onChangeText={(city) => set({ city })} maxLength={60} autoCapitalize="words" />
      <View>
        <CheckRow checked={form.consent} onChange={(consent) => set({ consent })} title="StoneMarket may publish this review" description="With my name and city, on the provider's page." />
        {tried && problems.consent ? (
          <Text variant="caption" color="danger">
            {problems.consent}
          </Text>
        ) : null}
      </View>
      <Button label={send.isPending ? 'Sending…' : 'Send review'} icon="star" loading={send.isPending} disabled={send.isPending} onPress={submit} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.md },
  head: { gap: 2 },
  stars: { flexDirection: 'row', gap: 2, marginLeft: -6 },
  star: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
}));
