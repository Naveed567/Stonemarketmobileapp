import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView } from 'react-native';

import { errorMessage } from '@/api';
import { haptic } from '@/lib/haptics';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { Banner, Button, Input, Sheet, Text } from '@/ui';

import type { GuestContact } from '../../kit/guest';
import { GuestFields } from '../../kit/GuestFields';
import { useSendInquiry } from '../api';
import { useGuestMemory } from '../guest-memory';
import { defaultInquiryMessage, inquiryPlaceholder, inquiryProblems, MESSAGE_MAX, sentParamsOf } from '../model';

export interface InquiryListing {
  id: string;
  stoneName: string;
  title: string;
}

export interface InquirySheetProps {
  /** The listing the message is about; null keeps the sheet closed. */
  listing: InquiryListing | null;
  visible: boolean;
  onClose: () => void;
  /** Called once the inquiry exists, before the confirmation screen replaces this one (reels fire `inquiry_from_reel`). */
  onSent?: (listingId: string) => void;
}

/**
 * "Send message" about a stone listing — the buyer site's inquiry modal as a
 * bottom sheet. No login wall: a signed-out buyer gives name + phone and the
 * StoneMarket team calls back. The message never goes to the seller directly.
 */
export function InquirySheet({ listing, visible, onClose, onSent }: InquirySheetProps) {
  const signedIn = useIsSignedIn('buyer');
  return (
    <Sheet
      visible={visible && !!listing}
      onClose={onClose}
      title="Send message"
      description={listing ? `About ${listing.stoneName} — our team will ${signedIn ? 'reply here in the app' : 'call you back'}.` : undefined}
    >
      {listing ? <InquiryForm key={listing.id} listing={listing} signedIn={signedIn} onClose={onClose} onSent={onSent} /> : null}
    </Sheet>
  );
}

function InquiryForm({ listing, signedIn, onClose, onSent }: { listing: InquiryListing; signedIn: boolean; onClose: () => void; onSent?: (listingId: string) => void }) {
  const s = useStyles();
  const router = useRouter();
  const send = useSendInquiry();
  const remembered = useGuestMemory((state) => state.guest);
  const loadGuest = useGuestMemory((state) => state.load);
  const rememberGuest = useGuestMemory((state) => state.remember);
  // null = untouched: the field shows the default / the remembered details.
  const [typedMessage, setTypedMessage] = useState<string | null>(null);
  const [typedGuest, setTypedGuest] = useState<GuestContact | null>(null);
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    if (!signedIn) loadGuest();
  }, [signedIn, loadGuest]);

  const message = typedMessage ?? defaultInquiryMessage(listing.stoneName);
  const guest = typedGuest ?? remembered;
  const problems = inquiryProblems({ message, signedIn, guest });

  const submit = () => {
    setAttempted(true);
    if (Object.keys(problems).length > 0) {
      haptic('warning');
      return;
    }
    send.mutate(
      { listingId: listing.id, message, guest },
      {
        onSuccess: (response) => {
          haptic('success');
          if (response.guest) rememberGuest(guest);
          onSent?.(listing.id);
          onClose();
          router.replace(href(appRoutes.inquirySent(sentParamsOf(response, { vertical: 'stone', guestPhone: guest.phone, title: listing.title }))));
        },
        onError: () => haptic('error'),
      },
    );
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
      {send.isError ? <Banner tone="danger" message={errorMessage(send.error)} /> : null}
      {signedIn ? null : <GuestFields value={guest} onChange={setTypedGuest} problems={attempted ? problems : undefined} onSignIn={onClose} />}
      <Input
        label="Your message"
        value={message}
        onChangeText={setTypedMessage}
        placeholder={inquiryPlaceholder(listing.stoneName)}
        error={attempted ? problems.message : undefined}
        multiline
        maxLength={MESSAGE_MAX}
        autoCapitalize="sentences"
      />
      <Text variant="caption" align="center">
        We’ll confirm today’s rate and availability with the seller and get back to you, usually the same day.
      </Text>
      <Text variant="caption" color="subtle" align="center">
        Order through StoneMarket with buyer guarantee — no direct payments to sellers.
      </Text>
      <Button label={send.isPending ? 'Sending…' : 'Send message'} icon="send" loading={send.isPending} onPress={submit} style={s.submit} />
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.md, paddingBottom: t.spacing.sm },
  submit: { marginTop: t.spacing.xs },
}));
