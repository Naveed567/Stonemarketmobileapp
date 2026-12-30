import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { errorMessage } from '@/api';
import { GuestFields, guestProblems, type GuestContact, type GuestProblems } from '@/features/buyer/kit';
import { href } from '@/navigation/links';
import { appRoutes } from '@/navigation/route-map';
import { useIsSignedIn } from '@/session';
import { makeStyles } from '@/theme';
import { Button, IconButton, Input, Sheet, Text, showToast } from '@/ui';

import { useSendFurnitureInquiry } from '../api';
import { INQUIRY_MESSAGE_MAX, clampPieces, inquiryPayload, inquiryPlaceholder, inquiryProblems, maxPieces, piecesHint } from '../model';
import type { PublicFurniture } from '../types';

export interface FurnitureInquirySheetProps {
  visible: boolean;
  piece: PublicFurniture;
  onClose: () => void;
}

/**
 * "Send message" about a piece: pieces wanted, a message, and — for a
 * signed-out buyer — name + phone (no account needed). It goes to the
 * StoneMarket team, never to the seller; then the shared confirmation screen.
 */
export function FurnitureInquirySheet({ visible, piece, onClose }: FurnitureInquirySheetProps) {
  const s = useStyles();
  const router = useRouter();
  const signedIn = useIsSignedIn('buyer');
  const send = useSendFurnitureInquiry();
  const [message, setMessage] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [guest, setGuest] = useState<GuestContact>({ name: '', phone: '' });
  const [tried, setTried] = useState(false);

  const problems = inquiryProblems({ message, quantity });
  const guestIssues: GuestProblems = signedIn ? {} : guestProblems(guest);
  const max = maxPieces(piece);

  const submit = () => {
    setTried(true);
    if (problems.message || Object.keys(guestIssues).length || send.isPending) return;
    send.mutate(inquiryPayload(piece, { message, quantity }, signedIn, guest), {
      onSuccess: (data) => {
        onClose();
        router.replace(
          href(
            appRoutes.inquirySent({
              ref: data.inquiry.refNumber,
              vertical: 'furniture',
              id: data.inquiry.id,
              guest: data.guest ? '1' : undefined,
              account: data.account ?? undefined,
              phone: data.guest ? guest.phone.trim() : undefined,
              title: piece.title,
            }),
          ),
        );
      },
      onError: (e) => showToast({ kind: 'error', message: errorMessage(e, 'Your message was not sent. Try again.') }),
    });
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Send message"
      description={`About ${piece.title} — our team will ${signedIn ? 'reply here in the app' : 'call you back'}.`}
      footer={
        <>
          <Button label={send.isPending ? 'Sending…' : 'Send message'} icon="send" loading={send.isPending} disabled={send.isPending} onPress={submit} />
          <Text variant="caption" align="center">
            Order through StoneMarket with buyer guarantee — no direct payments to sellers.
          </Text>
        </>
      }
    >
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.body}>
        {signedIn ? null : <GuestFields value={guest} onChange={setGuest} problems={tried ? guestIssues : undefined} onSignIn={onClose} />}
        <View style={s.pieces}>
          <View style={s.flex}>
            <Text variant="bodyStrong">Pieces wanted</Text>
            <Text variant="caption">{piecesHint(piece, quantity)}</Text>
          </View>
          <IconButton icon="remove" accessibilityLabel="One piece fewer" variant="tinted" disabled={quantity <= 1} onPress={() => setQuantity((q) => clampPieces(q - 1, piece))} />
          <Text variant="subheading" style={s.count} accessibilityLabel={`${quantity} piece${quantity === 1 ? '' : 's'}`}>
            {quantity}
          </Text>
          <IconButton icon="add" accessibilityLabel="One piece more" variant="tinted" disabled={quantity >= max} onPress={() => setQuantity((q) => clampPieces(q + 1, piece))} />
        </View>
        <Input
          label="Message"
          value={message}
          onChangeText={setMessage}
          error={tried ? problems.message : undefined}
          placeholder={inquiryPlaceholder(piece.title)}
          multiline
          numberOfLines={4}
          maxLength={INQUIRY_MESSAGE_MAX}
          hint="We confirm today's price and availability with the seller and get back to you, usually the same day."
        />
      </ScrollView>
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  body: { gap: t.spacing.lg, paddingBottom: t.spacing.sm },
  pieces: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, padding: t.spacing.md, borderRadius: t.radii.md, borderWidth: 1, borderColor: t.colors.line },
  count: { minWidth: 36, textAlign: 'center' },
}));
